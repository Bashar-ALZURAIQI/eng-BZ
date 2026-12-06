-- Organizations and articles domains, extending canonical content items and
-- normalizing shared organization references across academic and work records.

create table app.organization (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 1 and 200),
  kind text not null check (
    kind in (
      'university',
      'company',
      'community',
      'research_lab',
      'conference',
      'organization'
    )
  ),
  url text check (url is null or url ~ '^https://'),
  location text,
  verification app.verification_state not null default 'unverified',
  visibility app.visibility not null default 'private',
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger organization_updated_at
before update on app.organization
for each row execute function app.set_updated_at();

alter table app.education
  add column organization_id uuid references app.organization (id) on delete set null;
alter table app.experience
  add column organization_id uuid references app.organization (id) on delete set null;
alter table app.leadership_role
  add column organization_id uuid references app.organization (id) on delete set null;
alter table app.volunteering_role
  add column organization_id uuid references app.organization (id) on delete set null;
alter table app.conference
  add column organization_id uuid references app.organization (id) on delete set null;
alter table app.timeline_entry
  add column organization_id uuid references app.organization (id) on delete set null;

create table app.article (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  topic text,
  reading_minutes integer check (reading_minutes is null or reading_minutes > 0),
  published_at date,
  canonical_url text check (canonical_url is null or canonical_url ~ '^https://'),
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0
);

create trigger article_kind
before insert or update on app.article
for each row execute function app.assert_content_kind('article');

create index organization_public_idx
on app.organization (kind, name)
where approved;

create index article_sort_idx on app.article (sort_order);
create index education_org_idx on app.education (organization_id)
where organization_id is not null;
create index experience_org_idx on app.experience (organization_id)
where organization_id is not null;
