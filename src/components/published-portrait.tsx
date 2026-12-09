import Image from "next/image";
import type { CSSProperties } from "react";
import type { PortraitConfig } from "../lib/design/appearance";
import type { Locale } from "../lib/locales";

export function PublishedPortrait({
  config,
  locale,
}: {
  config: PortraitConfig;
  locale: Locale;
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
  return (
    <div
      className="published-portrait"
      data-portrait-background={config.backgroundTreatment}
      data-portrait-entrance={config.effects.entrance}
      style={
        {
          ...style,
          "--portrait-clip": `inset(${y}% ${100 - x - width}% ${100 - y - height}% ${x}%)`,
        } as CSSProperties
      }
    >
      <Image
        src={`/api/media/${config.mediaId}`}
        alt={config.altText[locale]}
        width={900}
        height={900}
        unoptimized
      />
    </div>
  );
}
