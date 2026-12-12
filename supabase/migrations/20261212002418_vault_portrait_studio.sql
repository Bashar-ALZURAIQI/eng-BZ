-- Evaluate the exact recorded source and rendition against Storage.
create function app.vault_portrait_eligible(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.is_owner() and exists (
    select 1 from app.media_asset rendition
    join app.media_asset source on source.id = rendition.derivative_of
    join storage.objects original_object
      on original_object.id = source.attested_storage_id
      and original_object.version = source.attested_storage_version
      and original_object.bucket_id = source.bucket
      and original_object.name = source.object_path
    join storage.objects rendition_object
      on rendition_object.id = rendition.attested_storage_id
      and rendition_object.version = rendition.attested_storage_version
      and rendition_object.bucket_id = rendition.bucket
      and rendition_object.name = rendition.object_path
    where rendition.id = p_id and rendition.kind = 'portrait'
      and not rendition.is_original and rendition.bucket = 'eng-bz-public-media'
      and rendition.derivative_preset = 'webp-1600-v1' and rendition.mime_type = 'image/webp'
      and rendition.status = 'approved' and rendition.validation_state = 'validated'
      and rendition.visibility in ('private', 'public_view_only')
      and source.kind = 'portrait' and source.is_original and source.bucket = 'eng-bz-portraits'
      and source.visibility = 'private' and source.status = 'approved'
      and source.validation_state = 'validated'
  );
$$;
revoke all on function app.vault_portrait_eligible(uuid) from public, anon;
grant execute on function app.vault_portrait_eligible(uuid) to authenticated;

create function public.admin_portrait_references()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when app.is_owner() then jsonb_build_object(
    'organizations', '[]'::jsonb,
    'media', coalesce((
      select jsonb_agg(to_jsonb(media) order by media.created_at desc, media.id) from (
        select id, kind, width, height, created_at, true as derivative
        from app.media_asset where kind = 'portrait' and status = 'approved'
          and app.vault_portrait_eligible(id)
        order by created_at desc, id limit 150
      ) media
    ), '[]'::jsonb)
  ) else null end;
$$;
revoke all on function public.admin_portrait_references() from public, anon;
grant execute on function public.admin_portrait_references() to authenticated;

create or replace function public.admin_image_path(p_id uuid)
returns text language sql stable security invoker set search_path = '' as $$
  select object_path from app.media_asset
  where app.is_owner() and id = p_id and status = 'approved'
    and not is_original and bucket = 'eng-bz-public-media'
    and (
      (kind = 'portrait' and app.vault_portrait_eligible(id))
      or (kind in ('image', 'social', 'brand') and app.is_public_visibility(visibility)
        and mime_type in ('image/png', 'image/jpeg', 'image/webp', 'image/avif'))
    );
$$;

create or replace function app.admin_studio_validate(p_studio text,p_config jsonb)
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
    if entry->>'appearance'='derivative' and (not app.vault_portrait_eligible((entry->>'mediaId')::uuid) or exists(select 1 from unnest(enum_range(null::app.locale)) l where length(btrim(coalesce(entry->'altText'->>l::text,'')))=0)) then raise sqlstate '22023'; end if;
  else raise sqlstate '22023';
  end if;
end;
$$;

create or replace function app.admin_publish_portrait(p_config jsonb,p_actor uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare derivative app.media_asset%rowtype;
begin
  with withdrawn as (
    update app.portrait_revision set status = 'withdrawn', withdrawn_at = now()
    where status = 'published' returning derivative_media_asset_id
  )
  update app.media_asset set visibility = 'private'
  where derivative_preset = 'webp-1600-v1'
    and id in (select derivative_media_asset_id from withdrawn);
  if p_config->>'appearance'<>'derivative' then return; end if;
  select * into strict derivative from app.media_asset
  where id = (p_config->>'mediaId')::uuid for update;
  perform 1 from app.media_asset where id = derivative.derivative_of for share;
  if not app.vault_portrait_eligible(derivative.id) then raise sqlstate '22023'; end if;
  perform 1 from storage.objects where id = derivative.attested_storage_id
    and version = derivative.attested_storage_version for share;
  if not found then raise sqlstate '40001'; end if;
  perform 1 from storage.objects object join app.media_asset source on source.id = derivative.derivative_of
    where object.id = source.attested_storage_id and object.version = source.attested_storage_version
    for share of object;
  if not found then raise sqlstate '40001'; end if;
  update app.media_asset set visibility = 'public_view_only'
  where id = derivative.id and visibility = 'private';
  insert into app.portrait_revision(revision,status,original_media_asset_id,derivative_media_asset_id,crop,desktop_placement,mobile_placement,
    background_treatment,background_removed,effects,alt_text,page_visibility,created_by,published_at)
  values((select coalesce(max(revision),0)+1 from app.portrait_revision),'published',derivative.derivative_of,derivative.id,
    p_config->'crop',p_config->'desktop',p_config->'mobile',p_config->>'backgroundTreatment',(p_config->>'backgroundRemoved')::boolean,
    p_config->'effects',p_config->'altText',case when p_config->>'placement'='hidden' then '{}'::jsonb else p_config->'pages' end,p_actor,now());
end;
$$;
