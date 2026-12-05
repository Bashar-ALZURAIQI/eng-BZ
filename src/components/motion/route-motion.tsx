"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { defaultMotion, motionPage, type MotionConfig } from "../../lib/motion";
import { EngineeringScene } from "./engineering-scene";
import { useMotionLevel } from "./motion-preference";

export function RouteMotion({
  children,
  configuration = defaultMotion,
}: {
  children: ReactNode;
  configuration?: MotionConfig;
}) {
  const pathname = usePathname() ?? "/";
  const page = motionPage(pathname);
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

  return (
    <div
      className="motion-frame"
      data-motion-route={page}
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
        {children}
      </div>
    </div>
  );
}
