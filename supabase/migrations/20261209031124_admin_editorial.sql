-- Canonical metadata stays live until the next reviewed publication. Draft
-- metadata is stored once per record and translations keep their own history.
create table app.editorial_draft (
  content_item_id uuid primary key references app.content_item(id) on delete cascade,
  metadata jsonb not null check (jsonb_typeof(metadata) = 'object')
);
alter table app.editorial_draft enable row level security;
grant select on app.editorial_draft to authenticated;
create policy editorial_draft_owner_select on app.editorial_draft for select to authenticated using ((select app.is_owner()));

create function app.admin_subtype(p_kind app.content_kind)
returns text language sql immutable set search_path = '' as $$
  select case p_kind when 'leadership' then 'leadership_role' when 'volunteering' then 'volunteering_role'
    when 'journey' then 'timeline_entry' when 'gallery' then 'gallery_item' else p_kind::text end;
$$;

create function app.admin_subtype_fields(p_id uuid, p_kind app.content_kind)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  if not app.is_owner() then return null; end if;
  execute format('select to_jsonb(row) - array[''content_item_id'', ''created_at'', ''updated_at'', ''portrait_media_id''] from app.%I row where content_item_id = $1', app.admin_subtype(p_kind)) into result using p_id;
  return coalesce(result, '{}'::jsonb);
end;
$$;

