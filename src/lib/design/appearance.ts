import { z } from "zod";
import { locales, type Locale } from "../locales.ts";
import defaultAppearanceJson from "./default-appearance.json" with { type: "json" };

export const appearanceSchemaVersion = 1;

export const approvedArabicFonts = ["Cairo Variable", "Tajawal"] as const;
export const approvedLatinFonts = [
  "Space Grotesk Variable",
  "Plus Jakarta Sans Variable",
] as const;
export const approvedFontFamilies = [
  ...approvedArabicFonts,
  ...approvedLatinFonts,
] as const;

export const homeSectionKeys = [
  "identity",
  "about",
  "education",
  "projects",
  "expertise",
  "research",
  "credentials",
  "journey",
  "contact",
] as const;

export const appearancePages = [
  "home",
  "about",
  "projects",
  "research",
  "credentials",
  "journey",
  "contact",
] as const;

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const remValue = z.string().regex(/^(?:0|[0-9]{1,2}(?:\.[0-9]{1,3})?)rem$/);
const safeLetterSpacing = z.string().regex(/^(?:0|(?:-?0\.[0-9]{1,3})em)$/);
const responsiveSpace = z
  .string()
  .regex(
    /^(?:[0-9]{1,2}(?:\.[0-9]{1,3})?rem|clamp\([0-9]{1,2}(?:\.[0-9]{1,3})?rem, [0-9]{1,2}(?:\.[0-9]{1,3})?vw, [0-9]{1,2}(?:\.[0-9]{1,3})?rem\))$/,
  );
const pixelValue = z.string().regex(/^[0-9]{1,2}px$/);
const assetPath = z
  .string()
  .regex(/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+(?:\.[a-z0-9]+)?$/);
const hue = hexColor;

function paletteContrast(palette: AppearancePalette) {
  return [
    [palette.text, palette.page, 4.5],
    [palette.heading, palette.page, 4.5],
    [palette.text, palette.card, 4.5],
    [palette.muted, palette.page, 4.5],
    [palette.muted, palette.card, 4.5],
    [palette.link, palette.page, 4.5],
    [palette.actionText, palette.action, 4.5],
    [palette.accent, palette.page, 4.5],
    [palette.focus, palette.page, 3],
    [palette.border, palette.page, 3],
  ] as const;
}

export const paletteSchema = z.strictObject({
  page: hue,
  surface: hue,
  surfaceAlt: hue,
  card: hue,
  heading: hue,
  text: hue,
  muted: hue,
  border: hue,
  divider: hue,
  link: hue,
  focus: hue,
  primary: hue,
  secondary: hue,
  accent: hue,
  action: hue,
  actionText: hue,
  effectPrimary: hue,
  effectSecondary: hue,
});

const scriptFonts = <T extends readonly [string, ...string[]]>(fonts: T) =>
  z.strictObject({ heading: z.enum(fonts), body: z.enum(fonts) });

export const typographySchema = z.strictObject({
  ar: scriptFonts(approvedArabicFonts),
  en: scriptFonts(approvedLatinFonts),
  tr: scriptFonts(approvedLatinFonts),
  scale: z.strictObject({
    baseSize: remValue,
    headingSize: remValue,
    ratio: z.number().min(1.1).max(1.35),
    bodyLineHeight: z.number().min(1.4).max(2),
    headingLineHeight: z.number().min(1).max(1.5),
    headingWeight: z.union([z.literal(500), z.literal(600), z.literal(700)]),
    bodyWeight: z.union([z.literal(400), z.literal(500)]),
    letterSpacing: safeLetterSpacing,
  }),
});

export const layoutSchema = z.strictObject({
  contentWidth: remValue,
  readingWidth: remValue,
  gutter: responsiveSpace,
  sectionSpacing: responsiveSpace,
  sectionPadding: responsiveSpace,
  density: z.enum(["compact", "comfortable", "spacious"]),
  cardVariant: z.enum(["editorial", "compact", "technical"]),
  gridVariant: z.enum(["asymmetric", "balanced", "compact"]),
});

export const shapeSchema = z.strictObject({
  controlRadius: remValue,
  panelRadius: remValue,
  borderWidth: pixelValue,
  shadow: z.enum(["none", "panel", "glow"]),
});

export const homeSectionSchema = z.strictObject({
  key: z.enum(homeSectionKeys),
  visible: z.boolean(),
});

export const pageOverrideSchema = z.strictObject({
  page: z.enum(appearancePages),
  locale: z.union([
    z.enum(Object.keys(locales) as [Locale, ...Locale[]]),
    z.literal("all"),
  ]),
  theme: z.union([z.literal("light"), z.literal("dark"), z.literal("all")]),
  palette: paletteSchema.partial().optional(),
  layout: layoutSchema.partial().optional(),
  visible: z.boolean().optional(),
});

