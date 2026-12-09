create function public.admin_overview()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with items as materialized (
    select id, kind, status from app.content_item where app.is_owner()
  ), latest as (
    select translation.content_item_id, max(translation.revision) as revision
    from app.content_translation translation join items on items.id = translation.content_item_id
    group by translation.content_item_id
  ), readiness as (
    select items.id,
      count(*) filter (where translation.complete) as complete,
      count(*) filter (where translation.complete and review.decision = 'approved') as approved
    from items left join latest on latest.content_item_id = items.id
    left join app.content_translation translation on translation.content_item_id = items.id and translation.revision = latest.revision
    left join app.translation_review review on review.content_translation_id = translation.id and review.revision = latest.revision
    where items.status <> 'archived'
    group by items.id
  )
  select case when app.is_owner() then jsonb_build_object(
    'total', (select count(*) from items),
    'published', (select count(*) from items where status = 'published'),
    'drafts', (select count(*) from items where status = 'draft'),
    'translations', (select count(*) from readiness where complete < 3),
    'pendingReview', (select count(*) from readiness where complete = 3 and approved < 3),
    'ready', (select count(*) from readiness where approved = 3),
    'projects', (select count(*) from items where kind = 'project' and status <> 'archived'),
    'credentials', (select count(*) from items where kind = 'credential' and status <> 'archived'),
    'research', (select count(*) from items where kind = 'research' and status <> 'archived')
  ) else null end;
$$;

create function public.admin_recent_activity()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select case when app.is_owner() then coalesce(jsonb_agg(to_jsonb(event) order by event.created_at desc, event.id desc), '[]'::jsonb) else null end
  from (
    select audit.id, audit.action, audit.entity_type, audit.entity_id, audit.created_at,
      account.display_name as actor
    from app.audit_event audit
    left join app.owner_account account on account.id = audit.actor_account_id
    where app.is_owner()
    order by audit.created_at desc, audit.id desc limit 40
  ) event;
$$;

revoke all on function public.admin_overview(), public.admin_recent_activity() from public, anon;
grant execute on function public.admin_overview(), public.admin_recent_activity() to authenticated;