create function app.admin_apply_subtype(p_id uuid, p_kind app.content_kind, p_fields jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  target text := app.admin_subtype(p_kind);
  key text;
  columns text;
  assignments text;
  source_columns text;
begin
  if not app.is_owner() then raise sqlstate '42501'; end if;
  if jsonb_typeof(p_fields) is distinct from 'object' or length(p_fields::text) > 12000 then raise sqlstate '22023'; end if;
  for key in select jsonb_object_keys(p_fields) loop
    if key in ('content_item_id','created_at','updated_at','portrait_media_id') or not exists (
      select 1 from pg_catalog.pg_attribute col where col.attrelid = to_regclass(format('app.%I', target)) and col.attnum > 0 and not col.attisdropped and col.attname = key
    ) then raise sqlstate '22023'; end if;
    if key ~ '(url|doi)$' and key <> 'doi' and p_fields->>key is not null and p_fields->>key !~ '^https://[a-zA-Z0-9.-]+(:[0-9]+)?([/?#][^[:space:]\\]*)?$' then raise sqlstate '22023'; end if;
  end loop;
  if p_kind = 'gallery' and not exists (
    select 1 from app.media_asset media where media.id = (p_fields->>'media_asset_id')::uuid and media.status = 'approved'
      and not media.is_original and media.kind = 'image' and app.is_public_visibility(media.visibility)
  ) then raise sqlstate '22023'; end if;
  select string_agg(format('%I', k), ', '), string_agg(format('%I = excluded.%I', k, k), ', '), string_agg(format('input.%I', k), ', ')
    into columns, assignments, source_columns from jsonb_object_keys(p_fields) k;
  if columns is null then
    execute format('insert into app.%I (content_item_id) values ($1) on conflict do nothing', target) using p_id;
  else
    execute format('insert into app.%I (content_item_id, %s) select $1, %s from jsonb_populate_record(null::app.%I, $2) input on conflict (content_item_id) do update set %s', target, columns, source_columns, target, assignments) using p_id, p_fields;
  end if;
end;
$$;

revoke all on function app.admin_apply_subtype(uuid, app.content_kind, jsonb) from public, anon, authenticated;

create function public.admin_records(p_locale text, p_query text, p_kind text, p_status text, p_sort text, p_offset integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with matching as materialized (
    select item.id, item.slug, item.kind, item.status, item.visibility, item.updated_at,
      item.featured, item.sort_order, translation.title
    from app.content_item item
    left join lateral (
      select row.title from app.content_translation row where row.content_item_id = item.id and row.locale = p_locale::app.locale
      order by row.revision desc limit 1
    ) translation on true
    where app.is_owner() and (p_kind = '' or item.kind::text = p_kind)
      and (p_status = '' or item.status::text = p_status)
      and (strpos(lower(item.slug), lower(left(p_query, 120))) > 0 or strpos(lower(coalesce(translation.title, '')), lower(left(p_query, 120))) > 0)
  )
  select case when app.is_owner() then jsonb_build_object('total', (select count(*) from matching), 'records', coalesce((
    select jsonb_agg(to_jsonb(page)) from (select * from matching order by
      case when p_sort = 'order' then sort_order end, case when p_sort = 'title' then lower(title) end,
      updated_at desc, id limit 20 offset greatest(0, least(p_offset, 10000))) page
  ), '[]'::jsonb)) else null end;
$$;

create function public.admin_record(p_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('item', to_jsonb(item), 'metadata', coalesce(draft.metadata, jsonb_build_object(
    'visibility', item.visibility, 'sort', item.sort_order, 'featured', item.featured, 'fields', app.admin_subtype_fields(item.id,item.kind))),
    'revision', latest.revision, 'live', published.published_revision,
    'translations', coalesce((select jsonb_object_agg(t.locale, jsonb_build_object('title',t.title,'summary',t.summary,'body',t.body,'complete',t.complete,'review',r.decision))
      from app.content_translation t left join app.translation_review r on r.content_translation_id=t.id and r.revision=t.revision
      where t.content_item_id=item.id and t.revision=latest.revision), '{}'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object('revision',v.revision,'created_at',v.created_at,'snapshot',v.snapshot) order by v.revision desc)
      from (select * from app.content_version where content_item_id=item.id order by revision desc limit 15) v), '[]'::jsonb))
  from app.content_item item
  left join app.editorial_draft draft on draft.content_item_id=item.id
  left join app.content_publication published on published.content_item_id=item.id
  left join lateral (select coalesce(max(revision),0) as revision from app.content_translation where content_item_id=item.id) latest on true
  where app.is_owner() and item.id=p_id;
$$;

create function app.admin_validate_blocks(p_blocks jsonb)
returns void language plpgsql stable security invoker set search_path = '' as $$
declare
  block jsonb;
  href text;
begin
  if jsonb_typeof(p_blocks) is distinct from 'array' or jsonb_array_length(p_blocks)>100 or length(p_blocks::text)>60000 then raise sqlstate '22023'; end if;
  for block in select value from jsonb_array_elements(p_blocks) loop
    if jsonb_typeof(block) is distinct from 'object' or coalesce(block->>'type','') not in ('heading','paragraph','list','quote','code','table','image') then raise sqlstate '22023'; end if;
    if block->>'type' = 'image' and not exists (
      select 1 from app.media_asset asset where asset.id::text = block->>'assetId' and asset.status='approved' and not asset.is_original
        and asset.kind='image' and app.is_public_visibility(asset.visibility) and length(btrim(coalesce(block->>'alt',''))) > 0
    ) then raise sqlstate '22023'; end if;
  end loop;
  for href in select value #>> '{}' from jsonb_path_query(p_blocks, '$.**.href') value loop
    if href is null or (href !~ '^/([^/[:space:]\\][^[:space:]\\]*)?$' and href !~ '^https://[a-zA-Z0-9.-]+(:[0-9]+)?([/?#][^[:space:]\\]*)?$') then raise sqlstate '22023'; end if;
  end loop;
end;
$$;

create function app.admin_edit_record(p_action text, p_id uuid, p_expected timestamptz, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := app.current_account_id();
  item app.content_item%rowtype;
  draft jsonb;
  version jsonb;
  languages jsonb;
  localized jsonb;
  target app.locale;
  current_revision integer;
  translation_id uuid;
  requested uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb) then raise sqlstate '55000'; end if;
  if p_action = 'create' then
    requested := (p_data->>'id')::uuid;
    if requested is null or length(coalesce(p_data->>'slug','')) not between 1 and 100 then raise sqlstate '22023'; end if;
    insert into app.content_item(id,kind,slug) values (requested,(p_data->>'kind')::app.content_kind,p_data->>'slug') on conflict (id) do nothing;
    if not found then
      if exists(select 1 from app.content_item where id=requested and kind::text=p_data->>'kind' and slug=p_data->>'slug') then return requested; end if;
      raise sqlstate '23505';
    end if;
    p_id := requested;
  end if;

  select * into item from app.content_item where id=p_id for update;
  if not found then raise sqlstate 'P0002'; end if;
  if p_action <> 'create' and item.updated_at is distinct from p_expected then raise sqlstate '40001'; end if;
  select coalesce(max(revision),0) into current_revision from app.content_translation where content_item_id=p_id;
  select metadata into draft from app.editorial_draft where content_item_id=p_id;

  if p_action in ('save', 'restore_version') then
    if item.status='archived' then raise sqlstate '22023'; end if;
    if p_action='restore_version' then
      select snapshot into version from app.content_version where content_item_id=p_id and revision=(p_data->>'revision')::integer;
      if not found then raise sqlstate 'P0002'; end if;
      select jsonb_object_agg(v->>'locale',v) into languages from jsonb_array_elements(version->'translations') v;
      draft := coalesce(version->'editorial', jsonb_build_object('visibility',item.visibility,'sort',item.sort_order,'featured',item.featured,'fields',app.admin_subtype_fields(item.id,item.kind)));
    else
      draft := p_data->'metadata';
      languages := p_data->'translations';
    end if;
    if jsonb_typeof(draft) is distinct from 'object' or jsonb_typeof(draft->'fields') is distinct from 'object'
       or jsonb_typeof(draft->'featured') is distinct from 'boolean' or draft->>'visibility' is null
       or (draft->>'sort')::integer not between -100000 and 100000 or draft->>'sort' is null
       or length(draft::text)>14000 or jsonb_typeof(languages) is distinct from 'object' then raise sqlstate '22023'; end if;
    perform (draft->>'visibility')::app.visibility;
    if current_revision=0 or p_action='restore_version' or exists(select 1 from app.content_version where content_item_id=p_id and revision=current_revision) then
      current_revision := current_revision + 1;
    end if;
    foreach target in array enum_range(null::app.locale) loop
      localized := languages->target::text;
      if jsonb_typeof(localized) is distinct from 'object' then raise sqlstate '22023'; end if;
      perform app.admin_validate_blocks(localized->'body'->'blocks');
      insert into app.content_translation(content_item_id,locale,revision,title,summary,body,complete)
      values(p_id,target,current_revision,coalesce(localized->>'title',''),coalesce(localized->>'summary',''),jsonb_build_object('blocks',localized->'body'->'blocks'),
        length(btrim(coalesce(localized->>'title','')))>0 and length(btrim(coalesce(localized->>'summary','')))>0)
      on conflict (content_item_id,locale,revision) do update set title=excluded.title,summary=excluded.summary,body=excluded.body,complete=excluded.complete;
    end loop;
    insert into app.editorial_draft values(p_id,draft) on conflict (content_item_id) do update set metadata=excluded.metadata;
  elsif p_action='review' then
    if item.status='archived' or current_revision<>(p_data->>'revision')::integer then raise sqlstate '40001'; end if;
    select id into translation_id from app.content_translation where content_item_id=p_id and revision=current_revision and locale=(p_data->>'locale')::app.locale and complete;
    if translation_id is null then raise sqlstate '22023'; end if;
    insert into app.translation_review(content_translation_id,revision,decision,reviewer_account_id)
      values(translation_id,current_revision,'approved',actor) on conflict (content_translation_id,revision) do update set decision='approved',reviewer_account_id=actor;
  elsif p_action='publish' then
    if item.status='archived' or draft is null or current_revision<>(p_data->>'revision')::integer
       or exists(select 1 from app.content_version where content_item_id=p_id and revision=current_revision) then raise sqlstate '22023'; end if;
    perform app.admin_apply_subtype(p_id,item.kind,draft->'fields');
    update app.content_item set visibility=(draft->>'visibility')::app.visibility,sort_order=(draft->>'sort')::integer,featured=(draft->>'featured')::boolean where id=p_id;
    perform app.publish_content_item(p_id,current_revision);
    update app.content_version set snapshot=snapshot || jsonb_build_object('editorial',draft) where content_item_id=p_id and revision=current_revision;
    delete from app.editorial_draft where content_item_id=p_id;
    return p_id;
  elsif p_action in ('withdraw','archive') then
    if item.status='published' then perform app.unpublish_content_item(p_id); end if;
    update app.content_item set status=case when p_action='archive' then 'archived'::app.publication_status else 'draft'::app.publication_status end where id=p_id;
  elsif p_action='restore' then
    if item.status<>'archived' then raise sqlstate '22023'; end if;
    update app.content_item set status='draft' where id=p_id;
  elsif p_action <> 'create' then raise sqlstate '22023';
  end if;

  update app.content_item set updated_at=now() where id=p_id;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id) values(actor,'content.'||p_action,'content_item',p_id);
  return p_id;
