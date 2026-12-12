create table app.business_card_revision (
  id uuid primary key default gen_random_uuid(),
  config jsonb not null check (jsonb_typeof(config)='object' and octet_length(config::text)<=18000),
  profile_id uuid not null references app.content_item(id),
  profile_revision integer not null,
  created_by uuid not null references app.owner_account(id),
  created_at timestamptz not null default now(),
  live boolean not null default false,
  foreign key(profile_id,profile_revision) references app.content_version(content_item_id,revision)
);
create unique index business_card_one_live_idx on app.business_card_revision(live) where live;
create index business_card_profile_idx on app.business_card_revision(profile_id,profile_revision);
create index business_card_author_idx on app.business_card_revision(created_by);
alter table app.business_card_revision enable row level security;
revoke all on app.business_card_revision from public,anon,authenticated;
create policy business_card_rpc_only on app.business_card_revision
  as restrictive for all to anon,authenticated using(false) with check(false);

create function app.business_card_state()
returns jsonb language sql stable security definer set search_path='' as $$
  select case when app.is_owner() then jsonb_build_object(
    'live',(select id from app.business_card_revision where live),
    'revisions',coalesce((select jsonb_agg(to_jsonb(recent) order by recent.created_at desc) from (
      select id,profile_id,config,created_at from app.business_card_revision order by created_at desc limit 20
    ) recent),'[]'::jsonb)
  ) end;
$$;

create function app.business_card_change(p_action text,p_id uuid,p_expected uuid,p_profile uuid,p_config jsonb)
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
      or coalesce(p_config->>'variant','') not in ('editorial','compact')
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

create function app.business_card_read(p_locale app.locale,p_preview uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'id',card.id,'name',profile.name,'order',card.config->'order','variant',card.config->'variant',
    'portrait',card.config->'portrait','portfolio',card.config->'portfolio'='true'::jsonb and card.config->'order' ? 'portfolio',
    'fields',coalesce((
      select jsonb_object_agg(key,value) from jsonb_each(card.config->'translations'->p_locale::text)
      where card.config->'order' ? key
    ),'{}'::jsonb),
    'email',case when card.config->'email'='true'::jsonb and card.config->'order' ? 'email' then profile.email end,
    'phone',case when card.config->'order' ? 'phone' then card.config->>'phone' end,
    'links',case when card.config->'links'='true'::jsonb and card.config->'order' ? 'links' then profile.links else '[]'::jsonb end
  )
  from app.business_card_revision card
  join public.public_content source on source.item_id=card.profile_id and source.revision=card.profile_revision
    and source.locale=p_locale
  join public.public_profile profile on profile.id=source.item_id and profile.locale=source.locale
  where (p_preview is null and card.live) or (p_preview=card.id and app.is_owner());
$$;

create function public.business_card_state()
returns jsonb language sql stable security invoker set search_path='' as $$ select app.business_card_state(); $$;
create function public.business_card_change(p_action text,p_id uuid default null,p_expected uuid default null,p_profile uuid default null,p_config jsonb default null)
returns uuid language sql security invoker set search_path='' as $$ select app.business_card_change(p_action,p_id,p_expected,p_profile,p_config); $$;
create function public.business_card_read(p_locale app.locale,p_preview uuid default null)
returns jsonb language sql stable security invoker set search_path='' as $$ select app.business_card_read(p_locale,p_preview); $$;
revoke all on function app.business_card_state(),public.business_card_state(),
  app.business_card_change(text,uuid,uuid,uuid,jsonb),public.business_card_change(text,uuid,uuid,uuid,jsonb),
  app.business_card_read(app.locale,uuid),public.business_card_read(app.locale,uuid)
  from public,anon,authenticated;
grant execute on function app.business_card_state(),public.business_card_state(),
  app.business_card_change(text,uuid,uuid,uuid,jsonb),public.business_card_change(text,uuid,uuid,uuid,jsonb)
  to authenticated;
grant execute on function app.business_card_read(app.locale,uuid),public.business_card_read(app.locale,uuid) to anon,authenticated;

create or replace function app.is_live_portrait_derivative(p_asset_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from app.portrait_revision portrait
    join app.media_asset rendition on rendition.id=portrait.derivative_media_asset_id
    where portrait.derivative_media_asset_id=p_asset_id and portrait.status='published'
      and portrait.withdrawn_at is null
      and (rendition.derivative_preset is distinct from 'webp-1600-v1'
        or app.vault_portrait_matches_storage(rendition.id))
      and (
        portrait.page_visibility->'card' is distinct from 'true'::jsonb
        or exists (select 1 from jsonb_each(portrait.page_visibility) page
          where page.key in ('home','about','professional','academic') and page.value='true'::jsonb)
        or exists (
          select 1 from app.business_card_revision card
          join app.content_publication publication on publication.content_item_id=card.profile_id
            and publication.published_revision=card.profile_revision
          join app.content_item profile on profile.id=card.profile_id
          where card.live and card.config->'portrait'='true'::jsonb
            and profile.status='published' and app.is_public_visibility(profile.visibility)
        )
      )
  );
$$;
