alter table app.github_repository add column verified_at timestamptz;
alter table app.github_repository
  add column project_id uuid unique references app.content_item(id) on delete restrict,
  add column approved_stage uuid references app.import_staging_record(id) on delete restrict,
  add column featured boolean not null default false,
  add column sync_hours integer check (sync_hours between 1 and 168),
  add column sync_owner uuid references app.owner_account(id) on delete set null,
  add column scheduled_attempt boolean not null default false;
create index github_repository_approved_stage_idx on app.github_repository(approved_stage);
create index github_repository_sync_owner_idx on app.github_repository(sync_owner);

drop function public.github_finish(text,uuid,text,jsonb,text,integer);
drop function app.github_finish(text,uuid,text,jsonb,text,integer);

create function app.github_record_result(
  p_name text,p_attempt uuid,p_state text,p_payload jsonb,p_retry integer,p_scheduled boolean
) returns void language plpgsql security definer set search_path='' as $$
declare
  repo app.github_repository%rowtype;
  actor uuid;
  remote_id bigint;
  old_name text;
  previous jsonb;
  batch uuid;
  staged uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('eng-bz github request',0));
  select * into repo from app.github_repository where name=p_name for update;
  if not found or repo.attempt_id<>p_attempt or repo.status<>'fetching'
    or repo.scheduled_attempt<>p_scheduled then raise sqlstate '40001'; end if;
  if p_scheduled then
    select id into actor from app.owner_account where id=repo.sync_owner and is_active;
  else
    actor := app.current_account_id();
  end if;
  if actor is null then raise sqlstate '42501'; end if;
  if p_state='fetched' then
    if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>120000
      or coalesce(p_payload->>'id','') !~ '^[1-9][0-9]{0,15}$'
      or lower(p_payload->>'name') is distinct from p_name
      or p_payload->>'url' is distinct from ('https://github.com/Bashar-ALZURAIQI/'||(p_payload->>'name'))
      or jsonb_typeof(p_payload->'archived') is distinct from 'boolean'
      then raise sqlstate '22023'; end if;
    remote_id := (p_payload->>'id')::bigint;
    if repo.github_id is not null and repo.github_id<>remote_id then
      update app.github_repository set status='ineligible',verified_at=null where name=p_name;
      return;
    end if;
    select name into old_name from app.github_repository where github_id=remote_id and name<>p_name;
    if old_name is not null then
      -- A rename is accepted only after an explicit fetch of the new name.
      if p_scheduled then raise sqlstate '40001'; end if;
      update app.github_repository set github_id=null,status='ineligible',verified_at=null,
        project_id=null,approved_stage=null,featured=false,sync_hours=null,sync_owner=null
        where name=old_name returning staging_id into repo.staging_id;
      select prior.content_item_id into repo.project_id
        from app.import_staging_record prior join app.import_batch b on b.id=prior.batch_id
        where b.source='github' and prior.source_ref='github:'||remote_id::text
          and prior.decision='approved' and prior.content_item_id is not null
        order by prior.reviewed_at desc limit 1;
    end if;
    select payload into previous from app.import_staging_record where id=repo.staging_id;
    if previous is distinct from p_payload then
      insert into app.import_batch(source,created_by) values('github',actor) returning id into batch;
      insert into app.import_staging_record(batch_id,source_ref,payload)
        values(batch,'github:'||remote_id,p_payload) returning id into staged;
    end if;
    update app.github_repository set github_id=remote_id,project_id=repo.project_id,
      staging_id=coalesce(staged,repo.staging_id),status='ready',verified_at=now(),
      last_success=now(),retry_at=null where name=p_name;
  else
    update app.github_repository set status=p_state,verified_at=null,
      retry_at=case when p_state='rate_limited'
        then now()+make_interval(secs=>least(greatest(coalesce(p_retry,60),60),3600)) end
      where name=p_name;
  end if;
end;
$$;
revoke all on function app.github_record_result(text,uuid,text,jsonb,integer,boolean)
  from public,anon,authenticated;

