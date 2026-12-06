-- Media and document metadata. Originals are private by default. Public
-- derivatives require approval; storage paths never enter public views.

create table app.media_asset (
  id uuid primary key default gen_random_uuid(),
  kind app.media_kind not null,
  status app.media_status not null default 'draft',
  bucket text not null check (bucket ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  object_path text not null check (length(object_path) between 1 and 512),
  mime_type text not null check (mime_type ~ '^[a-z0-9.+-]+/[a-z0-9.+-]+$'),
  byte_size bigint not null check (byte_size >= 0),
  checksum_sha256 text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  visibility app.visibility not null default 'private',
  is_original boolean not null default true,
  derivative_of uuid references app.media_asset (id) on delete set null,
  approved_at timestamptz,
  approved_by uuid references app.owner_account (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket, object_path),
  check (derivative_of is null or derivative_of <> id),
  check (
    status <> 'approved'
    or (approved_at is not null and approved_by is not null)
  )
);

create trigger media_asset_updated_at
before update on app.media_asset
for each row execute function app.set_updated_at();

create table app.media_translation (
  id uuid primary key default gen_random_uuid(),
  media_asset_id uuid not null references app.media_asset (id) on delete cascade,
  locale app.locale not null,
  alt_text text not null check (length(btrim(alt_text)) between 1 and 300),
  caption text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (media_asset_id, locale)
);

create trigger media_translation_updated_at
before update on app.media_translation
for each row execute function app.set_updated_at();

create table app.document (
  id uuid primary key default gen_random_uuid(),
  media_asset_id uuid not null unique references app.media_asset (id),
  kind text not null check (length(btrim(kind)) between 1 and 60),
  title text not null check (length(btrim(title)) between 1 and 200),
  visibility app.visibility not null default 'private',
  download_allowed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not download_allowed or visibility = 'public_download')
);

create trigger document_updated_at
before update on app.document
for each row execute function app.set_updated_at();

create table app.document_translation (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references app.document (id) on delete cascade,
  locale app.locale not null,
  title text not null check (length(btrim(title)) between 1 and 200),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (document_id, locale)
);

create trigger document_translation_updated_at
before update on app.document_translation
for each row execute function app.set_updated_at();

create table app.share_link (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references app.document (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  redemption_count integer not null default 0 check (redemption_count >= 0),
  created_by uuid not null references app.owner_account (id),
  created_at timestamptz not null default now(),
  check (revoked_at is null or revoked_at >= created_at),
  check (max_redemptions is null or redemption_count <= max_redemptions)
);

create table app.share_redemption (
  id uuid primary key default gen_random_uuid(),
  share_link_id uuid not null references app.share_link (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  ip_hash text check (ip_hash is null or ip_hash ~ '^[0-9a-f]{64}$'),
  user_agent_hash text check (
    user_agent_hash is null or user_agent_hash ~ '^[0-9a-f]{64}$'
  )
);

create index media_asset_public_idx
on app.media_asset (visibility, status)
where status = 'approved';

create index media_asset_derivative_idx
on app.media_asset (derivative_of)
where derivative_of is not null;

create index document_public_idx
on app.document (visibility)
where visibility in ('public_view_only', 'public_download');

create index share_link_active_idx
on app.share_link (document_id, expires_at)
where revoked_at is null;

create index share_redemption_link_idx
on app.share_redemption (share_link_id, redeemed_at desc);
