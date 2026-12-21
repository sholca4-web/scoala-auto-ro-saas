alter table auto_ro.licenses add column plan_name text not null default 'Personalizat' check(plan_name in ('Starter','Business','Premium','Enterprise','Personalizat')),
 add column cycle_months integer not null default 1 check(cycle_months in(1,12)),
 add column monthly_ron numeric(10,2) check(monthly_ron>=0 and monthly_ron<'NaN'::numeric);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('autopilot-ci','autopilot-ci',false,2200000,array['image/jpeg']);

create function auto_ro.can_use_ci(path text) returns boolean language sql stable security definer set search_path='' as $$
 select case when path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]jpg$'
 then exists(select from auto_ro.students s where s.school_id=split_part(path,'/',1)::uuid and s.id=left(split_part(path,'/',2),36)::uuid and auto_ro.access_role(s.school_id,true) in ('admin','office'))
 else false end
$$;
revoke all on function auto_ro.can_use_ci(text) from public,anon;
grant execute on function auto_ro.can_use_ci(text) to authenticated;
create policy ci_read on storage.objects for select to authenticated using(bucket_id='autopilot-ci' and auto_ro.can_use_ci(name));
create policy ci_add on storage.objects for insert to authenticated with check(bucket_id='autopilot-ci' and auto_ro.can_use_ci(name));
create policy ci_remove on storage.objects for delete to authenticated using(bucket_id='autopilot-ci' and auto_ro.can_use_ci(name));

create function auto_ro.business_stats() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not auto_ro.owner_access() then raise insufficient_privilege; end if;
 return jsonb_build_object('database',pg_database_size(current_database()),
 'backup',(select max(day) from auto_backup.daily where entity='students'),
 'days',(select count(*) from auto_backup.daily where entity='students'),
 'storage',(select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects),
 'schools',(select coalesce(jsonb_agg(jsonb_build_object('id',s.school_id,'students',coalesce(st.n,0),'lessons',coalesce(le.n,0),'files',coalesce(ci.n,0),'bytes',coalesce(ci.bytes,0),'documents',coalesce(doc.n,0))),'[]')
 from auto_ro.schools s
 left join (select school_id,count(*) n from auto_ro.students group by 1) st using(school_id)
 left join (select school_id,count(*) n from auto_ro.lessons group by 1) le using(school_id)
 left join (select school_id,count(*) n from auto_ro.documents group by 1) doc using(school_id)
 left join (select split_part(name,'/',1) school,count(*) n,sum((metadata->>'size')::bigint) bytes from storage.objects where bucket_id='autopilot-ci' group by 1) ci on ci.school=s.school_id::text));
end $$;
revoke all on function auto_ro.business_stats() from public,anon;
grant execute on function auto_ro.business_stats() to authenticated;
create or replace function auto_ro.restore_license(version_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare l auto_ro.licenses; begin
if not auto_ro.owner_access() then raise insufficient_privilege; end if;
select * into strict l from jsonb_populate_record(null::auto_ro.licenses,(select payload from auto_backup.history where entity='licenses' and id=version_id and at_time>now()-interval '30 days'));
update auto_ro.licenses set status=l.status,expires_at=l.expires_at,grace_until=l.grace_until,max_instructors=l.max_instructors,max_vehicles=l.max_vehicles,archived_status=l.archived_status,plan_name=coalesce(l.plan_name,'Personalizat'),cycle_months=coalesce(l.cycle_months,1),monthly_ron=l.monthly_ron where school_id=l.school_id;
if not found then raise exception 'Versiune indisponibilă'; end if;
end $$;
