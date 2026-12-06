-- Originals cannot acquire public visibility, even if an object is misfiled.
alter table app.media_asset add constraint media_original_private
check (not is_original or not app.is_public_visibility(visibility));

-- Query the live portrait binding without recursing into the portrait RLS
-- policy, which itself requires the approved media row to be visible.
create function app.is_live_portrait_derivative(p_asset_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from app.portrait_revision portrait
    where portrait.derivative_media_asset_id = p_asset_id
      and portrait.status = 'published'
      and portrait.withdrawn_at is null
  );
$$;

revoke all on function app.is_live_portrait_derivative(uuid) from public;
grant execute on function app.is_live_portrait_derivative(uuid)
to anon, authenticated;

alter policy media_asset_public_select on app.media_asset
using (
  status = 'approved'
  and not is_original
  and app.is_public_visibility(visibility)
  and (
    kind <> 'portrait'
    or (bucket = 'eng-bz-public-media' and app.is_live_portrait_derivative(id))
  )
);

alter policy portrait_revision_public_select on app.portrait_revision
using (
  status = 'published'
  and withdrawn_at is null
  and exists (
    select 1 from app.media_asset asset
    where asset.id = portrait_revision.derivative_media_asset_id
      and asset.kind = 'portrait'
      and asset.bucket = 'eng-bz-public-media'
      and not asset.is_original
      and asset.status = 'approved'
      and app.is_public_visibility(asset.visibility)
  )
);

-- The storage policy already consults app.media_asset as the requesting role,
-- so withdrawing the last live portrait binding also cuts off new reads.

grant usage on schema app to service_role;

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
  where link.token_hash = p_token_hash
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
