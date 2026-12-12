-- Associate attachments with the exact reviewed content version.
alter table app.content_media
  add column content_revision integer,
  add column access app.visibility not null default 'private',
  add constraint content_media_version_fk foreign key (content_item_id, content_revision)
    references app.content_version (content_item_id, revision) on delete cascade,
  drop constraint content_media_content_item_id_media_asset_id_role_key,
  add constraint content_media_version_asset_role_key
    unique nulls not distinct (content_item_id, content_revision, media_asset_id, role),
  add constraint content_media_attachment_revision_check
    check (content_revision is null or role = 'attachment'),
  add constraint content_media_attachment_access_check
    check (access in ('private', 'public_view_only', 'public_download'));

update app.content_media link
set content_revision = publication.published_revision,
  access = case when not asset.is_original and app.is_public_visibility(asset.visibility)
    then 'public_view_only'::app.visibility else 'private'::app.visibility end
from app.content_publication publication, app.media_asset asset
where link.role = 'attachment' and link.content_item_id = publication.content_item_id
  and asset.id = link.media_asset_id
  and exists (
    select 1 from app.content_version version
    where version.content_item_id = link.content_item_id
      and version.revision = publication.published_revision
  );

alter policy content_media_public_select on app.content_media
using (
  exists (
    select 1 from app.content_item item
    where item.id = content_media.content_item_id
      and item.status = 'published' and app.is_public_visibility(item.visibility)
  )
  and (
    content_revision is null or (
      app.is_public_visibility(access)
      and exists (
        select 1 from app.content_publication publication
        where publication.content_item_id = content_media.content_item_id
          and publication.published_revision = content_media.content_revision
      )
    )
  )
  and exists (
    select 1 from app.media_asset asset
    where asset.id = content_media.media_asset_id
      and asset.status = 'approved' and not asset.is_original
      and app.is_public_visibility(asset.visibility)
  )
);

create function app.admin_record_attachments(p_item uuid, p_revision integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('id', media_asset_id, 'access', access)
    order by sort_order, media_asset_id
  ), '[]'::jsonb)
  from app.content_media
  where app.is_owner() and content_item_id = p_item and role = 'attachment'
    and content_revision is not distinct from p_revision;
$$;

revoke all on function app.admin_record_attachments(uuid, integer) from public, anon;
grant execute on function app.admin_record_attachments(uuid, integer) to authenticated;

create function app.admin_attachment_available(p_asset uuid, p_access app.visibility)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.is_owner() and exists (
    select 1 from app.media_asset asset
    join storage.objects object on object.id = asset.attested_storage_id
      and object.version = asset.attested_storage_version
      and object.bucket_id = asset.bucket and object.name = asset.object_path
      and object.metadata->>'mimetype' = asset.mime_type
      and object.metadata->>'size' = asset.byte_size::text
    where asset.id = p_asset and asset.status = 'approved'
      and asset.validation_state = 'validated'
      and (
        (p_access = 'private' and asset.bucket in ('eng-bz-originals', 'eng-bz-portraits', 'eng-bz-public-media', 'eng-bz-shared-documents'))
        or (p_access = 'public_view_only' and not asset.is_original
          and asset.kind = 'image' and asset.bucket = 'eng-bz-public-media'
          and case when asset.derivative_preset is distinct from 'webp-1600-v1' then
            app.is_public_visibility(asset.visibility)
          else (
            asset.derivative_preset = 'webp-1600-v1' and asset.mime_type = 'image/webp'
            and asset.visibility in ('private', 'public_view_only') and exists (
              select 1 from app.media_asset source join storage.objects original
                on original.id = source.attested_storage_id and original.version = source.attested_storage_version
                and original.bucket_id = source.bucket and original.name = source.object_path
                and original.metadata->>'mimetype' = source.mime_type
                and original.metadata->>'size' = source.byte_size::text
              where source.id = asset.derivative_of and source.is_original
                and source.visibility = 'private' and source.status = 'approved'
                and source.validation_state = 'validated'
            )
          ) end)
        or (p_access = 'public_download' and not asset.is_original
          and asset.bucket = 'eng-bz-shared-documents' and asset.mime_type = 'application/pdf'
          and asset.visibility = 'public_download'
          and exists (
            select 1 from app.document document
            where document.media_asset_id = asset.id and document.visibility = 'public_download'
              and document.download_allowed
          ))
      )
  );
