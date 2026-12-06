-- Phase 04 foundation: schemas, roles, shared enums and utility functions.
-- All application data lives in the unexposed `app` schema. Public projections
-- are explicit `security_invoker` views in `public`, added in a later migration.

create schema if not exists app;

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

create type app.locale as enum ('en', 'ar', 'tr');
create type app.publication_status as enum ('draft', 'published', 'archived');
create type app.visibility as enum (
  'private',
  'restricted',
  'public_view_only',
  'public_download'
);
create type app.content_kind as enum (
  'profile',
  'education',
  'experience',
  'leadership',
  'volunteering',
  'project',
  'skill',
  'language',
  'research',
  'publication',
  'article',
  'credential',
  'achievement',
  'conference',
  'journey',
  'gallery'
);
create type app.verification_state as enum (
  'verified',
  'source_derived',
  'unverified'
);
create type app.review_decision as enum ('approved', 'rejected');
create type app.media_kind as enum (
  'image',
  'document',
  'portrait',
  'brand',
  'social',
  'cv_export'
);
create type app.media_status as enum (
  'draft',
  'approved',
  'archived',
  'withdrawn'
);
create type app.research_maturity as enum (
  'interest',
  'proposal',
  'experiment',
  'ongoing',
  'completed',
  'published'
);
create type app.publication_kind as enum (
  'journal',
  'conference',
  'preprint',
  'article',
  'book_chapter'
);
create type app.appearance_status as enum ('draft', 'published', 'archived');
create type app.contact_status as enum (
  'new',
  'read',
  'replied',
  'archived',
  'spam'
);
create type app.owner_role as enum ('owner', 'editor');
create type app.import_status as enum ('pending', 'approved', 'rejected');
create type app.import_batch_status as enum (
  'staged',
  'reviewing',
  'completed',
  'cancelled'
);
create type app.ai_source_kind as enum (
  'manual',
  'owner_approved_ai',
  'public_repository'
);

create function app.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create function app.is_public_visibility(value app.visibility)
returns boolean
language sql
immutable
as $$
  select value in ('public_view_only', 'public_download');
$$;

create function app.is_complete_locale_set(locales app.locale[])
returns boolean
language sql
immutable
as $$
  select cardinality(locales) = 3
    and 'en'::app.locale = any (locales)
    and 'ar'::app.locale = any (locales)
    and 'tr'::app.locale = any (locales);
$$;

comment on schema app is
  'Canonical eng.BZ data. Not exposed through the Supabase Data API.';
