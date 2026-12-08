-- Keep Auth table access and its privilege elevation out of the Data API.
-- The public functions are invoker-only and still delegate the same checks.
alter function public.owner_security_context() set schema app;
alter function public.owner_security_activity() set schema app;

create function public.owner_security_context()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select app.owner_security_context();
$$;

create function public.owner_security_activity()
returns table (action text, occurred_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select action, occurred_at from app.owner_security_activity();
$$;

revoke all on function public.owner_security_context() from public, anon;
revoke all on function public.owner_security_activity() from public, anon;
grant execute on function public.owner_security_context() to authenticated;
grant execute on function public.owner_security_activity() to authenticated;
