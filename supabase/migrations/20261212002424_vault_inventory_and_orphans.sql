create function app.vault_bucket(p_bucket text)
returns boolean language sql immutable set search_path = '' as $$
  select p_bucket in ('eng-bz-originals','eng-bz-portraits','eng-bz-public-media','eng-bz-private-exports','eng-bz-shared-documents');
$$;
revoke all on function app.vault_bucket(text) from public, anon;
grant execute on function app.vault_bucket(text) to authenticated;

create view app.vault_inventory with (security_invoker = true) as
select coalesce(asset.bucket, object.bucket_id) bucket,
  coalesce(asset.object_path, object.name) object_path,
  asset.id asset_id, object.id object_id, object.version, object.updated_at,
  asset.validation_state, asset.byte_size registered_bytes,
  case when object.id is not null then case
    when object.metadata->>'size' ~ '^[0-9]{1,12}$' then (object.metadata->>'size')::bigint
    else coalesce(bucket.file_size_limit, 26214400)
  end end storage_bytes,
  (asset.derivative_of is not null or coalesce(asset.bucket, object.bucket_id) in ('eng-bz-public-media','eng-bz-shared-documents')) derivative
from app.media_asset asset
full join storage.objects object on object.bucket_id = asset.bucket and object.name = asset.object_path
left join storage.buckets bucket on bucket.id = object.bucket_id
where app.vault_bucket(coalesce(asset.bucket, object.bucket_id));
revoke all on app.vault_inventory from public, anon, authenticated;

create function app.vault_budget_check(p_bucket text, p_path text, p_bytes bigint, p_derivative boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  used_bytes bigint;
  used_files bigint;
  derivative_bytes bigint;
begin
  if not app.is_owner() then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('eng-bz vault quota', 0));
  select coalesce(sum(greatest(registered_bytes,storage_bytes)),0), count(*),
    coalesce(sum(greatest(registered_bytes,storage_bytes)) filter (where derivative),0)
  into used_bytes, used_files, derivative_bytes
  from app.vault_inventory
  where (bucket, object_path) is distinct from (p_bucket, p_path);
  return used_bytes + p_bytes <= 838860800 and used_files + 1 <= 700
    and (not p_derivative or derivative_bytes + p_bytes <= 209715200);
end;
$$;
revoke all on function app.vault_budget_check(text,text,bigint,boolean) from public, anon, authenticated;

create function app.vault_can_upload_object(p_bucket text, p_path text, p_metadata jsonb)
returns boolean language sql volatile security definer set search_path = '' as $$
  select app.vault_budget_check(p_bucket,p_path,
    greatest(
      case when p_metadata->>'size' ~ '^[0-9]{1,12}$' then (p_metadata->>'size')::bigint
        else coalesce((select file_size_limit from storage.buckets where id=p_bucket),26214400) end,
      coalesce((select registered_bytes from app.vault_inventory where bucket=p_bucket and object_path=p_path),0)
    ), p_bucket in ('eng-bz-public-media','eng-bz-shared-documents'));
$$;
revoke all on function app.vault_can_upload_object(text,text,jsonb) from public, anon;
grant execute on function app.vault_can_upload_object(text,text,jsonb) to authenticated;

create policy storage_vault_budget on storage.objects as restrictive for insert to authenticated
with check (not app.vault_bucket(bucket_id) or app.vault_can_upload_object(bucket_id,name,metadata));

create table app.vault_orphan_claim (
  object_id uuid primary key,
  bucket text not null,
  object_path text not null,
  version text,
  expires_at timestamptz not null,
  unique(bucket, object_path)
);
alter table app.vault_orphan_claim enable row level security;
revoke all on app.vault_orphan_claim from public, anon, authenticated;

