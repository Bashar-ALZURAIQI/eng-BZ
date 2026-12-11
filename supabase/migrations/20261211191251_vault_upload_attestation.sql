alter table app.media_asset
  add column attested_storage_id uuid,
  add column attested_storage_version text,
  add constraint media_asset_attested_object_pair
    check ((attested_storage_id is null) = (attested_storage_version is null));

create function app.vault_managed_upload_path(p_bucket text, p_name text)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select p_bucket in ('eng-bz-originals', 'eng-bz-portraits')
     and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$';
$$;
revoke all on function app.vault_managed_upload_path(text,text) from public, anon;
grant execute on function app.vault_managed_upload_path(text,text) to authenticated;

-- Managed uploads are append-only, even before registration. Deleting a
-- registered object remains possible through the staged deletion lifecycle.
create policy storage_vault_upload_no_update
on storage.objects as restrictive for update to authenticated
using (not app.vault_managed_upload_path(bucket_id, name))
with check (not app.vault_managed_upload_path(bucket_id, name));

create policy storage_vault_upload_staged_delete
on storage.objects as restrictive for delete to authenticated
using (
  not app.vault_managed_upload_path(bucket_id, name)
  or exists (
    select 1 from app.media_asset asset
    where asset.bucket = storage.objects.bucket_id
      and asset.object_path = storage.objects.name
      and asset.validation_state = 'deletion_pending'
  )
);

revoke all on function app.admin_vault_create_asset(
  uuid, app.media_kind, text, text, text, bigint, text, text, integer, integer
) from public, anon, authenticated;
revoke all on function public.admin_vault_create_asset(
  uuid, app.media_kind, text, text, text, bigint, text, text, integer, integer
) from public, anon, authenticated;

create function app.admin_vault_finalize_attested(
  p_id uuid, p_kind app.media_kind, p_bucket text, p_object_path text,
  p_mime_type text, p_byte_size bigint, p_checksum_sha256 text,
  p_original_filename text, p_width integer, p_height integer,
  p_storage_id uuid, p_storage_version text, p_issued_at bigint, p_proof text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  now_epoch bigint := floor(extract(epoch from clock_timestamp()));
  signing_key text;
  key_bytes bytea;
  payload text;
  expected bytea;
  asset_id uuid;
begin
  if app.current_account_id() is null
     or p_storage_id is null
     or p_storage_version is null or length(p_storage_version) not between 1 and 100
     or p_issued_at is null or p_issued_at not between now_epoch - 120 and now_epoch + 5
     or p_proof is null or p_proof !~ '^[0-9a-f]{64}$' then
    raise sqlstate '42501';
  end if;

  select decrypted_secret into signing_key
  from vault.decrypted_secrets
  where name = 'eng_bz_vault_processing_v1';
  if signing_key is null or signing_key !~ '^[0-9a-f]{64}$' then
    raise sqlstate '55000';
  end if;
  key_bytes := decode(signing_key, 'hex');
  payload := jsonb_build_array(
    'vault.upload.v1', auth.uid(), auth.jwt()->>'session_id',
    p_id, p_kind, p_bucket, p_object_path, p_mime_type, p_byte_size,
    p_checksum_sha256, p_original_filename, p_width, p_height,
    p_storage_id, p_storage_version, p_issued_at
  )::text;
  expected := extensions.hmac(convert_to(payload, 'UTF8'), key_bytes, 'sha256');
  if extensions.hmac(expected, key_bytes, 'sha256')
     <> extensions.hmac(decode(p_proof, 'hex'), key_bytes, 'sha256') then
    raise sqlstate '42501';
  end if;

  -- Serialize before the existing-row lookup. The old finalizer's
  -- advisory lock is reentrant in this transaction.
  perform pg_advisory_xact_lock(hashtextextended('eng-bz vault quota', 0));
  -- A session or proof can expire while waiting for the quota lock.
  if app.current_account_id() is null
     or p_issued_at < floor(extract(epoch from clock_timestamp())) - 120 then
    raise sqlstate '42501';
  end if;
  asset_id := app.admin_vault_create_asset(
    p_id, p_kind, p_bucket, p_object_path, p_mime_type, p_byte_size,
    p_checksum_sha256, p_original_filename, p_width, p_height
  );
  perform 1 from storage.objects object
  where object.id = p_storage_id
    and object.bucket_id = p_bucket and object.name = p_object_path
    and object.version = p_storage_version and object.owner = auth.uid()
    and object.metadata->>'size' = p_byte_size::text
    and object.metadata->>'mimetype' = p_mime_type
  for share;
  if not found then raise sqlstate '23505'; end if;

  if exists (
    select 1 from app.media_asset
    where id = asset_id and attested_storage_version is not null
      and (attested_storage_id <> p_storage_id or attested_storage_version <> p_storage_version)
  ) then raise sqlstate '23505'; end if;
  update app.media_asset
  set attested_storage_id = p_storage_id, attested_storage_version = p_storage_version
  where id = asset_id and attested_storage_version is null;
  return asset_id;
end;
$$;

create function public.admin_vault_finalize_attested(
  p_id uuid, p_kind app.media_kind, p_bucket text, p_object_path text,
  p_mime_type text, p_byte_size bigint, p_checksum_sha256 text,
  p_original_filename text, p_storage_id uuid, p_storage_version text,
  p_issued_at bigint, p_proof text, p_width integer default null,
  p_height integer default null
) returns uuid language sql security invoker set search_path = '' as $$
  select app.admin_vault_finalize_attested(
    p_id, p_kind, p_bucket, p_object_path, p_mime_type, p_byte_size,
    p_checksum_sha256, p_original_filename, p_width, p_height,
    p_storage_id, p_storage_version, p_issued_at, p_proof
  );
$$;

revoke all on function app.admin_vault_finalize_attested(
  uuid, app.media_kind, text, text, text, bigint, text, text,
  integer, integer, uuid, text, bigint, text
) from public, anon, authenticated;
revoke all on function public.admin_vault_finalize_attested(
  uuid, app.media_kind, text, text, text, bigint, text, text,
  uuid, text, bigint, text, integer, integer
) from public, anon, authenticated;
grant execute on function app.admin_vault_finalize_attested(
  uuid, app.media_kind, text, text, text, bigint, text, text,
  integer, integer, uuid, text, bigint, text
) to authenticated;
grant execute on function public.admin_vault_finalize_attested(
  uuid, app.media_kind, text, text, text, bigint, text, text,
  uuid, text, bigint, text, integer, integer
) to authenticated;
