import { defaultMotion, type MotionConfig } from "../motion.ts";
import {
  appearanceMotionEffects,
  defaultAppearanceConfig,
  type AppearanceConfig,
} from "./appearance.ts";

export function appearanceMotion(
  config?: AppearanceConfig | null,
): MotionConfig {
  if (!config) return defaultMotion;
  const { motion } = config;
  const baseline = defaultAppearanceConfig.motion;
  const effect = (
    key: (typeof appearanceMotionEffects)[number],
    fallback: boolean,
  ) => {
    if (motion.effects.includes(`+${key}`)) return true;
    if (motion.effects.includes(`!${key}`)) return false;
    const current = motion.effects.includes(key);
    return current === baseline.effects.includes(key) ? fallback : current;
  };
  const presets = Object.fromEntries(
    Object.entries(defaultMotion.presets).map(([page, preset]) => {
      const scene = preset.layers;
      const particles =
        motion.particles.enabled === baseline.particles.enabled
          ? effect("particles", scene.particles)
          : motion.particles.enabled;
      return [
        page,
        {
          ...preset,
          speed: preset.speed / motion.animationDuration,
          intensity:
            motion.intensity === baseline.intensity
              ? preset.intensity
              : motion.intensity === "medium"
                ? 0.62
                : 0.82,
          density:
            motion.particles.maxCount === baseline.particles.maxCount
              ? preset.density
              : motion.particles.maxCount / 32,
          layers: {
            ...scene,
            ambient:
              motion.ambientIllumination === 0
                ? false
                : effect("stage", scene.ambient),
            grid: motion.backgroundGeometry && effect("grid", scene.grid),
            circuits: effect("circuits", scene.circuits),
            pulses: effect("pulses", scene.pulses),
            binary: effect("binary", scene.binary),
            code: effect("code", scene.code),
            particles,
            rings: motion.engineeringRings && scene.rings,
            portraitRings: motion.engineeringRings && scene.portraitRings,
            pointer: effect("flow", scene.pointer),
            parallax: effect("depth", scene.parallax),
            reveals: effect("reveal", scene.reveals),
          },
        },
      ];
    }),
  ) as MotionConfig["presets"];
  return { enabled: motion.preference !== "off", presets };
}
