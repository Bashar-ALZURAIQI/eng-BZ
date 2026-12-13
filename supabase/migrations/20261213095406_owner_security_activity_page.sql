create function app.owner_security_activity_page(p_action text, p_page integer)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with matching as materialized (
    select entry.id, entry.payload ->> 'action' as action, entry.created_at as occurred_at
    from auth.audit_log_entries entry
    where app.is_owner()
      and entry.payload ->> 'actor_id' = auth.uid()::text
      and entry.payload ->> 'action' in (
        'login', 'logout', 'user_recovery_requested', 'user_updated_password',
        'token_revoked', 'factor_in_progress', 'factor_unenrolled',
        'verification_attempted', 'factor_deleted', 'mfa_code_login'
      )
      and (nullif(p_action, '') is null or entry.payload ->> 'action' = p_action)
  ), bounds as (
    select count(*) as total,
      least(greatest(coalesce(p_page, 1), 1), greatest((count(*) + 9) / 10, 1)) as page
    from matching
  ), events as (
    select id, action, occurred_at from matching
    order by occurred_at desc, id desc
    limit 10 offset (select (page - 1) * 10 from bounds)
  )
  select case when app.is_owner() then jsonb_build_object(
    'total', bounds.total, 'page', bounds.page,
    'events', (select coalesce(jsonb_agg(to_jsonb(events) - 'id' order by occurred_at desc, id desc), '[]'::jsonb) from events)
  ) else null end
  from bounds;
$$;

create function public.owner_security_activity_page(p_action text default '', p_page integer default 1)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select app.owner_security_activity_page(p_action, p_page);
$$;

revoke all on function app.owner_security_activity_page(text, integer), public.owner_security_activity_page(text, integer) from public, anon;
grant execute on function app.owner_security_activity_page(text, integer), public.owner_security_activity_page(text, integer) to authenticated;