$$;
revoke all on function app.admin_attachment_available(uuid, app.visibility) from public, anon;
grant execute on function app.admin_attachment_available(uuid, app.visibility) to authenticated;

create function app.admin_validate_attachments(p_attachments jsonb, p_lock boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  attachment record;
begin
  if jsonb_typeof(p_attachments) is distinct from 'array' or jsonb_array_length(p_attachments) > 30 then
    raise sqlstate '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_attachments) as entries(id uuid, access app.visibility)
    group by id having count(*) > 1
  ) then
    raise sqlstate '22023';
  end if;
  for attachment in select id, access from jsonb_to_recordset(p_attachments) as entries(id uuid, access app.visibility) order by id loop
    if p_lock then
      perform 1 from app.media_asset where id = attachment.id for no key update;
    end if;
    if not app.admin_attachment_available(attachment.id, attachment.access) then
      raise sqlstate '22023';
    end if;
  end loop;
end;
$$;
revoke all on function app.admin_validate_attachments(jsonb, boolean) from public, anon, authenticated;

create function public.admin_attachment_references()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when app.is_owner() then coalesce(jsonb_agg(to_jsonb(asset) order by asset.created_at desc, asset.id), '[]'::jsonb) end
  from (
    select id, kind, mime_type, original_filename, created_at,
      app.admin_attachment_available(id, 'public_view_only') as public_view,
      app.admin_attachment_available(id, 'public_download') as public_download
    from app.media_asset
    where status = 'approved' and app.admin_attachment_available(id, 'private')
    order by created_at desc, id limit 150
  ) asset;
$$;
revoke all on function public.admin_attachment_references() from public, anon;
grant execute on function public.admin_attachment_references() to authenticated;

create or replace function public.admin_record(p_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('item', to_jsonb(item), 'metadata', coalesce(draft.metadata, jsonb_build_object(
    'visibility', item.visibility, 'sort', item.sort_order, 'featured', item.featured, 'fields', app.admin_subtype_fields(item.id,item.kind),
    'attachments', app.admin_record_attachments(item.id, coalesce(published.published_revision, latest_version.revision)))),
    'revision', latest.revision, 'live', published.published_revision,
    'translations', coalesce((select jsonb_object_agg(t.locale, jsonb_build_object('title',t.title,'summary',t.summary,'body',t.body,'complete',t.complete,'review',r.decision))
      from app.content_translation t left join app.translation_review r on r.content_translation_id=t.id and r.revision=t.revision
      where t.content_item_id=item.id and t.revision=latest.revision), '{}'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object('revision',v.revision,'created_at',v.created_at,'snapshot',v.snapshot) order by v.revision desc)
      from (select * from app.content_version where content_item_id=item.id order by revision desc limit 15) v), '[]'::jsonb))
  from app.content_item item
  left join app.editorial_draft draft on draft.content_item_id=item.id
  left join app.content_publication published on published.content_item_id=item.id
  left join lateral (select coalesce(max(revision),0) as revision from app.content_translation where content_item_id=item.id) latest on true
  left join lateral (select max(revision) as revision from app.content_version where content_item_id=item.id) latest_version on true
  where app.is_owner() and item.id=p_id;
$$;

