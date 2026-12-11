-- Storage writes stay subject to the existing live-owner/AAL2 policies.
-- Registered paths are immutable. Permanent deletion can remove bytes only
-- after the metadata lifecycle moves the asset to deletion_pending.
create policy storage_registered_asset_no_update
on storage.objects as restrictive for update to authenticated
using (
  not exists (
    select 1 from app.media_asset asset
    where asset.bucket = storage.objects.bucket_id
      and asset.object_path = storage.objects.name
  )
)
with check (
  not exists (
    select 1 from app.media_asset asset
    where asset.bucket = storage.objects.bucket_id
      and asset.object_path = storage.objects.name
  )
);

create policy storage_registered_asset_staged_delete
on storage.objects as restrictive for delete to authenticated
using (
  not exists (
    select 1 from app.media_asset asset
    where asset.bucket = storage.objects.bucket_id
      and asset.object_path = storage.objects.name
      and asset.validation_state <> 'deletion_pending'
  )
);
