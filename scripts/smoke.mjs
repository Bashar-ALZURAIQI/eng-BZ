import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { setTimeout } from "node:timers/promises";

const host = "127.0.0.1";
const mode = process.argv.includes("--dev") ? "dev" : "start";
const reuse = mode === "dev" && process.argv.includes("--reuse");
let port = 3000;
let server;
if (!reuse) {
  const listener = createServer().listen(0, host);
  await once(listener, "listening");
  ({ port } = listener.address());
  await new Promise((resolve, reject) =>
    listener.close((error) => (error ? reject(error) : resolve())),
  );
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      mode,
      "--hostname",
      host,
      "--port",
      String(port),
    ],
    {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );
}
const base = `http://${host}:${port}`;
const stopped = server ? once(server, "close") : undefined;
let serverLog = "";
for (const stream of server ? [server.stdout, server.stderr] : []) {
  stream.on("data", (data) => {
    serverLog = (serverLog + data).slice(-12000);
  });
}

try {
  let page;
  const deadline = Date.now() + 45_000;
  while (
    !page &&
    (!server || server.exitCode === null) &&
    Date.now() < deadline
  ) {
    page = await fetch(base, {
      redirect: "manual",
      signal: AbortSignal.timeout(2500),
    }).catch(() => undefined);
    if (!page) await setTimeout(250);
  }
  assert.equal(page?.status, 307);
  assert.equal(page.headers.get("location"), "/en");

  for (const [language, direction] of [
    ["en", "ltr"],
    ["ar", "rtl"],
    ["tr", "ltr"],
  ]) {
    const response = await fetch(`${base}/${language}`, {
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 200, language);
    const html = await response.text();
    assert.match(
      html,
      new RegExp(`<html lang="${language}" dir="${direction}"`),
    );
    assert.match(html, /<h1\b/);
    for (const id of ["home", "about", "contact"]) {
      assert.match(html, new RegExp(`id="${id}"`));
    }
    for (const route of [
      "",
      "/about",
      "/projects",
      "/research",
      "/credentials",
      "/journey",
      "/contact",
    ]) {
      assert.match(html, new RegExp(`href="/${language}${route}"`));
    }
    assert.match(html, /aria-current="page"/);
    assert.match(html, /class="portrait" aria-hidden="true"/);
    assert.doesNotMatch(
      html,
      new RegExp(
        `href="/${language}/design(?:-motion|-layout|-content|-review)?"`,
      ),
    );
    assert.match(html, /name="robots" content="noindex, nofollow"/);
    assert.match(html, /hrefLang="x-default"|hreflang="x-default"/i);
    assert.match(html, /type="application\/ld\+json"/);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.equal(
      response.headers.get("referrer-policy"),
      "strict-origin-when-cross-origin",
    );
    assert.match(html, new RegExp(`href="/${language}/projects"`));
    assert.match(html, new RegExp(`href="/${language}/contact"`));
    if (language === "en") {
      const stylesheet = html
        .match(/<link\b(?=[^>]*\brel="stylesheet")[^>]*>/)?.[0]
        .match(/\bhref="([^"]+)"/)?.[1];
      assert.ok(stylesheet, "The preview should load its stylesheet");
      const css = await fetch(base + stylesheet, {
        signal: AbortSignal.timeout(10000),
      });
      assert.equal(css.status, 200);
      assert.match(await css.text(), /--color-eng-cyan:\s*#00d9ff/i);
    }
  }

  const routes = [
    "",
    "/about",
    "/projects",
    "/research",
    "/credentials",
    "/journey",
    "/contact",
  ];
  for (const language of ["en", "ar", "tr"]) {
    for (const route of routes) {
      const response = await fetch(`${base}/${language}${route}`, {
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(response.status, 200, `/${language}${route}`);
      const html = await response.text();
      assert.match(html, /<h1\b/, `/${language}${route} heading`);
      assert.match(html, /id="main"/, `/${language}${route} main landmark`);
      assert.match(html, /class="skip-link"/, `/${language}${route} skip link`);
      assert.match(
        html,
        /class="[^"]*site-footer/,
        `/${language}${route} footer`,
      );
    }
  }

  for (const language of ["en", "ar", "tr"]) {
    const slug = "example-case-study";
    const response = await fetch(`${base}/${language}/projects/${slug}`, {
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(
      response.status,
      mode === "dev" ? 200 : 404,
      `/${language}/projects/${slug}`,
    );
    const html = await response.text();
    if (mode !== "dev") {
      assert.doesNotMatch(
        html,
        /Signal sandbox|مختبر الإشارات|Sinyal deneme alanı/,
      );
      continue;
    }
    assert.match(html, /class="[^"]*\bcase-study\b/);
    assert.match(html, /class="rich-content"/);
    assert.match(html, new RegExp(`href="/${language}/projects"`));
    const otherLanguage = language === "en" ? "ar" : "en";
    assert.match(
      html,
      new RegExp(`href="/${otherLanguage}/projects/${slug}"`),
      "Locale switching should preserve the nested route",
    );
  }
  const showcase = await fetch(`${base}/en/design`, {
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(showcase.status, mode === "dev" ? 200 : 404, "showcase");
  for (const language of ["en", "ar", "tr"]) {
    const path = `/${language}/design-motion`;
    const preview = await fetch(base + path, {
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(preview.status, mode === "dev" ? 200 : 404, path);
    if (mode === "dev") {
      const html = await preview.text();
      assert.match(html, /data-motion-showcase/);
      assert.match(html, /name="robots" content="noindex, nofollow"/);
    }
  }
  for (const language of ["en", "ar", "tr"]) {
    for (const route of ["design-content", "design-review", "design-layout"]) {
      const path = `/${language}/${route}`;
      const preview = await fetch(base + path, {
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(preview.status, mode === "dev" ? 200 : 404, path);
      const html = await preview.text();
      if (mode === "dev") {
        assert.match(html, /name="robots" content="noindex, nofollow"/);
        if (route === "design-review")
          assert.match(html, /data-review-view="concepts"/);
        if (route === "design-layout")
          assert.match(html, /data-density-preview="home"/);
      } else {
        assert.doesNotMatch(
          html,
          /data-review-view|data-density-preview|example-case-study|Signal sandbox|مختبر الإشارات|Sinyal deneme alanı/,
        );
      }
    }
  }
  if (mode === "dev") {
    const html = await showcase.text();
    assert.match(html, /data-design-showcase/);
    assert.match(html, /ui-button--primary/);
    assert.match(html, /data-demo-theme="light"/);
    for (const path of ["/ar/design", "/tr/design"]) {
      assert.equal(
        (await fetch(base + path, { signal: AbortSignal.timeout(15000) }))
          .status,
        404,
      );
    }
  }
  for (const path of [
    "/fr",
    "/en/projects/unknown-project",
    "/ar/projects/unknown-project",
  ]) {
    assert.equal(
      (await fetch(base + path, { signal: AbortSignal.timeout(15000) })).status,
      404,
    );
  }
  for (const [alias, target] of [
    ["/en/admin", "/en/owner/admin"],
    ["/ar/admin/content", "/ar/owner/admin/content"],
    ["/tr/admin", "/tr/owner/admin"],
  ]) {
    const response = await fetch(base + alias, {
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 307);
    assert.equal(response.headers.get("location"), target);
  }
  const adminAlias = await fetch(base + "/en/admin", {
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(adminAlias.status, 200);
  assert.match(adminAlias.headers.get("cache-control") ?? "", /no-store/);
  assert.match(adminAlias.headers.get("x-robots-tag") ?? "", /noindex/);
  const robots = await fetch(base + "/robots.txt", {
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(robots.status, 200);
  const robotsText = await robots.text();
  assert.match(robotsText, /Disallow:\s*\//i);

  const sitemap = await fetch(base + "/sitemap.xml", {
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(sitemap.status, 200);
  const sitemapXml = await sitemap.text();
  assert.match(sitemapXml, /<urlset/i);
  assert.doesNotMatch(sitemapXml, /\/admin|\/design/i);

  const favicon = await fetch(base + "/brand/favicon.svg");
  assert.equal(favicon.status, 200);
  assert.match(favicon.headers.get("content-type"), /image\/svg\+xml/);
  for (const [path, width, height] of [
    ["/brand-icons/180", 180, 180],
    ["/brand-icons/192", 192, 192],
    ["/brand-icons/512", 512, 512],
    ["/social-preview", 1200, 630],
  ]) {
    const response = await fetch(base + path, {
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type"), /image\/png/);
    const png = Buffer.from(await response.arrayBuffer());
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
  }
  console.log(`HTTP smoke passed in ${mode} mode at ${base}.`);
} catch (error) {
  console.error(serverLog);
  throw error;
} finally {
  server?.kill();
  await stopped;
}
