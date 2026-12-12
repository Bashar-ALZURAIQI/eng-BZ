create function public.cv_private_export(p_profile uuid,p_revision uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'path',a.object_path,'sha256',a.checksum_sha256,'bytes',a.byte_size,
    'object',a.attested_storage_id,'version',a.attested_storage_version
  )
  from app.cv_export e
  join app.cv_profile p on p.id=e.cv_profile_id
  join app.media_asset a on a.id=e.media_asset_id
  join storage.objects o on o.id=a.attested_storage_id and o.version=a.attested_storage_version
    and o.bucket_id=a.bucket and o.name=a.object_path
  where app.is_owner() and p.id=p_profile and p.status<>'archived'
    and e.approved_version_id=p_revision and e.status='ready'
    and a.kind='cv_export' and a.bucket='eng-bz-private-exports'
    and a.status='approved' and a.visibility='private' and a.validation_state='validated';
$$;

create function app.cv_register_export(
  p_profile uuid,p_revision uuid,p_asset uuid,p_object uuid,p_version text,
  p_sha256 text,p_bytes integer,p_issued bigint,p_proof text
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  profile app.cv_profile%rowtype;
  approved app.cv_version%rowtype;
  export_row app.cv_export%rowtype;
  path text := auth.uid()::text || '/' || p_asset::text || '.pdf';
  signing_key text;
  key_bytes bytea;
  expected bytea;
begin
  if actor is null or p_proof is null or p_proof !~ '^[0-9a-f]{64}$'
    or p_issued is null or p_issued not between
      floor(extract(epoch from clock_timestamp()))-120 and floor(extract(epoch from clock_timestamp()))+5
    then raise sqlstate '42501'; end if;
  if p_profile is null or p_revision is null or p_asset is null or p_object is null
    or length(p_version) not between 1 and 100 or p_version is null
    or p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$'
    or p_bytes is null or p_bytes not between 1 and 20971520 then raise sqlstate '22023'; end if;
  select decrypted_secret into signing_key from vault.decrypted_secrets
    where name='eng_bz_vault_processing_v1';
  if signing_key is null or signing_key !~ '^[0-9a-f]{64}$' then raise sqlstate '55000'; end if;
  key_bytes := decode(signing_key,'hex');
  expected := extensions.hmac(convert_to(jsonb_build_array(
    'cv.export.pdf.v1',auth.uid(),auth.jwt()->>'session_id',p_profile,p_revision,
    p_asset,p_object,p_version,p_sha256,p_bytes,p_issued
  )::text,'UTF8'),key_bytes,'sha256');
  if extensions.hmac(expected,key_bytes,'sha256')
    <> extensions.hmac(decode(p_proof,'hex'),key_bytes,'sha256') then raise sqlstate '42501'; end if;

  perform pg_advisory_xact_lock(hashtextextended('eng-bz vault quota',0));
  select * into profile from app.cv_profile where id=p_profile for update;
  if app.current_account_id() is distinct from actor
    or p_issued < floor(extract(epoch from clock_timestamp()))-120 then raise sqlstate '42501'; end if;
  if profile.id is null or profile.status='archived'
    or exists (select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  select * into approved from app.cv_version where id=p_revision and cv_profile_id=p_profile;
  if not found then raise sqlstate 'P0002'; end if;
  select * into export_row from app.cv_export where cv_profile_id=p_profile and revision=approved.revision;
  if found then
    if export_row.approved_version_id=p_revision and export_row.status='ready' then return export_row.id; end if;
    raise sqlstate '23505';
  end if;
  perform 1 from storage.objects
    where id=p_object and version=p_version and owner=auth.uid()
      and bucket_id='eng-bz-private-exports' and name=path
      and metadata->>'mimetype'='application/pdf' and metadata->>'size'=p_bytes::text for share;
  if not found then raise sqlstate '23505'; end if;
  if not app.vault_budget_check('eng-bz-private-exports',path,p_bytes,true)
    then raise sqlstate '54000'; end if;
  insert into app.media_asset(
    id,kind,status,bucket,object_path,mime_type,byte_size,checksum_sha256,
    visibility,is_original,approved_at,approved_by,created_by,validation_state,
    scan_state,original_filename,attested_storage_id,attested_storage_version
  ) values(
    p_asset,'cv_export','approved','eng-bz-private-exports',path,'application/pdf',p_bytes,p_sha256,
    'private',true,now(),actor,actor,'validated','unavailable','cv.pdf',p_object,p_version
  );
  insert into app.cv_export(cv_profile_id,revision,approved_version_id,media_asset_id,status)
    values(p_profile,approved.revision,p_revision,p_asset,'ready') returning id into export_row.id;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'cv.export','cv_export',export_row.id);
  return export_row.id;
end;
$$;

create function public.cv_register_export(
  p_profile uuid,p_revision uuid,p_asset uuid,p_object uuid,p_version text,
  p_sha256 text,p_bytes integer,p_issued bigint,p_proof text
) returns uuid language sql security invoker set search_path='' as $$
  select app.cv_register_export(p_profile,p_revision,p_asset,p_object,p_version,p_sha256,p_bytes,p_issued,p_proof);
$$;

revoke all on function public.cv_private_export(uuid,uuid),
  app.cv_register_export(uuid,uuid,uuid,uuid,text,text,integer,bigint,text),
  public.cv_register_export(uuid,uuid,uuid,uuid,text,text,integer,bigint,text) from public,anon;
grant execute on function public.cv_private_export(uuid,uuid),
  app.cv_register_export(uuid,uuid,uuid,uuid,text,text,integer,bigint,text),
  public.cv_register_export(uuid,uuid,uuid,uuid,text,text,integer,bigint,text) to authenticated;
