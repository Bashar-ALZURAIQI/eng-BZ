create or replace function app.business_card_change(p_action text,p_id uuid,p_expected uuid,p_profile uuid,p_config jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  current_id uuid;
  pinned integer;
  saved uuid;
  locale text;
begin
  if actor is null then raise sqlstate '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('eng-bz digital card',0));
  if app.current_account_id() is distinct from actor then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb)
    then raise sqlstate '55000'; end if;
  select id into current_id from app.business_card_revision where live;
  if current_id is distinct from p_expected then raise sqlstate '40001'; end if;
  if p_action='save' then
    if jsonb_typeof(p_config) is distinct from 'object' or octet_length(p_config::text)>18000
      or p_config - array['variant','order','translations','email','phone','portrait','links','portfolio'] <> '{}'::jsonb
      or coalesce(p_config->>'variant','') not in ('editorial','compact','profile','centered','technical','signature')
      or jsonb_typeof(p_config->'order') is distinct from 'array'
      or jsonb_typeof(p_config->'translations') is distinct from 'object'
      or (p_config->'translations') - array['en','ar','tr'] <> '{}'::jsonb
      or jsonb_typeof(p_config->'portrait') is distinct from 'boolean'
      or jsonb_typeof(p_config->'email') is distinct from 'boolean'
      or jsonb_typeof(p_config->'links') is distinct from 'boolean'
      or jsonb_typeof(p_config->'portfolio') is distinct from 'boolean'
      or (p_config->>'phone' is not null and p_config->>'phone' !~ '^\+[1-9][0-9]{6,14}$')
      then raise sqlstate '22023'; end if;
    if jsonb_array_length(p_config->'order')>7 or exists (
      select 1 from jsonb_array_elements_text(p_config->'order') item
      where item not in ('title','organization','bio','email','phone','links','portfolio')
    ) then raise sqlstate '22023'; end if;
    foreach locale in array array['en','ar','tr'] loop
      if jsonb_typeof(p_config->'translations'->locale) is distinct from 'object'
        or (p_config->'translations'->locale) - array['title','organization','bio'] <> '{}'::jsonb
        or length(coalesce(p_config->'translations'->locale->>'title',''))>180
        or length(coalesce(p_config->'translations'->locale->>'organization',''))>180
        or length(coalesce(p_config->'translations'->locale->>'bio',''))>800
      then raise sqlstate '22023'; end if;
    end loop;
    select revision into pinned from public.public_content
      where item_id=p_profile and kind='profile' group by revision having count(*)=3;
    if pinned is null then raise sqlstate '22023'; end if;
    insert into app.business_card_revision(config,profile_id,profile_revision,created_by)
      values(p_config,p_profile,pinned,actor) returning id into saved;
  elsif p_action='publish' then
    if not exists (
      select 1 from app.business_card_revision card
      join public.public_content profile on profile.item_id=card.profile_id and profile.revision=card.profile_revision
      where card.id=p_id group by card.id having count(*)=3
    ) then raise sqlstate '22023'; end if;
    update app.business_card_revision set live=false where live;
    update app.business_card_revision set live=true where id=p_id;
    saved := p_id;
  elsif p_action='withdraw' then
    update app.business_card_revision set live=false where live;
    saved := current_id;
  else raise sqlstate '22023';
  end if;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id)
    values(actor,'card.'||p_action,'business_card_revision',saved);
  return saved;
end;
$$;
