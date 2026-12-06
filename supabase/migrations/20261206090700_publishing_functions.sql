-- Revision guards and atomic publishing. The database repeats the critical
-- gate checks so a direct write cannot bypass the application contract.

create function app.validate_translation_review()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1
    from app.content_translation translation
    where translation.id = new.content_translation_id
      and translation.revision = new.revision
  ) then
    raise exception 'review revision % does not match translation %',
      new.revision, new.content_translation_id;
  end if;
  if not exists (
    select 1
    from app.owner_account account
    where account.id = new.reviewer_account_id
      and account.is_active
  ) then
    raise exception 'reviewer % is not an active owner account',
      new.reviewer_account_id;
  end if;
  return new;
end;
$$;

create trigger translation_review_guard
before insert or update on app.translation_review
for each row execute function app.validate_translation_review();

create function app.guard_translation_edit()
returns trigger
language plpgsql
as $$
declare
  editorial_changed boolean;
  is_published boolean;
begin
  if new.content_item_id <> old.content_item_id or new.locale <> old.locale then
    raise exception 'translation identity cannot change';
  end if;
  if new.revision < old.revision then
    raise exception 'translation revision cannot move backwards';
  end if;
  editorial_changed :=
    new.title is distinct from old.title
    or new.summary is distinct from old.summary
    or new.body is distinct from old.body
    or new.complete is distinct from old.complete;
  if not editorial_changed then
    return new;
  end if;
  select exists (
    select 1
    from app.content_publication publication
    where publication.content_item_id = old.content_item_id
      and publication.published_revision = old.revision
  ) into is_published;
  if is_published then
    raise exception
      'published revision % is immutable; create a new revision for edits',
      old.revision;
  end if;
  if new.revision = old.revision then
    delete from app.translation_review review
    where review.content_translation_id = old.id
      and review.revision = old.revision;
  end if;
  return new;
end;
$$;

create trigger content_translation_guard
before update on app.content_translation
for each row execute function app.guard_translation_edit();

create function app.guard_content_item_status()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'published' and not exists (
    select 1 from app.content_publication publication
    where publication.content_item_id = new.id
  ) then
    raise exception 'publish content item % through app.publish_content_item', new.id;
  end if;
  if tg_op = 'UPDATE'
    and old.status = 'published'
    and new.status <> 'published'
    and exists (
      select 1 from app.content_publication publication
      where publication.content_item_id = new.id
    ) then
    raise exception 'unpublish content item % through app.unpublish_content_item', new.id;
  end if;
  return new;
end;
$$;

create trigger content_item_status_guard
before insert or update on app.content_item
for each row execute function app.guard_content_item_status();

create function app.validate_content_publication()
returns trigger
language plpgsql
as $$
declare
  missing text;
begin
  perform 1 from app.content_item item
  where item.id = new.content_item_id
  for update;
  if not found then
    raise exception 'content item % does not exist', new.content_item_id;
  end if;
  select string_agg(target_locale::text, ', ' order by target_locale::text)
  into missing
  from unnest(enum_range(null::app.locale)) target_locale
  where not exists (
    select 1
    from app.content_translation translation
    join app.translation_review review
      on review.content_translation_id = translation.id
      and review.revision = translation.revision
      and review.decision = 'approved'
    where translation.content_item_id = new.content_item_id
      and translation.locale = target_locale
      and translation.revision = new.published_revision
      and translation.complete
      and translation.origin = 'owner_manual'
  );
  if missing is not null then
    raise exception
      'revision % is incomplete or unreviewed for: %',
      new.published_revision, missing;
  end if;
  return new;
end;
$$;

create trigger content_publication_guard
before insert or update on app.content_publication
for each row execute function app.validate_content_publication();

