create table app.contact_reply (
  id uuid primary key,
  message_id uuid not null references app.contact_message(id) on delete cascade,
  actor uuid not null references app.owner_account(id),
  subject text not null check (length(subject) between 1 and 200 and subject !~ '[[:cntrl:]]'),
  body text not null check (length(body) between 1 and 8000),
  status text not null default 'queued' check (status in ('queued','accepted','delivered','failed','unknown')),
  attempt uuid not null,
  attempts integer not null default 1 check (attempts between 1 and 5),
  provider_ref text check (length(provider_ref)<=120),
  created_at timestamptz not null default now(),
  attempted_at timestamptz not null default now()
);
create index contact_reply_message_idx on app.contact_reply(message_id,created_at);
create index contact_reply_actor_idx on app.contact_reply(actor);
alter table app.contact_reply enable row level security;
revoke all on app.contact_reply from public,anon,authenticated;
create policy contact_reply_rpc_only on app.contact_reply as restrictive
  for all to anon,authenticated using(false) with check(false);

create function app.contact_reply_claim(p_message uuid,p_id uuid,p_subject text,p_body text,p_retry boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor_id uuid := app.current_account_id();
  recipient text;
  claim app.contact_reply%rowtype;
begin
  if actor_id is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  select email into recipient from app.contact_message
    where id=p_message and status not in ('archived','spam') for update;
  if not found then raise sqlstate 'P0002'; end if;
  if p_retry then
    update app.contact_reply set status='queued',attempt=gen_random_uuid(),attempts=attempts+1,attempted_at=now()
      where id=p_id and message_id=p_message and attempts<5 and created_at>now()-interval '23 hours'
        and (status='failed' or (status in ('unknown','queued') and attempted_at<now()-interval '2 minutes'))
      returning * into claim;
  else
    insert into app.contact_reply(id,message_id,actor,subject,body,attempt)
      values(p_id,p_message,actor_id,p_subject,p_body,gen_random_uuid())
      on conflict(id) do nothing returning * into claim;
  end if;
  if claim.id is null then return null; end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor_id,case when p_retry then 'contact.reply.retry' else 'contact.reply.queue' end,'contact_reply',claim.id);
  return jsonb_build_object('to',recipient,'subject',claim.subject,'body',claim.body,'attempt',claim.attempt);
end;
$$;

create function app.contact_reply_finish(p_id uuid,p_attempt uuid,p_status text,p_proof text,p_provider_ref text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  actor_id uuid := app.current_account_id();
  parent uuid;
  key_text text;
  expected bytea;
begin
  if actor_id is null then raise sqlstate '42501'; end if;
  if p_status is null or p_status not in ('accepted','delivered','failed','unknown')
    then raise sqlstate '22023'; end if;
  select decrypted_secret into key_text from vault.decrypted_secrets where name='eng_bz_contact_intake_v1';
  if key_text is null or key_text !~ '^[a-f0-9]{64}$'
    or p_proof is null or p_proof !~ '^[a-f0-9]{64}$'
    or p_id is null or p_attempt is null
    or (p_provider_ref is not null and p_provider_ref !~ '^[a-f0-9-]{36}$')
    then return false; end if;
  expected := extensions.hmac(convert_to(
    'contact.reply.v1:'||p_id::text||':'||p_attempt::text||':'||p_status||':'||coalesce(p_provider_ref,''),
    'UTF8'),decode(key_text,'hex'),'sha256');
  if extensions.hmac(expected,decode(key_text,'hex'),'sha256')
    <> extensions.hmac(decode(p_proof,'hex'),decode(key_text,'hex'),'sha256')
    then return false; end if;
  update app.contact_reply set status=p_status,provider_ref=left(p_provider_ref,120)
    where id=p_id and attempt=p_attempt and status='queued' returning message_id into parent;
  if not found then return false; end if;
  if p_status in ('accepted','delivered') then
    update app.contact_message set status='replied',read_at=coalesce(read_at,now())
    where id=parent and status in ('new','read');
  end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor_id,'contact.reply.'||p_status,'contact_reply',p_id);
  return true;
