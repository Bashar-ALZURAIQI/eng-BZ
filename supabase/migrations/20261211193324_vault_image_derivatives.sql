alter table app.media_asset add column derivative_preset text;
create unique index media_asset_derivative_preset_unique
  on app.media_asset (derivative_of, derivative_preset)
  where derivative_preset is not null;

create or replace function app.vault_managed_upload_path(p_bucket text, p_name text)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select (p_bucket in ('eng-bz-originals', 'eng-bz-portraits')
     and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$')
     or (p_bucket = 'eng-bz-public-media'
     and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$');
$$;

create function app.vault_derivative_id(p_source uuid)
returns uuid language sql immutable strict security invoker set search_path = '' as $$
  select overlay(overlay(substr(encode(sha256(convert_to(
    'eng-bz:webp-1600-v1:' || p_source::text, 'UTF8'
  )), 'hex'), 1, 32) placing '8' from 13 for 1) placing '8' from 17 for 1)::uuid;
$$;
revoke all on function app.vault_derivative_id(uuid) from public, anon, authenticated;

create function app.admin_vault_derivative_source(p_source uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'bucket', source.bucket, 'path', source.object_path, 'mime', source.mime_type,
    'bytes', source.byte_size, 'checksum', source.checksum_sha256,
    'width', source.width, 'height', source.height,
    'objectId', object.id, 'version', object.version,
    'derivativeId', app.vault_derivative_id(source.id),
    'registered', exists (
      select 1 from app.media_asset d
      where d.derivative_of = source.id and d.derivative_preset = 'webp-1600-v1'
    )
  )
  from app.media_asset source join storage.objects object
    on object.id = source.attested_storage_id and object.version = source.attested_storage_version
      and object.name = source.object_path and object.bucket_id = source.bucket
  where app.is_owner() and source.id = p_source
    and source.is_original and source.visibility = 'private' and source.status = 'approved'
    and source.kind in ('image', 'portrait')
    and source.mime_type in ('image/jpeg', 'image/png', 'image/webp')
    and source.bucket in ('eng-bz-originals', 'eng-bz-portraits')
    and source.validation_state = 'validated';
$$;

create function public.admin_vault_derivative_source(p_source uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select app.admin_vault_derivative_source(p_source);
$$;

create function app.admin_vault_register_derivative(
  p_source uuid, p_source_object uuid, p_source_version text,
  p_object uuid, p_version text, p_sha256 text, p_bytes integer,
  p_width integer, p_height integer, p_issued bigint, p_proof text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  owner_account uuid := app.current_account_id();
  signing_key text;
  key_bytes bytea;
  expected bytea;
  source jsonb;
  derivative_id uuid := app.vault_derivative_id(p_source);
  derivative_path text := auth.uid()::text || '/' || derivative_id::text || '.webp';
  existing app.media_asset%rowtype;
  recorded_bytes bigint;
  recorded_files bigint;
  object_bytes bigint;
  object_files bigint;
begin
  if owner_account is null or p_proof is null or p_proof !~ '^[0-9a-f]{64}$'
    or p_issued is null or p_issued not between
      floor(extract(epoch from clock_timestamp())) - 120 and floor(extract(epoch from clock_timestamp())) + 5
    then raise sqlstate '42501'; end if;
  if p_bytes is null or p_bytes not between 1 and 3145728
    or p_width is null or p_width not between 1 and 1600
    or p_height is null or p_height not between 1 and 1600
    or p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$'
    or p_version is null or length(p_version) not between 1 and 100
    or p_source_version is null or length(p_source_version) not between 1 and 100
    or p_source is null or p_source_object is null or p_object is null
    then raise sqlstate '22023'; end if;
  select decrypted_secret into signing_key from vault.decrypted_secrets
  where name = 'eng_bz_vault_processing_v1';
  if signing_key is null or signing_key !~ '^[0-9a-f]{64}$' then raise sqlstate '55000'; end if;
  key_bytes := decode(signing_key, 'hex');
  expected := extensions.hmac(convert_to(jsonb_build_array(
    'vault.webp-1600-v1', auth.uid(), auth.jwt()->>'session_id',
    p_source, p_source_object, p_source_version, p_object, p_version,
    p_sha256, p_bytes, p_width, p_height, p_issued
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
  source := app.admin_vault_derivative_source(p_source);
  if source is null or source->>'objectId' is distinct from p_source_object::text
    or source->>'version' is distinct from p_source_version
    then raise sqlstate '23505'; end if;
  perform 1 from storage.objects where id = p_source_object and version = p_source_version for share;
  if not found then raise sqlstate '23505'; end if;
  perform 1 from storage.objects
  where id = p_object and version = p_version and owner = auth.uid()
    and bucket_id = 'eng-bz-public-media' and name = derivative_path
    and metadata->>'mimetype' = 'image/webp' and metadata->>'size' = p_bytes::text
  for share;
  if not found then raise sqlstate '23505'; end if;

  select * into existing from app.media_asset where id = derivative_id;
  if found then
    if existing.derivative_of = p_source and existing.derivative_preset = 'webp-1600-v1'
      and existing.attested_storage_id = p_object and existing.attested_storage_version = p_version
      and existing.checksum_sha256 = p_sha256 and existing.validation_state <> 'deletion_pending'
      then return existing.id; end if;
    raise sqlstate '23505';
  end if;

  select coalesce(sum(byte_size), 0), count(*) into recorded_bytes, recorded_files
  from app.media_asset where validation_state <> 'deletion_pending';
  select coalesce(sum(
    case when metadata->>'size' ~ '^[0-9]{1,12}$' then (metadata->>'size')::bigint else 0 end
  ), 0), count(*) into object_bytes, object_files
  from storage.objects where bucket_id in (
    'eng-bz-originals', 'eng-bz-portraits', 'eng-bz-public-media',
    'eng-bz-private-exports', 'eng-bz-shared-documents'
  );
  if greatest(recorded_bytes + p_bytes, object_bytes) > 838860800
    or greatest(recorded_files + 1, object_files) > 700 then raise sqlstate '54000'; end if;

  insert into app.media_asset (
    id, kind, status, bucket, object_path, mime_type, byte_size,
    checksum_sha256, width, height, visibility, is_original, derivative_of,
    derivative_preset, validation_state, scan_state, original_filename, created_by,
    attested_storage_id, attested_storage_version
  ) select
    derivative_id, kind, 'draft', 'eng-bz-public-media', derivative_path, 'image/webp', p_bytes,
    p_sha256, p_width, p_height, 'private', false, p_source,
    'webp-1600-v1', 'validated', 'unavailable', 'derivative.webp', owner_account,
    p_object, p_version
  from app.media_asset where id = p_source;
  insert into app.audit_event(actor_account_id, action, entity_type, entity_id, after)
  values (owner_account, 'vault.derive', 'media_asset', derivative_id, jsonb_build_object('sourceId', p_source));
  return derivative_id;
end;
$$;

create function public.admin_vault_register_derivative(
  p_source uuid, p_source_object uuid, p_source_version text,
  p_object uuid, p_version text, p_sha256 text, p_bytes integer,
  p_width integer, p_height integer, p_issued bigint, p_proof text
) returns uuid language sql security invoker set search_path = '' as $$
  select app.admin_vault_register_derivative(
    p_source, p_source_object, p_source_version,
    p_object, p_version, p_sha256, p_bytes, p_width, p_height, p_issued, p_proof
  );
$$;

revoke all on function app.admin_vault_derivative_source(uuid),
  public.admin_vault_derivative_source(uuid),
  app.admin_vault_register_derivative(uuid,uuid,text,uuid,text,text,integer,integer,integer,bigint,text),
  public.admin_vault_register_derivative(uuid,uuid,text,uuid,text,text,integer,integer,integer,bigint,text)
  from public, anon, authenticated;
grant execute on function app.admin_vault_derivative_source(uuid),
  public.admin_vault_derivative_source(uuid),
  app.admin_vault_register_derivative(uuid,uuid,text,uuid,text,text,integer,integer,integer,bigint,text),
  public.admin_vault_register_derivative(uuid,uuid,text,uuid,text,text,integer,integer,integer,bigint,text)
  to authenticated;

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
