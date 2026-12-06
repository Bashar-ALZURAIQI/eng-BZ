-- Versioned appearance configuration. Drafts and published revisions are
-- separate rows; a single pointer makes publication atomic and reversible.

create table app.appearance_preset (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 120),
  description text,
  is_default boolean not null default false,
  archived_at timestamptz,
  created_by uuid references app.owner_account (id),
  created_at timestamptz not null default now()
);

create unique index appearance_preset_single_default_idx
on app.appearance_preset ((is_default))
where is_default;

create table app.appearance_revision (
  id uuid primary key default gen_random_uuid(),
  preset_id uuid not null references app.appearance_preset (id) on delete cascade,
  revision integer not null check (revision >= 1),
  status app.appearance_status not null default 'draft',
  schema_version integer not null default 1 check (schema_version = 1),
  config jsonb not null check (jsonb_typeof(config) = 'object'),
  based_on_revision_id uuid references app.appearance_revision (id),
  created_by uuid references app.owner_account (id),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique (preset_id, revision),
  check (status <> 'published' or published_at is not null),
  check (based_on_revision_id is null or based_on_revision_id <> id)
);

create table app.appearance_publication (
  id smallint primary key default 1 check (id = 1),
  revision_id uuid not null unique references app.appearance_revision (id),
  published_at timestamptz not null default now(),
  published_by uuid references app.owner_account (id)
);

create table app.page_section (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references app.appearance_revision (id)
    on delete cascade,
  page_key text not null check (
    page_key in (
      'home',
      'about',
      'projects',
      'research',
      'credentials',
      'journey',
      'contact'
    )
  ),
  section_key text not null check (length(btrim(section_key)) between 1 and 60),
  position integer not null default 0 check (position >= 0),
  visible boolean not null default true,
  content_item_id uuid references app.content_item (id) on delete set null,
  config jsonb not null default '{}'::jsonb check (
    jsonb_typeof(config) = 'object'
  ),
  unique (revision_id, page_key, section_key)
);

create table app.featured_content (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references app.appearance_revision (id)
    on delete cascade,
  section_key text not null check (length(btrim(section_key)) between 1 and 60),
  content_item_id uuid not null references app.content_item (id) on delete cascade,
  position integer not null default 0 check (position >= 0),
  unique (revision_id, section_key, content_item_id)
);

create table app.appearance_page_override (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references app.appearance_revision (id)
    on delete cascade,
  page_key text not null check (
    page_key in (
      'home',
      'about',
      'projects',
      'research',
      'credentials',
      'journey',
      'contact'
    )
  ),
  locale app.locale,
  theme text check (theme is null or theme in ('light', 'dark')),
  config jsonb not null check (jsonb_typeof(config) = 'object'),
  unique nulls not distinct (revision_id, page_key, locale, theme)
);

create table app.appearance_asset (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references app.appearance_revision (id)
    on delete cascade,
  media_asset_id uuid not null references app.media_asset (id),
  role text not null check (
    role in (
      'wordmark_light',
      'wordmark_dark',
      'monogram',
      'favicon',
      'social',
      'portrait'
    )
  ),
  unique (revision_id, role)
);

create index appearance_revision_preset_idx
on app.appearance_revision (preset_id, revision desc);

create index appearance_revision_status_idx
on app.appearance_revision (status)
where status = 'published';

create index page_section_order_idx
on app.page_section (revision_id, page_key, position);

create index featured_content_order_idx
on app.featured_content (revision_id, section_key, position);

create index appearance_asset_revision_idx
on app.appearance_asset (revision_id);