create function app.vault_guard_registration()
returns trigger language plpgsql security definer set search_path = '' as $$
declare physical_bytes bigint;
begin
  if app.is_owner() and app.vault_bucket(new.bucket) then
    perform pg_advisory_xact_lock(hashtextextended('eng-bz vault quota', 0));
    perform pg_advisory_xact_lock(hashtextextended('eng-bz vault path:'||new.bucket||':'||new.object_path,0));
    if exists (select 1 from app.vault_orphan_claim claim
      where claim.bucket=new.bucket and claim.object_path=new.object_path and claim.expires_at>clock_timestamp()
    ) then raise sqlstate '55000'; end if;
    select storage_bytes into physical_bytes from app.vault_inventory
      where bucket=new.bucket and object_path=new.object_path;
    if not app.vault_budget_check(new.bucket,new.object_path,greatest(new.byte_size,physical_bytes),
      new.derivative_of is not null or new.bucket in ('eng-bz-public-media','eng-bz-shared-documents'))
    then raise sqlstate '54000'; end if;
  end if;
  return new;
end;
$$;
revoke all on function app.vault_guard_registration() from public, anon, authenticated;
create trigger vault_guard_registration before insert or update of bucket,object_path,byte_size
on app.media_asset for each row execute function app.vault_guard_registration();

create function app.vault_storage_orphan_grant(p_bucket text,p_path text,p_id uuid,p_version text)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.vault_owner_recent_mfa() and exists (
    select 1 from app.vault_orphan_claim claim where claim.object_id = p_id
      and claim.bucket = p_bucket and claim.object_path = p_path
      and claim.version is not distinct from p_version and claim.expires_at > now()
      and not exists (select 1 from app.media_asset asset where asset.bucket=p_bucket and asset.object_path=p_path)
  );
$$;
revoke all on function app.vault_storage_orphan_grant(text,text,uuid,text) from public, anon;
grant execute on function app.vault_storage_orphan_grant(text,text,uuid,text) to authenticated;

alter policy storage_vault_upload_staged_delete on storage.objects
using (
  not app.vault_managed_upload_path(bucket_id, name)
  or app.vault_storage_orphan_grant(bucket_id,name,id,version)
  or exists (
    select 1 from app.media_asset asset where asset.bucket = storage.objects.bucket_id
      and asset.object_path = storage.objects.name and asset.validation_state = 'deletion_pending'
  )
);

create policy storage_vault_orphan_claim_only on storage.objects as restrictive for delete to authenticated
using (
  not app.vault_bucket(bucket_id)
  or app.vault_storage_orphan_grant(bucket_id,name,id,version)
  or exists (
    select 1 from app.media_asset asset where asset.bucket = storage.objects.bucket_id
      and asset.object_path = storage.objects.name and asset.validation_state = 'deletion_pending'
  )
);

create function public.admin_vault_orphans()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when app.is_owner() then coalesce((
    select jsonb_agg(jsonb_build_object('id',object_id,'bucket',bucket,'path',object_path,'bytes',storage_bytes,
      'updatedAt',updated_at,'eligible',eligible) order by updated_at,object_id)
    from (
      select object_id,bucket,object_path,storage_bytes,updated_at,updated_at <= now()-interval '15 minutes' as eligible
      from app.vault_inventory where asset_id is null and object_id is not null
      union all
      select claim.object_id,claim.bucket,claim.object_path,0,claim.expires_at,true
      from app.vault_orphan_claim claim
      where not exists (select 1 from storage.objects object where object.id=claim.object_id)
      order by updated_at,object_id limit 100
    ) inventory
  ),'[]'::jsonb) end;
$$;

