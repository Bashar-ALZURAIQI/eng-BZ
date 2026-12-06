-- RLS policies, least-privilege grants and security-invoker public views
-- for organizations, articles, site settings, SEO Studio, and Portrait Studio.

do $$
declare
  table_name text;
  new_tables text[] := array[
    'organization',
    'article',
    'site_setting',
    'seo_revision',
    'seo_publication',
    'seo_page_override',
    'seo_redirect',
    'portrait_revision'
  ];
begin
  foreach table_name in array new_tables loop
    execute format('alter table app.%I enable row level security', table_name);
    execute format(
      'revoke all on table app.%I from anon, authenticated',
      table_name
    );
    execute format(
      'grant select, insert, update, delete on table app.%I to authenticated',
      table_name
    );
    execute format(
      'grant select on table app.%I to anon',
      table_name
    );
    execute format(
      'create policy %I on app.%I for select to authenticated using (app.is_owner())',
      table_name || '_owner_select',
      table_name
    );
    execute format(
      'create policy %I on app.%I for insert to authenticated with check (app.is_owner())',
      table_name || '_owner_insert',
      table_name
    );
    execute format(
      'create policy %I on app.%I for update to authenticated using (app.is_owner()) with check (app.is_owner())',
      table_name || '_owner_update',
      table_name
    );
    execute format(
      'create policy %I on app.%I for delete to authenticated using (app.is_owner())',
      table_name || '_owner_delete',
      table_name
    );
  end loop;
end
$$;

create policy organization_public_select
on app.organization for select to anon, authenticated
using (approved and app.is_public_visibility(visibility));

create policy article_public_select
on app.article for select to anon, authenticated
using (
  exists (
    select 1 from app.content_item item
    where item.id = article.content_item_id
      and item.status = 'published'
      and app.is_public_visibility(item.visibility)
  )
);

create policy site_setting_public_select
on app.site_setting for select to anon, authenticated
using (is_public = true);

create policy seo_publication_public_select
on app.seo_publication for select to anon, authenticated
using (true);

create policy seo_revision_public_select
on app.seo_revision for select to anon, authenticated
using (
  status = 'published'
  and exists (
    select 1 from app.seo_publication publication
    where publication.revision_id = seo_revision.id
  )
);

create policy seo_page_override_public_select
on app.seo_page_override for select to anon, authenticated
using (
  exists (
    select 1 from app.seo_publication publication
    where publication.revision_id = seo_page_override.revision_id
  )
);

create policy seo_redirect_public_select
on app.seo_redirect for select to anon, authenticated
using (
  active
  and (
    content_item_id is null
    or exists (
      select 1 from app.content_item item
      where item.id = seo_redirect.content_item_id
        and item.status = 'published'
        and app.is_public_visibility(item.visibility)
    )
  )
);

create policy portrait_revision_public_select
on app.portrait_revision for select to anon, authenticated
using (
  status = 'published'
  and withdrawn_at is null
  and derivative_media_asset_id is not null
  and exists (
    select 1 from app.media_asset asset
    where asset.id = portrait_revision.derivative_media_asset_id
      and asset.status = 'approved'
      and app.is_public_visibility(asset.visibility)
  )
);

-- Extended security-invoker public projections -----------------------------

create view public.public_organizations
with (security_invoker = true)
as
select
  org.id,
  org.slug,
  org.name,
  org.kind,
  org.url,
  org.location,
  org.verification
from app.organization org
where org.approved
  and app.is_public_visibility(org.visibility);

create view public.public_articles
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  article.topic,
  article.reading_minutes,
  article.published_at,
  article.canonical_url,
  article.verification,
  article.sort_order
from public.public_content content
join app.article article on article.content_item_id = content.item_id
where content.kind = 'article';

create view public.public_publications
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  pub.kind,
  pub.doi,
  pub.url,
  pub.venue,
  pub.published_at,
  pub.verification,
  pub.sort_order
from public.public_content content
join app.publication pub on pub.content_item_id = content.item_id
where content.kind = 'publication';

create view public.public_experience
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  exp.organization,
  exp.employment_type,
  exp.location,
  exp.start_date,
  exp.end_date,
  exp.ongoing,
  exp.verification,
  exp.sort_order
from public.public_content content
join app.experience exp on exp.content_item_id = content.item_id
where content.kind = 'experience';

