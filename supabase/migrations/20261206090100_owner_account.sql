-- Trusted owner authorization data. This allowlist is the only source of
-- administrative identity; editable auth user metadata is never consulted.

create table app.owner_account (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique,
  display_name text not null check (length(btrim(display_name)) between 1 and 120),
  role app.owner_role not null default 'owner',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger owner_account_updated_at
before update on app.owner_account
for each row execute function app.set_updated_at();

create function app.is_owner()
returns boolean
language plpgsql
security definer
set search_path = ''
stable
as $$
begin
  return exists (
    select 1
    from app.owner_account account
    where account.auth_user_id = auth.uid()
      and account.is_active
  );
end;
$$;

create function app.current_account_id()
returns uuid
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  account_id uuid;
begin
  select account.id into account_id
  from app.owner_account account
  where account.auth_user_id = auth.uid()
    and account.is_active;
  return account_id;
end;
$$;

revoke all on function app.is_owner() from public;
revoke all on function app.current_account_id() from public;
grant execute on function app.is_owner() to authenticated;
grant execute on function app.current_account_id() to authenticated;

comment on table app.owner_account is
  'Explicit owner allowlist keyed by auth user id; verified before privileged writes.';
comment on function app.is_owner() is
  'Trusted owner check backed by app.owner_account, never user metadata.';