create function app.publish_content_item(
  p_item_id uuid,
  p_revision integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid;
  snapshot jsonb;
begin
  if not app.is_owner() then
    raise exception 'owner authorization required' using errcode = '42501';
  end if;
  account_id := app.current_account_id();
  perform 1 from app.content_item item
  where item.id = p_item_id
  for update;
  if not found then
    raise exception 'content item % does not exist', p_item_id;
  end if;

  select jsonb_build_object(
    'revision', p_revision,
    'item', to_jsonb(item),
    'translations', coalesce(
      jsonb_agg(to_jsonb(translation) order by translation.locale),
      '[]'::jsonb
    )
  )
  into snapshot
  from app.content_item item
  left join app.content_translation translation
    on translation.content_item_id = item.id
    and translation.revision = p_revision
  where item.id = p_item_id
  group by item.id;

  insert into app.content_publication (
    content_item_id,
    published_revision,
    published_at,
    published_by
  )
  values (p_item_id, p_revision, now(), account_id)
  on conflict (content_item_id) do update
  set published_revision = excluded.published_revision,
      published_at = excluded.published_at,
      published_by = excluded.published_by;

  insert into app.content_version (
    content_item_id,
    revision,
    snapshot,
    created_by
  )
  values (p_item_id, p_revision, snapshot, account_id)
  on conflict (content_item_id, revision) do update
  set snapshot = excluded.snapshot;

  update app.content_item
  set status = 'published'
  where id = p_item_id;

  insert into app.audit_event (
    actor_account_id,
    action,
    entity_type,
    entity_id,
    after
  )
  values (
    account_id,
    'content.publish',
    'content_item',
    p_item_id,
    jsonb_build_object('revision', p_revision)
  );
end;
$$;

create function app.unpublish_content_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid;
  previous_revision integer;
begin
  if not app.is_owner() then
    raise exception 'owner authorization required' using errcode = '42501';
  end if;
  account_id := app.current_account_id();
  perform 1 from app.content_item item
  where item.id = p_item_id
  for update;
  if not found then
    raise exception 'content item % does not exist', p_item_id;
  end if;
  select published_revision into previous_revision
  from app.content_publication
  where content_item_id = p_item_id;
  delete from app.content_publication where content_item_id = p_item_id;
  update app.content_item
  set status = 'archived'
  where id = p_item_id;
  insert into app.audit_event (
    actor_account_id,
    action,
    entity_type,
    entity_id,
    before
  )
  values (
    account_id,
    'content.unpublish',
    'content_item',
    p_item_id,
    jsonb_build_object('revision', previous_revision)
  );
end;
$$;

create function app.validate_appearance_revision()
returns trigger
language plpgsql
as $$
declare
  key text;
begin
  if new.config->>'schemaVersion' is distinct from new.schema_version::text then
    raise exception 'appearance schemaVersion does not match the revision';
  end if;
  if new.config->>'baseline' is distinct from 'phase-03.3' then
    raise exception 'appearance baseline must remain phase-03.3';
  end if;
  for key in
    select jsonb_object_keys(new.config)
  loop
    if key not in (
      'schemaVersion',
      'baseline',
      'defaultTheme',
      'palettes',
      'typography',
      'layout',
      'shape',
      'header',
      'footer',
      'internalPages',
      'home',
      'featured',
      'brand',
      'portrait',
      'motion',
      'pageOverrides'
    ) then
      raise exception 'appearance key % is not allowed', key;
    end if;
  end loop;
  foreach key in array array[
    'defaultTheme',
    'palettes',
    'typography',
    'layout',
    'shape',
    'header',
    'footer',
    'internalPages',
    'home',
    'featured',
    'brand',
    'portrait',
    'motion',
    'pageOverrides'
  ] loop
    if not new.config ? key then
      raise exception 'appearance key % is required', key;
    end if;
  end loop;
  return new;
end;
$$;

create trigger appearance_revision_guard
before insert or update on app.appearance_revision
for each row execute function app.validate_appearance_revision();

create function app.validate_appearance_publication()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1
    from app.appearance_revision revision
    where revision.id = new.revision_id
      and revision.status = 'published'
      and revision.schema_version = 1
  ) then
    raise exception 'appearance revision % is not publishable', new.revision_id;
  end if;
  return new;
end;
$$;

create trigger appearance_publication_guard
before insert or update on app.appearance_publication
for each row execute function app.validate_appearance_publication();

