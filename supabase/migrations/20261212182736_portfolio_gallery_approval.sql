create or replace function app.admin_apply_subtype_columns(p_id uuid, p_kind app.content_kind, p_fields jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare
  target text := app.admin_subtype(p_kind);
  key text;
  columns text;
  assignments text;
  source_columns text;
  gallery_image uuid;
begin
  if not app.is_owner() then raise sqlstate '42501'; end if;
  if jsonb_typeof(p_fields) is distinct from 'object' or length(p_fields::text)>12000
    then raise sqlstate '22023'; end if;
  if p_kind='gallery' then
    select asset.id into gallery_image
    from app.editorial_draft draft
    cross join lateral jsonb_array_elements(case
      when jsonb_typeof(draft.metadata->'attachments')='array' then draft.metadata->'attachments'
      else '[]'::jsonb end)
      with ordinality as attachment(entry, position)
    join app.media_asset asset on asset.id=(attachment.entry->>'id')::uuid
    where draft.content_item_id=p_id and attachment.entry->>'access'='public_view_only'
      and asset.mime_type='image/webp'
      and app.admin_attachment_available(asset.id,'public_view_only')
    order by attachment.position limit 1;
    if gallery_image is not null then
      p_fields := p_fields || jsonb_build_object('media_asset_id', gallery_image);
    elsif not exists (
      select 1 from app.media_asset media where media.id=(p_fields->>'media_asset_id')::uuid
        and media.status='approved' and not media.is_original and media.kind='image'
        and app.is_public_visibility(media.visibility)
    ) then raise sqlstate '22023'; end if;
  end if;
  for key in select jsonb_object_keys(p_fields) loop
    if key in ('content_item_id','created_at','updated_at','portrait_media_id') or not exists (
      select 1 from pg_catalog.pg_attribute col where col.attrelid=to_regclass(format('app.%I',target))
        and col.attnum>0 and not col.attisdropped and col.attname=key
    ) then raise sqlstate '22023'; end if;
    if key ~ '(url|doi)$' and key <> 'doi' and p_fields->>key is not null
      and p_fields->>key !~ '^https://[a-zA-Z0-9.-]+(:[0-9]+)?([/?#][^[:space:]\\]*)?$'
      then raise sqlstate '22023'; end if;
  end loop;
  select string_agg(format('%I',k),', '),
    string_agg(format('%I = excluded.%I',k,k),', '),
    string_agg(format('input.%I',k),', ')
  into columns,assignments,source_columns from jsonb_object_keys(p_fields) k;
  if columns is null then
    execute format('insert into app.%I (content_item_id) values ($1) on conflict do nothing',target) using p_id;
  else
    execute format('insert into app.%I (content_item_id,%s) select $1,%s from jsonb_populate_record(null::app.%I,$2) input on conflict (content_item_id) do update set %s',target,columns,source_columns,target,assignments)
      using p_id,p_fields;
  end if;
end;
$$;
