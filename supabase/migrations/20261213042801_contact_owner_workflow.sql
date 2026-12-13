alter table app.contact_message
  add column priority text not null default 'normal'
    check (priority in ('low','normal','high')),
  add column follow_up_on date,
  add column internal_note text not null default '' check (length(internal_note)<=2000),
  add column workflow_revision uuid not null default gen_random_uuid();

create or replace function public.contact_inbox(p_query text default '',p_category text default '',p_status text default '',p_offset integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
  select case when app.is_owner() and p_offset between 0 and 2000 then
    coalesce(jsonb_agg(to_jsonb(message) order by message.created_at desc,message.id),'[]'::jsonb) end
  from (
    select id,name,subject,category,status,created_at,priority,follow_up_on
    from app.contact_message
    where app.is_owner() and (p_category='' or category=p_category)
      and ((p_status='' and archived_at is null and status<>'spam') or status::text=p_status)
      and (p_query='' or strpos(lower(name||' '||email||' '||subject||' '||body),lower(left(p_query,120)))>0)
    order by created_at desc,id limit 20 offset greatest(0,least(p_offset,2000))
  ) message;
$$;

create function app.contact_owner_workflow(
  p_id uuid,p_expected uuid,p_priority text,p_follow_up_on date,p_internal_note text
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  revision uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  if p_priority is null or p_priority not in ('low','normal','high')
    or p_internal_note is null or length(p_internal_note)>2000
    or (p_follow_up_on is not null and p_follow_up_on not between date '2000-01-01' and date '2200-12-31')
    then raise sqlstate '22023'; end if;
  update app.contact_message
    set priority=p_priority,follow_up_on=p_follow_up_on,internal_note=p_internal_note,
      workflow_revision=gen_random_uuid()
    where id=p_id and workflow_revision=p_expected
    returning workflow_revision into revision;
  if not found then return null; end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'contact.workflow','contact_message',p_id);
  return revision;
end;
$$;

create function public.contact_owner_workflow(
  p_id uuid,p_expected uuid,p_priority text,p_internal_note text,p_follow_up_on date default null
) returns uuid language sql security invoker set search_path='' as $$
  select app.contact_owner_workflow(p_id,p_expected,p_priority,p_follow_up_on,p_internal_note);
$$;
revoke all on function app.contact_owner_workflow(uuid,uuid,text,date,text),
  public.contact_owner_workflow(uuid,uuid,text,text,date) from public,anon,authenticated;
grant execute on function app.contact_owner_workflow(uuid,uuid,text,date,text),
  public.contact_owner_workflow(uuid,uuid,text,text,date) to authenticated;

create or replace function app.contact_manage(p_id uuid,p_action text,p_category text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid := app.current_account_id();
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  if p_action='read' then
    update app.contact_message set status='read',read_at=now() where id=p_id and status='new';
  elsif p_action='unread' then
    update app.contact_message set status='new',read_at=null where id=p_id and status='read';
  elsif p_action='archive' then
    update app.contact_message set status='archived',archived_at=now()
      where id=p_id and archived_at is null and status<>'spam';
  elsif p_action='spam' then
    update app.contact_message set status='spam',archived_at=null where id=p_id and status<>'spam';
  elsif p_action='restore' then
    update app.contact_message set status=case
      when exists(select 1 from app.contact_reply where message_id=p_id and status in ('accepted','delivered'))
        then 'replied'::app.contact_status
      when read_at is null then 'new'::app.contact_status
      else 'read'::app.contact_status end, archived_at=null where id=p_id and status in ('archived','spam');
  elsif p_action='categorize' and p_category in ('professional','employment','research','academic_collaboration','project_collaboration','general') then
    update app.contact_message set category=p_category where id=p_id;
  else raise sqlstate '22023';
  end if;
  if not found then return false; end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'contact.'||p_action,'contact_message',p_id);
  return true;
end;
$$;
