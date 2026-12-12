-- Preserve legacy profile, section and export identifiers.
create table app.cv_version (
  id uuid primary key default gen_random_uuid(),
  cv_profile_id uuid not null references app.cv_profile(id),
  revision integer not null check (revision > 0),
  locale app.locale not null,
  template text not null check (template in ('technical','ats','academic','signature','editorial','compact')),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  approved_by uuid not null references app.owner_account(id),
  approved_at timestamptz not null default now(),
  unique (cv_profile_id, revision),
  unique (cv_profile_id, revision, id)
);
alter table app.cv_version enable row level security;
revoke all on app.cv_version from public, anon, authenticated;
grant select on app.cv_version to authenticated;
create policy cv_version_owner_select on app.cv_version for select to authenticated
using ((select app.is_owner()));

alter table app.cv_export
  add column approved_version_id uuid,
  add constraint cv_export_approved_version foreign key (cv_profile_id, revision, approved_version_id)
  references app.cv_version(cv_profile_id, revision, id);

revoke insert, update, delete on app.cv_profile, app.cv_section, app.cv_export from authenticated;

create function app.cv_change_profile(
  p_action text, p_id uuid, p_expected timestamptz, p_values jsonb
)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  profile app.cv_profile%rowtype;
  target_id uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists (select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  if p_action is null or p_action not in ('create','save','duplicate','archive','restore')
    then raise sqlstate '22023'; end if;
  if p_action <> 'create' then
    select * into profile from app.cv_profile where id=p_id for update;
    if not found then raise sqlstate 'P0002'; end if;
    if profile.updated_at is distinct from p_expected then raise sqlstate '40001'; end if;
  end if;
  if p_action in ('create','save') and (
    jsonb_typeof(p_values) is distinct from 'object' or length(p_values::text)>65000
    or jsonb_typeof(p_values->'config') is distinct from 'object'
  ) then raise sqlstate '22023'; end if;

  if p_action='create' then
    insert into app.cv_profile(name,target,locale,template,config,created_by)
    values (p_values->>'name',p_values->>'target',(p_values->>'locale')::app.locale,
      p_values->>'template',p_values->'config',actor)
    returning id into target_id;
  elsif p_action='save' and profile.status<>'archived' then
    update app.cv_profile set name=p_values->>'name',target=p_values->>'target',
      locale=(p_values->>'locale')::app.locale,template=p_values->>'template',
      config=p_values->'config',status='draft' where id=p_id returning id into target_id;
  elsif p_action='duplicate' then
    insert into app.cv_profile(name,target,locale,template,config,created_by)
    values (coalesce(p_values->>'name',profile.name),profile.target,profile.locale,
      profile.template,profile.config,actor) returning id into target_id;
    insert into app.cv_section(cv_profile_id,section_key,position,visible,config)
    select target_id,section_key,position,visible,config from app.cv_section where cv_profile_id=p_id;
  elsif p_action='archive' and profile.status<>'archived' then
    update app.cv_profile set status='archived' where id=p_id returning id into target_id;
  elsif p_action='restore' and profile.status='archived' then
    update app.cv_profile set status='draft' where id=p_id returning id into target_id;
  else raise sqlstate '55000';
  end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values (actor,'cv.'||p_action,'cv_profile',target_id);
  return target_id;
end;
$$;
create function public.cv_change_profile(
  p_action text, p_id uuid, p_expected timestamptz, p_values jsonb
)
returns uuid language sql security invoker set search_path='' as $$
  select app.cv_change_profile(p_action,p_id,p_expected,p_values);
$$;
revoke all on function app.cv_change_profile(text,uuid,timestamptz,jsonb),
  public.cv_change_profile(text,uuid,timestamptz,jsonb) from public,anon;
grant execute on function app.cv_change_profile(text,uuid,timestamptz,jsonb),
  public.cv_change_profile(text,uuid,timestamptz,jsonb) to authenticated;

create function public.cv_profiles()
returns jsonb language sql stable security invoker set search_path='' as $$
  select case when app.is_owner() then coalesce(jsonb_agg(to_jsonb(profile) order by updated_at desc,id),'[]'::jsonb) end
  from (select id,name,target,locale,template,status,updated_at from app.cv_profile) profile;
$$;
revoke all on function public.cv_profiles() from public,anon;
grant execute on function public.cv_profiles() to authenticated;

-- Resolve current reviewed content inside the same transaction that pins the CV.
create function app.cv_approve(p_id uuid,p_expected timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  profile app.cv_profile%rowtype;
  selected jsonb;
  resolved jsonb;
  result uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists (select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  select * into profile from app.cv_profile where id=p_id for update;
  if not found then raise sqlstate 'P0002'; end if;
  if profile.updated_at is distinct from p_expected then raise sqlstate '40001'; end if;
  if profile.status<>'draft' then raise sqlstate '55000'; end if;
  selected := coalesce(profile.config->'recordIds','[]'::jsonb);
  if jsonb_typeof(selected)<>'array' or jsonb_array_length(selected)>100
    or length(btrim(coalesce(profile.config->>'summary',''))) not between 1 and 4000
    then raise sqlstate '22023'; end if;
  if exists (select 1 from jsonb_array_elements_text(selected) id group by id having count(*)>1)
    then raise sqlstate '22023'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',item.id,'kind',item.kind,'revision',translated.revision,'title',translated.title,
    'summary',translated.summary,'body',translated.body,'fields',version.snapshot#>'{editorial,fields}'
  ) order by requested.position),'[]'::jsonb) into resolved
  from jsonb_array_elements_text(selected) with ordinality requested(id,position)
  join app.content_item item on item.id=requested.id::uuid and item.status='published'
    and item.kind in ('education','experience','project','credential','achievement','research','publication','skill','volunteering','language')
  join app.content_publication publication on publication.content_item_id=item.id
  join app.content_version version on version.content_item_id=item.id and version.revision=publication.published_revision
  join app.content_translation translated on translated.content_item_id=item.id
    and translated.revision=publication.published_revision and translated.locale=profile.locale
    and translated.complete and translated.origin='owner_manual'
  join app.translation_review review on review.content_translation_id=translated.id
    and review.revision=translated.revision and review.decision='approved';
  if jsonb_array_length(resolved)<>jsonb_array_length(selected) then raise sqlstate '22023'; end if;

  insert into app.cv_version(cv_profile_id,revision,locale,template,snapshot,approved_by)
  select p_id,coalesce(max(revision),0)+1,profile.locale,profile.template,
    jsonb_build_object('name',profile.name,'target',profile.target,'config',profile.config,
      'records',resolved,'sections',(
        select coalesce(jsonb_agg(jsonb_build_object('key',section_key,'config',config,'visible',visible)
          order by position,section_key),'[]'::jsonb) from app.cv_section where cv_profile_id=p_id
      )),actor
  from app.cv_version where cv_profile_id=p_id returning id into result;

  update app.cv_profile set status='published' where id=p_id;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'cv.approve','cv_version',result);
  return result;
end;
$$;
create function public.cv_approve(p_id uuid,p_expected timestamptz)
returns uuid language sql security invoker set search_path='' as $$
  select app.cv_approve(p_id,p_expected);
$$;
create function public.cv_profile_detail(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'profile',to_jsonb(profile)-'created_by',
    'sections',coalesce((select jsonb_agg(to_jsonb(section) order by position,section_key)
      from app.cv_section section where cv_profile_id=p_id),'[]'::jsonb),
    'versions',coalesce((select jsonb_agg(to_jsonb(version)-'approved_by' order by revision desc)
      from app.cv_version version where cv_profile_id=p_id),'[]'::jsonb)
  ) from app.cv_profile profile where profile.id=p_id and app.is_owner();
$$;
revoke all on function app.cv_approve(uuid,timestamptz),public.cv_approve(uuid,timestamptz),
  public.cv_profile_detail(uuid) from public,anon;
grant execute on function app.cv_approve(uuid,timestamptz),public.cv_approve(uuid,timestamptz),
  public.cv_profile_detail(uuid) to authenticated;
