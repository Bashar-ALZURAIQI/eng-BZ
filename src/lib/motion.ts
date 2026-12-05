export const motionPreferences = ["system", "reduced", "full", "off"] as const;
export type MotionPreference = (typeof motionPreferences)[number];
export type MotionLevel = "reduced" | "full" | "off";
export const motionStorageKey = "eng-bz-motion";
export const motionEvent = "eng-bz-motion-change";
export const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

export function isMotionPreference(value: unknown): value is MotionPreference {
  return motionPreferences.some((entry) => entry === value);
}

export function resolveMotion(
  preference: MotionPreference,
  systemReduced: boolean,
): MotionLevel {
  if (preference === "off") return "off";
  return systemReduced || preference === "reduced" ? "reduced" : "full";
}

export const motionBootstrap = `try{const motion=localStorage.getItem(${JSON.stringify(motionStorageKey)});if(${JSON.stringify(motionPreferences)}.includes(motion))document.documentElement.dataset.motion=motion}catch{}`;

export const motionPages = [
  "home",
  "about",
  "projects",
  "research",
  "credentials",
  "journey",
  "contact",
  "quiet",
] as const;
export type MotionPage = (typeof motionPages)[number];
export const motionLayers = [
  "ambient",
  "grid",
  "circuits",
  "pulses",
  "binary",
  "code",
  "particles",
  "neural",
  "rings",
  "pointer",
  "parallax",
  "portraitRings",
  "portraitGlow",
  "cards",
  "transitions",
  "reveals",
  "intro",
] as const;
type MotionLayer = (typeof motionLayers)[number];

export type MotionPreset = Readonly<{
  layers: Readonly<Record<MotionLayer, boolean>>;
  speed: number;
  intensity: number;
  density: number;
  accent: "cyan" | "gold" | "neutral";
  mobile: "limited" | "static";
  fallback: "grid" | "geometry" | "none";
}>;

export type MotionConfig = Readonly<{
  enabled: boolean;
  presets: Readonly<Record<MotionPage, MotionPreset>>;
}>;

export type MotionVersion = Readonly<{
  revision: number;
  configuration: MotionConfig;
}>;

export type MotionStudioSettings = Readonly<{
  draft?: MotionVersion;
  published: MotionVersion;
}>;

export const motionRanges = {
  intensity: { min: 0, max: 1 },
  speed: { min: 0.35, max: 1.8 },
  density: { min: 0, max: 1 },
} as const;

function makePreset(
  active: readonly MotionLayer[],
  overrides: Partial<Omit<MotionPreset, "layers">> = {},
): MotionPreset {
  return {
    layers: Object.fromEntries(
      motionLayers.map((layer) => [layer, active.includes(layer)]),
    ) as MotionPreset["layers"],
    speed: 1,
    intensity: 0.48,
    density: 0.6,
    accent: "cyan",
    mobile: "limited",
    fallback: "geometry",
    ...overrides,
  };
}

export const defaultMotion: MotionConfig = {
  enabled: true,
  presets: {
    home: makePreset(
      [
        "ambient",
        "grid",
        "circuits",
        "pulses",
        "binary",
        "code",
        "particles",
        "rings",
        "pointer",
        "parallax",
        "portraitRings",
        "portraitGlow",
        "cards",
        "transitions",
        "reveals",
      ],
      { intensity: 0.68, density: 0.72 },
    ),
    about: makePreset(
      [
        "ambient",
        "grid",
        "rings",
        "portraitRings",
        "portraitGlow",
        "transitions",
        "reveals",
      ],
      { speed: 0.65, intensity: 0.32 },
    ),
    projects: makePreset(
      [
        "grid",
        "circuits",
        "pulses",
        "code",
        "pointer",
        "cards",
        "transitions",
        "reveals",
      ],
      { intensity: 0.46 },
    ),
    research: makePreset(
      [
        "ambient",
        "neural",
        "particles",
        "pointer",
        "cards",
        "transitions",
        "reveals",
      ],
      { speed: 0.76, density: 0.72 },
    ),
    credentials: makePreset(
      ["ambient", "rings", "cards", "transitions", "reveals"],
      { accent: "gold", speed: 0.55, intensity: 0.33 },
    ),
    journey: makePreset(["grid", "circuits", "transitions", "reveals"], {
      intensity: 0.32,
    }),
    contact: makePreset(["circuits", "pulses", "transitions"], {
      intensity: 0.35,
      speed: 0.66,
    }),
    quiet: makePreset(["grid", "transitions"], {
      accent: "neutral",
      intensity: 0.2,
      mobile: "static",
      fallback: "grid",
    }),
  },
};

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function bounded(value: unknown, fallback: number, low: number, high: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(high, Math.max(low, value))
    : fallback;
}

export function validateMotionPreset(
  input: unknown,
  fallback: MotionPreset,
): MotionPreset {
  const value = object(input);
  const layers = object(value.layers);
  return {
    layers: Object.fromEntries(
      motionLayers.map((layer) => [
        layer,
        typeof layers[layer] === "boolean"
          ? layers[layer]
          : fallback.layers[layer],
      ]),
    ) as MotionPreset["layers"],
    speed: bounded(
      value.speed,
      fallback.speed,
      motionRanges.speed.min,
      motionRanges.speed.max,
    ),
    intensity: bounded(
      value.intensity,
      fallback.intensity,
      motionRanges.intensity.min,
      motionRanges.intensity.max,
    ),
    density: bounded(
      value.density,
      fallback.density,
      motionRanges.density.min,
      motionRanges.density.max,
    ),
    accent:
      value.accent === "cyan" ||
      value.accent === "gold" ||
      value.accent === "neutral"
        ? value.accent
        : fallback.accent,
    mobile:
      value.mobile === "limited" || value.mobile === "static"
        ? value.mobile
        : fallback.mobile,
    fallback:
      value.fallback === "grid" ||
      value.fallback === "geometry" ||
      value.fallback === "none"
        ? value.fallback
        : fallback.fallback,
  };
}

export function validateMotionConfig(input: unknown): MotionConfig {
  const value = object(input);
  const presets = object(value.presets);
  return {
    enabled:
      typeof value.enabled === "boolean"
        ? value.enabled
        : defaultMotion.enabled,
    presets: Object.fromEntries(
      motionPages.map((page) => [
        page,
        validateMotionPreset(presets[page], defaultMotion.presets[page]),
      ]),
    ) as MotionConfig["presets"],
  };
}

export function motionPage(pathname: string): MotionPage {
  const [, group, nested] = pathname.split("/").filter(Boolean);
  if (!group) return "home";
  if (nested) return "quiet";
  return motionPages.find((page) => page === group) ?? "quiet";
}

export function renderBudget(
  preset: MotionPreset,
  device: {
    width: number;
    pixelRatio: number;
    cores: number;
    coarse: boolean;
    saveData: boolean;
    memory?: number;
  },
) {
  const mobile = device.width < 768 || device.coarse;
  const constrained =
    device.cores <= 4 || (device.memory !== undefined && device.memory <= 4);
  const capacity = mobile || constrained ? 12 : 26;
  const particles =
    device.saveData || (mobile && preset.mobile === "static")
      ? 0
      : Math.round(capacity * preset.density);
  return {
    particles,
    fps: mobile || constrained ? 30 : 60,
    dpr: Math.min(
      mobile || constrained ? 1 : 1.5,
      Math.max(1, device.pixelRatio),
    ),
    interact: !mobile && !device.saveData,
  };
}
