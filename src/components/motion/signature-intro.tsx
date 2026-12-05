"use client";

import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "../brand-logo";
import { useMotionLevel } from "./motion-preference";

export function SignatureIntro({
  skip,
  focusTarget,
}: {
  skip: string;
  focusTarget: string;
}) {
  const [finished, setFinished] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const playing = useMotionLevel() === "full" && !finished;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (document.activeElement === button.current) {
        document.getElementById(focusTarget)?.focus({ preventScroll: true });
      }
      setFinished(true);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [playing, focusTarget]);
  if (!playing) return null;

  return (
    <div className="signature-intro">
      <div className="signature-intro-mark" aria-hidden="true">
        <BrandLogo variant="monogram" />
      </div>
      <button
        ref={button}
        type="button"
        onClick={() => {
          document.getElementById(focusTarget)?.focus({ preventScroll: true });
          setFinished(true);
        }}
      >
        {skip}
      </button>
    </div>
  );
}
