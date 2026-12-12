alter table app.portfolio_audience_revision
  add column is_draft boolean not null default false,
  add column based_on uuid;

create function app.portfolio_write(
  p_audience text, p_records uuid[], p_featured uuid[], p_expected uuid,
  p_cv_attachment uuid, p_cv_access text, p_draft boolean
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  previous uuid;
  next_revision uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if p_audience is null or p_audience not in ('professional','academic')
    or p_records is null or cardinality(p_records)>80
    or cardinality(p_records)<>(select count(distinct id) from unnest(p_records) records(id))
    or (p_featured is not null and (
      not (p_featured <@ p_records)
      or cardinality(p_featured)<>(select count(distinct id) from unnest(p_featured) featured(id))
    ))
    or (p_cv_attachment is null and p_cv_access is not null)
    or (p_cv_attachment is not null and p_cv_access is distinct from 'public_download')
    then raise sqlstate '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('portfolio:'||p_audience,0));
  if app.current_account_id() is distinct from actor then raise sqlstate '42501'; end if;
  if exists (select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  select revision_id into previous from app.portfolio_audience_live where audience=p_audience;
  if previous is distinct from p_expected then raise sqlstate '40001'; end if;
  if exists (
    select 1 from unnest(p_records) record(id)
    where not exists (select 1 from app.content_item item
      join app.content_publication publication on publication.content_item_id=item.id
      where item.id=record.id and item.status='published' and app.is_public_visibility(item.visibility)
      and item.kind::text=any(case p_audience
        when 'professional' then array['profile','education','experience','skill','project','credential','achievement','leadership','volunteering']
        else array['profile','education','research','publication','article','achievement','credential','project','skill'] end))
  ) or (p_cv_attachment is not null and not app.portfolio_cv_attachment_matches(p_cv_attachment,p_records))
    then raise sqlstate '22023'; end if;
  if p_draft then
    select draft.id into next_revision from app.portfolio_audience_revision draft
    where draft.audience=p_audience and draft.created_by=actor and draft.is_draft
      and draft.based_on is not distinct from previous and draft.records=p_records
      and draft.featured_records is not distinct from p_featured
      and draft.cv_attachment is not distinct from p_cv_attachment
      and draft.cv_access is not distinct from p_cv_access
    order by draft.created_at desc limit 1;
    if found then return next_revision; end if;
  end if;
  insert into app.portfolio_audience_revision(
    audience,records,featured_records,cv_attachment,cv_access,is_draft,based_on,created_by
  ) values(p_audience,p_records,p_featured,p_cv_attachment,p_cv_access,p_draft,previous,actor)
  returning id into next_revision;
  if not p_draft then
    insert into app.portfolio_audience_live(audience,revision_id) values(p_audience,next_revision)
      on conflict(audience) do update set revision_id=excluded.revision_id;
  end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,case when p_draft then 'portfolio.draft' else 'portfolio.publish' end,'portfolio_audience',next_revision);
  return next_revision;
end;
$$;

create or replace function app.portfolio_save(p_audience text,p_records uuid[],p_expected uuid default null)
returns uuid language sql security definer set search_path='' as $$
  select app.portfolio_write(p_audience,p_records,null,p_expected,null,null,false);
$$;
create or replace function app.portfolio_publish(
  p_audience text, p_records uuid[], p_featured uuid[], p_expected uuid,
  p_cv_attachment uuid, p_cv_access text
) returns uuid language sql security definer set search_path='' as $$
  select app.portfolio_write(p_audience,p_records,p_featured,p_expected,p_cv_attachment,p_cv_access,false);
$$;

create function app.portfolio_prepare(
  p_audience text, p_records uuid[], p_featured uuid[], p_expected uuid,
  p_cv_attachment uuid, p_cv_access text
) returns uuid language sql security definer set search_path='' as $$
  select app.portfolio_write(p_audience,p_records,p_featured,p_expected,p_cv_attachment,p_cv_access,true);
$$;
create function public.portfolio_prepare(
  p_audience text, p_records uuid[], p_featured uuid[], p_expected uuid default null,
  p_cv_attachment uuid default null, p_cv_access text default null
) returns uuid language sql security invoker set search_path='' as $$
  select app.portfolio_prepare(p_audience,p_records,p_featured,p_expected,p_cv_attachment,p_cv_access);
$$;

create function app.portfolio_activate(p_audience text,p_revision uuid,p_expected uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  revision app.portfolio_audience_revision%rowtype;
begin
  if app.current_account_id() is null then raise sqlstate '42501'; end if;
  select * into revision from app.portfolio_audience_revision
    where id=p_revision and audience=p_audience;
  if not found then raise sqlstate 'P0002'; end if;
  if revision.is_draft and revision.based_on is distinct from p_expected
    then raise sqlstate '40001'; end if;
  return app.portfolio_write(p_audience,revision.records,revision.featured_records,
    p_expected,revision.cv_attachment,revision.cv_access,false);
end;
$$;
create function public.portfolio_activate(p_audience text,p_revision uuid,p_expected uuid default null)
returns uuid language sql security invoker set search_path='' as $$
  select app.portfolio_activate(p_audience,p_revision,p_expected);
$$;

create function app.portfolio_history(p_audience text)
returns jsonb language sql stable security definer set search_path='' as $$
  select case when app.is_owner() then coalesce(jsonb_agg(to_jsonb(entry) order by entry.created_at desc),'[]'::jsonb) end
  from (
    select id,created_at,is_draft,based_on
    from app.portfolio_audience_revision revision
    where audience=p_audience
    order by created_at desc limit 20
  ) entry;
$$;
create function public.portfolio_history(p_audience text)
returns jsonb language sql stable security invoker set search_path='' as $$
  select app.portfolio_history(p_audience);
$$;

create function app.portfolio_preview(p_audience text,p_revision uuid,p_locale app.locale)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'records',coalesce((
      select jsonb_agg(jsonb_build_object('item_id',entry.item_id,'kind',entry.kind,'slug',entry.slug,
        'title',entry.title,'summary',entry.summary,
        'featured',coalesce(entry.item_id=any(revision.featured_records),entry.featured)
      ) order by chosen.position)
      from unnest(revision.records) with ordinality chosen(id,position)
      join public.public_content entry on entry.item_id=chosen.id and entry.locale=p_locale
    ),'[]'::jsonb),
    'cv',case when app.portfolio_cv_attachment_matches(revision.cv_attachment,revision.records)
      and exists (
        select 1 from public.public_content_attachments attachment
        join public.public_content profile on profile.item_id=attachment.content_item_id
        where attachment.id=revision.cv_attachment and profile.locale=p_locale
      )
      then revision.cv_attachment end
  )
  from app.portfolio_audience_revision revision
  where revision.id=p_revision and revision.audience=p_audience and app.is_owner();
$$;
create function public.portfolio_preview(p_audience text,p_revision uuid,p_locale app.locale)
returns jsonb language sql stable security invoker set search_path='' as $$
  select app.portfolio_preview(p_audience,p_revision,p_locale);
$$;

revoke all on function app.portfolio_write(text,uuid[],uuid[],uuid,uuid,text,boolean),
  app.portfolio_prepare(text,uuid[],uuid[],uuid,uuid,text),
  public.portfolio_prepare(text,uuid[],uuid[],uuid,uuid,text),
  app.portfolio_activate(text,uuid,uuid),public.portfolio_activate(text,uuid,uuid),
  app.portfolio_history(text),public.portfolio_history(text),
  app.portfolio_preview(text,uuid,app.locale),public.portfolio_preview(text,uuid,app.locale)
  from public,anon,authenticated;
grant execute on function app.portfolio_prepare(text,uuid[],uuid[],uuid,uuid,text),
  public.portfolio_prepare(text,uuid[],uuid[],uuid,uuid,text),
  app.portfolio_activate(text,uuid,uuid),public.portfolio_activate(text,uuid,uuid),
  app.portfolio_history(text),public.portfolio_history(text),
  app.portfolio_preview(text,uuid,app.locale),public.portfolio_preview(text,uuid,app.locale)
  to authenticated;
