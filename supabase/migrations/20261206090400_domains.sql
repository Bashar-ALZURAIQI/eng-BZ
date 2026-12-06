-- Typed domain relations. Each row extends one canonical content item, so
-- shared metadata is stored once and never duplicated per translation.

create function app.assert_content_kind()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1
    from app.content_item item
    where item.id = new.content_item_id
      and item.kind = tg_argv[0]::app.content_kind
  ) then
    raise exception 'content item % is not of kind %', new.content_item_id, tg_argv[0];
  end if;
  return new;
end;
$$;

create table app.education (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  institution text not null check (length(btrim(institution)) between 1 and 200),
  location text,
  start_date date,
  end_date date,
  ongoing boolean not null default false,
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0,
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table app.experience (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  organization text not null check (length(btrim(organization)) between 1 and 200),
  employment_type text,
  location text,
  start_date date,
  end_date date,
  ongoing boolean not null default false,
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0,
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table app.leadership_role (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  organization text not null check (length(btrim(organization)) between 1 and 200),
  location text,
  start_date date,
  end_date date,
  ongoing boolean not null default false,
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0,
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table app.volunteering_role (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  organization text not null check (length(btrim(organization)) between 1 and 200),
  location text,
  start_date date,
  end_date date,
  ongoing boolean not null default false,
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0,
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table app.project (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  category text not null check (
    category in (
      'artificial_intelligence',
      'web_platform',
      'education',
      'data_structures',
      'software_systems'
    )
  ),
  maturity text not null default 'completed' check (
    maturity in ('completed', 'in_progress', 'maintained', 'archived')
  ),
  repository_url text check (repository_url is null or repository_url ~ '^https://'),
  live_url text check (live_url is null or live_url ~ '^https://'),
  started_year integer check (started_year between 1950 and 2200),
  ended_year integer check (ended_year between 1950 and 2200),
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0,
  check (ended_year is null or started_year is null or ended_year >= started_year)
);

create table app.technology (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 1 and 80),
  category text not null check (length(btrim(category)) between 1 and 60),
  url text check (url is null or url ~ '^https://')
);

create table app.project_technology (
  project_id uuid not null references app.project (content_item_id)
    on delete cascade,
  technology_id uuid not null references app.technology (id) on delete cascade,
  primary key (project_id, technology_id)
);

create table app.project_metric (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references app.project (content_item_id)
    on delete cascade,
  label text not null check (length(btrim(label)) between 1 and 120),
  value numeric not null,
  unit text check (unit is null or length(unit) <= 30),
  verified boolean not null default false,
  source_url text check (source_url is null or source_url ~ '^https://'),
  sort_order integer not null default 0,
  check (not verified or source_url is not null)
);

create table app.skill (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  category text not null check (length(btrim(category)) between 1 and 80),
  level smallint check (level between 1 and 5),
  sort_order integer not null default 0
);

create table app.language (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  code text not null check (code ~ '^[a-z]{2,8}(?:-[A-Za-z0-9]{2,8})?$'),
  level text not null check (length(btrim(level)) between 1 and 60),
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0
);

create table app.evidence (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid references app.content_item (id) on delete cascade,
  label text not null check (length(btrim(label)) between 1 and 160),
  url text not null check (url ~ '^https://'),
  kind text not null check (length(btrim(kind)) between 1 and 60),
  verification app.verification_state not null default 'unverified',
  visibility app.visibility not null default 'private',
  approved boolean not null default false,
  accessed_at date,
  sort_order integer not null default 0
);

create table app.research (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  maturity app.research_maturity not null default 'interest',
  started_at date,
  completed_at date,
  venue text,
  collaboration text,
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0,
  check (completed_at is null or started_at is null or completed_at >= started_at)
);

create table app.publication (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  kind app.publication_kind not null default 'article',
  doi text check (doi is null or doi ~ '^10\.[0-9]{4,9}/\S+$'),
  url text check (url is null or url ~ '^https://'),
  venue text,
  published_at date,
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0
);

create table app.credential (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  category text not null check (
    category in ('certification', 'training', 'honor', 'award', 'achievement')
  ),
  issuer text not null check (length(btrim(issuer)) between 1 and 200),
  issued_at date,
  expires_at date,
  credential_id text,
  verification_url text check (
    verification_url is null or verification_url ~ '^https://'
  ),
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0,
  check (expires_at is null or issued_at is null or expires_at >= issued_at)
);

create table app.achievement (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  issuer text not null check (length(btrim(issuer)) between 1 and 200),
  awarded_at date,
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0
);

create table app.conference (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 200),
  role text,
  location text,
  started_at date,
  ended_at date,
  url text check (url is null or url ~ '^https://'),
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0,
  check (ended_at is null or started_at is null or ended_at >= started_at)
);

create table app.timeline_entry (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  category text not null check (
    category in (
      'education',
      'experience',
      'technical',
      'leadership',
      'volunteering',
      'community',
      'conference',
      'milestone'
    )
  ),
  organization text,
  location text,
  start_year integer check (start_year between 1950 and 2200),
  end_year integer check (end_year between 1950 and 2200),
  ongoing boolean not null default false,
  verification app.verification_state not null default 'unverified',
  sort_order integer not null default 0,
  check (end_year is null or start_year is null or end_year >= start_year)
);

create table app.gallery_item (
  content_item_id uuid primary key
    references app.content_item (id) on delete cascade,
  media_asset_id uuid not null references app.media_asset (id),
  captured_at date,
  location text,
  sort_order integer not null default 0
);

create trigger education_kind
before insert or update on app.education
for each row execute function app.assert_content_kind('education');

create trigger experience_kind
before insert or update on app.experience
for each row execute function app.assert_content_kind('experience');

create trigger leadership_role_kind
before insert or update on app.leadership_role
for each row execute function app.assert_content_kind('leadership');

create trigger volunteering_role_kind
before insert or update on app.volunteering_role
for each row execute function app.assert_content_kind('volunteering');

create trigger project_kind
before insert or update on app.project
for each row execute function app.assert_content_kind('project');

create trigger skill_kind
before insert or update on app.skill
for each row execute function app.assert_content_kind('skill');

create trigger language_kind
before insert or update on app.language
for each row execute function app.assert_content_kind('language');

create trigger research_kind
before insert or update on app.research
for each row execute function app.assert_content_kind('research');

create trigger publication_kind
before insert or update on app.publication
for each row execute function app.assert_content_kind('publication');

create trigger credential_kind
before insert or update on app.credential
for each row execute function app.assert_content_kind('credential');

create trigger achievement_kind
before insert or update on app.achievement
for each row execute function app.assert_content_kind('achievement');

create trigger conference_kind
before insert or update on app.conference
for each row execute function app.assert_content_kind('conference');

create trigger timeline_entry_kind
before insert or update on app.timeline_entry
for each row execute function app.assert_content_kind('journey');

create trigger gallery_item_kind
before insert or update on app.gallery_item
for each row execute function app.assert_content_kind('gallery');

create index education_sort_idx on app.education (sort_order);
create index experience_sort_idx on app.experience (sort_order);
create index leadership_sort_idx on app.leadership_role (sort_order);
create index volunteering_sort_idx on app.volunteering_role (sort_order);
create index project_sort_idx on app.project (sort_order);
create index project_technology_technology_idx
on app.project_technology (technology_id);
create index project_metric_project_idx
on app.project_metric (project_id, sort_order);
create index skill_sort_idx on app.skill (sort_order);
create index language_sort_idx on app.language (sort_order);
create index evidence_content_idx
on app.evidence (content_item_id, sort_order)
where approved;
create index research_sort_idx on app.research (sort_order);
create index publication_sort_idx on app.publication (sort_order);
create index credential_sort_idx on app.credential (sort_order);
create index achievement_sort_idx on app.achievement (sort_order);
create index conference_sort_idx on app.conference (sort_order);
create index timeline_sort_idx on app.timeline_entry (sort_order);
create index gallery_media_idx on app.gallery_item (media_asset_id);
