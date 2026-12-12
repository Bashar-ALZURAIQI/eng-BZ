create function app.cv_version_action(p_id uuid,p_version uuid,p_expected timestamptz,p_action text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  profile app.cv_profile%rowtype;
  version app.cv_version%rowtype;
  target uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if p_action is null or p_action not in ('restore','duplicate') then raise sqlstate '22023'; end if;
  if exists (select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  select * into profile from app.cv_profile where id=p_id for update;
  if not found then raise sqlstate 'P0002'; end if;
  if profile.updated_at is distinct from p_expected then raise sqlstate '40001'; end if;
  if profile.status='archived' then raise sqlstate '55000'; end if;
  select * into version from app.cv_version where id=p_version and cv_profile_id=p_id;
  if not found then raise sqlstate 'P0002'; end if;
  if p_action='duplicate' then
    insert into app.cv_profile(name,target,locale,template,config,created_by)
    values (version.snapshot->>'name',version.snapshot->>'target',version.locale,version.template,
      version.snapshot->'config',actor) returning id into target;
  else
    update app.cv_profile set name=version.snapshot->>'name',target=version.snapshot->>'target',
      locale=version.locale,template=version.template,config=version.snapshot->'config',status='draft'
    where id=p_id returning id into target;
  end if;
  delete from app.cv_section where cv_profile_id=target;
  insert into app.cv_section(cv_profile_id,section_key,position,visible,config)
  select target, entry->>'key', ord-1,(entry->>'visible')::boolean,coalesce(entry->'config','{}'::jsonb)
  from jsonb_array_elements(version.snapshot->'sections') with ordinality sections(entry,ord);
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'cv.version.'||p_action,'cv_profile',target);
  return target;
end;
$$;

create function public.cv_version_action(p_id uuid,p_version uuid,p_expected timestamptz,p_action text)
returns uuid language sql security invoker set search_path='' as $$
  select app.cv_version_action(p_id,p_version,p_expected,p_action);
$$;
revoke all on function app.cv_version_action(uuid,uuid,timestamptz,text),
  public.cv_version_action(uuid,uuid,timestamptz,text) from public,anon;
grant execute on function app.cv_version_action(uuid,uuid,timestamptz,text),
  public.cv_version_action(uuid,uuid,timestamptz,text) to authenticated;

create function app.cv_delete_archived_draft(p_id uuid,p_expected timestamptz,p_confirmation text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  profile app.cv_profile%rowtype;
begin
  if actor is null or not app.vault_owner_recent_mfa() then raise sqlstate '42501'; end if;
  if p_confirmation is distinct from 'DELETE' then raise sqlstate '22023'; end if;
  select * into profile from app.cv_profile where id=p_id for update;
  if not found then raise sqlstate 'P0002'; end if;
  if profile.updated_at is distinct from p_expected then raise sqlstate '40001'; end if;
  if not app.vault_owner_recent_mfa() then raise sqlstate '42501'; end if;
  if profile.status<>'archived' or
    exists (select 1 from app.cv_version where cv_profile_id=p_id) or
    exists (select 1 from app.cv_export where cv_profile_id=p_id) or
    exists (select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  delete from app.cv_profile where id=p_id;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'cv.delete_draft','cv_profile',p_id);
  return true;
end;
$$;
create function public.cv_delete_archived_draft(p_id uuid,p_expected timestamptz,p_confirmation text)
returns boolean language sql security invoker set search_path='' as $$
  select app.cv_delete_archived_draft(p_id,p_expected,p_confirmation);
$$;
revoke all on function app.cv_delete_archived_draft(uuid,timestamptz,text),
  public.cv_delete_archived_draft(uuid,timestamptz,text) from public,anon;
grant execute on function app.cv_delete_archived_draft(uuid,timestamptz,text),
  public.cv_delete_archived_draft(uuid,timestamptz,text) to authenticated;
