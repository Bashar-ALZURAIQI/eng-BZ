create or replace function public.search_published(p_locale app.locale,p_query text,p_offset integer default 0)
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
        'profile','project','skill','credential','achievement','research','publication','article',
        'journey','education','experience','leadership','volunteering','conference','gallery'
      )
      and strpos(app.search_normalize(title||' '||coalesce(summary,'')),query.term)>0
    order by score,title,item_id limit 13 offset greatest(0,least(240,p_offset))
  )
  select coalesce(jsonb_agg(to_jsonb(matched)-'score' order by score,title,item_id),'[]'::jsonb)
  from matched;
$$;
