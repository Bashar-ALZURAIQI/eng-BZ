-- Hosted Storage does not reliably pass custom SELECT request headers.
-- An approved grant can instead be checked by the server before it fetches the same object.
create function app.check_vault_share_grant(p_hash text,p_bucket text,p_path text)
returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(p_hash ~ '^[a-f0-9]{64}$' and exists (
    select 1 from app.share_redemption redemption
    join app.share_link link on link.id=redemption.share_link_id and link.vault_managed
    join app.document document on document.id=link.document_id and document.visibility='restricted'
    join app.media_asset asset on asset.id=document.media_asset_id
    where redemption.grant_hash=p_hash and redemption.grant_expires_at>now()
      and link.expires_at>now() and link.revoked_at is null
      and asset.bucket=p_bucket and asset.object_path=p_path
      and app.share_recipient_matches(link.recipient_auth_user_id)
      and app.share_rendition_matches(asset.id)
  ),false);
$$;

create function public.check_vault_share_grant(p_hash text,p_bucket text,p_path text)
returns boolean language sql stable security invoker set search_path='' as $$
  select app.check_vault_share_grant(p_hash,p_bucket,p_path);
$$;

revoke all on function app.check_vault_share_grant(text,text,text),
  public.check_vault_share_grant(text,text,text) from public;
grant execute on function app.check_vault_share_grant(text,text,text),
  public.check_vault_share_grant(text,text,text) to anon,authenticated;

create or replace function app.share_storage_grant(p_bucket text,p_path text)
returns boolean language sql stable security definer set search_path='' as $$
  select app.check_vault_share_grant(encode(sha256(convert_to(
    nullif(current_setting('request.headers',true),'')::jsonb->>'x-eng-bz-media-grant','UTF8'
  )),'hex'),p_bucket,p_path);
$$;