end;
$$;

create function public.admin_edit_record(p_action text, p_id uuid, p_expected timestamptz, p_data jsonb)
returns uuid language sql security invoker set search_path = '' as $$
  select app.admin_edit_record(p_action,p_id,p_expected,p_data);
$$;

revoke all on function app.admin_subtype(app.content_kind), app.admin_subtype_fields(uuid,app.content_kind), app.admin_validate_blocks(jsonb), app.admin_edit_record(text,uuid,timestamptz,jsonb),
  public.admin_records(text,text,text,text,text,integer), public.admin_record(uuid), public.admin_edit_record(text,uuid,timestamptz,jsonb) from public,anon;
grant execute on function app.admin_subtype(app.content_kind), app.admin_subtype_fields(uuid,app.content_kind), app.admin_edit_record(text,uuid,timestamptz,jsonb),
  public.admin_records(text,text,text,text,text,integer), public.admin_record(uuid), public.admin_edit_record(text,uuid,timestamptz,jsonb) to authenticated;

create function public.admin_references()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when app.is_owner() then jsonb_build_object(
    'organizations', coalesce((select jsonb_agg(to_jsonb(o) order by o.name) from (select id, name from app.organization order by name,id limit 200) o), '[]'::jsonb),
    'media', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at desc) from (
      select a.id,a.kind,a.width,a.height,a.created_at, a.derivative_of is not null as derivative
      from app.media_asset a where a.status='approved' and not a.is_original and a.kind in ('image','portrait','brand','social')
        and a.bucket='eng-bz-public-media' and app.is_public_visibility(a.visibility) order by a.created_at desc limit 150
    ) m), '[]'::jsonb)
  ) else null end;
