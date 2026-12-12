alter function app.admin_apply_subtype(uuid, app.content_kind, jsonb)
  rename to admin_apply_subtype_columns;

create function app.admin_apply_subtype(p_id uuid, p_kind app.content_kind, p_fields jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare
  value text := p_fields->>'related_records';
begin
  if p_fields ? 'related_records' then
    if p_kind not in ('skill', 'journey', 'gallery')
      or jsonb_typeof(p_fields->'related_records') not in ('null', 'string')
      or (value is not null and (
        length(value)>740
        or value !~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(,[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}){0,19}$'
      ))
      then raise sqlstate '22023'; end if;
    p_fields := p_fields - 'related_records';
  end if;
  perform app.admin_apply_subtype_columns(p_id, p_kind, p_fields);
end;
$$;
revoke all on function app.admin_apply_subtype(uuid, app.content_kind, jsonb)
  from public, anon, authenticated;

create function app.portfolio_related_records(p_sources uuid[], p_locale app.locale)
returns table(source_id uuid, target_id uuid, kind text, slug text, title text)
language sql stable security definer set search_path='' as $$
  select source.item_id, target.item_id, target.kind::text, target.slug, target.title
  from public.public_content source
  join app.content_publication live on live.content_item_id = source.item_id
  join app.content_version version on version.content_item_id = source.item_id
    and version.revision = live.published_revision
  cross join lateral (
    select value, min(position) as position
    from unnest(string_to_array(
      left(version.snapshot #>> '{editorial,fields,related_records}', 740), ','
    )) with ordinality chosen(value, position)
    where position <= 20
    group by value
  ) selected
  join public.public_content target on target.item_id = case
    when selected.value ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then selected.value::uuid end
    and target.locale = source.locale
  where cardinality(p_sources) between 1 and 100
    and source.item_id = any(p_sources)
    and source.locale = p_locale
    and source.kind in ('skill', 'journey', 'gallery')
    and target.kind in ('project', 'credential', 'experience', 'research', 'publication', 'achievement', 'conference')
  order by source.item_id, selected.position;
$$;

create function public.portfolio_related_records(p_sources uuid[], p_locale app.locale)
returns table(source_id uuid, target_id uuid, kind text, slug text, title text)
language sql stable security invoker set search_path='' as $$
  select * from app.portfolio_related_records(p_sources, p_locale);
$$;

revoke all on function app.portfolio_related_records(uuid[], app.locale),
  public.portfolio_related_records(uuid[], app.locale) from public, anon, authenticated;
grant execute on function app.portfolio_related_records(uuid[], app.locale),
  public.portfolio_related_records(uuid[], app.locale) to anon, authenticated;
