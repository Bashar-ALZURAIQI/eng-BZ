"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import type { MotionPreset } from "../../lib/motion";
import type { PortraitPresentation } from "../../lib/portrait";
import { useMotionLevel } from "./motion-preference";
import {
  useScenePointer,
  useSceneVisible,
  useStaticViewport,
} from "./use-scene";

export function PortraitScenery({
  children,
  effects,
  preset,
  enabled,
  simulateMobile,
}: {
  children: ReactNode;
  effects: PortraitPresentation["effects"];
  preset: MotionPreset;
  enabled: boolean;
  simulateMobile: boolean;
}) {
  const scenery = useRef<HTMLDivElement>(null);
  const visible = useSceneVisible(scenery);
  const motion = useMotionLevel();
  const mobile = useStaticViewport() || simulateMobile;
  const running =
    enabled &&
    motion === "full" &&
    visible &&
    !(mobile && preset.mobile === "static") &&
    preset.intensity > 0;
  useScenePointer(scenery, running && !mobile && preset.layers.pointer);
  const dots = [
    [100, 195],
    [410, 359],
    [171, 76],
    [449, 188],
    [85, 311],
    [335, 462],
  ];

  return (
    <div
      ref={scenery}
      className="portrait-scenery"
      aria-hidden="true"
      data-running={running}
      data-parallax={effects.parallax && preset.layers.parallax}
      data-entrance={effects.entrance}
      data-mobile={mobile}
      style={
        {
          "--portrait-motion-intensity": preset.intensity,
          "--portrait-motion-speed": preset.speed,
        } as CSSProperties
      }
    >
      {preset.layers.portraitGlow ? <div className="portrait-halo" /> : null}
      <div className="portrait-backplane">
        {children}
        {effects.particles && preset.layers.particles && preset.density > 0 ? (
          <svg
            className="portrait-sparks"
            viewBox="0 0 520 520"
            fill="currentColor"
          >
            {dots
              .slice(0, Math.ceil((mobile ? 3 : dots.length) * preset.density))
              .map(([x, y]) => (
                <circle key={x} cx={x} cy={y} r="2.25" />
              ))}
          </svg>
        ) : null}
      </div>
    </div>
  );
}