end;
$$;

create function app.contact_reply_history(p_message uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select case when app.is_owner() then coalesce(jsonb_agg(to_jsonb(reply) order by reply.created_at desc),'[]'::jsonb) end
  from (select id,subject,body,status,attempts,created_at,attempted_at from app.contact_reply
    where message_id=p_message order by created_at desc limit 30) reply;
$$;
create function public.contact_reply_claim(p_message uuid,p_id uuid,p_subject text default null,p_body text default null,p_retry boolean default false)
returns jsonb language sql security invoker set search_path='' as $$
  select app.contact_reply_claim(p_message,p_id,p_subject,p_body,p_retry);
$$;
create function public.contact_reply_finish(p_id uuid,p_attempt uuid,p_status text,p_proof text,p_provider_ref text default null)
returns boolean language sql security invoker set search_path='' as $$
  select app.contact_reply_finish(p_id,p_attempt,p_status,p_proof,p_provider_ref);
$$;
create function public.contact_reply_history(p_message uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select app.contact_reply_history(p_message);
$$;
revoke all on function app.contact_reply_claim(uuid,uuid,text,text,boolean),public.contact_reply_claim(uuid,uuid,text,text,boolean),
  app.contact_reply_finish(uuid,uuid,text,text,text),public.contact_reply_finish(uuid,uuid,text,text,text),
  app.contact_reply_history(uuid),public.contact_reply_history(uuid) from public,anon,authenticated;
grant execute on function app.contact_reply_claim(uuid,uuid,text,text,boolean),public.contact_reply_claim(uuid,uuid,text,text,boolean),
  app.contact_reply_finish(uuid,uuid,text,text,text),public.contact_reply_finish(uuid,uuid,text,text,text),
  app.contact_reply_history(uuid),public.contact_reply_history(uuid) to authenticated;

alter table app.contact_receipt add column notification_claimed_at timestamptz;
create function app.contact_notification_claim(p_id uuid,p_proof text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  key_text text;
  expected text;
begin
  select decrypted_secret into key_text from vault.decrypted_secrets where name='eng_bz_contact_intake_v1';
  if p_proof is null or p_proof !~ '^[a-f0-9]{64}$' or key_text is null or key_text !~ '^[a-f0-9]{64}$'
    then return false; end if;
  expected := encode(extensions.hmac(convert_to('contact.notice.v1:'||p_id::text,'UTF8'),decode(key_text,'hex'),'sha256'),'hex');
  if extensions.hmac(convert_to(expected,'UTF8'),decode(key_text,'hex'),'sha256')
    <> extensions.hmac(convert_to(p_proof,'UTF8'),decode(key_text,'hex'),'sha256')
    then return false; end if;
  update app.contact_receipt set notification_claimed_at=now()
    where request_id=p_id and notification_claimed_at is null and accepted_at>now()-interval '5 minutes';
  return found;
end;
$$;
create function public.contact_notification_claim(p_id uuid,p_proof text)
returns boolean language sql security invoker set search_path='' as $$
  select app.contact_notification_claim(p_id,p_proof);
$$;
revoke all on function app.contact_notification_claim(uuid,text),public.contact_notification_claim(uuid,text) from public,anon,authenticated;
grant execute on function app.contact_notification_claim(uuid,text),public.contact_notification_claim(uuid,text) to anon;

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
    update app.contact_message set status='archived',archived_at=now() where id=p_id and archived_at is null;
  elsif p_action='restore' then
    update app.contact_message set status=case
      when exists(select 1 from app.contact_reply where message_id=p_id and status in ('accepted','delivered'))
        then 'replied'::app.contact_status
      when read_at is null then 'new'::app.contact_status
      else 'read'::app.contact_status end, archived_at=null where id=p_id and status='archived';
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
