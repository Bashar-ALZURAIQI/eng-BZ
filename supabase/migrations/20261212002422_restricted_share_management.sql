alter table app.share_link
  add column vault_managed boolean not null default false,
  add column access text not null default 'view' check (access in ('view', 'download')),
  add column recipient_auth_user_id uuid references auth.users(id);

create function app.admin_create_share(
  p_asset uuid, p_hash text, p_expires timestamptz, p_max integer,
  p_access text, p_recipient uuid default null
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := app.current_account_id();
  asset app.media_asset%rowtype;
  document_id uuid;
  link_id uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists (select 1 from app.site_setting where key = 'admin_maintenance_mode' and value = 'true'::jsonb) then
    raise sqlstate '55000';
  end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$'
    or p_expires is null or p_expires <= now() or p_expires > now() + interval '30 days'
    or (p_max is not null and p_max not between 1 and 10000)
    or p_access is null or p_access not in ('view', 'download') then
    raise sqlstate '22023';
  end if;
  if p_recipient is not null and not exists (
    select 1 from auth.users recipient
    where recipient.id = p_recipient and recipient.email_confirmed_at is not null
  ) then
    raise sqlstate '22023';
  end if;

  select * into asset from app.media_asset where id = p_asset for update;
  if not found or asset.is_original or asset.visibility not in ('private', 'restricted')
    or asset.status <> 'approved' or asset.validation_state <> 'validated'
    or (asset.bucket, asset.mime_type) not in (
      ('eng-bz-shared-documents', 'application/pdf'), ('eng-bz-public-media', 'image/webp')
    )
    or (asset.mime_type = 'application/pdf' and p_access <> 'download')
    or (asset.mime_type = 'image/webp' and asset.derivative_preset is distinct from 'webp-1600-v1')
    or asset.derivative_of is null then
    raise sqlstate '22023';
  end if;
  if not exists (
    select 1 from storage.objects object
    where object.id = asset.attested_storage_id and object.version = asset.attested_storage_version
      and object.bucket_id = asset.bucket and object.name = asset.object_path
      and object.metadata->>'mimetype' = asset.mime_type
      and object.metadata->>'size' = asset.byte_size::text
  ) then
    raise sqlstate '55000';
  end if;
  perform 1 from app.media_asset source
  join storage.objects original on original.id = source.attested_storage_id
    and original.version = source.attested_storage_version
    and original.bucket_id = source.bucket and original.name = source.object_path
    and original.metadata->>'mimetype' = source.mime_type
    and original.metadata->>'size' = source.byte_size::text
  where source.id = asset.derivative_of
    and source.is_original and source.visibility = 'private' and source.status = 'approved'
    and source.validation_state = 'validated' for share of source, original;
  if not found then raise sqlstate '55000'; end if;

  insert into app.document (media_asset_id, kind, title, visibility)
  values (asset.id, case when asset.mime_type = 'application/pdf' then 'pdf' else 'image' end,
    case when asset.mime_type = 'application/pdf' then 'Restricted document' else 'Restricted image' end, 'restricted')
  on conflict (media_asset_id) do nothing
  returning id into document_id;
  if document_id is null then
    select id into document_id from app.document
    where media_asset_id = asset.id and visibility = 'restricted' for update;
    if not found then raise sqlstate '55000'; end if;
  end if;

  update app.media_asset set visibility = 'restricted' where id = asset.id and visibility = 'private';
  insert into app.share_link (document_id, token_hash, expires_at, max_redemptions, created_by, access, recipient_auth_user_id, vault_managed)
  values (document_id, p_hash, p_expires, p_max, actor, p_access, p_recipient, true)
  returning id into link_id;
  insert into app.audit_event (actor_account_id, action, entity_type, entity_id)
  values (actor, 'vault.share.create', 'share_link', link_id);
  return link_id;
end;
$$;

create function app.admin_revoke_share(p_link uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := app.current_account_id();
begin
  if actor is null then raise sqlstate '42501'; end if;
  update app.share_link set revoked_at = now() where id = p_link and revoked_at is null;
  if found then
    insert into app.audit_event (actor_account_id, action, entity_type, entity_id)
    values (actor, 'vault.share.revoke', 'share_link', p_link);
  end if;
end;
$$;

create function public.admin_create_share(
  p_asset uuid, p_hash text, p_expires timestamptz, p_access text,
  p_max integer default null, p_recipient uuid default null
)
returns uuid language sql security invoker set search_path = '' as $$
  select app.admin_create_share(p_asset, p_hash, p_expires, p_max, p_access, p_recipient);
$$;

create function public.admin_revoke_share(p_link uuid)
returns void language sql security invoker set search_path = '' as $$
  select app.admin_revoke_share(p_link);
$$;

create function public.admin_asset_shares(p_asset uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when app.is_owner() then coalesce(jsonb_agg(to_jsonb(link) order by link.created_at desc, link.id), '[]'::jsonb) end
  from (
    select share.id, share.access, share.created_at, share.expires_at, share.revoked_at,
      share.max_redemptions, share.redemption_count, share.recipient_auth_user_id is not null as recipient_restricted,
      coalesce((
        select jsonb_agg(event.redeemed_at order by event.redeemed_at desc)
        from (
          select redemption.redeemed_at from app.share_redemption redemption
          where redemption.share_link_id = share.id order by redemption.redeemed_at desc limit 50
        ) event
      ), '[]'::jsonb) as recent_redemptions
    from app.share_link share join app.document document on document.id = share.document_id
    where document.media_asset_id = p_asset order by share.created_at desc, share.id limit 100
  ) link;
$$;

revoke all on function app.admin_create_share(uuid, text, timestamptz, integer, text, uuid),
  app.admin_revoke_share(uuid), public.admin_create_share(uuid, text, timestamptz, text, integer, uuid),
  public.admin_revoke_share(uuid), public.admin_asset_shares(uuid) from public, anon;
grant execute on function app.admin_create_share(uuid, text, timestamptz, integer, text, uuid),
  app.admin_revoke_share(uuid), public.admin_create_share(uuid, text, timestamptz, text, integer, uuid),
  public.admin_revoke_share(uuid), public.admin_asset_shares(uuid) to authenticated;

alter table app.share_redemption
  add column grant_hash text unique check (grant_hash ~ '^[0-9a-f]{64}$'),
  add column grant_expires_at timestamptz,
  add constraint share_redemption_grant_pair check ((grant_hash is null) = (grant_expires_at is null));

create function app.share_recipient_matches(p_recipient uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_recipient is null or (
    p_recipient = auth.uid()
    and exists (
      select 1 from auth.users recipient
      join auth.sessions session on session.user_id = recipient.id
      where recipient.id = p_recipient and recipient.email_confirmed_at is not null
        and (recipient.banned_until is null or recipient.banned_until <= now())
        and session.id::text = auth.jwt()->>'session_id'
        and (session.not_after is null or session.not_after > now())
    )
  );
$$;
revoke all on function app.share_recipient_matches(uuid) from public, anon, authenticated;

create function app.share_rendition_matches(p_asset uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.media_asset asset
    join storage.objects rendition on rendition.id = asset.attested_storage_id
      and rendition.version = asset.attested_storage_version
      and rendition.bucket_id = asset.bucket and rendition.name = asset.object_path
      and rendition.metadata->>'mimetype' = asset.mime_type
      and rendition.metadata->>'size' = asset.byte_size::text
    join app.media_asset source on source.id = asset.derivative_of
    join storage.objects original on original.id = source.attested_storage_id
      and original.version = source.attested_storage_version
      and original.bucket_id = source.bucket and original.name = source.object_path
      and original.metadata->>'mimetype' = source.mime_type
      and original.metadata->>'size' = source.byte_size::text
    where asset.id = p_asset and not asset.is_original and asset.status = 'approved'
      and asset.visibility = 'restricted' and asset.validation_state = 'validated'
      and source.is_original and source.status = 'approved' and source.visibility = 'private'
      and source.validation_state = 'validated'
  );
$$;
revoke all on function app.share_rendition_matches(uuid) from public, anon, authenticated;

create function public.redeem_vault_share(p_hash text, p_grant_hash text, p_access text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  link app.share_link%rowtype;
  document app.document%rowtype;
  asset app.media_asset%rowtype;
begin
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$'
    or p_grant_hash is null or p_grant_hash !~ '^[0-9a-f]{64}$'
    or p_access is null or p_access not in ('view', 'download') then
    return null;
  end if;

  select * into link from app.share_link where token_hash = p_hash and vault_managed for update;
  if not found or link.revoked_at is not null or link.expires_at <= clock_timestamp()
    or (link.max_redemptions is not null and link.redemption_count >= link.max_redemptions)
    or (p_access = 'download' and link.access <> 'download')
    or not app.share_recipient_matches(link.recipient_auth_user_id) then
    return null;
  end if;
  select * into document from app.document where id = link.document_id and visibility = 'restricted';
  if not found then return null; end if;
  select * into asset from app.media_asset where id = document.media_asset_id;
  if not found or (asset.mime_type = 'application/pdf' and p_access <> 'download')
    or not app.share_rendition_matches(asset.id) then
    return null;
  end if;

  insert into app.share_redemption (share_link_id, grant_hash, grant_expires_at)
  values (link.id, p_grant_hash, least(link.expires_at, clock_timestamp() + interval '30 seconds'))
  on conflict (grant_hash) do nothing;
  if not found then return null; end if;
  update app.share_link set redemption_count = redemption_count + 1 where id = link.id;

  return jsonb_build_object('bucket', asset.bucket, 'path', asset.object_path,
    'mime', asset.mime_type, 'bytes', asset.byte_size, 'checksum', asset.checksum_sha256);
end;
$$;
revoke all on function public.redeem_vault_share(text, text, text) from public;
grant execute on function public.redeem_vault_share(text, text, text) to anon, authenticated;

create function app.share_storage_grant(p_bucket text, p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.share_redemption redemption
    join app.share_link link on link.id = redemption.share_link_id and link.vault_managed
    join app.document document on document.id = link.document_id and document.visibility = 'restricted'
    join app.media_asset asset on asset.id = document.media_asset_id
    where redemption.grant_hash = encode(sha256(convert_to(
      nullif(current_setting('request.headers', true), '')::jsonb->>'x-eng-bz-media-grant', 'UTF8'
    )), 'hex')
      and redemption.grant_expires_at > now() and link.expires_at > now() and link.revoked_at is null
      and asset.bucket = p_bucket and asset.object_path = p_path
      and app.share_recipient_matches(link.recipient_auth_user_id)
      and app.share_rendition_matches(asset.id)
  );
$$;
revoke all on function app.share_storage_grant(text, text) from public;
grant execute on function app.share_storage_grant(text, text) to anon, authenticated;

create policy storage_restricted_redemption_select on storage.objects
for select to anon, authenticated
using (
  bucket_id in ('eng-bz-shared-documents', 'eng-bz-public-media')
  and storage.allow_any_operation(array['object.get_authenticated'])
  and app.share_storage_grant(bucket_id, name)
);

-- Preserve the legacy service-only workflow for legacy links.
create or replace function app.redeem_share_link(
  p_token_hash text,
  p_ip_hash text default null,
  p_user_agent_hash text default null
)
returns table (
  document_id uuid,
  bucket text,
  object_path text,
  download_allowed boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  link_row app.share_link;
  doc_row app.document;
  asset_row app.media_asset;
begin
  select * into link_row
  from app.share_link link
  where link.token_hash = p_token_hash and not link.vault_managed
  for update;

  if not found then
    raise exception 'share link not found' using errcode = 'P0002';
  end if;
  if link_row.revoked_at is not null then
    raise exception 'share link has been revoked' using errcode = '42501';
  end if;
  if link_row.expires_at <= now() then
    raise exception 'share link has expired' using errcode = '42501';
  end if;
  if link_row.max_redemptions is not null
     and link_row.redemption_count >= link_row.max_redemptions then
    raise exception 'share link redemption limit reached' using errcode = '42501';
  end if;

  select * into doc_row
  from app.document doc
  where doc.id = link_row.document_id
  for share;
  if not found or doc_row.visibility <> 'restricted' then
    raise exception 'document is not shareable' using errcode = '42501';
  end if;

  select * into asset_row
  from app.media_asset asset
  where asset.id = doc_row.media_asset_id
  for share;
  if not found or asset_row.status <> 'approved'
    or asset_row.visibility <> 'restricted' then
    raise exception 'document media is not approved for restricted sharing'
      using errcode = '42501';
  end if;

  update app.share_link
  set redemption_count = redemption_count + 1
  where id = link_row.id;

  insert into app.share_redemption (share_link_id, ip_hash, user_agent_hash)
  values (link_row.id, p_ip_hash, p_user_agent_hash);

  return query
  select doc_row.id, asset_row.bucket, asset_row.object_path, doc_row.download_allowed;
end;
$$;
