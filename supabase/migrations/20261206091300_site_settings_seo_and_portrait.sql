-- Site settings, SEO Studio revisioning, Portrait Studio revision history,
-- and atomic share-link redemption helpers.

create table app.site_setting (
  key text primary key check (key ~ '^[a-z0-9_]+$'),
  value jsonb not null check (
    jsonb_typeof(value) in ('object', 'array', 'string', 'number', 'boolean')
  ),
  is_public boolean not null default false,
  description text,
  updated_by uuid references app.owner_account (id),
  updated_at timestamptz not null default now()
);

create trigger site_setting_updated_at
before update on app.site_setting
for each row execute function app.set_updated_at();

insert into app.site_setting (key, value, is_public, description)
values
  ('indexing_enabled', 'false'::jsonb, true, 'Global Phase 04 search indexing gate (locked off before release authorization).'),
  ('environment_mode', '"foundation"'::jsonb, true, 'Current platform foundation mode.'),
  ('canonical_domain_verified', 'false'::jsonb, true, 'Whether a production canonical domain has been verified by the owner.'),
  ('admin_maintenance_mode', 'false'::jsonb, false, 'Internal maintenance flag reserved for future administration.');

create table app.seo_revision (
  id uuid primary key default gen_random_uuid(),
  revision integer not null unique check (revision >= 1),
  status app.appearance_status not null default 'draft',
  schema_version integer not null default 1 check (schema_version = 1),
  config jsonb not null check (jsonb_typeof(config) = 'object'),
  based_on_revision_id uuid references app.seo_revision (id),
  created_by uuid references app.owner_account (id),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  check (status <> 'published' or published_at is not null),
  check (based_on_revision_id is null or based_on_revision_id <> id)
);

create table app.seo_publication (
  id smallint primary key default 1 check (id = 1),
  revision_id uuid not null unique references app.seo_revision (id),
  published_at timestamptz not null default now(),
  published_by uuid references app.owner_account (id)
);

create table app.seo_page_override (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references app.seo_revision (id) on delete cascade,
  route_key text not null check (
    route_key in (
      'home',
      'about',
      'projects',
      'research',
      'credentials',
      'journey',
      'contact'
    )
  ),
  locale app.locale not null,
  origin text not null default 'owner_manual' check (origin = 'owner_manual'),
  title text not null check (length(btrim(title)) between 1 and 120),
  description text not null check (length(btrim(description)) between 1 and 320),
  indexable boolean not null default false,
  sitemap_eligible boolean not null default false,
  social_media_id uuid references app.media_asset (id),
  unique (revision_id, route_key, locale)
);

create table app.seo_redirect (
  id uuid primary key default gen_random_uuid(),
  source_path text not null unique check (
    source_path ~ '^/[a-z0-9/_-]+$'
    and source_path !~ '^/(?:admin|api)(?:/|$)'
  ),
  target_path text not null check (
    target_path ~ '^/[a-z0-9/_-]+$'
    and target_path !~ '^/(?:admin|api)(?:/|$)'
  ),
  status_code smallint not null default 301 check (status_code in (301, 308)),
  active boolean not null default true,
  content_item_id uuid references app.content_item (id) on delete set null,
  created_by uuid references app.owner_account (id),
  created_at timestamptz not null default now(),
  check (source_path <> target_path)
);

create table app.portrait_revision (
  id uuid primary key default gen_random_uuid(),
  revision integer not null unique check (revision >= 1),
  status text not null default 'draft' check (
    status in ('draft', 'published', 'withdrawn', 'archived')
  ),
  original_media_asset_id uuid references app.media_asset (id),
  derivative_media_asset_id uuid references app.media_asset (id),
  crop jsonb not null default '{"x":0,"y":0,"width":100,"height":100}'::jsonb check (
    jsonb_typeof(crop) = 'object'
  ),
  desktop_placement jsonb not null default '{}'::jsonb check (
    jsonb_typeof(desktop_placement) = 'object'
  ),
  mobile_placement jsonb not null default '{}'::jsonb check (
    jsonb_typeof(mobile_placement) = 'object'
  ),
  background_treatment text not null default 'subtle-vignette' check (
    background_treatment in ('none', 'subtle-vignette', 'removed-bg-blend')
  ),
  background_removed boolean not null default false,
  effects jsonb not null default '{}'::jsonb check (
    jsonb_typeof(effects) = 'object'
  ),
  alt_text jsonb not null default '{}'::jsonb check (
    jsonb_typeof(alt_text) = 'object'
  ),
  page_visibility jsonb not null default '{"home":true}'::jsonb check (
    jsonb_typeof(page_visibility) = 'object'
  ),
  created_by uuid references app.owner_account (id),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  withdrawn_at timestamptz,
  check (
    derivative_media_asset_id is null
    or original_media_asset_id is null
    or derivative_media_asset_id <> original_media_asset_id
  ),
  check (status <> 'published' or (published_at is not null and withdrawn_at is null)),
  check (status <> 'withdrawn' or withdrawn_at is not null)
);

