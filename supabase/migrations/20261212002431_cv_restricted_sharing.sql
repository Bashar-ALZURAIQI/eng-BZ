create function app.cv_share_export_matches(p_asset uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from app.cv_export export
    join app.cv_version version on version.id=export.approved_version_id
      and version.cv_profile_id=export.cv_profile_id and version.revision=export.revision
    join app.cv_profile profile on profile.id=version.cv_profile_id and profile.status<>'archived'
    join app.media_asset asset on asset.id=export.media_asset_id
    join storage.objects object on object.id=asset.attested_storage_id and object.version=asset.attested_storage_version
      and object.bucket_id=asset.bucket and object.name=asset.object_path
      and object.metadata->>'mimetype'=asset.mime_type and object.metadata->>'size'=asset.byte_size::text
    where asset.id=p_asset and export.status='ready' and asset.kind='cv_export'
      and asset.bucket='eng-bz-private-exports' and asset.mime_type='application/pdf'
      and asset.status='approved' and asset.visibility='private' and asset.validation_state='validated'
  );
$$;
revoke all on function app.cv_share_export_matches(uuid) from public,anon,authenticated;

alter function app.share_rendition_matches(uuid) rename to vault_share_derivative_matches;
create function app.share_rendition_matches(p_asset uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select app.vault_share_derivative_matches(p_asset) or app.cv_share_export_matches(p_asset);
$$;
revoke all on function app.share_rendition_matches(uuid) from public,anon,authenticated;

alter policy storage_restricted_redemption_select on storage.objects
using (
  bucket_id in ('eng-bz-shared-documents','eng-bz-public-media','eng-bz-private-exports')
  and storage.allow_any_operation(array['object.get_authenticated'])
  and app.share_storage_grant(bucket_id,name)
);

alter function app.admin_create_share(uuid,text,timestamptz,integer,text,uuid)
  rename to admin_create_vault_derivative_share;
revoke all on function app.admin_create_vault_derivative_share(uuid,text,timestamptz,integer,text,uuid)
  from public,anon,authenticated;

create function app.admin_create_share(
  p_asset uuid,p_hash text,p_expires timestamptz,p_max integer,p_access text,p_recipient uuid default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  document_id uuid;
  link_id uuid;
  profile_id uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  select cv_profile_id into profile_id from app.cv_export
    where media_asset_id=p_asset and approved_version_id is not null;
  if not found then
    return app.admin_create_vault_derivative_share(p_asset,p_hash,p_expires,p_max,p_access,p_recipient);
  end if;
  if p_hash is null or p_hash !~ '^[a-f0-9]{64}$'
    or p_expires is null or p_expires<=now() or p_expires>now()+interval '30 days'
    or (p_max is not null and p_max not between 1 and 10000)
    or p_access is distinct from 'download'
    or (p_recipient is not null and not exists (
      select 1 from auth.users where id=p_recipient and email_confirmed_at is not null
    )) then raise sqlstate '22023'; end if;

  perform 1 from app.cv_profile where id=profile_id for share;
  perform 1 from app.media_asset where id=p_asset for update;
  if app.current_account_id() is distinct from actor then raise sqlstate '42501'; end if;
  if not app.cv_share_export_matches(p_asset)
    or exists (select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;

  insert into app.document(media_asset_id,kind,title,visibility)
    values(p_asset,'cv_export','Restricted document','restricted')
    on conflict(media_asset_id) do nothing returning id into document_id;
  if document_id is null then
    select id into document_id from app.document
      where media_asset_id=p_asset and kind='cv_export' and visibility='restricted' for update;
    if not found then raise sqlstate '55000'; end if;
  end if;
  insert into app.share_link(
    document_id,token_hash,expires_at,max_redemptions,created_by,access,recipient_auth_user_id,vault_managed
  ) values(document_id,p_hash,p_expires,p_max,actor,'download',p_recipient,true) returning id into link_id;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'vault.share.create','share_link',link_id);
  return link_id;
end;
$$;
revoke all on function app.admin_create_share(uuid,text,timestamptz,integer,text,uuid) from public,anon;
grant execute on function app.admin_create_share(uuid,text,timestamptz,integer,text,uuid) to authenticated;

create or replace function public.admin_create_share(
  p_asset uuid,p_hash text,p_expires timestamptz,p_access text,p_max integer default null,p_recipient uuid default null
) returns uuid language sql security invoker set search_path='' as $$
  select app.admin_create_share(p_asset,p_hash,p_expires,p_max,p_access,p_recipient);
$$;

create or replace function public.cv_profile_detail(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'profile',to_jsonb(profile)-'created_by',
    'sections',coalesce((select jsonb_agg(to_jsonb(section) order by position,section_key)
      from app.cv_section section where cv_profile_id=p_id),'[]'::jsonb),
    'versions',coalesce((select jsonb_agg(
        to_jsonb(version)-'approved_by' || jsonb_build_object('asset',export.media_asset_id)
        order by version.revision desc
      )
      from app.cv_version version
      left join app.cv_export export on export.approved_version_id=version.id and export.status='ready'
      where version.cv_profile_id=p_id),'[]'::jsonb)
  ) from app.cv_profile profile where profile.id=p_id and app.is_owner();
$$;

create function app.cv_revoke_archived_exports()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  update app.share_link link set revoked_at=clock_timestamp()
  from app.document document
  join app.cv_export export on export.media_asset_id=document.media_asset_id
  where export.cv_profile_id=new.id and document.kind='cv_export'
    and link.document_id=document.id and link.vault_managed and link.revoked_at is null;
  return new;
end;
$$;
revoke all on function app.cv_revoke_archived_exports() from public,anon,authenticated;
create trigger cv_revoke_archived_exports after update of status on app.cv_profile
for each row when (old.status is distinct from new.status and new.status='archived')
execute function app.cv_revoke_archived_exports();
