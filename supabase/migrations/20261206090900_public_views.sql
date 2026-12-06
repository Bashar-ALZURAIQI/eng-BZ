-- Explicit public projections. Every view is security_invoker, so the caller
-- must satisfy the grants and RLS policies on the source tables.

create view public.public_content
with (security_invoker = true)
as
select
  item.id as item_id,
  item.kind,
  item.slug,
  item.featured,
  item.sort_order,
  publication.published_revision as revision,
  publication.published_at,
  translation.locale,
  translation.title,
  translation.summary,
  translation.body
from app.content_item item
join app.content_publication publication
  on publication.content_item_id = item.id
join app.content_translation translation
  on translation.content_item_id = item.id
  and translation.revision = publication.published_revision
  and translation.complete
  and translation.origin = 'owner_manual'
where item.status = 'published'
  and app.is_public_visibility(item.visibility);

create view public.public_profile
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.title as name,
  content.summary as headline,
  content.body,
  profile.email,
  profile.portrait_media_id,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'label', link.label,
          'url', link.url,
          'kind', link.kind,
          'sortOrder', link.sort_order
        )
        order by link.sort_order, link.label
      )
      from app.professional_link link
      where link.profile_item_id = profile.content_item_id
        and link.approved
        and app.is_public_visibility(link.visibility)
    ),
    '[]'::jsonb
  ) as links
from public.public_content content
join app.profile profile on profile.content_item_id = content.item_id
where content.kind = 'profile';

create view public.public_education
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  education.institution,
  education.location,
  education.start_date,
  education.end_date,
  education.ongoing,
  education.verification,
  education.sort_order
from public.public_content content
join app.education education on education.content_item_id = content.item_id
where content.kind = 'education';

create view public.public_projects
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  content.featured,
  project.category,
  project.maturity,
  project.repository_url,
  project.live_url,
  project.started_year,
  project.ended_year,
  project.verification,
  project.sort_order,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'slug', technology.slug,
          'name', technology.name,
          'category', technology.category
        )
        order by technology.name
      )
      from app.project_technology link
      join app.technology technology on technology.id = link.technology_id
      where link.project_id = project.content_item_id
    ),
    '[]'::jsonb
  ) as technologies,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'label', metric.label,
          'value', metric.value,
          'unit', metric.unit,
          'verified', metric.verified,
          'sourceUrl', metric.source_url
        )
        order by metric.sort_order, metric.label
      )
      from app.project_metric metric
      where metric.project_id = project.content_item_id
    ),
    '[]'::jsonb
  ) as metrics
from public.public_content content
join app.project project on project.content_item_id = content.item_id
where content.kind = 'project';

create view public.public_skills
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  skill.category,
  skill.level,
  skill.sort_order
from public.public_content content
join app.skill skill on skill.content_item_id = content.item_id
where content.kind = 'skill';

create view public.public_languages
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  language.code,
  language.level,
  language.verification,
  language.sort_order
from public.public_content content
join app.language language on language.content_item_id = content.item_id
where content.kind = 'language';

create view public.public_research
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  research.maturity,
  research.started_at,
  research.completed_at,
  research.venue,
  research.collaboration,
  research.verification,
  research.sort_order
from public.public_content content
join app.research research on research.content_item_id = content.item_id
where content.kind = 'research';

create view public.public_credentials
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  credential.category,
  credential.issuer,
  credential.issued_at,
  credential.expires_at,
  credential.credential_id,
  credential.verification_url,
  credential.verification,
  credential.sort_order
from public.public_content content
join app.credential credential
  on credential.content_item_id = content.item_id
where content.kind = 'credential';

create view public.public_journey
with (security_invoker = true)
as
select
  content.locale,
  content.item_id as id,
  content.slug,
  content.title,
  content.summary,
  content.body,
  timeline.category,
  timeline.organization,
  timeline.location,
  timeline.start_year,
  timeline.end_year,
  timeline.ongoing,
  timeline.verification,
  timeline.sort_order
from public.public_content content
join app.timeline_entry timeline
  on timeline.content_item_id = content.item_id
where content.kind = 'journey';

create view public.public_media
with (security_invoker = true)
as
select
  asset.id,
  asset.kind,
  asset.mime_type,
  asset.width,
  asset.height,
  asset.checksum_sha256,
  translation.locale,
  translation.alt_text,
  translation.caption
from app.media_asset asset
join app.media_translation translation
  on translation.media_asset_id = asset.id
where asset.status = 'approved'
  and app.is_public_visibility(asset.visibility);

create view public.public_documents
with (security_invoker = true)
as
select
  document.id,
  document.kind,
  document.visibility,
  document.download_allowed,
  translation.locale,
  translation.title,
  translation.description
from app.document document
join app.document_translation translation
  on translation.document_id = document.id
where app.is_public_visibility(document.visibility);

create view public.public_appearance
with (security_invoker = true)
as
select
  revision.id as revision_id,
  revision.schema_version,
  revision.config,
  publication.published_at
from app.appearance_publication publication
join app.appearance_revision revision
  on revision.id = publication.revision_id
where revision.status = 'published';

create view public.public_page_sections
with (security_invoker = true)
as
select
  section.revision_id,
  section.page_key,
  section.section_key,
  section.position,
  section.visible,
  section.content_item_id,
  section.config
from app.page_section section
join app.appearance_publication publication
  on publication.revision_id = section.revision_id;

create view public.public_featured_content
with (security_invoker = true)
as
select
  featured.revision_id,
  featured.section_key,
  featured.content_item_id,
  featured.position
from app.featured_content featured
join app.appearance_publication publication
  on publication.revision_id = featured.revision_id;

create view public.public_appearance_assets
with (security_invoker = true)
as
select
  asset.revision_id,
  asset.media_asset_id,
  asset.role
from app.appearance_asset asset
join app.appearance_publication publication
  on publication.revision_id = asset.revision_id;

create view public.public_appearance_overrides
with (security_invoker = true)
as
select
  override.revision_id,
  override.page_key,
  override.locale,
  override.theme,
  override.config
from app.appearance_page_override override
join app.appearance_publication publication
  on publication.revision_id = override.revision_id;

grant select on
  public.public_content,
  public.public_profile,
  public.public_education,
  public.public_projects,
  public.public_skills,
  public.public_languages,
  public.public_research,
  public.public_credentials,
  public.public_journey,
  public.public_media,
  public.public_documents,
  public.public_appearance,
  public.public_page_sections,
  public.public_featured_content,
  public.public_appearance_assets,
  public.public_appearance_overrides
to anon, authenticated;
