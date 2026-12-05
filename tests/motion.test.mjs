import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import {
  defaultMotion,
  motionBootstrap,
  motionPage,
  motionPreferences,
  motionStorageKey,
  renderBudget,
  resolveMotion,
  validateMotionConfig,
} from "../src/lib/motion.ts";
import { motionCopy } from "../src/lib/motion-copy.ts";

test("motion preferences persist only valid values and honor system reduction", () => {
  for (const value of [...motionPreferences, "invalid", null]) {
    const dataset = { motion: "system" };
    runInNewContext(motionBootstrap, {
      document: { documentElement: { dataset } },
      localStorage: {
        getItem(key) {
          assert.equal(key, motionStorageKey);
          return value;
        },
      },
    });
    assert.equal(
      dataset.motion,
      motionPreferences.includes(value) ? value : "system",
    );
  }
  assert.equal(resolveMotion("full", true), "reduced");
  assert.equal(resolveMotion("system", true), "reduced");
  assert.equal(resolveMotion("system", false), "full");
  assert.equal(resolveMotion("off", true), "off");
  for (const copy of Object.values(motionCopy))
    assert.deepEqual(Object.keys(copy.options), motionPreferences);
});

test("studio presets clamp numeric inputs and use only known options", () => {
  const config = validateMotionConfig({
    enabled: false,
    presets: {
      home: {
        speed: Infinity,
        intensity: 4,
        density: -4,
        accent: "custom",
        layers: { pulses: false, pointer: "on", arbitrary: true },
      },
    },
  });
  assert.equal(config.enabled, false);
  assert.equal(config.presets.home.speed, defaultMotion.presets.home.speed);
  assert.equal(config.presets.home.intensity, 1);
  assert.equal(config.presets.home.density, 0);
  assert.equal(config.presets.home.accent, "cyan");
  assert.equal(config.presets.home.layers.pulses, false);
  assert.equal(config.presets.home.layers.pointer, true);
  assert.equal(Object.hasOwn(config.presets.home.layers, "arbitrary"), false);
  assert.equal(motionPage("/ar/research"), "research");
  assert.equal(motionPage("/tr/projects/example-case-study"), "quiet");
});

test("Canvas budget has fixed bounds and respects constrained device policies", () => {
  const desktop = {
    width: 1440,
    pixelRatio: 3,
    cores: 8,
    coarse: false,
    saveData: false,
  };
  const preset = { ...defaultMotion.presets.home, density: 1 };
  assert.deepEqual(renderBudget(preset, desktop), {
    particles: 26,
    fps: 60,
    dpr: 1.5,
    interact: true,
  });
  assert.deepEqual(
    renderBudget(preset, { ...desktop, width: 390, coarse: true }),
    { particles: 12, fps: 30, dpr: 1, interact: false },
  );
  assert.equal(
    renderBudget({ ...preset, mobile: "static" }, { ...desktop, coarse: true })
      .particles,
    0,
  );
  assert.equal(renderBudget(preset, { ...desktop, cores: 2 }).particles, 12);
  assert.equal(
    renderBudget(preset, { ...desktop, saveData: true }).particles,
    0,
  );
});
