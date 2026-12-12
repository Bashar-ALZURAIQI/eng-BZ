create or replace function app.admin_edit_record(p_action text, p_id uuid, p_expected timestamptz, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := app.current_account_id();
  item app.content_item%rowtype;
  draft jsonb;
  version jsonb;
  languages jsonb;
  localized jsonb;
  target app.locale;
  current_revision integer;
  translation_id uuid;
  requested uuid;
begin
  if actor is null then raise sqlstate '42501'; end if;
  if exists(select 1 from app.site_setting where key='admin_maintenance_mode' and value='true'::jsonb) then raise sqlstate '55000'; end if;
  if p_action = 'create' then
    requested := (p_data->>'id')::uuid;
    if requested is null or length(coalesce(p_data->>'slug','')) not between 1 and 100 then raise sqlstate '22023'; end if;
    -- Exact create replays must reach both unique indexes sequentially.
    perform pg_advisory_xact_lock(hashtextextended('eng-bz editorial id:' || requested::text, 0));
    insert into app.content_item(id,kind,slug) values (requested,(p_data->>'kind')::app.content_kind,p_data->>'slug') on conflict (id) do nothing;
    if not found then
      if exists(select 1 from app.content_item where id=requested and kind::text=p_data->>'kind' and slug=p_data->>'slug') then return requested; end if;
      raise sqlstate '23505';
    end if;
    p_id := requested;
  end if;

  select * into item from app.content_item where id=p_id for update;
  if not found then raise sqlstate 'P0002'; end if;
  if p_action <> 'create' and item.updated_at is distinct from p_expected then raise sqlstate '40001'; end if;
  select coalesce(max(revision),0) into current_revision from app.content_translation where content_item_id=p_id;
  select metadata into draft from app.editorial_draft where content_item_id=p_id;

  if p_action in ('save', 'restore_version') then
    if item.status='archived' then raise sqlstate '22023'; end if;
    if p_action='restore_version' then
      select snapshot into version from app.content_version where content_item_id=p_id and revision=(p_data->>'revision')::integer;
      if not found then raise sqlstate 'P0002'; end if;
      select jsonb_object_agg(v->>'locale',v) into languages from jsonb_array_elements(version->'translations') v;
      draft := coalesce(version->'editorial', jsonb_build_object('visibility',item.visibility,'sort',item.sort_order,'featured',item.featured,'fields',app.admin_subtype_fields(item.id,item.kind)));
    else
      draft := p_data->'metadata';
      languages := p_data->'translations';
    end if;
    if jsonb_typeof(draft) is distinct from 'object' or jsonb_typeof(draft->'fields') is distinct from 'object'
       or jsonb_typeof(draft->'featured') is distinct from 'boolean' or draft->>'visibility' is null
       or (draft->>'sort')::integer not between -100000 and 100000 or draft->>'sort' is null
       or length(draft::text)>14000 or jsonb_typeof(languages) is distinct from 'object' then raise sqlstate '22023'; end if;
    perform (draft->>'visibility')::app.visibility;
    if current_revision=0 or p_action='restore_version' or exists(select 1 from app.content_version where content_item_id=p_id and revision=current_revision) then
      current_revision := current_revision + 1;
    end if;
    foreach target in array enum_range(null::app.locale) loop
      localized := languages->target::text;
      if jsonb_typeof(localized) is distinct from 'object' then raise sqlstate '22023'; end if;
      perform app.admin_validate_blocks(localized->'body'->'blocks');
      insert into app.content_translation(content_item_id,locale,revision,title,summary,body,complete)
      values(p_id,target,current_revision,coalesce(localized->>'title',''),coalesce(localized->>'summary',''),jsonb_build_object('blocks',localized->'body'->'blocks'),
        length(btrim(coalesce(localized->>'title','')))>0 and length(btrim(coalesce(localized->>'summary','')))>0)
      on conflict (content_item_id,locale,revision) do update set title=excluded.title,summary=excluded.summary,body=excluded.body,complete=excluded.complete;
    end loop;
    insert into app.editorial_draft values(p_id,draft) on conflict (content_item_id) do update set metadata=excluded.metadata;
  elsif p_action='review' then
    if item.status='archived' or current_revision<>(p_data->>'revision')::integer then raise sqlstate '40001'; end if;
    select id into translation_id from app.content_translation where content_item_id=p_id and revision=current_revision and locale=(p_data->>'locale')::app.locale and complete;
    if translation_id is null then raise sqlstate '22023'; end if;
    insert into app.translation_review(content_translation_id,revision,decision,reviewer_account_id)
      values(translation_id,current_revision,'approved',actor) on conflict (content_translation_id,revision) do update set decision='approved',reviewer_account_id=actor;
  elsif p_action='publish' then
    if item.status='archived' or draft is null or current_revision<>(p_data->>'revision')::integer
       or exists(select 1 from app.content_version where content_item_id=p_id and revision=current_revision) then raise sqlstate '22023'; end if;
    perform app.admin_apply_subtype(p_id,item.kind,draft->'fields');
    update app.content_item set visibility=(draft->>'visibility')::app.visibility,sort_order=(draft->>'sort')::integer,featured=(draft->>'featured')::boolean where id=p_id;
    perform app.publish_content_item(p_id,current_revision);
    update app.content_version set snapshot=snapshot || jsonb_build_object('editorial',draft) where content_item_id=p_id and revision=current_revision;
    delete from app.editorial_draft where content_item_id=p_id;
    return p_id;
  elsif p_action in ('withdraw','archive') then
    if item.status='published' then perform app.unpublish_content_item(p_id); end if;
    update app.content_item set status=case when p_action='archive' then 'archived'::app.publication_status else 'draft'::app.publication_status end where id=p_id;
  elsif p_action='restore' then
    if item.status<>'archived' then raise sqlstate '22023'; end if;
    update app.content_item set status='draft' where id=p_id;
  elsif p_action <> 'create' then raise sqlstate '22023';
  end if;

  update app.content_item set updated_at=now() where id=p_id;
  insert into app.audit_event(actor_account_id,action,entity_type,entity_id) values(actor,'content.'||p_action,'content_item',p_id);
  return p_id;
end;
$$;