create function app.github_owner_begin(p_name text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare lease jsonb;
begin
  lease := app.github_begin(lower(p_name));
  update app.github_repository set scheduled_attempt=false where name=lower(p_name);
  return lease;
end;
$$;
revoke all on function app.github_owner_begin(text) from public,anon,authenticated;
grant execute on function app.github_owner_begin(text) to authenticated;
revoke all on function app.github_begin(text) from public,anon,authenticated;
create or replace function public.github_begin(p_name text)
returns jsonb language sql security invoker set search_path='' as $$
  select app.github_owner_begin(p_name);
$$;

create function app.github_attested_finish(
  p_name text,p_attempt uuid,p_state text,p_proof text,p_evidence text,p_retry integer,p_scheduled boolean
) returns void language plpgsql security definer set search_path='' as $$
declare
  key_text text;
  expected bytea;
begin
  if p_scheduled is null or (not p_scheduled and app.current_account_id() is null)
    then raise sqlstate '42501'; end if;
  if p_name is null or p_name !~ '^[a-z0-9_.-]{1,100}$'
    or p_attempt is null or p_state is null
    or p_state not in ('fetched','ineligible','unavailable','rate_limited')
    or coalesce(octet_length(p_evidence),0)>120000
    or p_proof is null or p_proof !~ '^[a-f0-9]{64}$'
    then raise sqlstate '22023'; end if;
  select decrypted_secret into key_text from vault.decrypted_secrets
    where name='eng_bz_github_evidence_v1';
  if key_text is null or key_text !~ '^[a-f0-9]{64}$' then raise sqlstate '55000'; end if;
  expected := extensions.hmac(convert_to(
    concat_ws(chr(10),case when p_scheduled then 'github.schedule.finish.v1' else 'github.finish.v1' end,
      p_name,p_attempt::text,p_state,
      coalesce(p_retry,0)::text,coalesce(p_evidence,'')),'UTF8'),
    decode(key_text,'hex'),'sha256');
  if extensions.hmac(expected,decode(key_text,'hex'),'sha256')
    <> extensions.hmac(decode(p_proof,'hex'),decode(key_text,'hex'),'sha256')
    then raise sqlstate '42501'; end if;
  perform app.github_record_result(p_name,p_attempt,p_state,p_evidence::jsonb,p_retry,p_scheduled);
end;
$$;

create function public.github_attested_finish(
  p_name text,p_attempt uuid,p_state text,p_proof text,p_evidence text default null,
  p_retry integer default null,p_scheduled boolean default false
) returns void language sql security invoker set search_path='' as $$
  select app.github_attested_finish(p_name,p_attempt,p_state,p_proof,p_evidence,p_retry,p_scheduled);
$$;
revoke all on function app.github_attested_finish(text,uuid,text,text,text,integer,boolean),
  public.github_attested_finish(text,uuid,text,text,text,integer,boolean) from public,anon,authenticated;
grant execute on function app.github_attested_finish(text,uuid,text,text,text,integer,boolean),
  public.github_attested_finish(text,uuid,text,text,text,integer,boolean) to anon,authenticated;

create or replace function app.github_decide(p_stage uuid,p_decision text,p_project uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  repo app.github_repository%rowtype;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  if p_decision is null or p_decision not in ('approved','rejected')
    or (p_project is not null and (p_decision<>'approved' or not exists(
      select 1 from app.content_item where id=p_project and kind='project' and status<>'archived'
    ))) then raise sqlstate '22023'; end if;
  select * into repo from app.github_repository where staging_id=p_stage and status='ready'
    and verified_at>now()-interval '24 hours' for update;
  if not found then raise sqlstate '40001'; end if;
  if p_project is not null and repo.project_id is not null and repo.project_id<>p_project
    then raise sqlstate '40001'; end if;
  update app.import_staging_record set decision=p_decision::app.import_status,
    reviewed_by=actor,reviewed_at=now(),
    content_item_id=case when p_decision='approved' then coalesce(repo.project_id,p_project) end
    where id=p_stage and decision='pending';
  if not found then raise sqlstate '40001'; end if;
  if p_decision='approved' then
    update app.github_repository set approved_stage=p_stage,project_id=coalesce(project_id,p_project)
      where name=repo.name;
  end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'github.'||p_decision,'import_staging_record',p_stage);
end;
$$;

create function app.github_project_draft(p_name text,p_stage uuid,p_project uuid,p_slug text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  repo app.github_repository%rowtype;
begin
  if actor is null then raise sqlstate '42501'; end if;
  select * into repo from app.github_repository where name=lower(p_name) and approved_stage=p_stage
    and status='ready' and verified_at>now()-interval '24 hours' for update;
  if not found or p_stage is null or p_project is null
    or p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    then raise sqlstate '22023'; end if;
  if repo.project_id is not null then
    if repo.project_id=p_project then return repo.project_id; end if;
    raise sqlstate '40001';
  end if;
  if exists(select 1 from app.content_item where id=p_project) then raise sqlstate '23505'; end if;
  perform app.admin_edit_record('create',p_project,now(),
    jsonb_build_object('id',p_project,'kind','project','slug',p_slug));
  update app.github_repository set project_id=p_project where name=repo.name;
  update app.import_staging_record set content_item_id=p_project where id=p_stage;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'github.project_draft','import_staging_record',p_stage);
  return p_project;
end;
$$;

create function public.github_project_draft(p_name text,p_stage uuid,p_project uuid,p_slug text)
returns uuid language sql security invoker set search_path='' as $$
  select app.github_project_draft(p_name,p_stage,p_project,p_slug);
$$;
revoke all on function app.github_project_draft(text,uuid,uuid,text),
  public.github_project_draft(text,uuid,uuid,text) from public,anon,authenticated;
grant execute on function app.github_project_draft(text,uuid,uuid,text),
  public.github_project_draft(text,uuid,uuid,text) to authenticated;

create or replace function app.github_review_queue()
returns jsonb language sql stable security definer set search_path='' as $$
  select case when app.is_owner() then coalesce(jsonb_agg(to_jsonb(row)
    order by row.last_attempt desc),'[]'::jsonb) end
  from (
    select repo.name,repo.status,repo.last_attempt,repo.last_success,repo.retry_at,repo.verified_at,
      repo.featured,repo.sync_hours,repo.approved_stage,repo.project_id,
      staged.id as stage,staged.decision,staged.payload,staged.content_item_id,
      (select coalesce(jsonb_agg(to_jsonb(recent) order by recent.created_at desc),'[]'::jsonb)
        from (
          select prior.id,prior.decision,prior.created_at,prior.reviewed_at,prior.content_item_id
          from app.import_staging_record prior join app.import_batch batch on batch.id=prior.batch_id
          where batch.source='github' and prior.source_ref='github:'||repo.github_id::text
          order by prior.created_at desc limit 20
        ) recent) as history
    from app.github_repository repo
    left join app.import_staging_record staged on staged.id=repo.staging_id
    order by repo.last_attempt desc limit 100
  ) row;
$$;

create function app.github_configure(p_name text,p_hours integer,p_featured boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid := app.current_account_id();
begin
  if actor is null then raise sqlstate '42501'; end if;
  if p_featured is null or (p_hours is not null and p_hours not between 1 and 168)
    then raise sqlstate '22023'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  update app.github_repository set sync_hours=p_hours,featured=p_featured,
    sync_owner=case when p_hours is not null then actor end
    where name=lower(p_name) and github_id is not null
      and (not p_featured or (approved_stage is not null and project_id is not null));
  return found;
end;
$$;
create function public.github_configure(p_name text,p_featured boolean,p_hours integer default null)
returns boolean language sql security invoker set search_path='' as $$
  select app.github_configure(p_name,p_hours,p_featured);
$$;
revoke all on function app.github_configure(text,integer,boolean),public.github_configure(text,boolean,integer)
  from public,anon,authenticated;
grant execute on function app.github_configure(text,integer,boolean),public.github_configure(text,boolean,integer)
  to authenticated;

create function app.github_scheduled_begin(p_issued bigint,p_proof text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  key_text text;
  expected bytea;
  capacity integer;
  jobs jsonb;
begin
  if p_issued is null or abs(extract(epoch from clock_timestamp())-p_issued)>60
    or p_proof is null or p_proof !~ '^[a-f0-9]{64}$' then raise sqlstate '42501'; end if;
  select decrypted_secret into key_text from vault.decrypted_secrets where name='eng_bz_github_evidence_v1';
  if key_text is null or key_text !~ '^[a-f0-9]{64}$' then raise sqlstate '55000'; end if;
  expected := extensions.hmac(convert_to('github.schedule.begin.v1:'||p_issued::text,'UTF8'),
    decode(key_text,'hex'),'sha256');
  if extensions.hmac(expected,decode(key_text,'hex'),'sha256')
    <> extensions.hmac(decode(p_proof,'hex'),decode(key_text,'hex'),'sha256')
    then raise sqlstate '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('eng-bz github request',0));
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    or exists(select 1 from app.github_repository where retry_at>now()) then return '[]'::jsonb; end if;
  select greatest(0,least(3,12-count(*)::integer)) into capacity from app.github_repository
    where last_attempt>now()-interval '1 hour';
  with due as (
    select repo.name from app.github_repository repo join app.owner_account owner
      on owner.id=repo.sync_owner and owner.is_active
    where repo.sync_hours is not null and repo.github_id is not null
      and repo.last_attempt<=now()-make_interval(hours=>repo.sync_hours)
    order by repo.last_attempt,repo.name limit capacity
  ), claimed as (
    update app.github_repository repo set status='fetching',last_attempt=now(),
      attempt_id=gen_random_uuid(),scheduled_attempt=true
    from due where due.name=repo.name returning repo.name,repo.attempt_id
  ) select coalesce(jsonb_agg(jsonb_build_object('name',name,'attempt',attempt_id)),'[]'::jsonb)
    into jobs from claimed;
  return jobs;
end;
$$;
create function public.github_scheduled_begin(p_issued bigint,p_proof text)
returns jsonb language sql security invoker set search_path='' as $$
  select app.github_scheduled_begin(p_issued,p_proof);
$$;
revoke all on function app.github_scheduled_begin(bigint,text),public.github_scheduled_begin(bigint,text)
  from public,anon,authenticated;
grant execute on function app.github_scheduled_begin(bigint,text),public.github_scheduled_begin(bigint,text)
  to anon;

create function app.github_public_evidence(p_locale app.locale,p_projects uuid[])
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('project',repo.project_id,'name',approved.payload->>'name',
    'url',approved.payload->>'url','featured',repo.featured) order by repo.featured desc,repo.name),'[]'::jsonb)
  from app.github_repository repo
  join app.import_staging_record approved on approved.id=repo.approved_stage and approved.decision='approved'
  join app.import_staging_record latest on latest.id=repo.staging_id
  join public.public_content project on project.item_id=repo.project_id
    and project.kind='project' and project.locale=p_locale
  where cardinality(p_projects) between 1 and 50 and repo.project_id=any(p_projects)
    and repo.status='ready' and repo.verified_at>now()-interval '24 hours'
    and latest.payload->'archived'='false'::jsonb and approved.payload->'archived'='false'::jsonb;
$$;
create function public.github_public_evidence(p_locale app.locale,p_projects uuid[])
returns jsonb language sql stable security invoker set search_path='' as $$
  select app.github_public_evidence(p_locale,p_projects);
$$;
revoke all on function app.github_public_evidence(app.locale,uuid[]),public.github_public_evidence(app.locale,uuid[])
  from public,anon,authenticated;
grant execute on function app.github_public_evidence(app.locale,uuid[]),public.github_public_evidence(app.locale,uuid[])
  to anon,authenticated;
