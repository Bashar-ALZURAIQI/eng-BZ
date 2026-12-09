create function public.admin_studio_versions(p_studio text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with versions as (
    select id,revision,status,config,created_at from app.appearance_revision where p_studio='appearance' and app.is_owner()
    union all
    select id,revision,status,config,created_at from app.seo_revision where p_studio='seo' and app.is_owner()
  ), active as (
    select revision_id from app.appearance_publication where p_studio='appearance'
    union all select revision_id from app.seo_publication where p_studio='seo'
  )
  select case when app.is_owner() then jsonb_build_object(
    'live',(select to_jsonb(v) from versions v join active a on a.revision_id=v.id),
    'versions',coalesce((select jsonb_agg(to_jsonb(v) order by v.revision desc) from (select * from versions order by revision desc limit 15) v),'[]'::jsonb)
  ) else null end;
$$;

create function app.admin_studio_validate(p_studio text,p_config jsonb)
returns void language plpgsql stable security invoker set search_path = '' as $$
declare entry jsonb;
begin
  if jsonb_typeof(p_config) is distinct from 'object' or length(p_config::text)>100000 then raise sqlstate '22023'; end if;
  if p_studio='seo' then
    if (p_config#>'{indexingPolicy,allowIndexing}') is distinct from 'false'::jsonb then raise sqlstate '22023'; end if;
    for entry in select value from jsonb_array_elements(p_config->'redirects') loop
      if exists (select 1 from (values(entry->>'sourcePath'),(entry->>'targetPath')) as redirect(path)
        where path is null or path !~ '^/[a-z0-9][a-z0-9/_-]*$' or path ~ '(^|/)(admin|owner|api|design(-[a-z-]+)?)(/|$)' or position('//' in path)>0)
        or entry->>'sourcePath'=entry->>'targetPath' then raise sqlstate '22023'; end if;
    end loop;
  elsif p_studio='appearance' then
    if exists(select 1 from jsonb_path_query(p_config,'$.palettes.*.*') color where color#>>'{}' !~ '^#[a-fA-F0-9]{6}$')
       or exists(select 1 from jsonb_each_text(p_config->'brand') as asset(role,path) where path !~ '^/brand/[a-z0-9-]+\.(svg|png|webp)$' and path <> '/social-preview') then raise sqlstate '22023'; end if;
    entry := p_config->'portrait';
    if entry->>'appearance'='derivative' and (not exists (
      select 1 from app.media_asset a join app.media_asset source on source.id=a.derivative_of
      where a.id=(entry->>'mediaId')::uuid and a.kind='portrait' and a.status='approved' and not a.is_original
        and a.bucket='eng-bz-public-media' and app.is_public_visibility(a.visibility) and source.is_original and source.visibility='private'
        and a.mime_type in ('image/png','image/jpeg','image/webp','image/avif')
    ) or exists(select 1 from unnest(enum_range(null::app.locale)) l where length(btrim(coalesce(entry->'altText'->>l::text,'')))=0)) then raise sqlstate '22023'; end if;
  else raise sqlstate '22023';
  end if;
end;
$$;

create function app.admin_publish_portrait(p_config jsonb,p_actor uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare derivative app.media_asset%rowtype;
begin
  update app.portrait_revision set status='withdrawn',withdrawn_at=now() where status='published';
  if p_config->>'appearance'<>'derivative' then return; end if;
  select * into strict derivative from app.media_asset where id=(p_config->>'mediaId')::uuid;
  insert into app.portrait_revision(revision,status,original_media_asset_id,derivative_media_asset_id,crop,desktop_placement,mobile_placement,
    background_treatment,background_removed,effects,alt_text,page_visibility,created_by,published_at)
  values((select coalesce(max(revision),0)+1 from app.portrait_revision),'published',derivative.derivative_of,derivative.id,
    p_config->'crop',p_config->'desktop',p_config->'mobile',p_config->>'backgroundTreatment',(p_config->>'backgroundRemoved')::boolean,
    p_config->'effects',p_config->'altText',case when p_config->>'placement'='hidden' then '{}'::jsonb else p_config->'pages' end,p_actor,now());
end;
$$;

create function app.admin_studio_change(p_studio text,p_action text,p_source uuid,p_live uuid,p_config jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := app.current_account_id();
  live uuid;
  selected uuid;
  preset uuid;
  source_status app.appearance_status;
  source_config jsonb;
  live_config jsonb;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb) then raise sqlstate '55000'; end if;
  if p_studio not in ('appearance','seo') or p_action not in ('save','publish','restore','baseline') then raise sqlstate '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('eng-bz admin '||p_studio,0));
  if p_studio='appearance' then
    select revision_id into live from app.appearance_publication where id=1 for update;
    select config into live_config from app.appearance_revision where id=live;
    if p_action='baseline' then select id into p_source from app.appearance_revision where preset_id=(select id from app.appearance_preset where is_default) and revision=1; end if;
    select status,config,preset_id into source_status,source_config,preset from app.appearance_revision where id=p_source;
  else
    select revision_id into live from app.seo_publication where id=1 for update;
    if p_action='baseline' then select id into p_source from app.seo_revision where revision=1; end if;
    select status,config into source_status,source_config from app.seo_revision where id=p_source;
  end if;
  if source_config is null then raise sqlstate 'P0002'; end if;
  if live is distinct from p_live then raise sqlstate '40001'; end if;
  if p_action='publish' and source_status<>'draft' then raise sqlstate '22023'; end if;
  if p_action='save' then source_config := p_config; end if;
  perform app.admin_studio_validate(p_studio,source_config);
  if p_studio='appearance' then
    selected := case when p_action='publish' then p_source else app.create_appearance_draft(preset,p_source) end;
    if p_action='save' then update app.appearance_revision set config=source_config where id=selected;
    else
      perform app.publish_appearance_revision(selected);
      if (live_config->'portrait') is distinct from (source_config->'portrait') then perform app.admin_publish_portrait(source_config->'portrait',actor); end if;
    end if;
  else
    selected := case when p_action='publish' then p_source else app.create_seo_draft(p_source) end;
    if p_action='save' then update app.seo_revision set config=source_config where id=selected;
    else perform app.publish_seo_revision(selected); end if;
  end if;
  if p_action in ('restore','baseline') then insert into app.audit_event(actor_account_id,action,entity_type,entity_id) values(actor,p_studio||'.restore',p_studio||'_revision',selected); end if;
  return selected;
end;
$$;

create function public.admin_studio_change(p_studio text,p_action text,p_source uuid,p_live uuid,p_config jsonb)
returns uuid language sql security invoker set search_path = '' as $$
  select app.admin_studio_change(p_studio,p_action,p_source,p_live,p_config);
$$;

create function public.admin_maintenance()
returns boolean language sql stable security invoker set search_path = '' as $$
  select value='true'::jsonb from app.site_setting where app.is_owner() and key='admin_maintenance_mode';
$$;

create function app.admin_set_maintenance(p_before boolean,p_enabled boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := app.current_account_id();
begin
  if actor is null then raise sqlstate '42501'; end if;
  if p_enabled is null then raise sqlstate '22023'; end if;
  update app.site_setting set value=to_jsonb(p_enabled),updated_by=actor where key='admin_maintenance_mode' and value=to_jsonb(p_before);
  if not found then raise sqlstate '40001'; end if;
  insert into app.audit_event(actor_account_id,action,entity_type) values(actor,'maintenance.update','site_setting');
  return p_enabled;
end;
$$;

create function public.admin_set_maintenance(p_before boolean,p_enabled boolean)
returns boolean language sql security invoker set search_path = '' as $$
  select app.admin_set_maintenance(p_before,p_enabled);
$$;

revoke all on function app.admin_studio_validate(text,jsonb),app.admin_publish_portrait(jsonb,uuid) from public,anon,authenticated;
revoke all on function public.admin_studio_versions(text),app.admin_studio_change(text,text,uuid,uuid,jsonb),public.admin_studio_change(text,text,uuid,uuid,jsonb),
  public.admin_maintenance(),app.admin_set_maintenance(boolean,boolean),public.admin_set_maintenance(boolean,boolean) from public,anon;
grant execute on function public.admin_studio_versions(text),app.admin_studio_change(text,text,uuid,uuid,jsonb),public.admin_studio_change(text,text,uuid,uuid,jsonb),
  public.admin_maintenance(),app.admin_set_maintenance(boolean,boolean),public.admin_set_maintenance(boolean,boolean) to authenticated;

-- Public delivery returns a checked derivative only. The server streams bytes
-- with the anonymous client and keeps Storage coordinates out of its response.
create function public.approved_image_path(p_id uuid)
returns text language sql stable security invoker set search_path = '' as $$
  select object_path from app.media_asset where id=p_id and status='approved' and not is_original
    and bucket='eng-bz-public-media' and app.is_public_visibility(visibility)
    and kind in ('image','portrait','social','brand') and mime_type in ('image/png','image/jpeg','image/webp','image/avif')
    and (kind<>'portrait' or app.is_live_portrait_derivative(id));
$$;
revoke all on function public.approved_image_path(uuid) from public;
grant execute on function public.approved_image_path(uuid) to anon,authenticated;
