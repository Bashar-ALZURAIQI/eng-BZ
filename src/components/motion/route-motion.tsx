"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { defaultMotion, motionPage, type MotionConfig } from "../../lib/motion";
import type { Locale } from "../../lib/locales";
import type { Messages } from "../../lib/messages";
import { localeHref } from "../../lib/site";
import { EngineeringScene } from "./engineering-scene";
import { useMotionLevel } from "./motion-preference";

export function RouteMotion({
  children,
  configuration = defaultMotion,
  locale,
  copy,
  showBreadcrumbs = false,
  readingRail = true,
  pageOverride,
  pathnameOverride,
}: {
  children: ReactNode;
  configuration?: MotionConfig;
  locale: Locale;
  copy: Messages;
  showBreadcrumbs?: boolean;
  readingRail?: boolean;
  pageOverride?: keyof MotionConfig["presets"];
  pathnameOverride?: string;
}) {
  const currentPathname = usePathname();
  const pathname = pathnameOverride ?? currentPathname ?? "/";
  const page = pageOverride ?? motionPage(pathname);
  const preset = configuration.presets[page];
  const full = useMotionLevel() === "full";
  const body = useRef<HTMLDivElement>(null);
  const enabled = configuration.enabled;
  const reveal = enabled && full && preset.layers.reveals;

  useEffect(() => {
    const contents = body.current;
    if (!reveal || !contents || !("IntersectionObserver" in window)) return;
    const targets = [
      ...contents.querySelectorAll<HTMLElement>(
        ".home-section, .page-section, .journey-timeline > li",
      ),
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        if (document.hidden) return;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.motionRevealed = "true";
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15 },
    );
    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      targets.forEach((target) => {
        delete target.dataset.motionRevealed;
      });
    };
  }, [pathname, reveal]);

  const isShowcase = /\/design(?:-|$)/.test(pathname);
  const segment = pathname.split("/")[2];
  const group =
    segment && segment in copy.groups
      ? (segment as keyof Messages["groups"])
      : undefined;
  const showCrumb = showBreadcrumbs && group && group !== "home" && !isShowcase;

  return (
    <div
      className="motion-frame"
      data-motion-route={page}
      data-reading-rail={readingRail}
      data-motion-cards={enabled && preset.layers.cards}
      data-motion-enabled={enabled && full}
    >
      {isShowcase || page === "home" ? null : (
        <EngineeringScene
          key={pathname}
          page={page}
          preset={preset}
          enabled={enabled}
        />
      )}
      {enabled && full && preset.layers.transitions && !isShowcase ? (
        <div
          key={`entry-${pathname}`}
          className="motion-route-entry"
          aria-hidden="true"
        />
      ) : null}
      <div ref={body} className="motion-page-content">
        {showCrumb ? (
          <nav className="public-breadcrumbs" aria-label={copy.breadcrumbs}>
            <ol>
              <li>
                <a href={localeHref(locale, "")}>{copy.groups.home}</a>
              </li>
              <li
                aria-current={
                  pathname.split("/").filter(Boolean).length === 2
                    ? "page"
                    : undefined
                }
              >
                {pathname.split("/").filter(Boolean).length === 2 ? (
                  copy.groups[group]
                ) : (
                  <a href={localeHref(locale, `/${group}`)}>
                    {copy.groups[group]}
                  </a>
                )}
              </li>
            </ol>
          </nav>
        ) : null}
        {children}
      </div>
    </div>
  );
}