create function app.publish_appearance_revision(p_revision_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid;
  previous_revision uuid;
  target app.appearance_revision;
begin
  if not app.is_owner() then
    raise exception 'owner authorization required' using errcode = '42501';
  end if;
  account_id := app.current_account_id();
  select * into target
  from app.appearance_revision revision
  where revision.id = p_revision_id
  for update;
  if not found then
    raise exception 'appearance revision % does not exist', p_revision_id;
  end if;
  if target.status <> 'draft' then
    raise exception 'only a draft appearance revision can be published';
  end if;

  select revision_id into previous_revision
  from app.appearance_publication
  where id = 1
  for update;

  if previous_revision = p_revision_id then
    raise exception 'appearance revision % is already live', p_revision_id;
  end if;

  update app.appearance_revision
  set status = 'published', published_at = now()
  where id = p_revision_id;

  if previous_revision is not null then
    update app.appearance_revision
    set status = 'archived'
    where id = previous_revision;
  end if;

  insert into app.appearance_publication (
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
    'appearance.publish',
    'appearance_revision',
    p_revision_id,
    jsonb_build_object('revision_id', previous_revision),
    jsonb_build_object('revision_id', p_revision_id)
  );
end;
$$;

create function app.create_appearance_draft(
  p_preset_id uuid,
  p_based_on uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid;
  source app.appearance_revision;
  next_revision integer;
  draft_id uuid;
begin
  if not app.is_owner() then
    raise exception 'owner authorization required' using errcode = '42501';
  end if;
  account_id := app.current_account_id();

  if p_based_on is null then
    select * into source
    from app.appearance_revision revision
    where revision.preset_id = p_preset_id
      and revision.status = 'published'
    order by revision.revision desc
    limit 1;
  else
    select * into source
    from app.appearance_revision revision
    where revision.id = p_based_on
      and revision.preset_id = p_preset_id;
  end if;
  if source.id is null then
    raise exception 'no appearance revision is available to copy';
  end if;

  select coalesce(max(revision), 0) + 1 into next_revision
  from app.appearance_revision
  where preset_id = p_preset_id;

  insert into app.appearance_revision (
    preset_id,
    revision,
    status,
    schema_version,
    config,
    based_on_revision_id,
    created_by
  )
  values (
    p_preset_id,
    next_revision,
    'draft',
    source.schema_version,
    source.config,
    source.id,
    account_id
  )
  returning id into draft_id;

  insert into app.page_section (
    revision_id,
    page_key,
    section_key,
    position,
    visible,
    content_item_id,
    config
  )
  select draft_id, page_key, section_key, position, visible, content_item_id, config
  from app.page_section
  where revision_id = source.id;

  insert into app.featured_content (
    revision_id,
    section_key,
    content_item_id,
    position
  )
  select draft_id, section_key, content_item_id, position
  from app.featured_content
  where revision_id = source.id;

  insert into app.appearance_page_override (
    revision_id,
    page_key,
    locale,
    theme,
    config
  )
  select draft_id, page_key, locale, theme, config
  from app.appearance_page_override
  where revision_id = source.id;

  insert into app.appearance_asset (
    revision_id,
    media_asset_id,
    role
  )
  select draft_id, media_asset_id, role
  from app.appearance_asset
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
    'appearance.draft.create',
    'appearance_revision',
    draft_id,
    jsonb_build_object('based_on', source.id, 'revision', next_revision)
  );

  return draft_id;
end;
$$;

create function app.rollback_appearance_revision(p_source_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  source app.appearance_revision;
  draft_id uuid;
begin
  if not app.is_owner() then
    raise exception 'owner authorization required' using errcode = '42501';
  end if;
  select * into source
  from app.appearance_revision revision
  where revision.id = p_source_id;
  if not found then
    raise exception 'appearance revision % does not exist', p_source_id;
  end if;
  draft_id := app.create_appearance_draft(source.preset_id, p_source_id);
  perform app.publish_appearance_revision(draft_id);
  return draft_id;
end;
$$;

create function app.restore_default_appearance()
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
  -- Revisions are immutable snapshots. The default preset's first revision is
  -- the approved Phase 03.3 baseline, so restore always targets it.
  select revision.id into default_revision
  from app.appearance_preset preset
  join app.appearance_revision revision on revision.preset_id = preset.id
  where preset.is_default
    and preset.archived_at is null
  order by revision.revision asc
  limit 1;
  if default_revision is null then
    raise exception 'the approved default appearance is unavailable';
  end if;
  return app.rollback_appearance_revision(default_revision);
end;
$$;

revoke all on function app.publish_content_item(uuid, integer) from public;
revoke all on function app.unpublish_content_item(uuid) from public;
revoke all on function app.publish_appearance_revision(uuid) from public;
revoke all on function app.create_appearance_draft(uuid, uuid) from public;
revoke all on function app.rollback_appearance_revision(uuid) from public;
revoke all on function app.restore_default_appearance() from public;
grant execute on function app.publish_content_item(uuid, integer) to authenticated;
grant execute on function app.unpublish_content_item(uuid) to authenticated;
grant execute on function app.publish_appearance_revision(uuid) to authenticated;
grant execute on function app.create_appearance_draft(uuid, uuid) to authenticated;
grant execute on function app.rollback_appearance_revision(uuid) to authenticated;
grant execute on function app.restore_default_appearance() to authenticated;
