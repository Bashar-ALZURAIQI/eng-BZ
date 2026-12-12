alter table app.contact_message drop constraint contact_message_category_check;
alter table app.contact_message add constraint contact_message_category_check check (
  category in ('professional','employment','research','academic_collaboration',
    'project_collaboration','general','collaboration','speaking','other')
);

create table app.contact_receipt (
  request_id uuid primary key,
  sender_key text not null check (sender_key ~ '^[a-f0-9]{64}$'),
  fingerprint text not null check (fingerprint ~ '^[a-f0-9]{64}$'),
  accepted_at timestamptz not null default now()
);
create index contact_receipt_sender_idx on app.contact_receipt(sender_key,accepted_at);
create index contact_receipt_time_idx on app.contact_receipt(accepted_at);
alter table app.contact_receipt enable row level security;
revoke all on app.contact_receipt from public,anon,authenticated;
create policy contact_receipt_rpc_only on app.contact_receipt as restrictive
  for all to anon,authenticated using (false) with check (false);

create function app.contact_accept(
  p_id uuid,p_locale app.locale,p_category text,p_name text,p_email text,p_subject text,p_body text,
  p_issued bigint,p_proof text
) returns boolean language plpgsql security definer set search_path='' as $$
declare
  key_text text;
  secret_bytes bytea;
  signer bytea;
  sender_digest text;
  message_digest text;
  part text;
  envelope text := '';
  existing app.contact_receipt%rowtype;
begin
  if p_id is null or p_locale is null or p_category is null or p_category not in (
      'professional','employment','research','academic_collaboration','project_collaboration','general'
    ) or p_name is null or length(btrim(p_name)) not between 1 and 120
    or p_email is null or length(p_email) not between 6 and 254
    or p_email ~ '[[:cntrl:][:space:]]'
    or p_subject is null or length(btrim(p_subject)) not between 1 and 200
    or p_subject ~ '[[:cntrl:]]' or p_name ~ '[[:cntrl:]]'
    or p_body is null or length(btrim(p_body)) not between 1 and 8000
    or p_proof is null or p_proof !~ '^[a-f0-9]{64}$'
    or p_issued is null or p_issued not between extract(epoch from clock_timestamp())::bigint-120
      and extract(epoch from clock_timestamp())::bigint+5
    then raise sqlstate '22023'; end if;
  select decrypted_secret into key_text from vault.decrypted_secrets
    where name='eng_bz_contact_intake_v1';
  if key_text is null or key_text !~ '^[a-f0-9]{64}$' then raise sqlstate '55000'; end if;
  secret_bytes := decode(key_text,'hex');
  foreach part in array array['contact.intake.v1',p_id::text,p_locale::text,p_category,p_name,p_email,p_subject,p_body,p_issued::text]
  loop
    envelope := envelope || octet_length(part)::text || ':' || part;
  end loop;
  signer := extensions.hmac(convert_to(envelope,'UTF8'),secret_bytes,'sha256');
  if extensions.hmac(signer,secret_bytes,'sha256') <>
    extensions.hmac(decode(p_proof,'hex'),secret_bytes,'sha256')
    then raise sqlstate '42501'; end if;
  sender_digest := encode(extensions.hmac(convert_to('contact.sender.v1:'||lower(p_email),'UTF8'),secret_bytes,'sha256'),'hex');
  message_digest := encode(extensions.hmac(convert_to('contact.message.v1:'||jsonb_build_array(lower(p_email),p_category,p_subject,p_body)::text,'UTF8'),secret_bytes,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended('eng-bz contact admission',0));
  select * into existing from app.contact_receipt where request_id=p_id;
  if found then return existing.fingerprint=message_digest; end if;
  if exists(select 1 from app.contact_receipt receipt
    where receipt.sender_key=sender_digest and receipt.fingerprint=message_digest
      and accepted_at > now()-interval '24 hours')
  then return true; end if;
  if (select count(*) from app.contact_receipt receipt
      where receipt.sender_key=sender_digest and accepted_at>now()-interval '1 hour')>=3
    or (select count(*) from app.contact_receipt where accepted_at>now()-interval '1 hour')>=35
  then raise sqlstate '54000'; end if;
  delete from app.contact_receipt where accepted_at < now()-interval '24 hours';
  insert into app.contact_message(id,locale,category,name,email,subject,body)
    values(p_id,p_locale,p_category,p_name,p_email,p_subject,p_body);
  insert into app.contact_receipt(request_id,sender_key,fingerprint) values(p_id,sender_digest,message_digest);
  return true;
end;
$$;
create function public.contact_accept(
  p_id uuid,p_locale app.locale,p_category text,p_name text,p_email text,p_subject text,p_body text,
  p_issued bigint,p_proof text
) returns boolean language sql security invoker set search_path='' as $$
  select app.contact_accept(p_id,p_locale,p_category,p_name,p_email,p_subject,p_body,p_issued,p_proof);
$$;
revoke all on function app.contact_accept(uuid,app.locale,text,text,text,text,text,bigint,text),
  public.contact_accept(uuid,app.locale,text,text,text,text,text,bigint,text) from public,anon,authenticated;
grant execute on function app.contact_accept(uuid,app.locale,text,text,text,text,text,bigint,text),
  public.contact_accept(uuid,app.locale,text,text,text,text,text,bigint,text) to anon;

create function public.contact_inbox(p_query text default '',p_category text default '',p_status text default '',p_offset integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
  select case when app.is_owner() and p_offset between 0 and 2000 then
    coalesce(jsonb_agg(to_jsonb(message) order by message.created_at desc,message.id),'[]'::jsonb) end
  from (
    select id, name, subject, category, status, created_at
    from app.contact_message
    where app.is_owner() and (p_category='' or category=p_category)
      and (p_status='' and archived_at is null or status::text=p_status)
      and (p_query='' or strpos(lower(name||' '||email||' '||subject||' '||body),lower(left(p_query,120)))>0)
    order by created_at desc,id limit 20 offset greatest(0,least(p_offset,2000))
  ) message;
$$;
create function public.contact_detail(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select to_jsonb(message)-'ip_hash'
  from app.contact_message message where id=p_id and app.is_owner();
$$;
create function app.contact_manage(p_id uuid,p_action text,p_category text)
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
    update app.contact_message set status=case when read_at is null then 'new'::app.contact_status else 'read'::app.contact_status end,
      archived_at=null where id=p_id and status='archived';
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
create function public.contact_manage(p_id uuid,p_action text,p_category text default null)
returns boolean language sql security invoker set search_path='' as $$
  select app.contact_manage(p_id,p_action,p_category);
$$;
revoke all on function public.contact_inbox(text,text,text,integer),public.contact_detail(uuid),
  app.contact_manage(uuid,text,text),public.contact_manage(uuid,text,text) from public,anon,authenticated;
grant execute on function public.contact_inbox(text,text,text,integer),public.contact_detail(uuid),
  app.contact_manage(uuid,text,text),public.contact_manage(uuid,text,text) to authenticated;
