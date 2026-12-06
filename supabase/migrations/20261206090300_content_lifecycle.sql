-- One canonical record per editorial item, one owner-manual version per locale,
-- and revision-specific review. Publication pins one revision for all locales.

create table app.content_item (
  id uuid primary key default gen_random_uuid(),
  kind app.content_kind not null,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  status app.publication_status not null default 'draft',
  visibility app.visibility not null default 'private',
  featured boolean not null default false,
  sort_order integer not null default 0 check (sort_order between -100000 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, slug)
);

create trigger content_item_updated_at
before update on app.content_item
for each row execute function app.set_updated_at();

create unique index content_item_single_profile_idx
on app.content_item (kind)
where kind = 'profile';

create table app.content_translation (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid not null references app.content_item (id) on delete cascade,
  locale app.locale not null,
  revision integer not null check (revision >= 1),
  origin text not null default 'owner_manual' check (origin = 'owner_manual'),
  title text not null default '' check (length(title) <= 300),
  summary text not null default '' check (length(summary) <= 4000),
  body jsonb not null default '{}'::jsonb check (
    jsonb_typeof(body) in ('object', 'array')
  ),
  complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_item_id, locale, revision),
  check (not complete or length(btrim(title)) > 0)
);

create trigger content_translation_updated_at
before update on app.content_translation
for each row execute function app.set_updated_at();

create table app.translation_review (
  id uuid primary key default gen_random_uuid(),
  content_translation_id uuid not null
    references app.content_translation (id) on delete cascade,
  revision integer not null check (revision >= 1),
  decision app.review_decision not null,
  reviewer_account_id uuid not null references app.owner_account (id),
  notes text check (notes is null or length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_translation_id, revision)
);

create trigger translation_review_updated_at
before update on app.translation_review
for each row execute function app.set_updated_at();

create table app.content_version (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid not null references app.content_item (id) on delete cascade,
  revision integer not null check (revision >= 1),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_by uuid not null references app.owner_account (id),
  created_at timestamptz not null default now(),
  unique (content_item_id, revision)
);

create table app.content_publication (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  published_revision integer not null check (published_revision >= 1),
  published_at timestamptz not null default now(),
  published_by uuid references app.owner_account (id)
);

create table app.content_media (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid not null references app.content_item (id) on delete cascade,
  media_asset_id uuid not null references app.media_asset (id) on delete cascade,
  role text not null default 'gallery' check (
    role in ('cover', 'gallery', 'diagram', 'attachment', 'portrait')
  ),
  sort_order integer not null default 0,
  unique (content_item_id, media_asset_id, role)
);

create table app.profile (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade
    check (content_item_id is not null),
  email text not null check (
    email ~* '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$'
  ),
  portrait_media_id uuid references app.media_asset (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profile_updated_at
before update on app.profile
for each row execute function app.set_updated_at();

create table app.professional_link (
  id uuid primary key default gen_random_uuid(),
  profile_item_id uuid not null references app.profile (content_item_id)
    on delete cascade,
  label text not null check (length(btrim(label)) between 1 and 80),
  url text not null check (url ~ '^https://'),
  kind text not null check (
    kind in ('email', 'github', 'linkedin', 'orcid', 'scholar', 'website')
  ),
  visibility app.visibility not null default 'private',
  approved boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_item_id, url)
);

create trigger professional_link_updated_at
before update on app.professional_link
for each row execute function app.set_updated_at();

create index content_item_public_idx
on app.content_item (kind, sort_order, id)
where status = 'published'
  and visibility in ('public_view_only', 'public_download');

create index content_translation_public_idx
on app.content_translation (content_item_id, locale, revision);

create index translation_review_approval_idx
on app.translation_review (content_translation_id, revision, decision);

create index content_media_item_idx
on app.content_media (content_item_id, role, sort_order);

create index professional_link_profile_idx
on app.professional_link (profile_item_id, sort_order)
where approved;
