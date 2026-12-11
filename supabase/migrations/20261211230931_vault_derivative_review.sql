-- Extend the existing protected Vault review surface to attested derivatives.
create or replace function app.admin_vault_details(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  asset app.media_asset%rowtype;
begin
  if not app.is_owner() then raise sqlstate '42501'; end if;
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
    );
  if not found then return null; end if;

  return jsonb_build_object(
    'asset', jsonb_build_object(
      'id', asset.id,
      'filename', asset.original_filename,
      'kind', asset.kind,
      'mimeType', asset.mime_type,
      'byteSize', asset.byte_size,
      'width', asset.width,
      'height', asset.height,
      'checksumSha256', asset.checksum_sha256,
      'status', asset.status,
      'visibility', asset.visibility,
      'validationState', asset.validation_state,
      'scanState', asset.scan_state,
      'isOriginal', asset.is_original,
      'derivativeOf', asset.derivative_of,
      'approvedAt', asset.approved_at,
      'createdAt', asset.created_at,
      'updatedAt', asset.updated_at
    ),
    'translations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'locale', translation.locale,
        'altText', translation.alt_text,
        'caption', translation.caption
      ) order by translation.locale)
      from app.media_translation translation
      where translation.media_asset_id = asset.id
    ), '[]'::jsonb),
    'dependencies', jsonb_build_object(
      'content', (select count(*)::int from app.content_media link
        where link.media_asset_id = asset.id),
      'documents', (select count(*)::int from app.document document
        where document.media_asset_id = asset.id),
      'shares', (select count(*)::int from app.share_link link
        join app.document document on document.id = link.document_id
        where document.media_asset_id = asset.id),
      'portraitOriginal', (select count(*)::int from app.portrait_revision portrait
        where portrait.original_media_asset_id = asset.id),
      'portraitDerivative', (select count(*)::int from app.portrait_revision portrait
        where portrait.derivative_media_asset_id = asset.id)
    )
  );
end;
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
      or exists (select 1 from app.site_setting where key = 'admin_maintenance_mode' and value = 'true'::jsonb)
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
