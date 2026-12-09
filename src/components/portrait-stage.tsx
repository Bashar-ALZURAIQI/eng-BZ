import Image from "next/image";
import type { CSSProperties } from "react";
import { defaultMotion, type MotionPreset } from "../lib/motion";
import {
  defaultPortraitPresentation,
  isPortraitVisible,
  type PortraitPage,
  type PortraitPlacement,
  type PortraitPresentation,
  type PublicPortrait,
} from "../lib/portrait";
import { BrandLogo } from "./brand-logo";
import { PortraitScenery } from "./motion/portrait-scenery";

function placementTokens(prefix: string, placement: PortraitPlacement) {
  return {
    [`--${prefix}-focus`]: `${placement.focalPoint.x}% ${placement.focalPoint.y}%`,
    [`--${prefix}-offset`]: `${placement.offset.x}% ${placement.offset.y}%`,
    [`--${prefix}-scale`]: placement.scale,
    [`--${prefix}-opacity`]: placement.opacity,
    [`--${prefix}-glow`]: `${placement.glow * 100}%`,
  };
}

export function PortraitStage({
  portrait = { kind: "placeholder" },
  presentation = defaultPortraitPresentation,
  page = "home",
  motion = defaultMotion.presets[
    page === "home" || page === "about" ? page : "quiet"
  ],
  enabled = defaultMotion.enabled,
  simulateMobile = false,
  monogram,
}: {
  portrait?: PublicPortrait;
  presentation?: PortraitPresentation;
  page?: PortraitPage;
  motion?: MotionPreset;
  enabled?: boolean;
  simulateMobile?: boolean;
  monogram?: string;
}) {
  if (!isPortraitVisible(presentation, page)) return null;
  const { effects } = presentation;
  const placeholder = portrait.kind === "placeholder";
  const style = {
    ...placementTokens("desktop", presentation.desktop),
    ...placementTokens("mobile", presentation.mobile),
  } as CSSProperties;

  return (
    <div
      className="portrait"
      aria-hidden={placeholder ? true : undefined}
      style={style}
    >
      <PortraitScenery
        effects={effects}
        preset={motion}
        enabled={enabled}
        simulateMobile={simulateMobile}
      >
        <div className="portrait-grid" aria-hidden="true" />
        <svg
          className="portrait-geometry"
          aria-hidden="true"
          viewBox="0 0 520 520"
          fill="none"
        >
          <path
            d="M260 36v448M36 260h448M103 417l314-314M103 103l314 314"
            className="portrait-axis"
          />
          <path d="M53 113V53h60m294 0h60v60m0 294v60h-60m-294 0H53v-60" />
          {effects.rings && motion.layers.portraitRings && (
            <g className="portrait-instrument-rings">
              <circle cx="260" cy="260" r="188" />
              <circle cx="260" cy="260" r="154" strokeDasharray="2 8" />
              <circle cx="260" cy="260" r="116" className="portrait-axis" />
              <path
                d="M260 72a188 188 0 0 1 188 188M260 448A188 188 0 0 1 72 260"
                className="portrait-arc"
              />
              <circle cx="393" cy="127" r="5" className="portrait-node" />
              <circle cx="127" cy="393" r="4" className="portrait-node" />
            </g>
          )}
          <path
            d="M224 198h72l36 62-36 62h-72l-36-62z"
            className="portrait-frame"
          />
          <path d="M86 141h-9m9 10h-9m9 10h-9m366 198h-9m9 10h-9m9 10h-9" />
        </svg>
        {effects.binary && motion.layers.binary && (
          <span className="portrait-binary" dir="ltr" aria-hidden="true">
            0100 · 0101 · 0100
          </span>
        )}
        <span className="portrait-code" dir="ltr" aria-hidden="true">
          x ∈ ℝ²
        </span>
      </PortraitScenery>
      <div
        className={`portrait-foreground${placeholder ? " portrait-foreground--mark" : ""}`}
      >
        {placeholder ? (
          <BrandLogo
            variant="monogram"
            assets={monogram ? { monogram } : undefined}
            priority
          />
        ) : (
          <Image
            src={portrait.src}
            alt={portrait.alt}
            width={portrait.width}
            height={portrait.height}
            unoptimized
          />
        )}
      </div>
      <div className="portrait-blend" aria-hidden="true" />
    </div>
  );
}