const portraitPlacementSchema = z.strictObject({
  focalPoint: z.strictObject({
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
  }),
  offset: z.strictObject({
    x: z.number().min(-40).max(40),
    y: z.number().min(-40).max(40),
  }),
  scale: z.number().min(0.75).max(1.5),
  opacity: z.number().min(0.4).max(1),
  glow: z.number().min(0).max(1),
});

const portraitCropSchema = z.strictObject({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  width: z.number().min(10).max(100),
  height: z.number().min(10).max(100),
});

export const portraitConfigSchema = z.strictObject({
  placement: z.enum(["hero", "about", "hidden"]),
  appearance: z.enum(["branded", "derivative"]),
  mediaId: z.uuid().nullable(),
  pages: z.strictObject({
    home: z.boolean(),
    about: z.boolean(),
    professional: z.boolean(),
    academic: z.boolean(),
    card: z.boolean(),
    cv: z.boolean(),
  }),
  crop: portraitCropSchema,
  desktop: portraitPlacementSchema,
  mobile: portraitPlacementSchema,
  backgroundTreatment: z.enum(["none", "subtle-vignette", "removed-bg-blend"]),
  backgroundRemoved: z.boolean(),
  effects: z.strictObject({
    rings: z.boolean(),
    binary: z.boolean(),
    particles: z.boolean(),
    parallax: z.boolean(),
    entrance: z.enum(["none", "fade", "reveal"]),
  }),
  altText: z
    .strictObject({
      en: z.string().max(300),
      ar: z.string().max(300),
      tr: z.string().max(300),
    })
    .nullable(),
});

export const appearanceConfigSchema = z
  .strictObject({
    schemaVersion: z.literal(appearanceSchemaVersion),
    baseline: z.literal("phase-03.3"),
    defaultTheme: z.enum(["system", "dark", "light"]),
    palettes: z.strictObject({
      light: paletteSchema,
      dark: paletteSchema,
    }),
    typography: typographySchema,
    layout: layoutSchema,
    shape: shapeSchema,
    header: z.strictObject({
      sticky: z.boolean(),
      compact: z.boolean(),
      showMotionControl: z.boolean(),
    }),
    footer: z.strictObject({
      grouped: z.boolean(),
      showTagline: z.boolean(),
    }),
    internalPages: z.strictObject({
      compactHeader: z.boolean(),
      breadcrumbs: z.boolean(),
      readingRail: z.boolean(),
    }),
    home: z.strictObject({
      sections: z.array(homeSectionSchema).min(3).max(homeSectionKeys.length),
    }),
    featured: z.strictObject({
      projects: z.array(z.uuid()).max(12),
      research: z.array(z.uuid()).max(12),
      credentials: z.array(z.uuid()).max(12),
    }),
    brand: z.strictObject({
      wordmarkLight: assetPath,
      wordmarkDark: assetPath,
      monogram: assetPath,
      favicon: assetPath,
      socialImage: assetPath,
    }),
    portrait: portraitConfigSchema,
    motion: z.strictObject({
      preference: z.enum(["system", "reduced", "full", "off"]),
      intensity: z.enum(["low", "medium", "high"]),
      animationDuration: z.number().min(0.4).max(1.5),
      ambientIllumination: z.number().min(0).max(1),
      engineeringRings: z.boolean(),
      backgroundGeometry: z.boolean(),
      particles: z.strictObject({
        enabled: z.boolean(),
        maxCount: z.number().int().min(0).max(32),
      }),
      effects: z
        .array(
          z.enum([
            "stage",
            "reveal",
            "flow",
            "grid",
            "circuits",
            "pulses",
            "binary",
            "code",
            "particles",
            "depth",
          ]),
        )
        .max(10),
    }),
    pageOverrides: z.array(pageOverrideSchema).max(42),
  })
  .superRefine((config, context) => {
    const seenSections = new Set<string>();
    config.home.sections.forEach((section, index) => {
      if (seenSections.has(section.key)) {
        context.addIssue({
          code: "custom",
          path: ["home", "sections", index, "key"],
          message: "Homepage sections must be unique and ordered once.",
        });
      }
      seenSections.add(section.key);
    });
    const seenOverrides = new Set<string>();
    config.pageOverrides.forEach((override, index) => {
      const key = `${override.page}:${override.locale}:${override.theme}`;
      if (seenOverrides.has(key)) {
        context.addIssue({
          code: "custom",
          path: ["pageOverrides", index],
          message: "Each page, locale and theme override may appear once.",
        });
      }
      seenOverrides.add(key);
    });
    for (const theme of ["light", "dark"] as const) {
      const palette = config.palettes[theme];
      for (const [foreground, background, minimum] of paletteContrast(
        palette,
      )) {
        const ratio = contrastRatio(foreground, background);
        if (ratio < minimum) {
          context.addIssue({
            code: "custom",
            path: ["palettes", theme],
            message: `Contrast ${ratio.toFixed(2)} is below ${minimum} for ${foreground} on ${background}.`,
          });
        }
      }
      for (const page of new Set(
        config.pageOverrides.map(({ page }) => page),
      )) {
        for (const locale of Object.keys(locales) as Locale[]) {
          const { palette } = pageAppearance(config, page, locale, theme);
          if (
            paletteContrast(palette).some(
              ([text, background, min]) =>
                contrastRatio(text, background) < min,
            )
          ) {
            context.addIssue({
              code: "custom",
              path: ["pageOverrides", page, locale, theme],
              message:
                "The merged page palette must retain accessible contrast.",
            });
          }
        }
      }
    }
    if (
      config.portrait.crop.x + config.portrait.crop.width > 100 ||
      config.portrait.crop.y + config.portrait.crop.height > 100
    ) {
      context.addIssue({
        code: "custom",
        path: ["portrait", "crop"],
        message: "Portrait crop rectangle must remain within 0-100% bounds.",
      });
    }
    if (config.portrait.appearance === "derivative") {
      if (!config.portrait.mediaId) {
        context.addIssue({
          code: "custom",
          path: ["portrait", "mediaId"],
          message: "An approved portrait derivative requires a media asset.",
        });
      }
      if (
        !config.portrait.altText ||
        !config.portrait.altText.en.trim() ||
        !config.portrait.altText.ar.trim() ||
        !config.portrait.altText.tr.trim()
      ) {
        context.addIssue({
          code: "custom",
          path: ["portrait", "altText"],
          message:
            "An approved portrait derivative requires localized EN, AR, and TR alt text.",
        });
      }
    }
  });