create or replace function app.admin_edit_record(p_action text, p_id uuid, p_expected timestamptz, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := app.current_account_id();
  item app.content_item%rowtype;
  draft jsonb;
  version jsonb;
  languages jsonb;
  localized jsonb;
  target app.locale;
  current_revision integer;
  translation_id uuid;
  requested uuid;
  attachments jsonb;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb) then raise sqlstate '55000'; end if;
  if p_action = 'create' then
    requested := (p_data->>'id')::uuid;
    if requested is null or length(coalesce(p_data->>'slug','')) not between 1 and 100 then raise sqlstate '22023'; end if;
    -- Exact create replays must reach both unique indexes sequentially.
    perform pg_advisory_xact_lock(hashtextextended('eng-bz editorial id:' || requested::text, 0));
    insert into app.content_item(id,kind,slug) values (requested,(p_data->>'kind')::app.content_kind,p_data->>'slug') on conflict (id) do nothing;
    if not found then
      if exists(select 1 from app.content_item where id=requested and kind::text=p_data->>'kind' and slug=p_data->>'slug') then return requested; end if;
      raise sqlstate '23505';
    end if;
    p_id := requested;
  end if;

  select * into item from app.content_item where id=p_id for update;
  if not found then raise sqlstate 'P0002'; end if;
  if p_action <> 'create' and item.updated_at is distinct from p_expected then raise sqlstate '40001'; end if;
  select coalesce(max(revision),0) into current_revision from app.content_translation where content_item_id=p_id;
  select metadata into draft from app.editorial_draft where content_item_id=p_id;

  if p_action in ('save', 'restore_version') then
    if item.status='archived' then raise sqlstate '22023'; end if;
    if p_action='restore_version' then
      select snapshot into version from app.content_version where content_item_id=p_id and revision=(p_data->>'revision')::integer;
      if not found then raise sqlstate 'P0002'; end if;
      select jsonb_object_agg(v->>'locale',v) into languages from jsonb_array_elements(version->'translations') v;
      draft := coalesce(version->'editorial', jsonb_build_object('visibility',item.visibility,'sort',item.sort_order,'featured',item.featured,'fields',app.admin_subtype_fields(item.id,item.kind)));
      if not (draft ? 'attachments') then
        draft := draft || jsonb_build_object('attachments', app.admin_record_attachments(p_id, (p_data->>'revision')::integer));
      end if;
    else
      draft := p_data->'metadata';
      languages := p_data->'translations';
      if not (draft ? 'attachments') then
        draft := draft || jsonb_build_object('attachments', coalesce(
          (select metadata->'attachments' from app.editorial_draft where content_item_id=p_id),
          app.admin_record_attachments(p_id, (select max(revision) from app.content_version where content_item_id=p_id))
        ));
      end if;
    end if;
    if jsonb_typeof(draft) is distinct from 'object' or jsonb_typeof(draft->'fields') is distinct from 'object'
       or jsonb_typeof(draft->'featured') is distinct from 'boolean' or draft->>'visibility' is null
       or (draft->>'sort')::integer not between -100000 and 100000 or draft->>'sort' is null
       or length(draft::text)>14000 or jsonb_typeof(languages) is distinct from 'object' then raise sqlstate '22023'; end if;
    perform (draft->>'visibility')::app.visibility;
    if draft ? 'attachments' then
      perform app.admin_validate_attachments(draft->'attachments', false);
    end if;
    if current_revision=0 or p_action='restore_version' or exists(select 1 from app.content_version where content_item_id=p_id and revision=current_revision) then
      current_revision := current_revision + 1;
    end if;
    foreach target in array enum_range(null::app.locale) loop
      localized := languages->target::text;
      if jsonb_typeof(localized) is distinct from 'object' then raise sqlstate '22023'; end if;
      perform app.admin_validate_blocks(localized->'body'->'blocks');
      insert into app.content_translation(content_item_id,locale,revision,title,summary,body,complete)
      values(p_id,target,current_revision,coalesce(localized->>'title',''),coalesce(localized->>'summary',''),jsonb_build_object('blocks',localized->'body'->'blocks'),
        length(btrim(coalesce(localized->>'title','')))>0 and length(btrim(coalesce(localized->>'summary','')))>0)
      on conflict (content_item_id,locale,revision) do update set title=excluded.title,summary=excluded.summary,body=excluded.body,complete=excluded.complete;
    end loop;
    insert into app.editorial_draft values(p_id,draft) on conflict (content_item_id) do update set metadata=excluded.metadata;
  elsif p_action='review' then
    if item.status='archived' or current_revision<>(p_data->>'revision')::integer then raise sqlstate '40001'; end if;
    select id into translation_id from app.content_translation where content_item_id=p_id and revision=current_revision and locale=(p_data->>'locale')::app.locale and complete;
    if translation_id is null then raise sqlstate '22023'; end if;
    insert into app.translation_review(content_translation_id,revision,decision,reviewer_account_id)
      values(translation_id,current_revision,'approved',actor) on conflict (content_translation_id,revision) do update set decision='approved',reviewer_account_id=actor;
  elsif p_action='publish' then
    if item.status='archived' or draft is null or current_revision<>(p_data->>'revision')::integer
       or exists(select 1 from app.content_version where content_item_id=p_id and revision=current_revision) then raise sqlstate '22023'; end if;
    attachments := draft->'attachments';
    if attachments is not null then
      perform app.admin_validate_attachments(attachments, true);
    end if;
    perform app.admin_apply_subtype(p_id,item.kind,draft->'fields');
    update app.content_item set visibility=(draft->>'visibility')::app.visibility,sort_order=(draft->>'sort')::integer,featured=(draft->>'featured')::boolean where id=p_id;
    perform app.publish_content_item(p_id,current_revision);
    if attachments is not null then
      insert into app.content_media (content_item_id, content_revision, media_asset_id, role, sort_order, access)
      select p_id, current_revision, (entry->>'id')::uuid, 'attachment', position::integer, (entry->>'access')::app.visibility
      from jsonb_array_elements(attachments) with ordinality as entries(entry, position);
      if app.is_public_visibility((draft->>'visibility')::app.visibility) then
        update app.media_asset asset set visibility = 'public_view_only'
        from app.content_media link
        where link.content_item_id = p_id and link.content_revision = current_revision
          and link.media_asset_id = asset.id and link.access = 'public_view_only'
          and asset.kind = 'image' and asset.derivative_preset = 'webp-1600-v1'
          and asset.visibility = 'private';
      end if;
    end if;
    update app.content_version set snapshot=snapshot || jsonb_build_object('editorial',draft) where content_item_id=p_id and revision=current_revision;
    delete from app.editorial_draft where content_item_id=p_id;
    return p_id;
  elsif p_action in ('withdraw','archive') then
    if item.status='published' then perform app.unpublish_content_item(p_id); end if;
    update app.content_item set status=case when p_action='archive' then 'archived'::app.publication_status else 'draft'::app.publication_status end where id=p_id;
  elsif p_action='restore' then
    if item.status<>'archived' then raise sqlstate '22023'; end if;
    update app.content_item set status='draft' where id=p_id;
  elsif p_action <> 'create' then raise sqlstate '22023';
  end if;

  update app.content_item set updated_at=now() where id=p_id;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id) values(actor,'content.'||p_action,'content_item',p_id);
  return p_id;
