import Image from "next/image";
import { site } from "../lib/site";

export function BrandLogo({
  href,
  variant = "wordmark",
  priority = false,
}: {
  href?: string;
  variant?: "wordmark" | "monogram";
  priority?: boolean;
}) {
  const compact = variant === "monogram";
  const mark = (
    <>
      <Image
        className={compact ? undefined : "brand-logo-dark"}
        src={compact ? "/brand/monogram.svg" : "/brand/wordmark-dark.svg"}
        alt=""
        width={compact ? 48 : 152}
        height={compact ? 48 : 46}
        priority={priority}
        unoptimized
      />
      {!compact && (
        <Image
          className="brand-logo-light"
          src="/brand/wordmark-light.svg"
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
