-- Publish only invoker wrappers. Privileged bodies stay in the private app schema.
alter function public.redeem_vault_share(text,text,text) set schema app;
alter function public.admin_vault_orphan_change(uuid,text,text) set schema app;
alter function public.admin_vault_orphans() set schema app;
alter function public.admin_vault_usage() set schema app;

create function public.redeem_vault_share(p_hash text,p_grant_hash text,p_access text)
returns jsonb language sql security invoker set search_path='' as $$
  select app.redeem_vault_share(p_hash,p_grant_hash,p_access);
$$;
create function public.admin_vault_orphan_change(p_id uuid,p_action text,p_confirmation text)
returns jsonb language sql security invoker set search_path='' as $$
  select app.admin_vault_orphan_change(p_id,p_action,p_confirmation);
$$;
create function public.admin_vault_orphans()
returns jsonb language sql stable security invoker set search_path='' as $$
  select app.admin_vault_orphans();
$$;
create function public.admin_vault_usage()
returns jsonb language sql stable security invoker set search_path='' as $$
  select app.admin_vault_usage();
$$;

revoke all on function public.redeem_vault_share(text,text,text) from public;
grant execute on function public.redeem_vault_share(text,text,text) to anon, authenticated;
revoke all on function public.admin_vault_orphan_change(uuid,text,text),
  public.admin_vault_orphans(),public.admin_vault_usage() from public,anon;
grant execute on function public.admin_vault_orphan_change(uuid,text,text),
  public.admin_vault_orphans(),public.admin_vault_usage() to authenticated;

create policy vault_orphan_claim_rpc_only on app.vault_orphan_claim
  as restrictive for all to anon,authenticated using (false) with check (false);
