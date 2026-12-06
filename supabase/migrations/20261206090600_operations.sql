-- CV Studio metadata, contact intake, audit, backup, import staging and future
-- AI source provenance. Live workflows remain in later phases.

create table app.cv_profile (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  target text not null check (length(btrim(target)) between 1 and 120),
  locale app.locale not null,
  template text not null check (
    template in (
      'signature',
      'ats',
      'academic',
      'technical',
      'compact',
      'editorial'
    )
  ),
  config jsonb not null default '{}'::jsonb check (
    jsonb_typeof(config) = 'object'
  ),
  status app.publication_status not null default 'draft',
  created_by uuid not null references app.owner_account (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger cv_profile_updated_at
before update on app.cv_profile
for each row execute function app.set_updated_at();

create table app.cv_section (
  id uuid primary key default gen_random_uuid(),
  cv_profile_id uuid not null references app.cv_profile (id) on delete cascade,
  section_key text not null check (length(btrim(section_key)) between 1 and 60),
  position integer not null default 0 check (position >= 0),
  visible boolean not null default true,
  config jsonb not null default '{}'::jsonb check (
    jsonb_typeof(config) = 'object'
  ),
  unique (cv_profile_id, section_key)
);

create table app.cv_export (
  id uuid primary key default gen_random_uuid(),
  cv_profile_id uuid not null references app.cv_profile (id) on delete cascade,
  revision integer not null check (revision >= 1),
  media_asset_id uuid references app.media_asset (id),
  status text not null default 'draft' check (
    status in ('draft', 'ready', 'archived')
  ),
  metadata jsonb not null default '{}'::jsonb check (
    jsonb_typeof(metadata) = 'object'
  ),
  created_at timestamptz not null default now(),
  unique (cv_profile_id, revision),
  check (status <> 'ready' or media_asset_id is not null)
);

create table app.contact_message (
  id uuid primary key default gen_random_uuid(),
  category text not null check (
    category in ('research', 'collaboration', 'professional', 'speaking', 'other')
  ),
  name text not null check (length(btrim(name)) between 1 and 120),
  email text not null check (
    email ~* '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$'
  ),
  subject text not null check (length(btrim(subject)) between 1 and 200),
  body text not null check (length(body) between 1 and 8000),
  locale app.locale not null,
  status app.contact_status not null default 'new',
  created_at timestamptz not null default now(),
  read_at timestamptz,
  archived_at timestamptz,
  ip_hash text check (ip_hash is null or ip_hash ~ '^[0-9a-f]{64}$')
);

create index contact_message_status_idx
on app.contact_message (status, created_at desc);

create table app.audit_event (
  id uuid primary key default gen_random_uuid(),
  actor_account_id uuid references app.owner_account (id),
  action text not null check (length(btrim(action)) between 1 and 120),
  entity_type text not null check (length(btrim(entity_type)) between 1 and 80),
  entity_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now(),
  ip_hash text check (ip_hash is null or ip_hash ~ '^[0-9a-f]{64}$')
);

create index audit_event_entity_idx
on app.audit_event (entity_type, entity_id, created_at desc);

create index audit_event_created_idx
on app.audit_event (created_at desc);

create table app.backup_record (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('full', 'schema', 'content', 'media')),
  status text not null check (
    status in ('running', 'completed', 'failed', 'verified')
  ),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  location_ref text not null check (length(btrim(location_ref)) between 1 and 300),
  checksum_sha256 text check (
    checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'
  ),
  metadata jsonb not null default '{}'::jsonb check (
    jsonb_typeof(metadata) = 'object'
  ),
  check (completed_at is null or completed_at >= started_at)
);

create table app.import_batch (
  id uuid primary key default gen_random_uuid(),
  source text not null check (length(btrim(source)) between 1 and 120),
  status app.import_batch_status not null default 'staged',
  created_by uuid not null references app.owner_account (id),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  notes text
);

create table app.import_staging_record (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references app.import_batch (id) on delete cascade,
  source_ref text not null check (length(btrim(source_ref)) between 1 and 300),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  decision app.import_status not null default 'pending',
  reviewed_by uuid references app.owner_account (id),
  reviewed_at timestamptz,
  content_item_id uuid references app.content_item (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (batch_id, source_ref),
  check (
    decision = 'pending'
    or (reviewed_by is not null and reviewed_at is not null)
  )
);

create table app.ai_source (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid references app.content_item (id) on delete cascade,
  source_kind app.ai_source_kind not null default 'manual',
  provider text,
  model text,
  source_ref text,
  approved_by uuid references app.owner_account (id),
  approved_at timestamptz,
  metadata jsonb not null default '{}'::jsonb check (
    jsonb_typeof(metadata) = 'object'
  ),
  created_at timestamptz not null default now(),
  check (
    source_kind = 'manual'
    or (approved_by is not null and approved_at is not null)
  )
);

create index cv_profile_owner_idx on app.cv_profile (created_by, created_at desc);
create index cv_section_order_idx on app.cv_section (cv_profile_id, position);
create index cv_export_profile_idx on app.cv_export (cv_profile_id, revision desc);
create index backup_record_started_idx on app.backup_record (started_at desc);
create index import_batch_status_idx on app.import_batch (status, created_at desc);
create index import_staging_batch_idx
on app.import_staging_record (batch_id, decision);
create index ai_source_content_idx on app.ai_source (content_item_id);