$$;

create function public.admin_organizations()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when app.is_owner() then coalesce(jsonb_agg(to_jsonb(o) order by o.name),'[]'::jsonb) else null end
  from (select id,slug,name,kind,url,location,verification,visibility,approved,updated_at from app.organization order by name,id limit 200) o;
$$;

create function app.admin_save_organization(p_id uuid,p_expected timestamptz,p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := app.current_account_id();
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb) then raise sqlstate '55000'; end if;
  if p_id is null or length(coalesce(p_data->>'slug','')) not between 1 and 100
     or (p_data->>'url' is not null and p_data->>'url' !~ '^https://[a-zA-Z0-9.-]+(:[0-9]+)?([/?#][^[:space:]\\]*)?$') then raise sqlstate '22023'; end if;
  if p_expected='epoch'::timestamptz then
    insert into app.organization(id,slug,name,kind,url,location,verification,visibility,approved)
      values(p_id,p_data->>'slug',p_data->>'name',p_data->>'kind',p_data->>'url',p_data->>'location',(p_data->>'verification')::app.verification_state,'private',false);
  else
    update app.organization set slug=p_data->>'slug',name=p_data->>'name',kind=p_data->>'kind',url=p_data->>'url',location=p_data->>'location',
      verification=(p_data->>'verification')::app.verification_state,visibility=(p_data->>'visibility')::app.visibility,approved=(p_data->>'approved')::boolean
      where id=p_id and updated_at=p_expected;
    if not found then raise sqlstate '40001'; end if;
  end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,case when p_expected='epoch'::timestamptz then 'content.create' else 'content.edit' end,'organization',p_id);
  return p_id;
end;
$$;

create function public.admin_save_organization(p_id uuid,p_expected timestamptz,p_data jsonb)
returns uuid language sql security invoker set search_path = '' as $$
  select app.admin_save_organization(p_id,p_expected,p_data);
$$;

revoke all on function public.admin_references(), public.admin_organizations(), app.admin_save_organization(uuid,timestamptz,jsonb), public.admin_save_organization(uuid,timestamptz,jsonb) from public,anon;
grant execute on function public.admin_references(), public.admin_organizations(), app.admin_save_organization(uuid,timestamptz,jsonb), public.admin_save_organization(uuid,timestamptz,jsonb) to authenticated;

create function public.admin_image_path(p_id uuid)
returns text language sql stable security invoker set search_path = '' as $$
  select object_path from app.media_asset where app.is_owner() and id=p_id and status='approved'
    and not is_original and bucket='eng-bz-public-media' and app.is_public_visibility(visibility)
    and kind in ('image','portrait','social','brand') and mime_type in ('image/png','image/jpeg','image/webp','image/avif');
$$;
revoke all on function public.admin_image_path(uuid) from public,anon;
grant execute on function public.admin_image_path(uuid) to authenticated;
