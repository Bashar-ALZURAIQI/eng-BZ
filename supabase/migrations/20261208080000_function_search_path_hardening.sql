-- Harden every remaining app function against search_path hijacking.
-- The Supabase Security Advisor reports lint 0011 for functions that do not
-- pin search_path. The security-definer functions already set an empty path;
-- these trigger and validation helpers use only schema-qualified app objects
-- and pg_catalog built-ins, so an empty path is safe.

alter function app.set_updated_at() set search_path = '';
alter function app.is_public_visibility(app.visibility) set search_path = '';
alter function app.is_complete_locale_set(app.locale[]) set search_path = '';
alter function app.assert_content_kind() set search_path = '';
alter function app.guard_content_item_status() set search_path = '';
alter function app.validate_content_publication() set search_path = '';
alter function app.validate_appearance_revision() set search_path = '';
alter function app.validate_appearance_publication() set search_path = '';
alter function app.validate_seo_revision() set search_path = '';
alter function app.validate_seo_publication() set search_path = '';
