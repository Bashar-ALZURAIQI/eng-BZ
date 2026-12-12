create or replace function app.admin_apply_subtype(p_id uuid, p_kind app.content_kind, p_fields jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare
  value text := p_fields->>'related_records';
begin
  if p_fields ? 'related_records' then
    if p_kind not in ('skill','journey','gallery','project','credential','achievement','research','publication','article','conference')
      or jsonb_typeof(p_fields->'related_records') not in ('null', 'string')
      or (value is not null and (
        length(value)>740
        or value !~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(,[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}){0,19}$'
      ))
      then raise sqlstate '22023'; end if;
    p_fields := p_fields - 'related_records';
  end if;
  perform app.admin_apply_subtype_columns(p_id, p_kind, p_fields);
end;
$$;

create or replace function app.portfolio_related_records(p_sources uuid[], p_locale app.locale)
returns table(source_id uuid, target_id uuid, kind text, slug text, title text)
language sql stable security definer set search_path='' as $$
  select source.item_id, target.item_id, target.kind::text, target.slug, target.title
  from public.public_content source
  join app.content_publication live on live.content_item_id = source.item_id
  join app.content_version version on version.content_item_id = source.item_id
    and version.revision = live.published_revision
  cross join lateral (
    select value, min(position) as position
    from unnest(string_to_array(
      left(version.snapshot #>> '{editorial,fields,related_records}', 740), ','
    )) with ordinality chosen(value, position)
    where position <= 20
    group by value
  ) selected
  join public.public_content target on target.item_id = case
    when selected.value ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then selected.value::uuid end
    and target.locale = source.locale
  where cardinality(p_sources) between 1 and 100
    and source.item_id = any(p_sources)
    and source.locale = p_locale
    and source.kind in ('skill','journey','gallery','project','credential','achievement','research','publication','article','conference')
    and target.item_id <> source.item_id
    and target.kind in ('skill','journey','gallery','project','credential','experience','research','publication','achievement','conference')
  order by source.item_id, selected.position;
$$;

create or replace function app.portfolio_write(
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
        else array['profile','education','research','publication','article','achievement','credential','project','skill','conference'] end))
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
