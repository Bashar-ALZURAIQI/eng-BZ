alter table app.portfolio_audience_revision
  add column featured_records uuid[],
  add column cv_attachment uuid,
  add column cv_access text,
  add constraint portfolio_cv_access check (
    (cv_attachment is null and cv_access is null)
    or (cv_attachment is not null and cv_access is not distinct from 'public_download')
  ),
  add constraint portfolio_feature_selection check (
    featured_records is null or featured_records <@ records
  );

create function app.portfolio_cv_attachment_matches(p_attachment uuid, p_records uuid[])
returns boolean language sql stable security invoker set search_path='' as $$
  select exists (
    select 1 from public.public_content_attachments attachment
    join app.content_item item on item.id = attachment.content_item_id
    join app.media_asset asset on asset.id = attachment.media_asset_id
    where attachment.id = p_attachment
      and item.id = any(p_records) and item.kind = 'profile'
      and attachment.access = 'public_download'
      and asset.kind <> 'cv_export'
      and app.is_live_public_attachment_document(asset.id)
  );
$$;

create function app.portfolio_publish(
  p_audience text, p_records uuid[], p_featured uuid[], p_expected uuid,
  p_cv_attachment uuid, p_cv_access text
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  revision uuid;
begin
  if app.current_account_id() is null then raise sqlstate '42501'; end if;
  if p_featured is null or not (p_featured <@ p_records)
    or cardinality(p_featured) <> (select count(distinct id) from unnest(p_featured) selected(id))
    or (p_cv_attachment is null and p_cv_access is not null)
    or (p_cv_attachment is not null and (
      p_cv_access is distinct from 'public_download'
      or not app.portfolio_cv_attachment_matches(p_cv_attachment, p_records)
    ))
  then raise sqlstate '22023'; end if;
  revision := app.portfolio_save(p_audience, p_records, p_expected);
  update app.portfolio_audience_revision
  set featured_records = p_featured, cv_attachment = p_cv_attachment, cv_access = p_cv_access
  where id = revision;
  return revision;
end;
$$;

create function public.portfolio_publish(
  p_audience text, p_records uuid[], p_featured uuid[], p_expected uuid default null,
  p_cv_attachment uuid default null, p_cv_access text default null
) returns uuid language sql security invoker set search_path='' as $$
  select app.portfolio_publish(p_audience, p_records, p_featured, p_expected, p_cv_attachment, p_cv_access);
$$;

create function app.portfolio_audience_cv(p_audience text, p_locale app.locale)
returns uuid language sql stable security definer set search_path='' as $$
  select revision.cv_attachment
  from app.portfolio_audience_live live
  join app.portfolio_audience_revision revision on revision.id = live.revision_id
  join public.public_content_attachments attachment on attachment.id = revision.cv_attachment
  join public.public_content profile on profile.item_id = attachment.content_item_id
    and profile.locale = p_locale
  where live.audience = p_audience and revision.cv_access = 'public_download'
    and app.portfolio_cv_attachment_matches(attachment.id, revision.records);
$$;

create function public.portfolio_audience_cv(p_audience text, p_locale app.locale)
returns uuid language sql stable security invoker set search_path='' as $$
  select app.portfolio_audience_cv(p_audience, p_locale);
$$;

create or replace function app.portfolio_audience_records(p_audience text,p_locale app.locale)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'item_id',entry.item_id,'kind',entry.kind,'slug',entry.slug,'title',entry.title,
    'summary',entry.summary,'featured',coalesce(entry.item_id = any(revision.featured_records), entry.featured)
  ) order by chosen.position),'[]'::jsonb)
  from app.portfolio_audience_live live
  join app.portfolio_audience_revision revision on revision.id=live.revision_id
  cross join lateral unnest(revision.records) with ordinality chosen(id,position)
  join public.public_content entry on entry.item_id=chosen.id and entry.locale=p_locale
  where live.audience=p_audience;
$$;

create or replace function app.portfolio_audience_state(p_audience text,p_locale app.locale)
returns jsonb language sql stable security definer set search_path='' as $$
  select case when app.is_owner() then jsonb_build_object(
    'revision',revision.id,'records',revision.records,
    'featured',revision.featured_records,'cv_attachment',revision.cv_attachment,
    'choices',coalesce((
      select jsonb_agg(to_jsonb(candidate)) from (
        select item_id,title,kind,featured from public.public_content
        where locale=p_locale order by sort_order,item_id limit 200
      ) candidate
    ),'[]'::jsonb)) end
  from (values(p_audience)) audience(name)
  left join app.portfolio_audience_live live on live.audience=audience.name
  left join app.portfolio_audience_revision revision on revision.id=live.revision_id;
$$;

revoke all on function app.portfolio_cv_attachment_matches(uuid,uuid[]),
  app.portfolio_publish(text,uuid[],uuid[],uuid,uuid,text),
  public.portfolio_publish(text,uuid[],uuid[],uuid,uuid,text),
  app.portfolio_audience_cv(text,app.locale), public.portfolio_audience_cv(text,app.locale)
  from public,anon,authenticated;
grant execute on function app.portfolio_publish(text,uuid[],uuid[],uuid,uuid,text),
  public.portfolio_publish(text,uuid[],uuid[],uuid,uuid,text) to authenticated;
grant execute on function app.portfolio_audience_cv(text,app.locale),
  public.portfolio_audience_cv(text,app.locale) to anon,authenticated;
