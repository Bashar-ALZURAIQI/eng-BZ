-- The Data API and Storage validate the JWT before invoking RLS. Require the
-- corresponding live Auth session and trusted allowlist entry in PostgreSQL.
create function app.owner_session()
returns table (account_id uuid, assurance text)
language sql
stable
security definer
set search_path = ''
as $$
  select account.id,
    case when auth.jwt() ->> 'aal' = 'aal2' and session.aal::text = 'aal2'
      then 'aal2' else 'aal1' end
  from app.owner_account as account
  join auth.users as identity on identity.id = account.auth_user_id
  join auth.sessions as session on session.user_id = identity.id
    and session.id = case
      when auth.jwt() ->> 'session_id' ~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'
      then (auth.jwt() ->> 'session_id')::uuid end
  where account.auth_user_id = auth.uid()
    and auth.jwt() ->> 'role' = 'authenticated'
    and auth.jwt() ->> 'aal' in ('aal1', 'aal2')
    and account.role = 'owner'
    and account.is_active
    and identity.deleted_at is null
    and (identity.banned_until is null or identity.banned_until <= now())
    and (session.not_after is null or session.not_after > now());
$$;

revoke all on function app.owner_session() from public, anon, authenticated;

create or replace function app.current_account_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select account_id from app.owner_session() where assurance = 'aal2';
$$;

create function public.owner_security_context()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select assurance from app.owner_session()), 'denied');
$$;

revoke all on function public.owner_security_context() from public, anon;
grant execute on function public.owner_security_context() to authenticated;

-- Provisioning changes require the isolated project operator. The owner
-- browser role cannot remove or replace its allowlist entry.
revoke insert, update, delete on table app.owner_account from authenticated;
revoke insert on table app.audit_event from authenticated;

-- The Auth service owns these events. Expose only selected codes and
-- timestamps, never the payload, identity identifiers, IP or user agent.
create function public.owner_security_activity()
returns table (action text, occurred_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select entry.payload ->> 'action', entry.created_at
  from auth.audit_log_entries as entry
  where app.is_owner()
    and entry.payload ->> 'actor_id' = auth.uid()::text
    and entry.payload ->> 'action' in (
      'login', 'logout', 'user_recovery_requested', 'user_updated_password',
      'token_revoked', 'factor_in_progress', 'factor_unenrolled',
      'verification_attempted', 'factor_deleted', 'mfa_code_login'
    )
  order by entry.created_at desc
  limit 20;
$$;

revoke all on function public.owner_security_activity() from public, anon;
grant execute on function public.owner_security_activity() to authenticated;