end;
$$;

create function app.has_live_public_attachment(p_asset uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.content_media link
    join app.content_publication publication on publication.content_item_id = link.content_item_id
      and publication.published_revision = link.content_revision
    join app.content_item item on item.id = link.content_item_id
    join app.media_asset rendition on rendition.id = link.media_asset_id
    join app.media_asset source on source.id = rendition.derivative_of
    join storage.objects object on object.id = rendition.attested_storage_id
      and object.version = rendition.attested_storage_version
      and object.bucket_id = rendition.bucket and object.name = rendition.object_path
      and object.metadata->>'mimetype' = rendition.mime_type
      and object.metadata->>'size' = rendition.byte_size::text
    join storage.objects original on original.id = source.attested_storage_id
      and original.version = source.attested_storage_version
      and original.bucket_id = source.bucket and original.name = source.object_path
      and original.metadata->>'mimetype' = source.mime_type
      and original.metadata->>'size' = source.byte_size::text
    where link.media_asset_id = p_asset and link.role = 'attachment'
      and app.is_public_visibility(link.access)
      and item.status = 'published' and app.is_public_visibility(item.visibility)
      and rendition.validation_state = 'validated'
      and source.is_original and source.visibility = 'private'
      and source.status = 'approved' and source.validation_state = 'validated'
  );
