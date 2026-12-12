alter table app.credential add column identifier_public boolean not null default false;

create or replace view public.public_credentials
with (security_invoker = true)
as
select content.locale, content.item_id as id, content.slug, content.title,
  content.summary, content.body, credential.category, credential.issuer,
  credential.issued_at, credential.expires_at,
  case when credential.identifier_public then credential.credential_id end as credential_id,
  credential.verification_url, credential.verification, credential.sort_order
from public.public_content content
join app.credential credential on credential.content_item_id = content.item_id
where content.kind = 'credential';
