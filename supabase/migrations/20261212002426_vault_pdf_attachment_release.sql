-- Preparing a rendition for public download does not publish its bytes.
create function app.admin_authorize_pdf_attachment(p_id uuid, p_expected timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  asset app.media_asset%rowtype;
  actor uuid := app.current_account_id();
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists (select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  select * into asset from app.media_asset where id=p_id for update;
  if not found then raise sqlstate 'P0002'; end if;
  if asset.updated_at is distinct from p_expected then raise sqlstate '40001'; end if;
  if asset.is_original or asset.status <> 'approved' or asset.validation_state <> 'validated'
    or asset.visibility <> 'private' or asset.bucket <> 'eng-bz-shared-documents'
    or asset.mime_type <> 'application/pdf'
    or not coalesce(asset.derivative_preset in ('pdf-prepared-v1','pdf-unchanged-v1'),false)
    or app.admin_vault_document_source(asset.derivative_of) is null
    then raise sqlstate '55000'; end if;
  perform 1 from storage.objects object where object.id=asset.attested_storage_id
    and object.version=asset.attested_storage_version and object.bucket_id=asset.bucket
    and object.name=asset.object_path and object.metadata->>'size'=asset.byte_size::text
    and object.metadata->>'mimetype'=asset.mime_type for share;
  if not found then raise sqlstate '55000'; end if;
  insert into app.document (media_asset_id,kind,title,visibility,download_allowed)
    values (asset.id,'pdf','Approved PDF rendition','public_download',true);
  update app.media_asset set visibility='public_download' where id=p_id;
  insert into app.audit_event (actor_account_id,action,entity_type,entity_id)
    values (actor,'vault.attachment.authorize','media_asset',p_id);
  return true;
end;
$$;

create function public.admin_authorize_pdf_attachment(p_id uuid, p_expected timestamptz)
returns boolean language sql security invoker set search_path = '' as $$
  select app.admin_authorize_pdf_attachment(p_id,p_expected);
$$;
revoke all on function app.admin_authorize_pdf_attachment(uuid,timestamptz),
  public.admin_authorize_pdf_attachment(uuid,timestamptz) from public,anon;
grant execute on function app.admin_authorize_pdf_attachment(uuid,timestamptz),
  public.admin_authorize_pdf_attachment(uuid,timestamptz) to authenticated;

alter policy media_asset_public_select on app.media_asset
using (
  status='approved' and not is_original and app.is_public_visibility(visibility)
  and (kind <> 'portrait' or (bucket='eng-bz-public-media' and app.is_live_portrait_derivative(id)))
  and (kind <> 'image' or derivative_preset is distinct from 'webp-1600-v1' or app.has_live_public_attachment(id))
  and (not coalesce(derivative_preset in ('pdf-prepared-v1','pdf-unchanged-v1'),false)
    or app.is_live_public_attachment_document(id))
);

create or replace function app.is_live_public_attachment_document(p_asset uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.document document
    join app.media_asset asset on asset.id = document.media_asset_id
    join storage.objects object on object.id = asset.attested_storage_id
      and object.version = asset.attested_storage_version
      and object.name = asset.object_path and object.bucket_id = asset.bucket
      and object.metadata->>'mimetype' = asset.mime_type
      and object.metadata->>'size' = asset.byte_size::text
    left join app.media_asset original on original.id=asset.derivative_of
    left join storage.objects original_object on original_object.id=original.attested_storage_id
      and original_object.version=original.attested_storage_version and original_object.bucket_id=original.bucket
      and original_object.name=original.object_path and original_object.metadata->>'size'=original.byte_size::text
      and original_object.metadata->>'mimetype'=original.mime_type
    join app.content_media link on link.media_asset_id = asset.id and link.role = 'attachment'
    join app.content_publication publication on publication.content_item_id = link.content_item_id
      and publication.published_revision = link.content_revision
    join app.content_item item on item.id = link.content_item_id
    where asset.id = p_asset and asset.bucket = 'eng-bz-shared-documents'
      and asset.mime_type = 'application/pdf' and asset.status = 'approved'
      and asset.validation_state = 'validated' and not asset.is_original
      and asset.visibility = 'public_download' and document.visibility = 'public_download' and document.download_allowed
      and link.access = 'public_download' and item.status = 'published'
      and app.is_public_visibility(item.visibility)
      and (
        not coalesce(asset.derivative_preset in ('pdf-prepared-v1','pdf-unchanged-v1'),false)
        or (original.is_original and original.status='approved' and original.visibility='private'
          and original.validation_state='validated' and original_object.id is not null)
      )
  );
$$;
