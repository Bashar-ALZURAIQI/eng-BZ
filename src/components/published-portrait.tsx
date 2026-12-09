import Image from "next/image";
import type { CSSProperties } from "react";
import type { PortraitConfig } from "../lib/design/appearance";
import type { Locale } from "../lib/locales";
import type { MotionPreset } from "../lib/motion";

export function PublishedPortrait({
  config,
  locale,
  ownerPreview = false,
  motion,
}: {
  config: PortraitConfig;
  locale: Locale;
  ownerPreview?: boolean;
  motion: MotionPreset;
}) {
  if (config.appearance !== "derivative" || !config.mediaId || !config.altText)
    return null;
  const style = Object.fromEntries(
    (["desktop", "mobile"] as const).flatMap((size) => {
      const layout = config[size];
      return [
        [
          `--portrait-${size}-focus`,
          `${layout.focalPoint.x}% ${layout.focalPoint.y}%`,
        ],
        [
          `--portrait-${size}-position`,
          `translate(${layout.offset.x}%,${layout.offset.y}%) scale(${layout.scale})`,
        ],
        [`--portrait-${size}-opacity`, layout.opacity],
        [`--portrait-${size}-glow`, `${layout.glow * 28}px`],
      ];
    }),
  );
  const { x, y, width, height } = config.crop;
  const rings = config.effects.rings && motion.layers.portraitRings;
  const particles = config.effects.particles && motion.layers.particles;
  const binary = config.effects.binary && motion.layers.binary;
  const parallax = config.effects.parallax && motion.layers.parallax;
  return (
    <div
      className="published-portrait"
      data-portrait-background={config.backgroundTreatment}
      data-portrait-background-removed={config.backgroundRemoved}
      data-portrait-entrance={config.effects.entrance}
      data-portrait-rings={rings}
      data-portrait-binary={binary}
      data-portrait-particles={particles}
      data-portrait-parallax={parallax}
      style={
        {
          ...style,
          "--portrait-clip": `inset(${y}% ${100 - x - width}% ${100 - y - height}% ${x}%)`,
        } as CSSProperties
      }
    >
      <Image
        src={`/api/${ownerPreview ? "owner/assets" : "media"}/${config.mediaId}`}
        alt={config.altText[locale]}
        width={900}
        height={900}
        unoptimized
      />
      {rings ? (
        <span className="published-portrait-rings" aria-hidden="true" />
      ) : null}
      {particles ? (
        <span className="published-portrait-particles" aria-hidden="true" />
      ) : null}
      {binary ? (
        <span
          className="published-portrait-binary"
          aria-hidden="true"
          dir="ltr"
        >
          0100 · 0101 · 0110
        </span>
      ) : null}
    </div>
  );
}
