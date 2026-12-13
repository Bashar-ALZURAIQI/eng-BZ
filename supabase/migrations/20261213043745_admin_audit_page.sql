create function public.admin_audit_page(
  p_query text default null,
  p_entity text default null,
  p_from date default null,
  p_through date default null,
  p_page integer default 1
)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with matches as materialized (
    select audit.id, audit.action, audit.entity_type, audit.entity_id, audit.created_at,
      account.display_name as actor
    from app.audit_event audit
    left join app.owner_account account on account.id = audit.actor_account_id
    where app.is_owner()
      and (nullif(p_entity, '') is null or audit.entity_type = p_entity)
      and (p_from is null or audit.created_at >= (p_from::timestamp at time zone 'UTC'))
      and (p_through is null or audit.created_at < ((p_through::timestamp + interval '1 day') at time zone 'UTC'))
      and (nullif(btrim(p_query), '') is null
        or strpos(lower(concat_ws(' ', audit.action, audit.entity_type, audit.entity_id, account.display_name)),
                  lower(left(btrim(p_query), 120))) > 0)
  ), bounds as (
    select count(*) as total,
      least(greatest(coalesce(p_page, 1), 1), greatest((count(*) + 19) / 20, 1)) as page
    from matches
  ), events as (
    select * from matches order by created_at desc, id desc
    limit 20 offset (select (page - 1) * 20 from bounds)
  )
  select case when app.is_owner() then jsonb_build_object(
    'total', bounds.total, 'page', bounds.page,
    'events', (select coalesce(jsonb_agg(to_jsonb(events) order by created_at desc, id desc), '[]'::jsonb) from events),
    'entities', (select coalesce(jsonb_agg(entity_type order by entity_type), '[]'::jsonb)
      from (select distinct entity_type from app.audit_event where app.is_owner()) entities)
  ) else null end from bounds;
$$;

revoke all on function public.admin_audit_page(text, text, date, date, integer) from public, anon;
grant execute on function public.admin_audit_page(text, text, date, date, integer) to authenticated;
