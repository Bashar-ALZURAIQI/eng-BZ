"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { type MotionPage, type MotionPreset } from "../../lib/motion";
import { useMotionLevel } from "./motion-preference";
import {
  useScenePointer,
  useSceneVisible,
  useStaticViewport,
} from "./use-scene";

const circuitPaths = {
  home: [
    "M16 96H210l65 65h156l69-69h215",
    "M128 320h177l66-66h157l44-44h154",
    "M241 384v-47l47-47h144",
  ],
  projects: [
    "M0 124h130l49-49h190l55 55h296",
    "M175 281h174l57-57h135l75-75h105",
  ],
  journey: ["M620 36v82l-45 45v89l45 45v69", "M575 163h-89l-38-38h-75"],
  contact: ["M263 208h124l45-45h94l50-50h133", "M432 163v122l48 48h119"],
} satisfies Partial<Record<MotionPage, string[]>>;
const network = [
  [364, 127],
  [492, 74],
  [535, 177],
  [650, 103],
  [689, 222],
  [588, 285],
  [449, 253],
  [523, 343],
];
const connectionPaths =
  "M364 127l128-53 43 103 115-74 39 119-101 63-139-32-85-126m128-53 158 29m-115 74 154 45m-154-45 53 108-65 58-74-90 86-76m-12 166 166-121";
const binary = ["0100 · 1010 · 0011", "0xB2", "1011 · 0110 · 0101"];

export function EngineeringScene({
  page,
  preset,
  enabled,
  local = false,
  simulateMobile = false,
  simulateReduced = false,
}: {
  page: MotionPage;
  preset: MotionPreset;
  enabled: boolean;
  local?: boolean;
  simulateMobile?: boolean;
  simulateReduced?: boolean;
}) {
  const scene = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const level = useMotionLevel();
  const visible = useSceneVisible(scene);
  const smallViewport = useStaticViewport() || simulateMobile;
  const { layers } = preset;
  const mobileStatic = preset.mobile === "static";
  const effectiveLevel = enabled
    ? level === "full" && (simulateReduced || (smallViewport && mobileStatic))
      ? "reduced"
      : level
    : "off";
  const active = visible && effectiveLevel === "full" && preset.intensity > 0;
  const particles = active && layers.particles && preset.density > 0;
  useScenePointer(scene, active && layers.pointer && !smallViewport);

  useEffect(() => {
    if (!particles || !canvas.current) return;
    const element = canvas.current;
    let disposed = false;
    let stop: (() => void) | undefined;
    const prepare = () => {
      void import("./particles")
        .then(({ mountParticles }) => {
          if (!disposed) stop = mountParticles(element, preset, simulateMobile);
        })
        .catch(() => {
          /* The SVG layer remains available if this chunk fails. */
        });
    };
    // Defer decorative work through the first render and input window.
    const timer = window.setTimeout(prepare, 450);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      stop?.();
    };
  }, [particles, preset, simulateMobile]);

  const lines =
    circuitPaths[page as keyof typeof circuitPaths] ?? circuitPaths.home;
  const style = {
    "--scene-intensity": preset.intensity,
    "--scene-speed": preset.speed,
    "--motif-spacing": `${20 + 22 * (1 - preset.density)}px`,
  } as CSSProperties;

  return (
    <div
      ref={scene}
      className={`motion-scene${local ? " motion-scene--local" : ""}`}
      data-preset={page}
      data-accent={preset.accent}
      data-running={active}
      data-level={effectiveLevel}
      data-mobile={mobileStatic ? "static" : "limited"}
      data-fallback={preset.fallback}
      aria-hidden="true"
      style={style}
    >
      {layers.ambient ? (
        <div className="motion-ambient">
          <div />
        </div>
      ) : null}
      {layers.grid ||
      (effectiveLevel !== "full" && preset.fallback === "grid") ? (
        <div className="motion-grid" />
      ) : null}
      {layers.circuits || layers.rings || layers.neural ? (
        <svg
          className="motion-linework"
          viewBox="0 0 720 410"
          preserveAspectRatio="xMaxYMin meet"
          fill="none"
        >
          {layers.circuits
            ? lines.map((line, index) => (
                <g key={line}>
                  <path d={line} className="motion-trace" />
                  {layers.pulses ? (
                    <path
                      d={line}
                      pathLength="100"
                      className="motion-pulse"
                      style={
                        { "--pulse-delay": `${index * -2.3}s` } as CSSProperties
                      }
                    />
                  ) : null}
                </g>
              ))
            : null}
          {layers.neural ? (
            <g className="motion-neural">
              <path d={connectionPaths} />
              {network.map(([x, y]) => (
                <circle cx={x} cy={y} r="3.1" key={x} />
              ))}
            </g>
          ) : null}
          {layers.rings ? (
            <g className="motion-rings">
              <circle cx="555" cy="183" r="150" />
              <circle cx="555" cy="183" r="124" strokeDasharray="2 7" />
              <circle cx="555" cy="183" r="89" />
              <path d="M555 51v264M424 183h262" />
              <path d="M482 109h145v145H482z" transform="rotate(45 555 183)" />
            </g>
          ) : null}
        </svg>
      ) : null}
      {layers.binary && preset.density > 0 ? (
        <div
          className="motion-binary"
          dir="ltr"
          data-dense={preset.density > 0.5}
        >
          {binary.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
      ) : null}
      {layers.code ? (
        <div className="motion-code" dir="ltr">
          <code>signal.map(normalize)</code>
          <code>Δt → sample</code>
        </div>
      ) : null}
      {particles ? <canvas ref={canvas} className="motion-particles" /> : null}
    </div>
  );
}
