alter table app.cv_export
  add column verification_hash text unique check (verification_hash ~ '^[a-f0-9]{64}$');

create function app.cv_change_verification(p_asset uuid,p_hash text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  profile_id uuid;
  export_id uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if p_hash is not null and p_hash !~ '^[a-f0-9]{64}$' then raise sqlstate '22023'; end if;
  select cv_profile_id into profile_id from app.cv_export
    where media_asset_id=p_asset and approved_version_id is not null;
  if not found then raise sqlstate 'P0002'; end if;
  perform 1 from app.cv_profile where id=profile_id for update;
  if app.current_account_id() is distinct from actor then raise sqlstate '42501'; end if;
  if p_hash is not null and (not app.cv_share_export_matches(p_asset) or exists (
    select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb
  )) then raise sqlstate '55000'; end if;
  update app.cv_export set verification_hash=p_hash where media_asset_id=p_asset returning id into export_id;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,case when p_hash is null then 'cv.verify.disable' else 'cv.verify.enable' end,'cv_export',export_id);
  return p_hash is not null;
end;
$$;

create function public.cv_change_verification(p_asset uuid,p_hash text default null)
returns boolean language sql security invoker set search_path='' as $$
  select app.cv_change_verification(p_asset,p_hash);
$$;
revoke all on function app.cv_change_verification(uuid,text),
  public.cv_change_verification(uuid,text) from public,anon;
grant execute on function app.cv_change_verification(uuid,text),
  public.cv_change_verification(uuid,text) to authenticated;

create function app.cv_verify_pdf(p_hash text,p_checksum text)
returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(p_hash ~ '^[a-f0-9]{64}$' and p_checksum ~ '^[a-f0-9]{64}$' and exists (
    select 1 from app.cv_export export join app.media_asset asset on asset.id=export.media_asset_id
    where export.verification_hash=p_hash and asset.checksum_sha256=p_checksum
      and app.cv_share_export_matches(asset.id)
  ),false);
$$;
create function public.cv_verify_pdf(p_hash text,p_checksum text)
returns boolean language sql stable security invoker set search_path='' as $$
  select app.cv_verify_pdf(p_hash,p_checksum);
$$;
revoke all on function app.cv_verify_pdf(text,text), public.cv_verify_pdf(text,text) from public;
grant execute on function app.cv_verify_pdf(text,text), public.cv_verify_pdf(text,text) to anon,authenticated;

create or replace function app.cv_revoke_archived_exports()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  update app.share_link link set revoked_at=clock_timestamp()
  from app.document document
  join app.cv_export export on export.media_asset_id=document.media_asset_id
  where export.cv_profile_id=new.id and document.kind='cv_export'
    and link.document_id=document.id and link.vault_managed and link.revoked_at is null;
  update app.cv_export set verification_hash=null where cv_profile_id=new.id and verification_hash is not null;
  return new;
end;
$$;
