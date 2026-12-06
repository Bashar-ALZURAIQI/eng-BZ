-- Publication changes use the owner-checked functions so audit writes,
-- snapshots, and live pointers share one transaction.
revoke insert, update, delete on table
  app.content_publication,
  app.content_version,
  app.appearance_publication,
  app.seo_publication
from authenticated;

alter policy content_item_owner_delete on app.content_item
using (
  app.is_owner()
  and not exists (
    select 1 from app.content_version version
    where version.content_item_id = content_item.id
  )
);

create or replace function app.guard_translation_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.id <> old.id
      or new.content_item_id <> old.content_item_id
      or new.locale <> old.locale then
      raise exception 'translation identity cannot change';
    end if;
    if new.revision < old.revision then
      raise exception 'translation revision cannot move backwards';
    end if;
    if (new.revision, new.title, new.summary, new.body, new.complete)
      is not distinct from
       (old.revision, old.title, old.summary, old.body, old.complete) then
      return new;
    end if;
  end if;

  -- Use the same canonical row lock as publish_content_item().
  perform 1 from app.content_item item
  where item.id = old.content_item_id for update;
  if exists (
    select 1 from app.content_version version
    where version.content_item_id = old.content_item_id
      and version.revision = old.revision
  ) then
    raise exception 'published revision % is immutable; create a new revision for edits',
      old.revision;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  delete from app.translation_review review
  where review.content_translation_id = old.id
    and review.revision = old.revision;
  return new;
end;
$$;

drop trigger content_translation_guard on app.content_translation;
create trigger content_translation_guard
before update or delete on app.content_translation
for each row execute function app.guard_translation_edit();

create or replace function app.validate_translation_review()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  translation_id uuid;
  target_revision integer;
  item_id uuid;
begin
  if tg_op = 'DELETE' then
    translation_id := old.content_translation_id;
    target_revision := old.revision;
  else
    if tg_op = 'UPDATE' and (
      new.content_translation_id <> old.content_translation_id
      or new.revision <> old.revision
    ) then
      raise exception 'translation review identity cannot change';
    end if;
    translation_id := new.content_translation_id;
    target_revision := new.revision;
  end if;
  select translation.content_item_id into item_id
  from app.content_translation translation
  where translation.id = translation_id
    and translation.revision = target_revision;
  if not found then
    if tg_op = 'DELETE' then
      return old; -- The parent translation can already be gone in a cascade.
    end if;
    raise exception 'review revision % does not match translation %',
      target_revision, translation_id;
  end if;

  perform 1 from app.content_item item where item.id = item_id for update;
  if exists (
    select 1 from app.content_version version
    where version.content_item_id = item_id and version.revision = target_revision
  ) then
    raise exception 'published review for revision % is immutable', target_revision;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if not exists (
    select 1 from app.owner_account account
    where account.id = new.reviewer_account_id and account.is_active
  ) then
    raise exception 'reviewer % is not an active owner account', new.reviewer_account_id;
  end if;
  return new;
end;
$$;

drop trigger translation_review_guard on app.translation_review;
create trigger translation_review_guard
before insert or update or delete on app.translation_review
for each row execute function app.validate_translation_review();

-- Apply draft-only mutation policies to studio revisions and their sections.
-- Publish and rollback continue through the existing owner-checked functions.
do $$
declare
  target record;
  draft_check text;
begin
  for target in select * from (values
    ('appearance_revision', null),
    ('seo_revision', null),
    ('page_section', 'appearance_revision'),
    ('featured_content', 'appearance_revision'),
    ('appearance_page_override', 'appearance_revision'),
    ('appearance_asset', 'appearance_revision'),
    ('seo_page_override', 'seo_revision')
  ) as targets(table_name, parent_name)
  loop
    if target.parent_name is null then
      draft_check := 'app.is_owner() and status = ''draft''';
    else
      draft_check := format(
        'app.is_owner() and exists (select 1 from app.%I revision where revision.id = %I.revision_id and revision.status = ''draft'' for update)',
        target.parent_name, target.table_name
      );
    end if;
    execute format('alter policy %I on app.%I with check (%s)',
      target.table_name || '_owner_insert', target.table_name, draft_check);
    execute format('alter policy %I on app.%I using (%s) with check (%s)',
      target.table_name || '_owner_update', target.table_name, draft_check, draft_check);
    execute format('alter policy %I on app.%I using (%s)',
      target.table_name || '_owner_delete', target.table_name, draft_check);
  end loop;
end
$$;
