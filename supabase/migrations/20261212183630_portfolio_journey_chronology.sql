create or replace view public.public_journey
with (security_invoker = true) as
with dated as (
  select content_item_id, 'education'::text category, institution organization,
    start_date, end_date, ongoing, verification, sort_order from app.education
  union all select content_item_id, 'experience', organization,
    start_date, end_date, ongoing, verification, sort_order from app.experience
  union all select content_item_id, 'leadership', organization,
    start_date, end_date, ongoing, verification, sort_order from app.leadership_role
  union all select content_item_id, 'volunteering', organization,
    start_date, end_date, ongoing, verification, sort_order from app.volunteering_role
  union all select content_item_id, 'conference', name,
    started_at, ended_at, false, verification, sort_order from app.conference
  union all select content_item_id, 'achievement', issuer,
    awarded_at, awarded_at, false, verification, sort_order from app.achievement
  union all select content_item_id, category, issuer,
    issued_at, issued_at, false, verification, sort_order from app.credential
  union all select content_item_id, 'research', venue,
    started_at, completed_at, maturity='ongoing', verification, sort_order from app.research
  union all select content_item_id, 'publication', venue,
    published_at, published_at, false, verification, sort_order from app.publication
)
select content.locale, content.item_id as id, content.slug, content.title,
  content.summary, content.body, timeline.category, timeline.organization,
  timeline.public_city as location, timeline.start_year, timeline.end_year,
  timeline.ongoing, timeline.verification, timeline.sort_order,
  null::date as start_date, null::date as end_date, content.kind::text as source_kind
from public.public_content content
join app.timeline_entry timeline on timeline.content_item_id=content.item_id
where content.kind='journey'
union all
select content.locale, content.item_id, content.slug, content.title,
  content.summary, content.body, dated.category, dated.organization, null::text,
  extract(year from dated.start_date)::integer, extract(year from dated.end_date)::integer,
  dated.ongoing, dated.verification, dated.sort_order, dated.start_date, dated.end_date, content.kind::text
from public.public_content content
join dated on dated.content_item_id=content.item_id
union all
select content.locale, content.item_id, content.slug, content.title,
  content.summary, content.body, 'technical', null::text, null::text,
  project.started_year, project.ended_year, project.maturity='in_progress', project.verification,
  project.sort_order, null::date, null::date, content.kind::text
from public.public_content content
join app.project project on project.content_item_id=content.item_id
where content.kind='project';
