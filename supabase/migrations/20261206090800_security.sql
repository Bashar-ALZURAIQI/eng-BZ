-- Deny-by-default grants and RLS. Anonymous visitors read only reviewed,
-- published projections. Authenticated accounts gain owner rows only when
-- app.is_owner() proves the trusted allowlist entry.

do $$
declare
  table_name text;
begin
  for table_name in
    select tablename from pg_tables where schemaname = 'app'
  loop
    execute format('alter table app.%I enable row level security', table_name);
    execute format(
      'revoke all on table app.%I from anon, authenticated',
      table_name
    );
  end loop;
end
$$;

grant usage on schema app to anon, authenticated;

do $$
declare
  table_name text;
  public_tables text[] := array[
    'content_item',
    'content_translation',
    'content_publication',
    'content_media',
    'profile',
    'professional_link',
    'education',
    'experience',
    'leadership_role',
    'volunteering_role',
    'project',
    'technology',
    'project_technology',
    'project_metric',
    'skill',
    'language',
    'evidence',
    'research',
    'publication',
    'credential',
    'achievement',
    'conference',
    'timeline_entry',
    'gallery_item',
    'media_asset',
    'media_translation',
    'document',
    'document_translation',
    'appearance_preset',
    'appearance_revision',
    'appearance_publication',
    'page_section',
    'featured_content',
    'appearance_page_override',
    'appearance_asset'
  ];
begin
  foreach table_name in array public_tables loop
    execute format(
      'grant select on table app.%I to anon, authenticated',
      table_name
    );
  end loop;
end
$$;

grant select on all tables in schema app to authenticated;
grant insert, update, delete on table
  app.owner_account,
  app.media_asset,
  app.media_translation,
  app.document,
  app.document_translation,
  app.share_link,
  app.content_item,
  app.content_translation,
  app.translation_review,
  app.content_version,
  app.content_publication,
  app.content_media,
  app.profile,
  app.professional_link,
  app.education,
  app.experience,
  app.leadership_role,
  app.volunteering_role,
  app.project,
  app.technology,
  app.project_technology,
  app.project_metric,
  app.skill,
  app.language,
  app.evidence,
  app.research,
  app.publication,
  app.credential,
  app.achievement,
  app.conference,
  app.timeline_entry,
  app.gallery_item,
  app.appearance_preset,
  app.appearance_revision,
  app.appearance_publication,
  app.page_section,
  app.featured_content,
  app.appearance_page_override,
  app.appearance_asset,
  app.cv_profile,
  app.cv_section,
  app.cv_export,
  app.import_batch,
  app.import_staging_record,
  app.ai_source
to authenticated;

grant update, delete on table app.contact_message to authenticated;
grant select, insert, update on table app.backup_record to authenticated;
grant select, insert on table app.audit_event to authenticated;

do $$
declare
  table_name text;
  owner_tables text[] := array[
    'owner_account',
    'media_asset',
    'media_translation',
    'document',
    'document_translation',
    'share_link',
    'content_item',
    'content_translation',
    'translation_review',
    'content_version',
    'content_publication',
    'content_media',
    'profile',
    'professional_link',
    'education',
    'experience',
    'leadership_role',
    'volunteering_role',
    'project',
    'technology',
    'project_technology',
    'project_metric',
    'skill',
    'language',
    'evidence',
    'research',
    'publication',
    'credential',
    'achievement',
    'conference',
    'timeline_entry',
    'gallery_item',
    'appearance_preset',
    'appearance_revision',
    'appearance_publication',
    'page_section',
    'featured_content',
    'appearance_page_override',
    'appearance_asset',
    'cv_profile',
    'cv_section',
    'cv_export',
    'import_batch',
    'import_staging_record',
    'ai_source'
  ];
begin
  foreach table_name in array owner_tables loop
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

create policy audit_event_owner_select
on app.audit_event for select to authenticated
using (app.is_owner());
create policy audit_event_owner_insert
on app.audit_event for insert to authenticated
with check (app.is_owner());

create policy share_redemption_owner_select
on app.share_redemption for select to authenticated
using (app.is_owner());

create policy contact_message_owner_select
on app.contact_message for select to authenticated
using (app.is_owner());
create policy contact_message_owner_update
on app.contact_message for update to authenticated
using (app.is_owner()) with check (app.is_owner());
create policy contact_message_owner_delete
on app.contact_message for delete to authenticated
using (app.is_owner());

create policy backup_record_owner_select
on app.backup_record for select to authenticated
using (app.is_owner());
create policy backup_record_owner_insert
on app.backup_record for insert to authenticated
with check (app.is_owner());
create policy backup_record_owner_update
on app.backup_record for update to authenticated
using (app.is_owner()) with check (app.is_owner());

-- Public projections -------------------------------------------------------

-- Security-definer approval probe: anonymous readers must not receive a
-- direct grant on review rows, and referencing them inside a policy would
-- recurse between the translation and review policies.
create function app.has_approved_review(
  p_translation_id uuid,
  p_revision integer
)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from app.translation_review review
    where review.content_translation_id = p_translation_id
      and review.revision = p_revision
      and review.decision = 'approved'
  );
$$;

revoke all on function app.has_approved_review(uuid, integer) from public;
grant execute on function app.has_approved_review(uuid, integer)
to anon, authenticated;

create policy content_item_public_select
on app.content_item for select to anon, authenticated
using (
  status = 'published'
  and app.is_public_visibility(visibility)
  and exists (
    select 1 from app.content_publication publication
    where publication.content_item_id = content_item.id
  )
);

