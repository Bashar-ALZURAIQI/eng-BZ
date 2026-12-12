alter table app.timeline_entry add column public_city text
  check (public_city is null or (
    length(public_city) between 1 and 80
    and public_city=btrim(public_city)
    and public_city ~ '^[[:alpha:]][[:alpha:] .’''-]*$'
  ));

create or replace view public.public_journey
with (security_invoker = true) as
select content.locale, content.item_id as id, content.slug, content.title,
  content.summary, content.body, timeline.category, timeline.organization,
  timeline.public_city as location, timeline.start_year, timeline.end_year,
  timeline.ongoing, timeline.verification, timeline.sort_order
from public.public_content content
join app.timeline_entry timeline on timeline.content_item_id = content.item_id
where content.kind = 'journey';

create or replace view public.public_gallery
with (security_invoker = true) as
select content.locale, content.item_id as id, content.slug, content.title,
  content.summary,
  case when exists (
    select 1 from public.public_content_attachments attachment
    where attachment.content_item_id = content.item_id
      and attachment.media_asset_id = gal.media_asset_id
      and attachment.mime_type = 'image/webp'
  ) then gal.media_asset_id end as media_asset_id,
  gal.captured_at, null::text as location, gal.sort_order, gal.category
from public.public_content content
join app.gallery_item gal on gal.content_item_id = content.item_id
where content.kind = 'gallery';