export type AppearanceConfig = z.infer<typeof appearanceConfigSchema>;
export type AppearancePalette = z.infer<typeof paletteSchema>;
export type PageOverride = z.infer<typeof pageOverrideSchema>;
export type PortraitConfig = z.infer<typeof portraitConfigSchema>;

export const defaultAppearanceConfig: AppearanceConfig =
  appearanceConfigSchema.parse(defaultAppearanceJson);

export type ValidationResult<T> =
  | { readonly success: true; readonly data: T }
  | {
      readonly success: false;
      readonly issues: readonly {
        readonly path: string;
        readonly message: string;
      }[];
    };

export function validateAppearanceConfig(
  value: unknown,
): ValidationResult<AppearanceConfig> {
  const result = appearanceConfigSchema.safeParse(value);
  if (result.success) return { success: true, data: result.data };
  return {
    success: false,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}

export function hexToRgb(color: string): readonly [number, number, number] {
  const value = Number.parseInt(color.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(color: string): number {
  const [red, green, blue] = hexToRgb(color);
  return (
    0.2126 * channelLuminance(red) +
    0.7152 * channelLuminance(green) +
    0.0722 * channelLuminance(blue)
  );
}

export function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

const shadowValues = {
  none: "none",
  panel: "0 1rem 3rem rgb(0 0 0 / 18%)",
  glow: "0 0 2.75rem rgb(0 217 255 / 18%)",
} as const;

/**
 * Maps validated semantic tokens to CSS custom properties. It returns data,
 * not executable CSS, so no appearance value can inject a declaration.
 */
export function appearanceCssVariables(
  config: AppearanceConfig,
  theme: "light" | "dark" = "light",
  page?: { key: (typeof appearancePages)[number]; locale: Locale },
): Readonly<Record<string, string>> {
  const { palette, layout } = page
    ? pageAppearance(config, page.key, page.locale, theme)
    : { palette: config.palettes[theme], layout: config.layout };
  const variables: Record<string, string> = {
    "--color-page": palette.page,
    "--color-surface": palette.surface,
    "--color-surface-alt": palette.surfaceAlt,
    "--color-card": palette.card,
    "--color-heading": palette.heading,
    "--color-text": palette.text,
    "--color-muted": palette.muted,
    "--color-border": palette.border,
    "--color-divider": palette.divider,
    "--color-link": palette.link,
    "--color-focus": palette.focus,
    "--color-action": palette.action,
    "--color-action-ink": palette.actionText,
    "--color-secondary-action": palette.secondary,
    "--color-gold-text": palette.accent,
    "--color-effect-primary": palette.effectPrimary,
    "--color-effect-secondary": palette.effectSecondary,
    "--font-latin-heading": `"${config.typography.en.heading}", sans-serif`,
    "--font-latin-body": `"${config.typography.en.body}", sans-serif`,
    "--font-arabic-heading": `"${config.typography.ar.heading}", sans-serif`,
    "--font-arabic-body": `"${config.typography.ar.body}", sans-serif`,
    "--type-body-size": config.typography.scale.baseSize,
    "--type-heading-size": config.typography.scale.headingSize,
    "--type-letter-spacing": config.typography.scale.letterSpacing,
    "--line-height-body": String(config.typography.scale.bodyLineHeight),
    "--line-height-heading": String(config.typography.scale.headingLineHeight),
    "--container-page": layout.contentWidth,
    "--container-reading": layout.readingWidth,
    "--shell-gutter": layout.gutter,
    "--layout-section-gap": layout.sectionSpacing,
    "--layout-section-padding": layout.sectionPadding,
    "--radius-control": config.shape.controlRadius,
    "--radius-panel": config.shape.panelRadius,
    "--border-width": config.shape.borderWidth,
    "--shadow-panel": shadowValues[config.shape.shadow],
    "--motion-duration-scale": String(config.motion.animationDuration),
    "--motion-ambient-illumination": String(config.motion.ambientIllumination),
  };
  return Object.freeze(variables);
}

export function pageAppearance(
  config: AppearanceConfig,
  page: (typeof appearancePages)[number],
  locale: Locale,
  theme: "light" | "dark",
): {
  readonly palette: AppearancePalette;
  readonly layout: AppearanceConfig["layout"];
} {
  const overrides = config.pageOverrides.filter(
    (override) =>
      override.page === page &&
      (override.locale === "all" || override.locale === locale) &&
      (override.theme === "all" || override.theme === theme),
  );
  return overrides.reduce(
    (current, override) => ({
      palette: { ...current.palette, ...override.palette },
      layout: { ...current.layout, ...override.layout },
    }),
    { palette: config.palettes[theme], layout: config.layout },
  );
}

export const appearanceRevisionStatuses = [
  "draft",
  "published",
  "archived",
] as const;
export type AppearanceRevisionStatus =
  (typeof appearanceRevisionStatuses)[number];

export type AppearanceRevision = {
  readonly id: string;
  readonly presetId: string;
  readonly revision: number;
  readonly status: AppearanceRevisionStatus;
  readonly schemaVersion: number;
  readonly config: AppearanceConfig;
  readonly basedOnRevisionId: string | null;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly publishedAt: string | null;
};

export type AppearancePublication = {
  readonly revisionId: string;
  readonly publishedAt: string;
  readonly publishedBy: string;
};

export type AppearancePreviewContext = {
  readonly viewport: "desktop" | "mobile";
  readonly locale: Locale;
  readonly theme: "light" | "dark";
};

export type PortraitStudioRevision = {
  readonly id: string;
  readonly status: "draft" | "published" | "withdrawn" | "archived";
  readonly originalMediaAssetId: string;
  readonly derivativeMediaAssetId: string | null;
  readonly config: PortraitConfig;
  readonly createdAt: string;
  readonly publishedAt: string | null;
  readonly withdrawnAt: string | null;
};

/**
 * Mirrors the database publishing gate before a request reaches Supabase.
 * The database function repeats the critical checks in one transaction.
 */
export function assertAppearancePublishable(
  revision: AppearanceRevision,
  currentPublishedRevisionId: string | null,
): void {
  if (revision.status !== "draft") {
    throw new Error("Only a draft appearance revision can be published.");
  }
  if (revision.schemaVersion !== appearanceSchemaVersion) {
    throw new Error("The appearance revision schema version is unsupported.");
  }
  if (revision.id === currentPublishedRevisionId) {
    throw new Error("This appearance revision is already live.");
  }
  const validation = validateAppearanceConfig(revision.config);
  if (!validation.success) {
    throw new Error(
      `The appearance revision is invalid: ${validation.issues
        .map((issue) => issue.path)
        .join(", ")}`,
    );
  }
}

export function assertPortraitDerivativePublishable(
  portraitRevision: PortraitStudioRevision,
): void {
  if (portraitRevision.status !== "draft") {
    throw new Error("Only a draft portrait revision can be published.");
  }
  if (
    portraitRevision.config.appearance === "derivative" &&
    (!portraitRevision.derivativeMediaAssetId ||
      portraitRevision.derivativeMediaAssetId ===
        portraitRevision.originalMediaAssetId)
  ) {
    throw new Error(
      "A published portrait derivative must reference an approved public derivative distinct from the private original.",
    );
  }
}

export function nextFactoryRevisionNumber(
  revisions: readonly Pick<AppearanceRevision, "revision">[],
): number {
  return (
    revisions.reduce((highest, entry) => Math.max(highest, entry.revision), 0) +
    1
  );
}
