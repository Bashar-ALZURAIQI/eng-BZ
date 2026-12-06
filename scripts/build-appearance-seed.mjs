import { readFileSync, writeFileSync } from "node:fs";

const config = JSON.parse(
  readFileSync(
    new URL("../src/lib/design/default-appearance.json", import.meta.url),
    "utf8",
  ),
);
const formatted = JSON.stringify(config, null, 2);
const presetId = "00000000-0000-4000-8000-000000000001";
const revisionId = "00000000-0000-4000-8000-000000000002";
const sections = config.home.sections
  .map(
    (section, index) =>
      `  ('${revisionId}', 'home', '${section.key}', ${index}, ${section.visible})`,
  )
  .join(",\n");

const sql = `-- Generated from src/lib/design/default-appearance.json.
-- The approved Phase 03.3 composition is the published recovery baseline.

insert into app.appearance_preset (
  id,
  name,
  description,
  is_default
)
values (
  '${presetId}',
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
  '${revisionId}',
  '${presetId}',
  1,
  'published',
  1,
  $config$${formatted}$config$::jsonb,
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
${sections};

insert into app.appearance_publication (
  id,
  revision_id,
  published_at
)
values (1, '${revisionId}', now());
`;

writeFileSync(
  new URL(
    "../supabase/migrations/20261206091100_default_appearance.sql",
    import.meta.url,
  ),
  sql,
);
console.log("Wrote default appearance migration.");
