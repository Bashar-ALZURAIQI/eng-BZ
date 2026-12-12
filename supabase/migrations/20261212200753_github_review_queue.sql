create table app.github_repository (
  name text primary key check (name ~ '^[a-z0-9_.-]{1,100}$' and name not in ('.','..')),
  github_id bigint unique check (github_id > 0),
  etag text check (length(etag) <= 180),
  staging_id uuid references app.import_staging_record(id) on delete set null,
  last_attempt timestamptz not null default now(),
  last_success timestamptz,
  attempt_id uuid not null,
  status text not null check (status in ('fetching','ready','ineligible','rate_limited','unavailable')),
  retry_at timestamptz
);
alter table app.github_repository enable row level security;
revoke all on app.github_repository from public, anon, authenticated;
create policy github_repository_rpc_only on app.github_repository
  as restrictive for all to anon, authenticated using (false) with check (false);
create index github_repository_staging_idx on app.github_repository(staging_id);

create function app.github_begin(p_name text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  row app.github_repository%rowtype;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if p_name is null or p_name !~ '^[a-z0-9_.-]{1,100}$' or p_name in ('.','..')
  then raise sqlstate '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('eng-bz github request',0));
  if app.current_account_id() is distinct from actor then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  if exists(select 1 from app.github_repository where retry_at > now())
    or (select count(*) from app.github_repository where last_attempt > now()-interval '1 hour') >= 12
    then raise sqlstate '54000'; end if;
  insert into app.github_repository(name,attempt_id,status) values(p_name,gen_random_uuid(),'fetching')
    on conflict(name) do update set last_attempt=now(),attempt_id=gen_random_uuid(),status='fetching'
    where github_repository.last_attempt <= now()-interval '1 hour'
    returning * into row;
  if not found then raise sqlstate '54000'; end if;
  return jsonb_build_object('attempt',row.attempt_id,'etag',row.etag);
end;
$$;

create function app.github_finish(p_name text,p_attempt uuid,p_state text,p_payload jsonb,p_etag text,p_retry integer)
returns void language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  row app.github_repository%rowtype;
  previous jsonb;
  batch uuid;
  staged uuid;
  remote_id bigint;
begin
  if actor is null then raise sqlstate '42501'; end if;
  select * into row from app.github_repository where name=p_name for update;
  if row.attempt_id is distinct from p_attempt or row.status is distinct from 'fetching'
    then raise sqlstate '40001'; end if;
  if app.current_account_id() is distinct from actor then raise sqlstate '42501'; end if;
  if p_state='fetched' then
    if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>120000
      or p_payload->>'id' is null or p_payload->>'id' !~ '^[1-9][0-9]{0,15}$'
      or lower(p_payload->>'name') is distinct from p_name
      or p_payload->>'url' is distinct from ('https://github.com/Bashar-ALZURAIQI/'||(p_payload->>'name'))
      then raise sqlstate '22023'; end if;
    remote_id := (p_payload->>'id')::bigint;
    if row.github_id is not null and row.github_id <> remote_id then
      update app.github_repository set status='ineligible',etag=null where name=p_name;
      return;
    end if;
    select payload into previous from app.import_staging_record where id=row.staging_id;
    if previous is distinct from p_payload then
      insert into app.import_batch(source,created_by) values('github',actor) returning id into batch;
      insert into app.import_staging_record(batch_id,source_ref,payload)
        values(batch,'github:'||remote_id,p_payload) returning id into staged;
    end if;
    update app.github_repository set github_id=remote_id,etag=left(p_etag,180),
      staging_id=coalesce(staged,row.staging_id),status='ready',last_success=now(),retry_at=null where name=p_name;
  elsif p_state='unchanged' and row.staging_id is not null then
    update app.github_repository set status='ready',last_success=now(),retry_at=null where name=p_name;
  elsif p_state in ('ineligible','rate_limited','unavailable') then
    update app.github_repository set status=p_state,
      etag=case when p_state='ineligible' then null else etag end,
      retry_at=case when p_state='rate_limited' then now()+make_interval(secs=>least(greatest(coalesce(p_retry,60),60),3600)) end
    where name=p_name;
  else raise sqlstate '22023';
  end if;
end;
$$;

create function public.github_begin(p_name text)
returns jsonb language sql security invoker set search_path='' as $$
  select app.github_begin(p_name);
$$;
create function public.github_finish(p_name text,p_attempt uuid,p_state text,p_payload jsonb default null,p_etag text default null,p_retry integer default null)
returns void language sql security invoker set search_path='' as $$
  select app.github_finish(p_name,p_attempt,p_state,p_payload,p_etag,p_retry);
$$;
revoke all on function app.github_begin(text), public.github_begin(text),
  app.github_finish(text,uuid,text,jsonb,text,integer), public.github_finish(text,uuid,text,jsonb,text,integer)
  from public,anon,authenticated;
grant execute on function app.github_begin(text), public.github_begin(text),
  app.github_finish(text,uuid,text,jsonb,text,integer), public.github_finish(text,uuid,text,jsonb,text,integer)
  to authenticated;

create function app.github_review_queue()
returns jsonb language sql stable security definer set search_path='' as $$
  select case when app.is_owner() then coalesce(jsonb_agg(to_jsonb(row) order by row.last_attempt desc),'[]'::jsonb) end
  from (
    select repo.name,repo.status,repo.last_attempt,repo.last_success,repo.retry_at,
      staged.id as stage,staged.decision,staged.payload,staged.content_item_id
    from app.github_repository repo
    left join app.import_staging_record staged on staged.id=repo.staging_id
    order by repo.last_attempt desc limit 100
  ) row;
$$;
create function public.github_review_queue()
returns jsonb language sql stable security invoker set search_path='' as $$
  select app.github_review_queue();
$$;
revoke all on function app.github_review_queue(), public.github_review_queue() from public,anon,authenticated;
grant execute on function app.github_review_queue(), public.github_review_queue() to authenticated;

create function app.github_decide(p_stage uuid,p_decision text,p_project uuid)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid := app.current_account_id();
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  if p_decision is null or p_decision not in ('approved','rejected')
    or (p_project is not null and (p_decision<>'approved' or not exists(
      select 1 from app.content_item where id=p_project and kind='project' and status<>'archived'
    ))) then raise sqlstate '22023'; end if;
  perform 1 from app.github_repository where staging_id=p_stage and status='ready' for update;
  if not found then raise sqlstate '40001'; end if;
  update app.import_staging_record set decision=p_decision::app.import_status,
    reviewed_by=actor,reviewed_at=now(),content_item_id=p_project
    where id=p_stage and decision='pending';
  if not found then raise sqlstate '40001'; end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'github.'||p_decision,'import_staging_record',p_stage);
end;
$$;
create function public.github_decide(p_stage uuid,p_decision text,p_project uuid default null)
returns void language sql security invoker set search_path='' as $$
  select app.github_decide(p_stage,p_decision,p_project);
$$;
revoke all on function app.github_decide(uuid,text,uuid), public.github_decide(uuid,text,uuid) from public,anon,authenticated;
grant execute on function app.github_decide(uuid,text,uuid), public.github_decide(uuid,text,uuid) to authenticated;
