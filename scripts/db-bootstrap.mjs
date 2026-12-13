/**
 * Minimal local stand-ins for the Supabase-managed schemas. PGlite does not
 * include auth or storage, so verification bootstraps the exact surface the
 * migrations depend on. Production uses the real Supabase-managed objects.
 */
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

export function createVerificationDatabase() {
  return new PGlite({ extensions: { pgcrypto } });
}

export const bootstrapSql = `
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end
$$;

create schema auth;

create table auth.users (
  id uuid primary key,
  email text,
  email_confirmed_at timestamptz,
  deleted_at timestamptz,
  banned_until timestamptz
);

create table auth.sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  aal text not null,
  not_after timestamptz
);

create table auth.audit_log_entries (
  id uuid default gen_random_uuid(),
  payload json,
  created_at timestamptz
);

create function auth.jwt()
returns jsonb
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb;
$$;

create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid(), auth.jwt() to anon, authenticated;

create schema storage;
create schema extensions;
create extension pgcrypto with schema extensions;
create schema vault;
-- Test-only stand-in for the managed Vault extension's private projection.
create table vault.decrypted_secrets (
  name text primary key,
  decrypted_secret text not null
);

create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null references storage.buckets (id),
  name text not null,
  owner uuid,
  version text,
  metadata jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket_id, name)
);

alter table storage.objects enable row level security;

-- Simulate the managed Storage service's operation context. This setting
-- belongs to the PGlite test session and is never used by the application.
create function storage.allow_any_operation(operations text[])
returns boolean
language sql
stable
as $$
  select coalesce(
    current_setting('eng_bz_test.storage_operation', true) = any (operations),
    false
  );
$$;

grant usage on schema storage to anon, authenticated;
grant select on storage.buckets to anon, authenticated;
grant select on storage.objects to anon, authenticated;
grant insert, update, delete on storage.objects to authenticated;
`;
