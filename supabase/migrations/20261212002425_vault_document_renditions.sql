-- A document rendition is a separately prepared PDF copy. The owner uploads a
-- new file; the server attests the stored bytes and this migration records it
-- as a private draft with a deterministic path. Approval stays explicit and
-- never exposes the private original.

create or replace function app.vault_managed_upload_path(p_bucket text, p_name text)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select (p_bucket in ('eng-bz-originals', 'eng-bz-portraits')
     and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$')
     or (p_bucket = 'eng-bz-public-media'
     and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$')
     or (p_bucket = 'eng-bz-shared-documents'
     and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$');
$$;

create function app.admin_vault_document_source(p_source uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'bucket', source.bucket, 'path', source.object_path, 'mime', source.mime_type,
    'bytes', source.byte_size, 'checksum', source.checksum_sha256,
    'objectId', object.id, 'version', object.version,
    'renditions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', rendition.id, 'preset', rendition.derivative_preset,
        'status', rendition.status, 'validationState', rendition.validation_state,
        'filename', rendition.original_filename
      ) order by rendition.derivative_preset)
      from app.media_asset rendition
      where rendition.derivative_of = source.id
        and rendition.derivative_preset in ('pdf-prepared-v1', 'pdf-unchanged-v1')
    ), '[]'::jsonb)
  )
  from app.media_asset source join storage.objects object
    on object.id = source.attested_storage_id and object.version = source.attested_storage_version
      and object.name = source.object_path and object.bucket_id = source.bucket
      and object.metadata->>'mimetype' = source.mime_type
      and object.metadata->>'size' = source.byte_size::text
  where app.is_owner() and source.id = p_source
    and source.is_original and source.kind = 'document'
    and source.mime_type = 'application/pdf'
    and source.bucket = 'eng-bz-originals'
    and source.visibility = 'private' and source.status = 'approved'
    and source.validation_state = 'validated';
$$;

