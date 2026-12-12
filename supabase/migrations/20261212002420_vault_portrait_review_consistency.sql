create function app.vault_portrait_matches_storage(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.media_asset rendition
    join app.media_asset source on source.id = rendition.derivative_of
    join storage.objects original_object
      on original_object.id = source.attested_storage_id
      and original_object.version = source.attested_storage_version
      and original_object.bucket_id = source.bucket
      and original_object.name = source.object_path
      and original_object.metadata->>'mimetype' = source.mime_type
      and original_object.metadata->>'size' = source.byte_size::text
    join storage.objects rendition_object
      on rendition_object.id = rendition.attested_storage_id
      and rendition_object.version = rendition.attested_storage_version
      and rendition_object.bucket_id = rendition.bucket
      and rendition_object.name = rendition.object_path
      and rendition_object.metadata->>'mimetype' = rendition.mime_type
      and rendition_object.metadata->>'size' = rendition.byte_size::text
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

revoke all on function app.vault_portrait_matches_storage(uuid) from public, anon, authenticated;

create or replace function app.vault_portrait_eligible(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.is_owner() and app.vault_portrait_matches_storage(p_id);
$$;

create or replace function app.is_live_portrait_derivative(p_asset_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.portrait_revision portrait
    join app.media_asset rendition on rendition.id = portrait.derivative_media_asset_id
    where portrait.derivative_media_asset_id = p_asset_id
      and portrait.status = 'published' and portrait.withdrawn_at is null
      and (
        rendition.derivative_preset is distinct from 'webp-1600-v1'
        or app.vault_portrait_matches_storage(rendition.id)
      )
  );
$$;

create or replace function app.admin_vault_review(
  p_id uuid,
  p_decision text,
  p_expected_updated_at timestamptz
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := app.current_account_id();
  asset app.media_asset%rowtype;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists (select 1 from app.site_setting where key = 'admin_maintenance_mode' and value = 'true'::jsonb) then
    raise sqlstate '55000';
  end if;
  if p_decision is null or p_decision not in ('approve', 'reject') then raise sqlstate '22023'; end if;
  select * into asset from app.media_asset
  where media_asset.id = p_id
    and (
      media_asset.bucket in ('eng-bz-originals', 'eng-bz-portraits')
      or (
        media_asset.bucket = 'eng-bz-public-media'
        and media_asset.derivative_preset = 'webp-1600-v1'
        and media_asset.attested_storage_id is not null
        and not media_asset.is_original
      )
    ) for update;
  if not found then raise sqlstate 'P0002'; end if;
  if asset.validation_state = 'deletion_pending' then
    raise sqlstate '55000';
  end if;
  if asset.derivative_preset = 'webp-1600-v1' then
    if asset.visibility <> 'private' or asset.status not in ('draft', 'approved')
      then raise sqlstate '55000'; end if;
    if p_decision = 'approve' then
      perform 1 from app.media_asset where id = asset.derivative_of for share;
      if app.admin_vault_derivative_source(asset.derivative_of) is null
        then raise sqlstate '55000'; end if;
      perform 1 from storage.objects object
      where object.id = asset.attested_storage_id and object.version = asset.attested_storage_version
        and object.name = asset.object_path and object.bucket_id = asset.bucket
        and object.metadata->>'mimetype' = asset.mime_type
        and object.metadata->>'size' = asset.byte_size::text
      for share;
      if not found then raise sqlstate '55000'; end if;
    end if;
  end if;
  if asset.updated_at is distinct from p_expected_updated_at then
    raise sqlstate '40001';
  end if;

  if p_decision = 'reject' and exists (
    select 1 from app.portrait_revision portrait
    join app.media_asset rendition on rendition.id = portrait.derivative_media_asset_id
    where portrait.original_media_asset_id = asset.id
      and portrait.status = 'published' and portrait.withdrawn_at is null
      and rendition.derivative_preset = 'webp-1600-v1'
  ) then
    raise sqlstate '55000';
  end if;

  if p_decision = 'approve' then
    if asset.status = 'approved' then
      return jsonb_build_object(
        'status', asset.status,
        'validationState', asset.validation_state,
        'updatedAt', asset.updated_at
      );
    end if;
    if asset.validation_state <> 'validated' then raise sqlstate '55000'; end if;
    update app.media_asset
    set status = 'approved', approved_at = now(), approved_by = actor
    where media_asset.id = p_id
      and media_asset.updated_at = p_expected_updated_at;
    if not found then raise sqlstate '40001'; end if;
    insert into app.audit_event (
      actor_account_id, action, entity_type, entity_id, after
    ) values (
      actor, 'vault.approve', 'media_asset', p_id,
      jsonb_build_object('visibility', 'private')
    );
  else
    if asset.validation_state = 'rejected' and asset.status = 'draft' then
      return jsonb_build_object(
        'status', asset.status,
        'validationState', asset.validation_state,
        'updatedAt', asset.updated_at
      );
    end if;
    update app.media_asset
    set validation_state = 'rejected',
        status = case when status = 'approved' then 'draft' else status end,
        approved_at = null, approved_by = null
    where media_asset.id = p_id
      and media_asset.updated_at = p_expected_updated_at;
    if not found then raise sqlstate '40001'; end if;
    insert into app.audit_event (
      actor_account_id, action, entity_type, entity_id, after
    ) values (
      actor, 'vault.reject', 'media_asset', p_id,
      jsonb_build_object('visibility', 'private')
    );
  end if;

  return (
    select jsonb_build_object(
      'status', media_asset.status,
      'validationState', media_asset.validation_state,
      'updatedAt', media_asset.updated_at
    )
    from app.media_asset where media_asset.id = p_id
  );
end;
$$;