create function app.validate_seo_revision()
returns trigger
language plpgsql
as $$
declare
  key text;
  policy jsonb;
begin
  if new.config->>'schemaVersion' is distinct from new.schema_version::text then
    raise exception 'seo schemaVersion does not match the revision';
  end if;
  if new.config->>'baseline' is distinct from 'phase-04' then
    raise exception 'seo baseline must remain phase-04';
  end if;
  for key in
    select jsonb_object_keys(new.config)
  loop
    if key not in (
      'schemaVersion',
      'baseline',
      'indexingPolicy',
      'identity',
      'siteDefaults',
      'routes',
      'redirects'
    ) then
      raise exception 'seo key % is not allowed', key;
    end if;
  end loop;
  foreach key in array array[
    'indexingPolicy',
    'identity',
    'siteDefaults',
    'routes',
    'redirects'
  ] loop
    if not new.config ? key then
      raise exception 'seo key % is required', key;
    end if;
  end loop;
  policy := new.config->'indexingPolicy';
  if (policy->>'allowIndexing')::boolean is true then
    if policy->>'environment' is distinct from 'production'
       or nullif(btrim(coalesce(policy->>'verifiedDomain', '')), '') is null then
      raise exception 'indexing requires production environment and a verified domain';
    end if;
  end if;
  return new;
end;
$$;

create trigger seo_revision_guard
before insert or update on app.seo_revision
for each row execute function app.validate_seo_revision();

create function app.validate_seo_publication()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1
    from app.seo_revision revision
    where revision.id = new.revision_id
      and revision.status = 'published'
      and revision.schema_version = 1
  ) then
    raise exception 'seo revision % is not publishable', new.revision_id;
  end if;
  return new;
end;
$$;

create trigger seo_publication_guard
before insert or update on app.seo_publication
for each row execute function app.validate_seo_publication();