create function public.admin_vault_document_source(p_source uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select app.admin_vault_document_source(p_source);
$$;

create function app.admin_vault_register_document_rendition(
  p_id uuid, p_source uuid, p_source_object uuid, p_source_version text,
  p_preset text, p_object uuid, p_version text, p_sha256 text, p_bytes integer,
  p_filename text, p_issued bigint, p_proof text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  owner_account uuid := app.current_account_id();
  signing_key text;
  key_bytes bytea;
  expected bytea;
  source jsonb;
  path text := auth.uid()::text || '/' || p_id::text || '.pdf';
  existing app.media_asset%rowtype;
begin
  if owner_account is null or p_proof is null or p_proof !~ '^[0-9a-f]{64}$'
    or p_issued is null or p_issued not between
      floor(extract(epoch from clock_timestamp())) - 120 and floor(extract(epoch from clock_timestamp())) + 5
    then raise sqlstate '42501'; end if;
  if p_preset is null or p_preset not in ('pdf-prepared-v1', 'pdf-unchanged-v1')
    or p_bytes is null or p_bytes not between 1 and 20971520
    or p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$'
    or p_version is null or length(p_version) not between 1 and 100
    or p_source_version is null or length(p_source_version) not between 1 and 100
    or p_filename is null or length(p_filename) not between 1 and 255
    or p_filename ~ '[[:cntrl:]]' or p_filename ~ '[/\\]'
    or p_id is null or p_source is null or p_source_object is null or p_object is null
    then raise sqlstate '22023'; end if;
  select decrypted_secret into signing_key from vault.decrypted_secrets
  where name = 'eng_bz_vault_processing_v1';
  if signing_key is null or signing_key !~ '^[0-9a-f]{64}$' then raise sqlstate '55000'; end if;
  key_bytes := decode(signing_key, 'hex');
  expected := extensions.hmac(convert_to(jsonb_build_array(
    'vault.pdf-rendition-v1', auth.uid(), auth.jwt()->>'session_id',
    p_id, p_source, p_source_object, p_source_version, p_preset,
    p_object, p_version, p_sha256, p_bytes, p_filename, p_issued
  )::text, 'UTF8'), key_bytes, 'sha256');
  if extensions.hmac(expected, key_bytes, 'sha256')
    <> extensions.hmac(decode(p_proof, 'hex'), key_bytes, 'sha256')
    then raise sqlstate '42501'; end if;

  perform pg_advisory_xact_lock(hashtextextended('eng-bz vault quota', 0));
  if app.current_account_id() is distinct from owner_account
    or p_issued < floor(extract(epoch from clock_timestamp())) - 120
    then raise sqlstate '42501'; end if;
  if exists (select 1 from app.site_setting where key = 'admin_maintenance_mode' and value = 'true'::jsonb)
    then raise sqlstate '55000'; end if;

  perform 1 from app.media_asset where id = p_source for share;
  source := app.admin_vault_document_source(p_source);
  if source is null or source->>'objectId' is distinct from p_source_object::text
    or source->>'version' is distinct from p_source_version
    then raise sqlstate '23505'; end if;
  perform 1 from storage.objects where id = p_source_object and version = p_source_version for share;
  if not found then raise sqlstate '23505'; end if;
  perform 1 from storage.objects
  where id = p_object and version = p_version and owner = auth.uid()
    and bucket_id = 'eng-bz-shared-documents' and name = path
    and metadata->>'mimetype' = 'application/pdf' and metadata->>'size' = p_bytes::text
  for share;
  if not found then raise sqlstate '23505'; end if;

  select * into existing from app.media_asset where id = p_id;
  if found then
    if existing.derivative_of = p_source and existing.derivative_preset = p_preset
      and existing.attested_storage_id = p_object and existing.attested_storage_version = p_version
      and existing.checksum_sha256 = p_sha256 and existing.validation_state <> 'deletion_pending'
      then return existing.id; end if;
    raise sqlstate '23505';
  end if;
  if exists (
    select 1 from app.media_asset where derivative_of = p_source and derivative_preset = p_preset
  ) then raise sqlstate '23505'; end if;
  if not app.vault_budget_check('eng-bz-shared-documents', path, p_bytes, true)
    then raise sqlstate '54000'; end if;

  insert into app.media_asset (
    id, kind, status, bucket, object_path, mime_type, byte_size,
    checksum_sha256, width, height, visibility, is_original, derivative_of,
    derivative_preset, validation_state, scan_state, original_filename, created_by,
    attested_storage_id, attested_storage_version
  ) values (
    p_id, 'document', 'draft', 'eng-bz-shared-documents', path, 'application/pdf', p_bytes,
    p_sha256, null, null, 'private', false, p_source,
    p_preset, 'validated', 'unavailable', p_filename, owner_account,
    p_object, p_version
  );
  insert into app.audit_event(actor_account_id, action, entity_type, entity_id, after)
  values (owner_account, 'vault.rendition', 'media_asset', p_id,
    jsonb_build_object('sourceId', p_source, 'preset', p_preset));
  return p_id;
end;
$$;

create function public.admin_vault_register_document_rendition(
  p_id uuid, p_source uuid, p_source_object uuid, p_source_version text,
  p_preset text, p_object uuid, p_version text, p_sha256 text, p_bytes integer,
  p_filename text, p_issued bigint, p_proof text
) returns uuid language sql security invoker set search_path = '' as $$
  select app.admin_vault_register_document_rendition(
    p_id, p_source, p_source_object, p_source_version, p_preset,
    p_object, p_version, p_sha256, p_bytes, p_filename, p_issued, p_proof
  );
$$;

revoke all on function app.admin_vault_document_source(uuid),
  public.admin_vault_document_source(uuid),
  app.admin_vault_register_document_rendition(uuid,uuid,uuid,text,text,uuid,text,text,integer,text,bigint,text),
  public.admin_vault_register_document_rendition(uuid,uuid,uuid,text,text,uuid,text,text,integer,text,bigint,text)
  from public, anon, authenticated;
grant execute on function app.admin_vault_document_source(uuid),
  public.admin_vault_document_source(uuid),
  app.admin_vault_register_document_rendition(uuid,uuid,uuid,text,text,uuid,text,text,integer,text,bigint,text),
  public.admin_vault_register_document_rendition(uuid,uuid,uuid,text,text,uuid,text,text,integer,text,bigint,text)
  to authenticated;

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
      or (
        media_asset.bucket = 'eng-bz-shared-documents'
        and media_asset.mime_type = 'application/pdf'
        and media_asset.derivative_preset in ('pdf-prepared-v1', 'pdf-unchanged-v1')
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
      'derivativePreset', asset.derivative_preset,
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
      or (
        media_asset.bucket = 'eng-bz-shared-documents'
        and media_asset.mime_type = 'application/pdf'
        and media_asset.derivative_preset in ('pdf-prepared-v1', 'pdf-unchanged-v1')
        and media_asset.attested_storage_id is not null
        and not media_asset.is_original
      )
    ) for update;
  if not found then raise sqlstate 'P0002'; end if;
  if asset.validation_state = 'deletion_pending' then
    raise sqlstate '55000';
  end if;
  if asset.derivative_preset is not null then
    if asset.visibility <> 'private' or asset.status not in ('draft', 'approved')
      then raise sqlstate '55000'; end if;
    if p_decision = 'approve' then
      perform 1 from app.media_asset where id = asset.derivative_of for share;
      if asset.mime_type = 'application/pdf' then
        if app.admin_vault_document_source(asset.derivative_of) is null
          then raise sqlstate '55000'; end if;
      else
        if app.admin_vault_derivative_source(asset.derivative_of) is null
          then raise sqlstate '55000'; end if;
      end if;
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

create or replace function app.admin_vault_delivery(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  asset app.media_asset%rowtype;
begin
  if not app.is_owner() then raise sqlstate '42501'; end if;
  select * into asset from app.media_asset
  where id = p_id and (
    bucket in ('eng-bz-originals', 'eng-bz-portraits')
    or (bucket = 'eng-bz-public-media' and derivative_preset = 'webp-1600-v1'
      and not is_original and attested_storage_id is not null)
    or (bucket = 'eng-bz-shared-documents' and mime_type = 'application/pdf'
      and derivative_preset in ('pdf-prepared-v1', 'pdf-unchanged-v1')
      and not is_original and attested_storage_id is not null)
  );
  if not found or asset.validation_state = 'deletion_pending' then return null; end if;
  if asset.derivative_preset is not null and not exists (
    select 1 from storage.objects object
    where object.id = asset.attested_storage_id and object.version = asset.attested_storage_version
      and object.bucket_id = asset.bucket and object.name = asset.object_path
  ) then return null; end if;
  return jsonb_build_object(
    'bucket', asset.bucket, 'path', asset.object_path,
    'mimeType', asset.mime_type, 'filename', asset.original_filename
  );
end;
$$;
