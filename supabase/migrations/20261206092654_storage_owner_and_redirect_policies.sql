-- A public derivative is readable through the regular object endpoint.
-- The same SELECT privilege must not authorize listing or URL signing.
alter policy storage_public_media_select on storage.objects
using (
  bucket_id = 'eng-bz-public-media'
  and storage.allow_any_operation(array[
    'object.get_authenticated',
    'object.get_authenticated_info',
    'object.head_authenticated_info'
  ])
  and exists (
    select 1 from app.media_asset asset
    where asset.bucket = storage.objects.bucket_id
      and asset.object_path = storage.objects.name
      and asset.status = 'approved'
      and app.is_public_visibility(asset.visibility)
  )
);

-- Only an active allowlisted owner with a current Auth account can mutate
-- owner data or publish. The reserved editor role has no owner privileges.
create or replace function app.current_account_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select account.id
  from app.owner_account account
  join auth.users identity on identity.id = account.auth_user_id
  where account.auth_user_id = auth.uid()
    and account.role = 'owner'
    and account.is_active;
$$;

create or replace function app.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.current_account_id() is not null;
$$;

alter policy translation_review_owner_insert on app.translation_review
with check (reviewer_account_id = app.current_account_id());
alter policy translation_review_owner_update on app.translation_review
with check (reviewer_account_id = app.current_account_id());

-- Removing an editorial record must remove its redirect. Leaving an active
-- standalone redirect behind would drop the record's visibility check.
alter table app.seo_redirect
drop constraint seo_redirect_content_item_id_fkey,
add constraint seo_redirect_content_item_id_fkey
  foreign key (content_item_id) references app.content_item (id) on delete cascade;
