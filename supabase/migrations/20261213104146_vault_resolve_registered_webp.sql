create or replace function app.admin_vault_derivative_source(p_source uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'bucket', source.bucket, 'path', source.object_path, 'mime', source.mime_type,
    'bytes', source.byte_size, 'checksum', source.checksum_sha256,
    'width', source.width, 'height', source.height,
    'objectId', object.id, 'version', object.version,
    'derivativeId', coalesce(rendition.id, app.vault_derivative_id(source.id)),
    'registered', rendition.id is not null
  )
  from app.media_asset source join storage.objects object
    on object.id = source.attested_storage_id and object.version = source.attested_storage_version
      and object.name = source.object_path and object.bucket_id = source.bucket
  left join app.media_asset rendition on rendition.derivative_of = source.id
    and rendition.derivative_preset = 'webp-1600-v1'
  where app.is_owner() and source.id = p_source
    and source.is_original and source.visibility = 'private' and source.status = 'approved'
    and source.kind in ('image', 'portrait')
    and source.mime_type in ('image/jpeg', 'image/png', 'image/webp')
    and source.bucket in ('eng-bz-originals', 'eng-bz-portraits')
    and source.validation_state = 'validated';
$$;