create policy content_publication_public_select
on app.content_publication for select to anon, authenticated
using (true);

create policy content_translation_public_select
on app.content_translation for select to anon, authenticated
using (
  complete
  and origin = 'owner_manual'
  and exists (
    select 1
    from app.content_item item
    join app.content_publication publication
      on publication.content_item_id = item.id
    where item.id = content_translation.content_item_id
      and item.status = 'published'
      and app.is_public_visibility(item.visibility)
      and publication.published_revision = content_translation.revision
  )
  and app.has_approved_review(content_translation.id, content_translation.revision)
);

create policy content_media_public_select
on app.content_media for select to anon, authenticated
using (
  exists (
    select 1
    from app.content_item item
    where item.id = content_media.content_item_id
      and item.status = 'published'
      and app.is_public_visibility(item.visibility)
  )
  and exists (
    select 1
    from app.media_asset asset
    where asset.id = content_media.media_asset_id
      and asset.status = 'approved'
      and app.is_public_visibility(asset.visibility)
  )
);

do $$
declare
  table_name text;
  domain_tables text[] := array[
    'education',
    'experience',
    'leadership_role',
    'volunteering_role',
    'project',
    'skill',
    'language',
    'research',
    'publication',
    'credential',
    'achievement',
    'conference',
    'timeline_entry',
    'gallery_item'
  ];
begin
  foreach table_name in array domain_tables loop
    execute format(
      'create policy %I on app.%I for select to anon, authenticated using (exists (select 1 from app.content_item item where item.id = content_item_id and item.status = ''published'' and app.is_public_visibility(item.visibility)))',
      table_name || '_public_select',
      table_name
    );
  end loop;
end
$$;

create policy profile_public_select
on app.profile for select to anon, authenticated
using (
  exists (
    select 1 from app.content_item item
    where item.id = profile.content_item_id
      and item.status = 'published'
      and app.is_public_visibility(item.visibility)
  )
);

create policy professional_link_public_select
on app.professional_link for select to anon, authenticated
using (
  approved
  and app.is_public_visibility(visibility)
  and exists (
    select 1 from app.content_item item
    where item.id = professional_link.profile_item_id
      and item.status = 'published'
      and app.is_public_visibility(item.visibility)
  )
);

create policy evidence_public_select
on app.evidence for select to anon, authenticated
using (
  approved
  and app.is_public_visibility(visibility)
  and (
    content_item_id is null
    or exists (
      select 1 from app.content_item item
      where item.id = evidence.content_item_id
        and item.status = 'published'
        and app.is_public_visibility(item.visibility)
    )
  )
);

create policy technology_public_select
on app.technology for select to anon, authenticated
using (
  exists (
    select 1
    from app.project_technology link
    join app.content_item item on item.id = link.project_id
    where link.technology_id = technology.id
      and item.status = 'published'
      and app.is_public_visibility(item.visibility)
  )
);

create policy project_technology_public_select
on app.project_technology for select to anon, authenticated
using (
  exists (
    select 1 from app.content_item item
    where item.id = project_technology.project_id
      and item.status = 'published'
      and app.is_public_visibility(item.visibility)
  )
);

create policy project_metric_public_select
on app.project_metric for select to anon, authenticated
using (
  exists (
    select 1 from app.content_item item
    where item.id = project_metric.project_id
      and item.status = 'published'
      and app.is_public_visibility(item.visibility)
  )
);

create policy media_asset_public_select
on app.media_asset for select to anon, authenticated
using (
  status = 'approved'
  and app.is_public_visibility(visibility)
);

create policy media_translation_public_select
on app.media_translation for select to anon, authenticated
using (
  exists (
    select 1 from app.media_asset asset
    where asset.id = media_translation.media_asset_id
      and asset.status = 'approved'
      and app.is_public_visibility(asset.visibility)
  )
);

create policy document_public_select
on app.document for select to anon, authenticated
using (
  app.is_public_visibility(visibility)
  and exists (
    select 1 from app.media_asset asset
    where asset.id = document.media_asset_id
      and asset.status = 'approved'
  )
);

create policy document_translation_public_select
on app.document_translation for select to anon, authenticated
using (
  exists (
    select 1 from app.document document
    where document.id = document_translation.document_id
      and app.is_public_visibility(document.visibility)
  )
);

create policy appearance_preset_public_select
on app.appearance_preset for select to anon, authenticated
using (archived_at is null);

create policy appearance_publication_public_select
on app.appearance_publication for select to anon, authenticated
using (true);

create policy appearance_revision_public_select
on app.appearance_revision for select to anon, authenticated
using (
  status = 'published'
  and exists (
    select 1 from app.appearance_publication publication
    where publication.revision_id = appearance_revision.id
  )
);

create policy page_section_public_select
on app.page_section for select to anon, authenticated
using (
  exists (
    select 1 from app.appearance_publication publication
    where publication.revision_id = page_section.revision_id
  )
);

create policy featured_content_public_select
on app.featured_content for select to anon, authenticated
using (
  exists (
    select 1 from app.appearance_publication publication
    where publication.revision_id = featured_content.revision_id
  )
);

create policy appearance_page_override_public_select
on app.appearance_page_override for select to anon, authenticated
using (
  exists (
    select 1 from app.appearance_publication publication
    where publication.revision_id = appearance_page_override.revision_id
  )
);

create policy appearance_asset_public_select
on app.appearance_asset for select to anon, authenticated
using (
  exists (
    select 1 from app.appearance_publication publication
    where publication.revision_id = appearance_asset.revision_id
  )
);