create view public.public_leadership
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  lead.organization,
  lead.location,
  lead.start_date,
  lead.end_date,
  lead.ongoing,
  lead.verification,
  lead.sort_order
from public.public_content content
join app.leadership_role lead on lead.content_item_id = content.item_id
where content.kind = 'leadership';

create view public.public_volunteering
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  vol.organization,
  vol.location,
  vol.start_date,
  vol.end_date,
  vol.ongoing,
  vol.verification,
  vol.sort_order
from public.public_content content
join app.volunteering_role vol on vol.content_item_id = content.item_id
where content.kind = 'volunteering';

create view public.public_achievements
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  ach.issuer,
  ach.awarded_at,
  ach.verification,
  ach.sort_order
from public.public_content content
join app.achievement ach on ach.content_item_id = content.item_id
where content.kind = 'achievement';

create view public.public_conferences
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  conf.name as conference_name,
  conf.role,
  conf.location,
  conf.started_at,
  conf.ended_at,
  conf.url,
  conf.verification,
  conf.sort_order
from public.public_content content
join app.conference conf on conf.content_item_id = content.item_id
where content.kind = 'conference';

create view public.public_gallery
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  gal.media_asset_id,
  gal.captured_at,
  gal.location,
  gal.sort_order
from public.public_content content
join app.gallery_item gal on gal.content_item_id = content.item_id
where content.kind = 'gallery';

create view public.public_site_settings
with (security_invoker = true)
as
select
  setting.key,
  setting.value
from app.site_setting setting
where setting.is_public = true;

create view public.public_seo
with (security_invoker = true)
as
select
  revision.id as revision_id,
  revision.schema_version,
  revision.config,
  publication.published_at
from app.seo_publication publication
join app.seo_revision revision
  on revision.id = publication.revision_id
where revision.status = 'published';

create view public.public_seo_overrides
with (security_invoker = true)
as
select
  override.revision_id,
  override.route_key,
  override.locale,
  override.title,
  override.description,
  override.indexable,
  override.sitemap_eligible,
  override.social_media_id
from app.seo_page_override override
join app.seo_publication publication
  on publication.revision_id = override.revision_id;

create view public.public_seo_redirects
with (security_invoker = true)
as
select
  redirect.source_path,
  redirect.target_path,
  redirect.status_code
from app.seo_redirect redirect
where redirect.active
  and (
    redirect.content_item_id is null
    or exists (
      select 1 from app.content_item item
      where item.id = redirect.content_item_id
        and item.status = 'published'
        and app.is_public_visibility(item.visibility)
    )
  );

create view public.public_sitemap_entries
with (security_invoker = true)
as
select
  item.id as item_id,
  item.kind,
  item.slug,
  publication.published_at
from app.content_item item
join app.content_publication publication
  on publication.content_item_id = item.id
where item.status = 'published'
  and app.is_public_visibility(item.visibility)
  and (
    select count(distinct translation.locale)
    from app.content_translation translation
    where translation.content_item_id = item.id
      and translation.revision = publication.published_revision
      and translation.complete
      and translation.origin = 'owner_manual'
      and app.has_approved_review(translation.id, translation.revision)
  ) = 3;

create view public.public_portrait
with (security_invoker = true)
as
select
  portrait.id,
  portrait.revision,
  portrait.derivative_media_asset_id as media_asset_id,
  portrait.crop,
  portrait.desktop_placement,
  portrait.mobile_placement,
  portrait.background_treatment,
  portrait.background_removed,
  portrait.effects,
  portrait.alt_text,
  portrait.page_visibility,
  portrait.published_at
from app.portrait_revision portrait
join app.media_asset asset
  on asset.id = portrait.derivative_media_asset_id
where portrait.status = 'published'
  and portrait.withdrawn_at is null
  and asset.status = 'approved'
  and app.is_public_visibility(asset.visibility);

grant select on
  public.public_organizations,
  public.public_articles,
  public.public_publications,
  public.public_experience,
  public.public_leadership,
  public.public_volunteering,
  public.public_achievements,
  public.public_conferences,
  public.public_gallery,
  public.public_site_settings,
  public.public_seo,
  public.public_seo_overrides,
  public.public_seo_redirects,
  public.public_sitemap_entries,
  public.public_portrait
to anon, authenticated;
