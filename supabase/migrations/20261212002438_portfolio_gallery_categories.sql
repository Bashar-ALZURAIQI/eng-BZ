alter table app.gallery_item add column category text
  check (category is null or category in ('projects','research','events','awards','community'));

create or replace view public.public_gallery
with (security_invoker = true)
as
select content.locale, content.item_id as id, content.slug, content.title,
  content.summary, gal.media_asset_id, gal.captured_at, gal.location,
  gal.sort_order, gal.category
from public.public_content content
join app.gallery_item gal on gal.content_item_id = content.item_id
where content.kind = 'gallery';
