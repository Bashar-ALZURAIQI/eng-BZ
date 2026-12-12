create table app.portfolio_audience_revision (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('professional','academic')),
  records uuid[] not null check (cardinality(records)<=80),
  created_by uuid not null references app.owner_account(id),
  created_at timestamptz not null default now(),
  unique(audience,id)
);
create table app.portfolio_audience_live (
  audience text primary key check (audience in ('professional','academic')),
  revision_id uuid not null,
  foreign key(audience,revision_id) references app.portfolio_audience_revision(audience,id)
);
alter table app.portfolio_audience_revision enable row level security;
alter table app.portfolio_audience_live enable row level security;
revoke all on app.portfolio_audience_revision,app.portfolio_audience_live from public,anon,authenticated;

create function app.portfolio_save(p_audience text,p_records uuid[],p_expected uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  previous uuid;
  next_revision uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if p_audience is null or p_audience not in ('professional','academic') or p_records is null
    or cardinality(p_records)>80 or cardinality(p_records)<>(select count(distinct id) from unnest(p_records) records(id))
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
  ) then raise sqlstate '22023'; end if;
  insert into app.portfolio_audience_revision(audience,records,created_by)
    values(p_audience,p_records,actor) returning id into next_revision;
  insert into app.portfolio_audience_live(audience,revision_id) values(p_audience,next_revision)
    on conflict(audience) do update set revision_id=excluded.revision_id;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'portfolio.publish','portfolio_audience',next_revision);
  return next_revision;
end;
$$;
create function public.portfolio_save(p_audience text,p_records uuid[],p_expected uuid default null)
returns uuid language sql security invoker set search_path='' as $$
  select app.portfolio_save(p_audience,p_records,p_expected);
$$;
create function app.portfolio_audience_state(p_audience text,p_locale app.locale)
returns jsonb language sql stable security definer set search_path='' as $$
  select case when app.is_owner() then jsonb_build_object('revision',revision.id,'records',revision.records,
    'choices',coalesce((
      select jsonb_agg(to_jsonb(candidate)) from (
        select item_id,title,kind from public.public_content
        where locale=p_locale order by sort_order,item_id limit 200
      ) candidate
    ),'[]'::jsonb)) end
  from (values(p_audience)) audience(name)
  left join app.portfolio_audience_live live on live.audience=audience.name
  left join app.portfolio_audience_revision revision on revision.id=live.revision_id;
$$;
create function public.portfolio_audience_state(p_audience text,p_locale app.locale)
returns jsonb language sql stable security invoker set search_path='' as $$
  select app.portfolio_audience_state(p_audience,p_locale);
$$;
create function app.portfolio_audience_records(p_audience text,p_locale app.locale)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'item_id',entry.item_id,'kind',entry.kind,'slug',entry.slug,'title',entry.title,
    'summary',entry.summary,'featured',entry.featured
  ) order by chosen.position),'[]'::jsonb)
  from app.portfolio_audience_live live
  join app.portfolio_audience_revision revision on revision.id=live.revision_id
  cross join lateral unnest(revision.records) with ordinality chosen(id,position)
  join public.public_content entry on entry.item_id=chosen.id and entry.locale=p_locale
  where live.audience=p_audience;
$$;
create function public.portfolio_audience_records(p_audience text,p_locale app.locale)
returns jsonb language sql stable security invoker set search_path='' as $$
  select app.portfolio_audience_records(p_audience,p_locale);
$$;

revoke all on function app.portfolio_save(text,uuid[],uuid),public.portfolio_save(text,uuid[],uuid),
  app.portfolio_audience_state(text,app.locale),public.portfolio_audience_state(text,app.locale),
  app.portfolio_audience_records(text,app.locale),public.portfolio_audience_records(text,app.locale)
  from public,anon,authenticated;
grant execute on function app.portfolio_save(text,uuid[],uuid),public.portfolio_save(text,uuid[],uuid),
  app.portfolio_audience_state(text,app.locale),public.portfolio_audience_state(text,app.locale) to authenticated;
grant execute on function app.portfolio_audience_records(text,app.locale),
  public.portfolio_audience_records(text,app.locale) to anon,authenticated;
