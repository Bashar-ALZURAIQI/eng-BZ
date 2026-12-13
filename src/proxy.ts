import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { motionBootstrap } from "./lib/motion";
import { createOwnerClient } from "./lib/owner/client";
import { readOwnerEnvironment } from "./lib/owner/environment";
import { hasOwnerCookie, privateCache } from "./lib/owner/policy";
import { themeBootstrap } from "./lib/theme";
import {
  loadPublishedSeo,
  publishedDataEnabled,
} from "./lib/supabase/publication";

const bootstraps = [themeBootstrap, motionBootstrap]
  .map(
    (script) =>
      `'sha256-${createHash("sha256").update(script).digest("base64")}'`,
  )
  .join(" ");

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const sharedPage = /^\/(?:en|ar|tr)\/shared\/?$/.test(pathname);
  const verificationPage = /^\/(?:en|ar|tr)\/cv-verify\/?$/.test(pathname);
  const secured =
    sharedPage ||
    verificationPage ||
    pathname === "/api/shared-media" ||
    /^\/(?:en|ar|tr)\/owner(?:\/|$)|^\/api\/owner(?:\/|$)|^\/owner-preview(?:\/|$)/.test(
      pathname,
    );
  if (!secured) {
    if (
      publishedDataEnabled() &&
      (request.method === "GET" || request.method === "HEAD") &&
      !/(?:^|\/)(?:admin|api|owner|design(?:-[a-z-]+)?)(?:\/|$)/.test(pathname)
    ) {
      const seo = await loadPublishedSeo();
      const rule = seo?.redirects.find(
        (redirect) => redirect.active && redirect.sourcePath === pathname,
      );
      if (
        rule &&
        /^\/(?:en|ar|tr)(?:\/|$)/.test(rule.targetPath) &&
        !rule.targetPath.includes("//") &&
        !/(?:^|\/)(?:admin|api|owner|shared|design(?:-[a-z-]+)?)(?:\/|$)/.test(
          rule.targetPath,
        )
      ) {
        const target = request.nextUrl.clone();
        target.pathname = rule.targetPath;
        target.search = "";
        return NextResponse.redirect(target, rule.statusCode);
      }
    }
    return NextResponse.next();
  }
  const nonce = randomBytes(18).toString("base64");
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  const policy = [
    "default-src 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic' ${bootstraps}${dev}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data:${sharedPage ? " blob:" : ""}`,
    `font-src 'self'${/^\/(en|ar|tr)\/owner\/admin\/cv\/?$/.test(pathname) ? " data:" : ""}`,
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");

  const initialCookies = request.cookies.getAll();
  const environment = readOwnerEnvironment();
  const hadCookie = environment
    ? hasOwnerCookie(initialCookies, environment.cookieName)
    : false;
  const respond = () => {
    const forwarded = new Headers(request.headers);
    forwarded.set("Content-Security-Policy", policy);
    forwarded.set("x-eng-bz-owner-session", hadCookie ? "1" : "0");
    const response = NextResponse.next({ request: { headers: forwarded } });
    response.headers.set("Content-Security-Policy", policy);
    response.headers.set("Cache-Control", privateCache);
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return response;
  };

  let response = respond();
  if (environment && hadCookie) {
    const client = createOwnerClient(environment, {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies, cacheHeaders) => {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        const previous = response.cookies.getAll();
        response = respond();
        for (const cookie of previous) response.cookies.set(cookie);
        for (const { name, value, options } of cookies)
          response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(cacheHeaders))
          response.headers.set(name, value);
      },
    });
    // A failed refresh leaves the page/API to return its own fail-closed status.
    await client.auth.getClaims().catch(() => undefined);
  }
  return response;
}

export const config = {
  matcher: [
    "/en/:path*",
    "/ar/:path*",
    "/tr/:path*",
    "/api/owner/:path*",
    "/api/shared-media",
    "/owner-preview/:path*",
  ],
};
