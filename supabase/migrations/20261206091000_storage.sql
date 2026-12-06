-- Private-by-default storage. Originals, portraits, exports and shared
-- documents have no anonymous object policy. Only approved public derivatives
-- are readable, and those paths never appear in public database views.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('eng-bz-originals', 'eng-bz-originals', false, 26214400, array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]),
  ('eng-bz-portraits', 'eng-bz-portraits', false, 15728640, array[
    'image/jpeg',
    'image/png',
    'image/webp'
  ]),
  ('eng-bz-public-media', 'eng-bz-public-media', false, 15728640, array[
    'image/avif',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]),
  ('eng-bz-private-exports', 'eng-bz-private-exports', false, 26214400, array[
    'application/pdf'
  ]),
  ('eng-bz-shared-documents', 'eng-bz-shared-documents', false, 26214400, array[
    'application/pdf'
  ])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy storage_owner_select
on storage.objects for select to authenticated
using (
  app.is_owner()
  and bucket_id in (
    'eng-bz-originals',
    'eng-bz-portraits',
    'eng-bz-public-media',
    'eng-bz-private-exports',
    'eng-bz-shared-documents'
  )
);

create policy storage_owner_insert
on storage.objects for insert to authenticated
with check (
  app.is_owner()
  and bucket_id in (
    'eng-bz-originals',
    'eng-bz-portraits',
    'eng-bz-public-media',
    'eng-bz-private-exports',
    'eng-bz-shared-documents'
  )
);

create policy storage_owner_update
on storage.objects for update to authenticated
using (
  app.is_owner()
  and bucket_id in (
    'eng-bz-originals',
    'eng-bz-portraits',
    'eng-bz-public-media',
    'eng-bz-private-exports',
    'eng-bz-shared-documents'
  )
)
with check (
  app.is_owner()
  and bucket_id in (
    'eng-bz-originals',
    'eng-bz-portraits',
    'eng-bz-public-media',
    'eng-bz-private-exports',
    'eng-bz-shared-documents'
  )
);

create policy storage_owner_delete
on storage.objects for delete to authenticated
using (
  app.is_owner()
  and bucket_id in (
    'eng-bz-originals',
    'eng-bz-portraits',
    'eng-bz-public-media',
    'eng-bz-private-exports',
    'eng-bz-shared-documents'
  )
);

create policy storage_public_media_select
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'eng-bz-public-media'
  and exists (
    select 1
    from app.media_asset asset
    where asset.bucket = storage.objects.bucket_id
      and asset.object_path = storage.objects.name
      and asset.status = 'approved'
      and app.is_public_visibility(asset.visibility)
  )
);

comment on policy storage_public_media_select on storage.objects is
  'Only approved public derivatives are readable without a signed URL.';
