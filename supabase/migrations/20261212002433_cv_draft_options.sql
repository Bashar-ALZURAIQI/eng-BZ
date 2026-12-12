alter table app.cv_profile add column portrait_asset_id uuid references app.media_asset(id);
alter table app.cv_version add column portrait_asset_id uuid references app.media_asset(id);
create index cv_profile_portrait_idx on app.cv_profile(portrait_asset_id) where portrait_asset_id is not null;
create index cv_version_portrait_idx on app.cv_version(portrait_asset_id) where portrait_asset_id is not null;
create trigger vault_guard_cv_profile_portrait before insert or update of portrait_asset_id on app.cv_profile
for each row execute function app.vault_guard_new_dependency('portrait_asset_id');
create trigger vault_guard_cv_version_portrait before insert or update of portrait_asset_id on app.cv_version
for each row execute function app.vault_guard_new_dependency('portrait_asset_id');

create function app.cv_pin_portrait()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  photo uuid;
begin
  if tg_table_name='cv_profile' then
    photo := nullif(new.config->>'portrait','')::uuid;
  else
    photo := nullif(new.snapshot#>>'{config,portrait}','')::uuid;
  end if;
  if photo is not null then
    perform 1 from app.media_asset where id=photo for share;
    if not app.vault_portrait_eligible(photo) then raise sqlstate '22023'; end if;
  end if;
  new.portrait_asset_id := photo;
  return new;
end;
$$;
revoke all on function app.cv_pin_portrait() from public,anon,authenticated;
create trigger cv_pin_draft_portrait before insert or update of config on app.cv_profile
for each row execute function app.cv_pin_portrait();
create trigger cv_pin_approved_portrait before insert on app.cv_version
for each row execute function app.cv_pin_portrait();

create function app.cv_apply_sections()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  sections jsonb := new.config->'sectionLayout';
begin
  if sections is null then return new; end if;
  if jsonb_typeof(sections) <> 'array' or jsonb_array_length(sections) > 10 then raise sqlstate '22023'; end if;
  if exists (select 1 from jsonb_array_elements(sections) entry where
    coalesce(entry->>'key','') not in ('education','experience','project','credential','achievement',
      'research','publication','skill','volunteering','language')
    or jsonb_typeof(entry->'visible') is distinct from 'boolean'
  ) then raise sqlstate '22023'; end if;
  delete from app.cv_section where cv_profile_id=new.id;
  insert into app.cv_section(cv_profile_id,section_key,visible,position)
  select new.id, entry->>'key',(entry->>'visible')::boolean, ordinal-1
  from jsonb_array_elements(sections) with ordinality entries(entry,ordinal);
  return new;
end;
$$;
revoke all on function app.cv_apply_sections() from public,anon,authenticated;
create trigger cv_apply_sections after insert or update of config on app.cv_profile
for each row execute function app.cv_apply_sections();

create function public.cv_portrait(p_asset uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('bucket',asset.bucket,'path',asset.object_path,'size',asset.byte_size,'sha256',asset.checksum_sha256)
  from app.media_asset asset
  where app.is_owner() and app.vault_portrait_eligible(asset.id) and asset.id=p_asset;
$$;
revoke all on function public.cv_portrait(uuid) from public,anon;
grant execute on function public.cv_portrait(uuid) to authenticated;

create or replace function app.cv_change_profile(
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
    select target_id,section_key,position,visible,config from app.cv_section where cv_profile_id=p_id
    on conflict(cv_profile_id,section_key) do nothing;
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

