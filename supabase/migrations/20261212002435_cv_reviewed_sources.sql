create function app.cv_source_rows(p_locale app.locale)
returns table(id uuid,kind text,slug text,revision integer,title text,summary text,body jsonb,fields jsonb,sort_order integer)
language sql stable security invoker set search_path='' as $$
  select item.id,item.kind::text,item.slug,working.revision,
    case when review.decision='approved' then translated.title end,
    case when review.decision='approved' then translated.summary end,
    case when review.decision='approved' then translated.body end,
    coalesce(version.snapshot#>'{editorial,fields}',draft.metadata->'fields'),item.sort_order
  from app.content_item item
  left join app.content_publication publication on publication.content_item_id=item.id
  left join app.content_version version on version.content_item_id=item.id and version.revision=publication.published_revision
  left join app.editorial_draft draft on draft.content_item_id=item.id
  cross join lateral (
    select coalesce(version.revision, (
      select max(revision) from app.content_translation where content_item_id=item.id
    )) as revision
  ) working
  left join app.content_translation translated on translated.content_item_id=item.id
    and translated.revision=working.revision and translated.locale=p_locale
    and translated.complete and translated.origin='owner_manual'
  left join app.translation_review review on review.content_translation_id=translated.id and review.revision=working.revision
  where app.is_owner() and (
    (item.status='published' and version.id is not null)
    or (item.status='draft' and item.visibility='private' and draft.metadata->>'visibility'='private'
      and publication.published_revision is null)
  )
    and item.kind in ('education','experience','project','credential','achievement','research','publication','skill','volunteering','language')
    and exists (
      select 1 from app.content_translation canonical
      join app.translation_review decision on decision.content_translation_id=canonical.id
        and decision.revision=canonical.revision and decision.decision='approved'
      where canonical.content_item_id=item.id and canonical.revision=working.revision
        and canonical.complete and canonical.origin='owner_manual'
    );
$$;

create function app.cv_professional_sources()
returns table(id uuid,label text,url text)
language sql stable security invoker set search_path='' as $$
  select link.id,link.label,link.url
  from app.professional_link link join app.content_item profile on profile.id=link.profile_item_id
  where app.is_owner() and profile.status='published' and link.approved
  order by link.sort_order,link.id;
$$;
revoke all on function app.cv_source_rows(app.locale),app.cv_professional_sources() from public,anon;
grant execute on function app.cv_source_rows(app.locale),app.cv_professional_sources() to authenticated;

create function public.cv_content_choices(p_locale app.locale)
returns jsonb language sql stable security invoker set search_path='' as $$
  select case when app.is_owner() then jsonb_build_object(
    'records',coalesce((select jsonb_agg(to_jsonb(choice) order by choice.sort_order,choice.id)
      from (select id,kind,slug,title,summary,sort_order from app.cv_source_rows(p_locale) order by sort_order,id limit 100) choice),'[]'::jsonb),
    'links',coalesce((select jsonb_agg(to_jsonb(link))
      from (select id,label,url from app.cv_professional_sources() limit 50) link),'[]'::jsonb)
  ) end;
$$;
revoke all on function public.cv_content_choices(app.locale) from public,anon;
grant execute on function public.cv_content_choices(app.locale) to authenticated;

create function app.cv_resolve_records(p_locale app.locale,p_records jsonb,p_manual jsonb)
returns jsonb language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',source.id,'kind',source.kind,'revision',source.revision,
    'title',coalesce(source.title,local.value->>'title'),
    'summary',case when source.title is not null then source.summary else local.value->>'summary' end,
    'body',source.body,'fields',source.fields,'cvManual',source.title is null
  ) order by requested.position),'[]'::jsonb)
  from jsonb_array_elements_text(p_records) with ordinality requested(id,position)
  join app.cv_source_rows(p_locale) source on source.id=requested.id::uuid
  left join lateral (select p_manual->source.id::text as value) local on true
  where source.title is not null or (
    local.value->>'locale'=p_locale::text and local.value->'reviewed'='true'::jsonb
    and length(btrim(local.value->>'title')) between 1 and 200
    and length(btrim(local.value->>'summary')) between 1 and 2000
  );
$$;
revoke all on function app.cv_resolve_records(app.locale,jsonb,jsonb) from public,anon,authenticated;

create or replace function app.cv_approve(p_id uuid,p_expected timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := app.current_account_id();
  profile app.cv_profile%rowtype;
  selected jsonb;
  resolved jsonb;
  result uuid;
  links jsonb;
  canonical_links jsonb;
  snapshot_config jsonb;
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

  resolved := app.cv_resolve_records(profile.locale,selected,profile.config->'manualRecords');
  links := coalesce(profile.config->'professionalLinkIds','[]'::jsonb);
  if jsonb_typeof(links)<>'array' or jsonb_array_length(links)>12 then raise sqlstate '22023'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('label',source.label,'url',source.url)
    order by requested.position),'[]'::jsonb) into canonical_links
  from jsonb_array_elements_text(links) with ordinality requested(id,position)
  join app.cv_professional_sources() source on source.id=requested.id::uuid;
  if jsonb_array_length(canonical_links)<>jsonb_array_length(links) then raise sqlstate '22023'; end if;
  snapshot_config := profile.config || jsonb_build_object('resolvedLinks',canonical_links);
  if jsonb_array_length(resolved)<>jsonb_array_length(selected) then raise sqlstate '22023'; end if;

  insert into app.cv_version(cv_profile_id,revision,locale,template,snapshot,approved_by)
  select p_id,coalesce(max(revision),0)+1,profile.locale,profile.template,
    jsonb_build_object('name',profile.name,'target',profile.target,'config',snapshot_config,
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
