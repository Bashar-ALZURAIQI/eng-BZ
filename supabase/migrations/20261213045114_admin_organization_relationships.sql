create function public.admin_organization_relationships(p_id uuid, p_locale app.locale)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with matching as (
    select education.content_item_id from app.education where organization_id = p_id
    union select experience.content_item_id from app.experience where organization_id = p_id
    union select leadership_role.content_item_id from app.leadership_role where organization_id = p_id
    union select volunteering_role.content_item_id from app.volunteering_role where organization_id = p_id
    union select conference.content_item_id from app.conference where organization_id = p_id
    union select timeline_entry.content_item_id from app.timeline_entry where organization_id = p_id
  ), involved as (
    select content_item_id from matching
    union select draft.content_item_id from app.editorial_draft draft
      where draft.metadata #>> '{fields,organization_id}' = p_id::text
  ), visible as materialized (
    select item.id, item.kind, item.status, item.slug, item.updated_at, translation.title,
      matching.content_item_id is not null as canonical,
      case when draft.content_item_id is not null
        then coalesce(draft.metadata #>> '{fields,organization_id}' = p_id::text, false)
      end as draft
    from involved
    join app.content_item item on item.id = involved.content_item_id
    left join matching on matching.content_item_id = item.id
    left join app.editorial_draft draft on draft.content_item_id = item.id
    left join lateral (
      select localized.title from app.content_translation localized
      where localized.content_item_id = item.id and localized.locale = p_locale
      order by localized.revision desc limit 1
    ) translation on true
    where app.is_owner()
  ), page as (
    select id, kind, status, slug, title, canonical, draft, updated_at
    from visible order by kind, updated_at desc, id limit 100
  )
  select case when app.is_owner() and exists(select 1 from app.organization where id = p_id)
    then jsonb_build_object(
      'total', (select count(*) from visible),
      'records', coalesce((select jsonb_agg(to_jsonb(page) - 'updated_at' order by kind, updated_at desc, id) from page), '[]'::jsonb)
    )
  end;
$$;

revoke all on function public.admin_organization_relationships(uuid, app.locale) from public, anon;
grant execute on function public.admin_organization_relationships(uuid, app.locale) to authenticated;