create function public.admin_vault_orphan_change(p_id uuid,p_action text,p_confirmation text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := app.current_account_id();
  target storage.objects%rowtype;
  claim app.vault_orphan_claim%rowtype;
begin
  if actor is null or not app.vault_owner_recent_mfa() or p_confirmation is distinct from 'DELETE'
  then raise sqlstate '42501'; end if;
  if p_action = 'stage' then
    if exists (select 1 from app.site_setting where key = 'admin_maintenance_mode' and value = 'true'::jsonb)
    then raise sqlstate '55000'; end if;
    select * into target from storage.objects where id=p_id and app.vault_bucket(bucket_id);
    if not found then
      if exists (select 1 from app.vault_orphan_claim where object_id=p_id) then
        return jsonb_build_object('state','bytes_removed');
      end if;
      raise sqlstate 'P0002';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('eng-bz vault quota',0));
    perform pg_advisory_xact_lock(hashtextextended('eng-bz vault path:'||target.bucket_id||':'||target.name,0));
    perform 1 from storage.objects where id=p_id and version is not distinct from target.version
      and updated_at <= now()-interval '15 minutes' for share;
    if not found or exists (select 1 from app.media_asset asset where asset.bucket=target.bucket_id and asset.object_path=target.name)
    then raise sqlstate '55000'; end if;
    insert into app.vault_orphan_claim (object_id,bucket,object_path,version,expires_at)
    values (p_id,target.bucket_id,target.name,target.version,now()+interval '5 minutes')
    on conflict(bucket,object_path) do update set object_id=excluded.object_id, version=excluded.version, expires_at=excluded.expires_at;
    insert into app.audit_event (actor_account_id,action,entity_type,entity_id)
    values (actor,'vault.orphan.stage','storage_object',p_id);
    return jsonb_build_object('bucket',target.bucket_id,'path',target.name);
  elsif p_action = 'finish' then
    select * into claim from app.vault_orphan_claim where object_id=p_id for update;
    if not found then return jsonb_build_object('state','deleted'); end if;
    if exists (select 1 from storage.objects where id=p_id and version is not distinct from claim.version)
    then raise sqlstate '55000'; end if;
    delete from app.vault_orphan_claim where object_id=p_id;
    insert into app.audit_event (actor_account_id,action,entity_type,entity_id)
    values (actor,'vault.orphan.finish','storage_object',p_id);
    return jsonb_build_object('state','deleted');
  else raise sqlstate '22023';
  end if;
end;
$$;

revoke all on function public.admin_vault_orphans(),public.admin_vault_orphan_change(uuid,text,text) from public,anon;
grant execute on function public.admin_vault_orphans(),public.admin_vault_orphan_change(uuid,text,text) to authenticated;

create or replace function public.admin_vault_usage()
returns jsonb language sql stable security definer set search_path = '' as $$
  with totals as (
    select coalesce(sum(registered_bytes) filter (where validation_state <> 'deletion_pending'),0) as bytes,
      count(asset_id) filter (where validation_state <> 'deletion_pending') as files,
      coalesce(sum(storage_bytes),0) as storage_bytes, count(object_id) as storage_files,
      coalesce(sum(registered_bytes) filter (where validation_state = 'deletion_pending'),0) as pending_bytes,
      count(asset_id) filter (where validation_state = 'deletion_pending') as pending_files,
      coalesce(sum(storage_bytes) filter (where asset_id is null),0) as orphan_bytes,
      count(object_id) filter (where asset_id is null) as orphan_files,
      coalesce(sum(greatest(registered_bytes,storage_bytes)),0) as budget_bytes, count(*) as budget_files,
      coalesce(sum(greatest(registered_bytes,storage_bytes)) filter (where derivative),0) as derivative_bytes
    from app.vault_inventory
  ), by_bucket as (
    select bucket, sum(greatest(registered_bytes,storage_bytes)) as bytes, count(*) as files
    from app.vault_inventory group by bucket
  )
  select case when app.is_owner() then jsonb_build_object(
    'bytes', totals.bytes, 'files', totals.files,
    'softBytes', 734003200, 'hardBytes', 838860800, 'softFiles', 600, 'hardFiles', 700,
    'storageBytes', totals.storage_bytes, 'storageFiles', totals.storage_files,
    'pendingBytes', totals.pending_bytes, 'pendingFiles', totals.pending_files,
    'orphanBytes', totals.orphan_bytes, 'orphanFiles', totals.orphan_files,
    'budgetBytes', totals.budget_bytes, 'budgetFiles', totals.budget_files,
    'derivativeBytes', totals.derivative_bytes, 'derivativeBudget', 209715200,
    'buckets', coalesce((select jsonb_agg(to_jsonb(by_bucket) order by bucket) from by_bucket),'[]'::jsonb)
  ) else null end from totals;
$$;
