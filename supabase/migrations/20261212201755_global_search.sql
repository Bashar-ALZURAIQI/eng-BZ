create function app.search_normalize(p_value text)
returns text language sql immutable strict security invoker set search_path='' as $$
  select lower(regexp_replace(
    translate(normalize(p_value,NFKC),'İIıأإآٱى','iiiااااي'),
    '[ـ\u064B-\u065F\u0670\u0307]','','g'
  ));
$$;

create function public.search_published(p_locale app.locale,p_query text,p_offset integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
  with query as (
    select app.search_normalize(btrim(left(p_query,121))) as term
    where length(btrim(p_query)) between 2 and 120 and p_offset between 0 and 240
  ), matched as (
    select item_id,kind,slug,title,left(summary,280) as excerpt,
      case when strpos(app.search_normalize(title),query.term)=1 then 0
           when strpos(app.search_normalize(title),query.term)>0 then 1 else 2 end as score
    from public.public_content cross join query
    where length(query.term)>=2 and locale=p_locale and kind in (
        'profile','project','skill','credential','achievement','research','publication','article','journey'
      )
      and strpos(app.search_normalize(title||' '||coalesce(summary,'')),query.term)>0
    order by score,title,item_id limit 13 offset greatest(0,least(240,p_offset))
  )
  select coalesce(jsonb_agg(to_jsonb(matched)-'score' order by score,title,item_id),'[]'::jsonb)
  from matched;
$$;

create function public.search_owner(p_locale app.locale,p_query text,p_offset integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
  with query as (
    select app.search_normalize(btrim(left(p_query,121))) as term
    where length(btrim(p_query)) between 2 and 120 and p_offset between 0 and 240
      and app.is_owner()
  ), matched as (
    select item.id as item_id,item.kind,item.slug,translation.title,left(translation.summary,280) as excerpt,
      case when strpos(app.search_normalize(coalesce(translation.title,item.slug)),query.term)=1 then 0 else 1 end as score
    from app.content_item item cross join query
    left join lateral (
      select title,summary from app.content_translation
      where content_item_id=item.id and locale=p_locale
      order by revision desc limit 1
    ) translation on true
    where length(query.term)>=2 and strpos(app.search_normalize(item.slug||' '||coalesce(translation.title,'')||' '||coalesce(translation.summary,'')),query.term)>0
    order by score,translation.title,item.id limit 13 offset greatest(0,least(240,p_offset))
  )
  select case when app.is_owner() then
    coalesce(jsonb_agg(to_jsonb(matched)-'score' order by score,title,item_id),'[]'::jsonb) end
  from matched;
$$;
revoke all on function app.search_normalize(text), public.search_published(app.locale,text,integer),
  public.search_owner(app.locale,text,integer) from public,anon,authenticated;
grant execute on function app.search_normalize(text), public.search_published(app.locale,text,integer) to anon,authenticated;
grant execute on function public.search_owner(app.locale,text,integer) to authenticated;
