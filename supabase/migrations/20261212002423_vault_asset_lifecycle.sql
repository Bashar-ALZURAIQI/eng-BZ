alter table app.media_asset add column archived_from app.media_status;

create function app.vault_owner_recent_mfa()
returns boolean language sql stable security invoker set search_path = '' as $$
  select app.is_owner() and exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) method
    where method->>'method' = 'totp'
      and jsonb_typeof(method->'timestamp') = 'number'
      and (method->>'timestamp')::numeric between extract(epoch from now() - interval '5 minutes')
        and extract(epoch from now() + interval '15 seconds')
  );
$$;
revoke all on function app.vault_owner_recent_mfa() from public, anon;
grant execute on function app.vault_owner_recent_mfa() to authenticated;

alter policy storage_registered_asset_staged_delete on storage.objects
using (
  not exists (
    select 1 from app.media_asset asset where asset.bucket = bucket_id and asset.object_path = name
      and (asset.validation_state <> 'deletion_pending' or not app.vault_owner_recent_mfa())
  )
);

create function app.vault_json_references(p_document jsonb, p_asset uuid)
returns boolean language sql immutable set search_path = '' as $$
  select exists (
    select 1 from jsonb_path_query(p_document, '$.** ? (@.type() == "string")') value
    where lower(value #>> '{}') = p_asset::text
  );
$$;
revoke all on function app.vault_json_references(jsonb,uuid) from public, anon, authenticated;

create function app.vault_dependencies(p_asset uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  dependency record;
  affected bigint;
  result jsonb := '{}'::jsonb;
begin
  if not app.is_owner() then return null; end if;
  for dependency in
    select relation.oid::regclass as table_name, relation.relname as label, attribute.attname as column_name
    from pg_constraint constraint_row
    join pg_class relation on relation.oid = constraint_row.conrelid
    join pg_attribute attribute on attribute.attrelid = relation.oid and attribute.attnum = constraint_row.conkey[1]
    where constraint_row.contype = 'f' and constraint_row.confrelid = 'app.media_asset'::regclass
      and relation.relnamespace = 'app'::regnamespace and cardinality(constraint_row.conkey) = 1
  loop
    execute format('select count(*) from %s where %I = $1', dependency.table_name, dependency.column_name)
      into affected using p_asset;
    if affected > 0 then
      result := result || jsonb_build_object(dependency.label,
        coalesce((result->>dependency.label)::bigint, 0) + affected);
    end if;
  end loop;

  select count(*) into affected from app.editorial_draft draft
    where app.vault_json_references(draft.metadata, p_asset);
  if affected > 0 then result := result || jsonb_build_object('editorial_draft', affected); end if;
  select count(*) into affected from app.content_version version
    where app.vault_json_references(version.snapshot, p_asset);
  if affected > 0 then result := result || jsonb_build_object('content_version', affected); end if;
  select count(*) into affected from app.content_translation translation
    where app.vault_json_references(translation.body, p_asset);
  if affected > 0 then result := result || jsonb_build_object('content_translation', affected); end if;
  select count(*) into affected from app.appearance_revision revision
    where app.vault_json_references(revision.config, p_asset);
  if affected > 0 then result := result || jsonb_build_object('appearance_revision', affected); end if;
  return result;
end;
$$;
revoke all on function app.vault_dependencies(uuid) from public, anon;
grant execute on function app.vault_dependencies(uuid) to authenticated;

create function public.admin_vault_dependencies(p_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select app.vault_dependencies(p_id);
$$;

create function app.vault_guard_new_dependency()
returns trigger language plpgsql security definer set search_path = '' as $$
declare target uuid := (to_jsonb(new)->>tg_argv[0])::uuid;
begin
  if target is not null then
    perform 1 from app.media_asset where id = target and validation_state <> 'deletion_pending' for share;
    if not found then raise sqlstate '55000'; end if;
  end if;
  return new;
end;
$$;
revoke all on function app.vault_guard_new_dependency() from public, anon, authenticated;

do $$
declare dependency record;
begin
  for dependency in
    select relation.oid::regclass as table_name, attribute.attname as column_name
    from pg_constraint constraint_row
    join pg_class relation on relation.oid = constraint_row.conrelid
    join pg_attribute attribute on attribute.attrelid = relation.oid and attribute.attnum = constraint_row.conkey[1]
    where constraint_row.contype = 'f' and constraint_row.confrelid = 'app.media_asset'::regclass
      and relation.relnamespace = 'app'::regnamespace and cardinality(constraint_row.conkey) = 1
  loop
    execute format('create trigger %I before insert or update of %I on %s
      for each row execute function app.vault_guard_new_dependency(%L)',
      'vault_guard_' || dependency.column_name, dependency.column_name, dependency.table_name, dependency.column_name);
  end loop;
end;
$$;

create function app.vault_guard_json_dependencies()
returns trigger language plpgsql security definer set search_path = '' as $$
declare target record;
begin
  for target in
    select asset.id, asset.validation_state
    from app.media_asset asset
    join (
      select distinct case when value #>> '{}' ~ '^[a-fA-F0-9-]{36}$'
        and value #>> '{}' ~ '^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$'
        then (value #>> '{}')::uuid end as id
      from jsonb_path_query(to_jsonb(new)->tg_argv[0], '$.** ? (@.type() == "string")') value
    ) reference on reference.id = asset.id
    order by asset.id for share of asset
  loop
    if target.validation_state = 'deletion_pending' then raise sqlstate '55000'; end if;
  end loop;
  return new;
end;
$$;
revoke all on function app.vault_guard_json_dependencies() from public, anon, authenticated;

create trigger vault_guard_editorial_json before insert or update of metadata on app.editorial_draft
for each row execute function app.vault_guard_json_dependencies('metadata');
create trigger vault_guard_translation_json before insert or update of body on app.content_translation
for each row execute function app.vault_guard_json_dependencies('body');
create trigger vault_guard_content_version_json before insert or update of snapshot on app.content_version
for each row execute function app.vault_guard_json_dependencies('snapshot');
create trigger vault_guard_appearance_json before insert or update of config on app.appearance_revision
for each row execute function app.vault_guard_json_dependencies('config');

create function app.vault_asset_has_live_use(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.media_asset asset
    where (asset.id = p_id or asset.derivative_of = p_id) and (
      app.is_live_portrait_derivative(asset.id)
      or app.has_live_public_attachment(asset.id)
      or app.is_live_public_attachment_document(asset.id)
      or exists (
        select 1 from app.gallery_item gallery
        join app.content_item item on item.id = gallery.content_item_id
        join app.content_publication publication on publication.content_item_id = item.id
        where gallery.media_asset_id = asset.id and item.status = 'published'
          and app.is_public_visibility(item.visibility)
      )
      or exists (
        select 1 from app.content_translation translation
        join app.content_publication publication on publication.content_item_id = translation.content_item_id
          and publication.published_revision = translation.revision
        join app.content_item item on item.id = publication.content_item_id
        where item.status = 'published' and app.is_public_visibility(item.visibility)
          and app.vault_json_references(translation.body, asset.id)
      )
      or exists (
        select 1 from app.document document join app.share_link link on link.document_id = document.id
        where document.media_asset_id = asset.id and link.revoked_at is null and link.expires_at > now()
          and (link.max_redemptions is null or link.redemption_count < link.max_redemptions)
      )
    )
  );
$$;
revoke all on function app.vault_asset_has_live_use(uuid) from public, anon, authenticated;

create function app.vault_guard_deletion_state()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.validation_state is distinct from old.validation_state and (
    new.validation_state = 'deletion_pending' or old.validation_state = 'deletion_pending'
  ) and coalesce(current_setting('app.vault_lifecycle', true), '') <> 'on'
  then raise sqlstate '55000'; end if;
  return new;
end;
$$;
revoke all on function app.vault_guard_deletion_state() from public, anon, authenticated;
create trigger vault_guard_deletion_state before update of validation_state
on app.media_asset for each row execute function app.vault_guard_deletion_state();

create function app.admin_vault_lifecycle(
  p_id uuid, p_action text, p_expected timestamptz, p_confirmation text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := app.current_account_id();
  asset app.media_asset%rowtype;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if p_action is null or p_action not in ('archive', 'restore', 'stage_delete', 'finish_delete') then
    raise sqlstate '22023';
  end if;
  if p_action in ('stage_delete', 'finish_delete')
    and (p_confirmation is distinct from 'DELETE' or not app.vault_owner_recent_mfa()) then
    raise sqlstate '42501';
  end if;
  if p_action <> 'finish_delete' and exists (
    select 1 from app.site_setting where key = 'admin_maintenance_mode' and value = 'true'::jsonb
  ) then raise sqlstate '55000'; end if;
  select * into asset from app.media_asset where id = p_id
    and bucket in ('eng-bz-originals','eng-bz-portraits','eng-bz-public-media','eng-bz-shared-documents','eng-bz-private-exports')
    for update;
  if not found then
    if p_action = 'finish_delete' then return jsonb_build_object('state', 'deleted'); end if;
    raise sqlstate 'P0002';
  end if;
  if asset.validation_state = 'deletion_pending' and p_action in ('archive', 'restore') then raise sqlstate '55000'; end if;
  if asset.validation_state <> 'deletion_pending' and asset.updated_at is distinct from p_expected then raise sqlstate '40001'; end if;

  if p_action = 'archive' then
    if asset.status = 'archived' or app.vault_asset_has_live_use(asset.id) then raise sqlstate '55000'; end if;
    update app.media_asset set status = 'archived', archived_from = asset.status where id = p_id;
  elsif p_action = 'restore' then
    if asset.status <> 'archived' or asset.archived_from is null then raise sqlstate '55000'; end if;
    if not exists (
      select 1 from storage.objects object where object.bucket_id = asset.bucket and object.name = asset.object_path
        and object.metadata->>'mimetype' = asset.mime_type and object.metadata->>'size' = asset.byte_size::text
        and (asset.attested_storage_id is null or (
          object.id = asset.attested_storage_id and object.version = asset.attested_storage_version
        ))
    ) then raise sqlstate '55000'; end if;
    update app.media_asset set status = asset.archived_from, archived_from = null where id = p_id;
  else
    if asset.status <> 'archived' or app.vault_dependencies(asset.id) <> '{}'::jsonb
      or app.vault_asset_has_live_use(asset.id) then raise sqlstate '55000'; end if;
    if p_action = 'stage_delete' then
      if asset.validation_state <> 'deletion_pending' then
        perform set_config('app.vault_lifecycle', 'on', true);
        update app.media_asset set validation_state = 'deletion_pending' where id = p_id;
        insert into app.audit_event (actor_account_id, action, entity_type, entity_id)
        values (actor, 'vault.delete.stage', 'media_asset', p_id);
      end if;
      return jsonb_build_object('state','deletion_pending','bucket',asset.bucket,'path',asset.object_path);
    end if;

    if asset.validation_state <> 'deletion_pending' or exists (
      select 1 from storage.objects object where object.bucket_id = asset.bucket and object.name = asset.object_path
    ) then raise sqlstate '55000'; end if;
    delete from app.media_asset where id = p_id;
    insert into app.audit_event (actor_account_id, action, entity_type, entity_id)
    values (actor, 'vault.delete.finish', 'media_asset', p_id);
    return jsonb_build_object('state','deleted');
  end if;
  insert into app.audit_event (actor_account_id, action, entity_type, entity_id)
  values (actor, 'vault.' || p_action, 'media_asset', p_id);
  return jsonb_build_object('state','saved');
end;
$$;

create function public.admin_vault_lifecycle(
  p_id uuid, p_action text, p_expected timestamptz, p_confirmation text default null
)
returns jsonb language sql security invoker set search_path = '' as $$
  select app.admin_vault_lifecycle(p_id, p_action, p_expected, p_confirmation);
$$;

revoke all on function app.admin_vault_lifecycle(uuid,text,timestamptz,text),
  public.admin_vault_lifecycle(uuid,text,timestamptz,text), public.admin_vault_dependencies(uuid) from public, anon;
grant execute on function app.admin_vault_lifecycle(uuid,text,timestamptz,text),
  public.admin_vault_lifecycle(uuid,text,timestamptz,text), public.admin_vault_dependencies(uuid) to authenticated;

create or replace function app.admin_validate_attachments(p_attachments jsonb, p_lock boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  attachment record;
begin
  if jsonb_typeof(p_attachments) is distinct from 'array' or jsonb_array_length(p_attachments) > 30 then
    raise sqlstate '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_attachments) as entries(id uuid, access app.visibility)
    group by id having count(*) > 1
  ) then
    raise sqlstate '22023';
  end if;
  if p_lock then
    perform 1 from app.media_asset asset
    where asset.id in (
      select id from jsonb_to_recordset(p_attachments) as entries(id uuid)
      union
      select rendition.derivative_of from app.media_asset rendition
      join jsonb_to_recordset(p_attachments) as entries(id uuid) on entries.id = rendition.id
    )
    order by asset.id for no key update;
  end if;
  for attachment in select id, access from jsonb_to_recordset(p_attachments) as entries(id uuid, access app.visibility) order by id loop
    if not app.admin_attachment_available(attachment.id, attachment.access) then
      raise sqlstate '22023';
    end if;
  end loop;
end;
$$;

create function app.vault_guard_public_attachment_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'approved' and old.validation_state = 'validated'
    and (new.status <> 'approved' or new.validation_state <> 'validated')
    and exists (
      select 1 from app.media_asset rendition
      where (rendition.id = old.id or rendition.derivative_of = old.id)
        and (app.has_live_public_attachment(rendition.id) or app.is_live_public_attachment_document(rendition.id))
    ) then raise sqlstate '55000'; end if;
  return new;
end;
$$;
revoke all on function app.vault_guard_public_attachment_review() from public, anon, authenticated;
create trigger vault_guard_public_attachment_review before update of status,validation_state on app.media_asset
for each row execute function app.vault_guard_public_attachment_review();
