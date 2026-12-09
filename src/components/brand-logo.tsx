import Image from "next/image";
import { site } from "../lib/site";
import { isBrandImage } from "../lib/design/brand-assets";

export function BrandLogo({
  href,
  variant = "wordmark",
  priority = false,
  assets,
}: {
  href?: string;
  variant?: "wordmark" | "monogram";
  priority?: boolean;
  assets?: Partial<{
    wordmarkDark: string;
    wordmarkLight: string;
    monogram: string;
  }>;
}) {
  const compact = variant === "monogram";
  const image = (value: string | undefined, fallback: string) =>
    value && isBrandImage(value) ? value : fallback;
  const mark = (
    <>
      <Image
        className={compact ? undefined : "brand-logo-dark"}
        src={
          compact
            ? image(assets?.monogram, "/brand/monogram.svg")
            : image(assets?.wordmarkDark, "/brand/wordmark-dark.svg")
        }
        alt=""
        width={compact ? 48 : 152}
        height={compact ? 48 : 46}
        priority={priority}
        unoptimized
      />
      {!compact && (
        <Image
          className="brand-logo-light"
          src={image(assets?.wordmarkLight, "/brand/wordmark-light.svg")}
          alt=""
          width={152}
          height={46}
          priority={priority}
          unoptimized
        />
      )}
    </>
  );
  return href ? (
    <a className="brand-logo" aria-label={site.brand} dir="ltr" href={href}>
      {mark}
    </a>
  ) : (
    <span className="brand-logo" role="img" aria-label={site.brand} dir="ltr">
      {mark}
    </span>
  );
}
