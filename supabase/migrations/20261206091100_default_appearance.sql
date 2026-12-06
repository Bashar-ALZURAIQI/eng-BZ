-- Generated from src/lib/design/default-appearance.json.
-- The approved Phase 03.3 composition is the published recovery baseline.

insert into app.appearance_preset (
  id,
  name,
  description,
  is_default
)
values (
  '00000000-0000-4000-8000-000000000001',
  'Approved Phase 03.3 baseline',
  'The visually accepted Signature Hybrid. Published appearance revisions can be restored to this preset.',
  true
);

insert into app.appearance_revision (
  id,
  preset_id,
  revision,
  status,
  schema_version,
  config,
  created_at,
  published_at
)
values (
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000001',
  1,
  'published',
  1,
  $config${
  "schemaVersion": 1,
  "baseline": "phase-03.3",
  "defaultTheme": "dark",
  "palettes": {
    "light": {
      "page": "#f4f5ef",
      "surface": "#fffef9",
      "surfaceAlt": "#e7ede9",
      "card": "#fffef9",
      "heading": "#0d3241",
      "text": "#101f2c",
      "muted": "#415769",
      "border": "#6c7e86",
      "divider": "#c8d1cc",
      "link": "#006574",
      "focus": "#00677b",
      "primary": "#0d3241",
      "secondary": "#e0ebe8",
      "accent": "#735400",
      "action": "#0d3241",
      "actionText": "#ffffff",
      "effectPrimary": "#0098b3",
      "effectSecondary": "#8a6600"
    },
    "dark": {
      "page": "#080d18",
      "surface": "#101b2a",
      "surfaceAlt": "#162637",
      "card": "#101b2a",
      "heading": "#f5f7fa",
      "text": "#f5f7fa",
      "muted": "#adbed2",
      "border": "#657b95",
      "divider": "#2e4056",
      "link": "#61e1ed",
      "focus": "#ffcf64",
      "primary": "#8ee8ed",
      "secondary": "#1a344b",
      "accent": "#ecc86e",
      "action": "#8ee8ed",
      "actionText": "#0b202d",
      "effectPrimary": "#00d9ff",
      "effectSecondary": "#d4af37"
    }
  },
  "typography": {
    "ar": {
      "heading": "Cairo Variable",
      "body": "Tajawal"
    },
    "en": {
      "heading": "Space Grotesk Variable",
      "body": "Plus Jakarta Sans Variable"
    },
    "tr": {
      "heading": "Space Grotesk Variable",
      "body": "Plus Jakarta Sans Variable"
    },
    "scale": {
      "baseSize": "1.04rem",
      "headingSize": "2.75rem",
      "ratio": 1.2,
      "bodyLineHeight": 1.7,
      "headingLineHeight": 1.14,
      "headingWeight": 600,
      "bodyWeight": 400,
      "letterSpacing": "-0.01em"
    }
  },
  "layout": {
    "contentWidth": "83rem",
    "readingWidth": "42rem",
    "gutter": "clamp(1rem, 4vw, 4rem)",
    "sectionSpacing": "clamp(2rem, 4.5vw, 4rem)",
    "sectionPadding": "clamp(1.5rem, 3.5vw, 3rem)",
    "density": "comfortable",
    "cardVariant": "editorial",
    "gridVariant": "asymmetric"
  },
  "shape": {
    "controlRadius": "0.45rem",
    "panelRadius": "0.85rem",
    "borderWidth": "1px",
    "shadow": "panel"
  },
  "header": {
    "sticky": true,
    "compact": true,
    "showMotionControl": true
  },
  "footer": {
    "grouped": true,
    "showTagline": true
  },
  "internalPages": {
    "compactHeader": true,
    "breadcrumbs": false,
    "readingRail": true
  },
  "home": {
    "sections": [
      {
        "key": "identity",
        "visible": true
      },
      {
        "key": "about",
        "visible": true
      },
      {
        "key": "education",
        "visible": true
      },
      {
        "key": "projects",
        "visible": true
      },
      {
        "key": "expertise",
        "visible": true
      },
      {
        "key": "research",
        "visible": true
      },
      {
        "key": "credentials",
        "visible": true
      },
      {
        "key": "journey",
        "visible": true
      },
      {
        "key": "contact",
        "visible": true
      }
    ]
  },
  "featured": {
    "projects": [],
    "research": [],
    "credentials": []
  },
  "brand": {
    "wordmarkLight": "/brand/wordmark-light.svg",
    "wordmarkDark": "/brand/wordmark-dark.svg",
    "monogram": "/brand/monogram.svg",
    "favicon": "/brand/favicon.svg",
    "socialImage": "/social-preview"
  },
  "portrait": {
    "placement": "hero",
    "appearance": "branded",
    "mediaId": null,
    "pages": {
      "home": true,
      "about": false,
      "professional": false,
      "academic": false,
      "card": false,
      "cv": false
    },
    "crop": {
      "x": 0,
      "y": 0,
      "width": 100,
      "height": 100
    },
    "desktop": {
      "focalPoint": {
        "x": 50,
        "y": 42
      },
      "offset": {
        "x": 0,
        "y": 0
      },
      "scale": 1,
      "opacity": 1,
      "glow": 0.4
    },
    "mobile": {
      "focalPoint": {
        "x": 50,
        "y": 38
      },
      "offset": {
        "x": 0,
        "y": 0
      },
      "scale": 1,
      "opacity": 1,
      "glow": 0.4
    },
    "backgroundTreatment": "subtle-vignette",
    "backgroundRemoved": false,
    "effects": {
      "rings": true,
      "binary": true,
      "particles": true,
      "parallax": false,
      "entrance": "reveal"
    },
    "altText": null
  },
  "motion": {
    "preference": "system",
    "intensity": "low",
    "animationDuration": 1,
    "ambientIllumination": 0.4,
    "engineeringRings": true,
    "backgroundGeometry": true,
    "particles": {
      "enabled": true,
      "maxCount": 19
    },
    "effects": [
      "stage",
      "reveal",
      "flow"
    ]
  },
  "pageOverrides": []
}$config$::jsonb,
  now(),
  now()
);

insert into app.page_section (
  revision_id,
  page_key,
  section_key,
  position,
  visible
)
values
  ('00000000-0000-4000-8000-000000000002', 'home', 'identity', 0, true),
  ('00000000-0000-4000-8000-000000000002', 'home', 'about', 1, true),
  ('00000000-0000-4000-8000-000000000002', 'home', 'education', 2, true),
  ('00000000-0000-4000-8000-000000000002', 'home', 'projects', 3, true),
  ('00000000-0000-4000-8000-000000000002', 'home', 'expertise', 4, true),
  ('00000000-0000-4000-8000-000000000002', 'home', 'research', 5, true),
  ('00000000-0000-4000-8000-000000000002', 'home', 'credentials', 6, true),
  ('00000000-0000-4000-8000-000000000002', 'home', 'journey', 7, true),
  ('00000000-0000-4000-8000-000000000002', 'home', 'contact', 8, true);

insert into app.appearance_publication (
  id,
  revision_id,
  published_at
)
values (1, '00000000-0000-4000-8000-000000000002', now());