$$;
revoke all on function app.has_live_public_attachment(uuid) from public;
grant execute on function app.has_live_public_attachment(uuid) to anon, authenticated;

alter policy media_asset_public_select on app.media_asset
using (
  status = 'approved' and not is_original and app.is_public_visibility(visibility)
  and (kind <> 'portrait' or (bucket = 'eng-bz-public-media' and app.is_live_portrait_derivative(id)))
  and (kind <> 'image' or derivative_preset is distinct from 'webp-1600-v1' or app.has_live_public_attachment(id))
);

create view public.public_content_attachments
with (security_invoker = true) as
select link.id, link.content_item_id, link.media_asset_id, link.sort_order,
  link.access, asset.mime_type
from app.content_media link
join app.media_asset asset on asset.id = link.media_asset_id
join app.content_item item on item.id = link.content_item_id
where link.role = 'attachment' and link.content_revision is not null
  and app.is_public_visibility(link.access)
  and item.status = 'published' and app.is_public_visibility(item.visibility)
  and asset.status = 'approved' and not asset.is_original
  and app.is_public_visibility(asset.visibility)
  and (
    (asset.kind = 'image' and asset.bucket = 'eng-bz-public-media'
      and asset.mime_type in ('image/avif','image/jpeg','image/png','image/webp'))
    or (asset.mime_type = 'application/pdf' and link.access = 'public_download'
      and exists (
        select 1 from app.document document
        where document.media_asset_id = asset.id and document.visibility = 'public_download'
          and document.download_allowed
      ))
  )
  and link.content_revision = (
    select publication.published_revision from app.content_publication publication
    where publication.content_item_id = link.content_item_id
  );

grant select on public.public_content_attachments to anon, authenticated;

create function app.is_live_public_attachment_document(p_asset uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.document document
    join app.media_asset asset on asset.id = document.media_asset_id
    join storage.objects object on object.id = asset.attested_storage_id
      and object.version = asset.attested_storage_version
      and object.name = asset.object_path and object.bucket_id = asset.bucket
      and object.metadata->>'mimetype' = asset.mime_type
      and object.metadata->>'size' = asset.byte_size::text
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
  );
$$;
revoke all on function app.is_live_public_attachment_document(uuid) from public;
grant execute on function app.is_live_public_attachment_document(uuid) to anon, authenticated;

create policy storage_public_attachment_document_select on storage.objects
for select to anon, authenticated
using (
  bucket_id = 'eng-bz-shared-documents'
  and storage.allow_any_operation(array[
    'object.get_authenticated', 'object.get_authenticated_info', 'object.head_authenticated_info'
  ])
  and exists (
    select 1 from app.media_asset asset
    where asset.bucket = bucket_id and asset.object_path = name
      and app.is_live_public_attachment_document(asset.id)
  )
);

create function public.approved_attachment_path(p_id uuid)
returns table(bucket text, object_path text, mime_type text)
language sql stable security invoker set search_path = '' as $$
  select asset.bucket, asset.object_path, asset.mime_type
  from public.public_content_attachments attachment
  join app.media_asset asset on asset.id = attachment.media_asset_id
  where attachment.id = p_id and (
    (asset.kind = 'image' and asset.bucket = 'eng-bz-public-media'
      and asset.mime_type in ('image/avif','image/jpeg','image/png','image/webp'))
    or (attachment.access = 'public_download' and asset.mime_type = 'application/pdf'
      and app.is_live_public_attachment_document(asset.id))
  );
$$;
revoke all on function public.approved_attachment_path(uuid) from public;
grant execute on function public.approved_attachment_path(uuid) to anon, authenticated;