create function app.create_seo_draft(p_based_on uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid;
  source app.seo_revision;
  next_revision integer;
  draft_id uuid;
begin
  if not app.is_owner() then
    raise exception 'owner authorization required' using errcode = '42501';
  end if;
  account_id := app.current_account_id();

  if p_based_on is null then
    select * into source
    from app.seo_revision revision
    where revision.status = 'published'
    order by revision.revision desc
    limit 1;
  else
    select * into source
    from app.seo_revision revision
    where revision.id = p_based_on;
  end if;
  if source.id is null then
    raise exception 'no seo revision is available to copy';
  end if;

  select coalesce(max(revision), 0) + 1 into next_revision
  from app.seo_revision;

  insert into app.seo_revision (
    revision,
    status,
    schema_version,
    config,
    based_on_revision_id,
    created_by
  )
  values (
    next_revision,
    'draft',
    source.schema_version,
    source.config,
    source.id,
    account_id
  )
  returning id into draft_id;

  insert into app.seo_page_override (
    revision_id,
    route_key,
    locale,
    origin,
    title,
    description,
    indexable,
    sitemap_eligible,
    social_media_id
  )
  select
    draft_id,
    route_key,
    locale,
    origin,
    title,
    description,
    indexable,
    sitemap_eligible,
    social_media_id
  from app.seo_page_override
  where revision_id = source.id;

  insert into app.audit_event (
    actor_account_id,
    action,
    entity_type,
    entity_id,
    after
  )
  values (
    account_id,
    'seo.draft.create',
    'seo_revision',
    draft_id,
    jsonb_build_object('based_on', source.id, 'revision', next_revision)
  );

  return draft_id;
end;
$$;

create function app.publish_seo_revision(p_revision_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid;
  previous_revision uuid;
  target app.seo_revision;
begin
  if not app.is_owner() then
    raise exception 'owner authorization required' using errcode = '42501';
  end if;
  account_id := app.current_account_id();
  select * into target
  from app.seo_revision revision
  where revision.id = p_revision_id
  for update;
  if not found then
    raise exception 'seo revision % does not exist', p_revision_id;
  end if;
  if target.status <> 'draft' then
    raise exception 'only a draft seo revision can be published';
  end if;

  select revision_id into previous_revision
  from app.seo_publication
  where id = 1
  for update;

  if previous_revision = p_revision_id then
    raise exception 'seo revision % is already live', p_revision_id;
  end if;

  update app.seo_revision
  set status = 'published', published_at = now()
  where id = p_revision_id;

  if previous_revision is not null then
    update app.seo_revision
    set status = 'archived'
    where id = previous_revision;
  end if;

  insert into app.seo_publication (
    id,
    revision_id,
    published_at,
    published_by
  )
  values (1, p_revision_id, now(), account_id)
  on conflict (id) do update
  set revision_id = excluded.revision_id,
      published_at = excluded.published_at,
      published_by = excluded.published_by;

  insert into app.audit_event (
    actor_account_id,
    action,
    entity_type,
    entity_id,
    before,
    after
  )
  values (
    account_id,
    'seo.publish',
    'seo_revision',
    p_revision_id,
    jsonb_build_object('revision_id', previous_revision),
    jsonb_build_object('revision_id', p_revision_id)
  );
end;
$$;

create function app.rollback_seo_revision(p_source_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  draft_id uuid;
begin
  if not app.is_owner() then
    raise exception 'owner authorization required' using errcode = '42501';
  end if;
  draft_id := app.create_seo_draft(p_source_id);
  perform app.publish_seo_revision(draft_id);
  return draft_id;
end;
$$;

create function app.restore_default_seo()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  default_revision uuid;
begin
  if not app.is_owner() then
    raise exception 'owner authorization required' using errcode = '42501';
  end if;
  select id into default_revision
  from app.seo_revision
  order by revision asc
  limit 1;
  if default_revision is null then
    raise exception 'the default seo baseline is unavailable';
  end if;
  return app.rollback_seo_revision(default_revision);
end;
$$;

create function app.redeem_share_link(
  p_token_hash text,
  p_ip_hash text default null,
  p_user_agent_hash text default null
)
returns table (
  document_id uuid,
  bucket text,
  object_path text,
  download_allowed boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  link_row app.share_link;
  doc_row app.document;
  asset_row app.media_asset;
begin
  select * into link_row
  from app.share_link link
  where link.token_hash = p_token_hash
  for update;

  if not found then
    raise exception 'share link not found' using errcode = 'P0002';
  end if;
  if link_row.revoked_at is not null then
    raise exception 'share link has been revoked' using errcode = '42501';
  end if;
  if link_row.expires_at <= now() then
    raise exception 'share link has expired' using errcode = '42501';
  end if;
  if link_row.max_redemptions is not null
     and link_row.redemption_count >= link_row.max_redemptions then
    raise exception 'share link redemption limit reached' using errcode = '42501';
  end if;

  select * into doc_row
  from app.document doc
  where doc.id = link_row.document_id;
  if not found or doc_row.visibility = 'private' then
    raise exception 'document is not shareable' using errcode = '42501';
  end if;

  select * into asset_row
  from app.media_asset asset
  where asset.id = doc_row.media_asset_id;
  if not found then
    raise exception 'document media asset missing';
  end if;

  update app.share_link
  set redemption_count = redemption_count + 1
  where id = link_row.id;

  insert into app.share_redemption (share_link_id, ip_hash, user_agent_hash)
  values (link_row.id, p_ip_hash, p_user_agent_hash);

  return query
  select doc_row.id, asset_row.bucket, asset_row.object_path, doc_row.download_allowed;
end;
$$;

revoke all on function app.create_seo_draft(uuid) from public;
revoke all on function app.publish_seo_revision(uuid) from public;
revoke all on function app.rollback_seo_revision(uuid) from public;
revoke all on function app.restore_default_seo() from public;
revoke all on function app.redeem_share_link(text, text, text) from public, anon, authenticated;

grant execute on function app.create_seo_draft(uuid) to authenticated;
grant execute on function app.publish_seo_revision(uuid) to authenticated;
grant execute on function app.rollback_seo_revision(uuid) to authenticated;
grant execute on function app.restore_default_seo() to authenticated;
grant execute on function app.redeem_share_link(text, text, text) to service_role;

create index seo_revision_status_idx
on app.seo_revision (status)
where status = 'published';

create index seo_redirect_active_idx
on app.seo_redirect (source_path)
where active;

create index portrait_revision_status_idx
on app.portrait_revision (status, revision desc);

insert into app.seo_revision (
  id,
  revision,
  status,
  schema_version,
  config,
  created_at,
  published_at
)
values (
  '00000000-0000-4000-8000-000000000101',
  1,
  'published',
  1,
  $seo${
  "schemaVersion": 1,
  "baseline": "phase-04",
  "indexingPolicy": {
    "allowIndexing": false,
    "environment": "development",
    "verifiedDomain": null,
    "searchConsoleVerified": false,
    "bingVerified": false
  },
  "identity": {
    "brand": "eng.BZ",
    "canonicalNames": {
      "en": "Bashar Alzuraiqi",
      "ar": "بشار الزريقي",
      "tr": "Bashar Alzuraiqi"
    },
    "roleLabel": {
      "en": "Computer Engineering Student",
      "ar": "طالب هندسة حاسوب",
      "tr": "Bilgisayar Mühendisliği Öğrencisi"
    },
    "institution": {
      "en": "Atatürk University",
      "ar": "جامعة أتاتورك",
      "tr": "Atatürk Üniversitesi"
    },
    "alternateSpellings": [
      "Bashar Alzuraiqi",
      "بشار الزريقي",
      "eng.BZ",
      "Bashar Alzuraiqi Computer Engineering",
      "Bashar Alzuraiqi Atatürk University",
      "Bashar Alzuraiqi Atatürk Üniversitesi",
      "Bashar Alzuraiqi Bilgisayar Mühendisliği",
      "بشار الزريقي هندسة الحاسوب",
      "بشار الزريقي جامعة أتاتورك"
    ],
    "sameAs": [
      "https://github.com/Bashar-ALZURAIQI",
      "https://www.linkedin.com/in/bashar-alzuraiqi/"
    ]
  },
  "siteDefaults": {
    "titleTemplate": {
      "en": "{title} | eng.BZ",
      "ar": "{title} | eng.BZ",
      "tr": "{title} | eng.BZ"
    },
    "defaultDescription": {
      "en": "I study computer engineering and explore how software can solve practical problems.",
      "ar": "أدرس هندسة الحاسوب وأستكشف كيف يمكن للبرمجيات أن تحلّ مشكلات عملية.",
      "tr": "Bilgisayar mühendisliği okuyorum ve yazılımın günlük sorunlara nasıl çözüm sunabileceğini araştırıyorum."
    },
    "socialImage": "/social-preview",
    "twitterCard": "summary_large_image"
  },
  "routes": [
    {
      "route": "home",
      "path": "",
      "indexable": false,
      "sitemapEligible": true,
      "socialImage": "/social-preview",
      "translations": {
        "en": {
          "origin": "owner_manual",
          "title": "Bashar Alzuraiqi",
          "description": "Computer Engineering Student at Atatürk University. Engineering, research, software systems and verified work."
        },
        "ar": {
          "origin": "owner_manual",
          "title": "بشار الزريقي",
          "description": "طالب هندسة حاسوب في جامعة أتاتورك. الهندسة، البحث العلمي، الأنظمة البرمجية والأعمال الموثقة."
        },
        "tr": {
          "origin": "owner_manual",
          "title": "Bashar Alzuraiqi",
          "description": "Atatürk Üniversitesi Bilgisayar Mühendisliği Öğrencisi. Mühendislik, araştırma ve yazılım çalışmaları."
        }
      }
    },
    {
      "route": "about",
      "path": "/about",
      "indexable": false,
      "sitemapEligible": true,
      "socialImage": "/social-preview",
      "translations": {
        "en": {
          "origin": "owner_manual",
          "title": "About",
          "description": "Academic background, technical skills, languages and engineering focus of Bashar Alzuraiqi."
        },
        "ar": {
          "origin": "owner_manual",
          "title": "نبذة",
          "description": "الخلفية الأكاديمية والمهارات التقنية واللغات والاهتمامات الهندسية لبشار الزريقي."
        },
        "tr": {
          "origin": "owner_manual",
          "title": "Hakkımda",
          "description": "Bashar Alzuraiqi’nin akademik geçmişi, teknik becerileri, dilleri ve mühendislik odağı."
        }
      }
    },
    {
      "route": "projects",
      "path": "/projects",
      "indexable": false,
      "sitemapEligible": true,
      "socialImage": "/social-preview",
      "translations": {
        "en": {
          "origin": "owner_manual",
          "title": "Projects",
          "description": "Selected software engineering and computer engineering projects with verified evidence."
        },
        "ar": {
          "origin": "owner_manual",
          "title": "المشاريع",
          "description": "مشاريع مختارة في هندسة البرمجيات وهندسة الحاسوب مع شواهد موثقة."
        },
        "tr": {
          "origin": "owner_manual",
          "title": "Projeler",
          "description": "Doğrulanmış kanıtlarla seçilmiş yazılım ve bilgisayar mühendisliği projeleri."
        }
      }
    },
    {
      "route": "research",
      "path": "/research",
      "indexable": false,
      "sitemapEligible": true,
      "socialImage": "/social-preview",
      "translations": {
        "en": {
          "origin": "owner_manual",
          "title": "Research",
          "description": "Research interests, experiments, ongoing studies and technical publications."
        },
        "ar": {
          "origin": "owner_manual",
          "title": "البحث",
          "description": "الاهتمامات البحثية والتجارب والدراسات الجارية والمنشورات التقنية."
        },
        "tr": {
          "origin": "owner_manual",
          "title": "Araştırma",
          "description": "Araştırma ilgi alanları, deneyler, devam eden çalışmalar ve teknik yayınlar."
        }
      }
    },
    {
      "route": "credentials",
      "path": "/credentials",
      "indexable": false,
      "sitemapEligible": true,
      "socialImage": "/social-preview",
      "translations": {
        "en": {
          "origin": "owner_manual",
          "title": "Credentials",
          "description": "Verified certificates, academic honors, training records and achievements."
        },
        "ar": {
          "origin": "owner_manual",
          "title": "الشهادات",
          "description": "الشهادات الموثقة والتكريمات الأكاديمية والتدريب والإنجازات."
        },
        "tr": {
          "origin": "owner_manual",
          "title": "Belgeler",
          "description": "Doğrulanmış sertifikalar, akademik başarılar, eğitimler ve belgeler."
        }
      }
    },
    {
      "route": "journey",
      "path": "/journey",
      "indexable": false,
      "sitemapEligible": true,
      "socialImage": "/social-preview",
      "translations": {
        "en": {
          "origin": "owner_manual",
          "title": "Journey",
          "description": "Chronological academic, technical, leadership and community timeline."
        },
        "ar": {
          "origin": "owner_manual",
          "title": "المسيرة",
          "description": "السجل الزمني للمحطات الأكاديمية والتقنية والقيادية والمجتمعية."
        },
        "tr": {
          "origin": "owner_manual",
          "title": "Yolculuk",
          "description": "Akademik, teknik, liderlik ve topluluk kilometre taşlarının kronolojisi."
        }
      }
    },
    {
      "route": "contact",
      "path": "/contact",
      "indexable": false,
      "sitemapEligible": true,
      "socialImage": "/social-preview",
      "translations": {
        "en": {
          "origin": "owner_manual",
          "title": "Contact",
          "description": "Approved professional and academic contact channels for Bashar Alzuraiqi."
        },
        "ar": {
          "origin": "owner_manual",
          "title": "التواصل",
          "description": "قنوات التواصل المهنية والأكاديمية المعتمدة لبشار الزريقي."
        },
        "tr": {
          "origin": "owner_manual",
          "title": "İletişim",
          "description": "Bashar Alzuraiqi için onaylı profesyonel ve akademik iletişim kanalları."
        }
      }
    }
  ],
  "redirects": []
}$seo$::jsonb,
  now(),
  now()
);

insert into app.seo_publication (id, revision_id, published_at)
values (1, '00000000-0000-4000-8000-000000000101', now());
