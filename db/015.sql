create table auto_ro.modules(
 school_id uuid primary key references auto_ro.schools,
 assistant boolean default true not null, voice boolean default true not null, scanner boolean default true not null, exports boolean default true not null
);
create table auto_ro.news(id uuid primary key default gen_random_uuid(), posted timestamptz not null default now(), body text not null check(length(trim(body)) between 1 and 1500), active boolean not null default true);
create table auto_ro.support(id uuid primary key default gen_random_uuid(),school_id uuid not null references auto_ro.schools, posted timestamptz not null default now(), author uuid not null default auth.uid(), body text not null check(length(trim(body)) between 1 and 2000), reply text check(length(reply)<=2000), closed boolean not null default false);
create index on auto_ro.support(school_id,posted desc);
create table auto_ro.incidents(school_id uuid references auto_ro.schools, day date default current_date, area int check(area between 0 and 10), fault text check(fault in ('Error','TypeError','RangeError','NetworkError','Promise','Sync','Resource')), hits bigint default 1,seen timestamptz default now(), primary key(school_id,day,area,fault));
alter table auto_ro.modules enable row level security;
alter table auto_ro.news enable row level security;
alter table auto_ro.support enable row level security;
alter table auto_ro.incidents enable row level security;
revoke all on auto_ro.modules,auto_ro.news,auto_ro.support,auto_ro.incidents from public,anon,authenticated;
grant select on auto_ro.modules,auto_ro.news,auto_ro.support,auto_ro.incidents to authenticated;
grant insert,update on auto_ro.modules,auto_ro.news to authenticated;
grant insert(school_id,body),update(reply,closed) on auto_ro.support to authenticated;
create policy manage on auto_ro.modules for all using(auto_ro.owner_access());
create policy see on auto_ro.modules for select using(auto_ro.access_role(school_id) is not null);
create policy manage on auto_ro.news for all using(auto_ro.owner_access());
create policy see on auto_ro.news for select using(active and exists(select from auto_ro.members m where m.user_id=auth.uid() and auto_ro.access_role(m.school_id) is not null));
create policy reply on auto_ro.support for update using(auto_ro.owner_access());
create policy see on auto_ro.support for select using(auto_ro.owner_access() or auto_ro.access_role(school_id)='admin');
create policy send on auto_ro.support for insert with check(auto_ro.access_role(school_id)='admin' and author=auth.uid());
create policy see on auto_ro.incidents for select using(auto_ro.owner_access());
create policy scanner_write on auto_ro.templates as restrictive for insert to authenticated with check(kind not like 'scan-%' or auto_ro.owner_access() or not exists(select from auto_ro.modules m where m.school_id=templates.school_id and not m.scanner));
create policy scanner_edit on auto_ro.templates as restrictive for update to authenticated using(kind not like 'scan-%' or auto_ro.owner_access() or not exists(select from auto_ro.modules m where m.school_id=templates.school_id and not m.scanner));
create function auto_ro.incident(s uuid,p int,f text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auto_ro.access_role(s) is null then raise insufficient_privilege; end if;
 insert into auto_ro.incidents as i(school_id,area,fault) values(s,p,f) on conflict(school_id,day,area,fault) do update set hits=i.hits+1,seen=now();
end $$;
alter table auto_backup.history add column actor uuid default auth.uid();
create index history_school on auto_backup.history ((payload->>'school_id'),at_time desc);
create function auto_ro.versions(s uuid) returns table(version_id bigint,changed timestamptz,who text,entity_name text,action_name text,label text,current_revision bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if auto_ro.access_role(s) is distinct from 'admin' then raise insufficient_privilege; end if;
 return query select h.id,h.at_time,coalesce(m.display_name,h.actor::text,'Anterior'),h.entity,h.operation,
 coalesce(nullif(trim(concat_ws(' ',h.payload->>'surname',h.payload->>'given_name')),''),h.payload->>'plate',h.payload->>'name',h.payload->>'kind',st.surname||' '||st.given_name,h.payload->>'id'),
 case h.entity when 'students' then st.revision when 'vehicles' then v.revision when 'identities' then i.revision when 'documents' then doc.revision when 'cohorts' then g.revision end
 from auto_backup.history h left join auto_ro.members m on m.school_id=s and m.user_id=h.actor
 left join auto_ro.students st on st.school_id=s and st.id::text=coalesce(h.payload->>'student_id',h.payload->>'id')
 left join auto_ro.vehicles v on v.school_id=s and v.id::text=h.payload->>'id'
 left join auto_ro.identities i on i.school_id=s and i.id::text=h.payload->>'id'
 left join auto_ro.documents doc on doc.school_id=s and doc.id::text=h.payload->>'id'
 left join auto_ro.cohorts g on g.school_id=s and g.id::text=h.payload->>'id'
 where h.payload->>'school_id'=s::text and h.entity in ('students','vehicles','identities','documents','cohorts') and h.operation in ('UPDATE','DELETE') and h.at_time>now()-interval '30 days' order by h.at_time desc limit 200;
end $$;
create function auto_ro.recover(s uuid,ver bigint,expected bigint) returns void language plpgsql security definer set search_path='' as $$
declare h auto_backup.history; keys text; vals text; n int;
begin
 if auto_ro.access_role(s,true) is distinct from 'admin' then raise insufficient_privilege;end if;
 select * into strict h from auto_backup.history where id=ver and payload->>'school_id'=s::text and entity in ('students','vehicles','identities','documents','cohorts') and operation in ('UPDATE','DELETE') and at_time>now()-interval '30 days';
 select string_agg(format('%I',attname),','),string_agg(format('src.%I',attname),',') into keys,vals from pg_catalog.pg_attribute
 where attrelid=('auto_ro.'||h.entity)::regclass and attnum>0 and not attisdropped and attgenerated='' and attname not in ('revision','portal_id','ocr_path','verified_at') and h.payload ? attname::text and (expected is null or attname not in ('school_id','id','created_at'));
 if expected is null and h.operation='DELETE' then
 execute format('insert into auto_ro.%I (%s) select %s from jsonb_populate_record(null::auto_ro.%I,$1) src',h.entity,keys,vals,h.entity) using h.payload;
 else
 execute format('update auto_ro.%I a set (%s)=(%s) from jsonb_populate_record(null::auto_ro.%I,$1) src where a.school_id=src.school_id and a.id=src.id and a.revision=$2',h.entity,keys,vals,h.entity) using h.payload,expected;
 end if;
 get diagnostics n=row_count;
 if n<>1 then raise exception 'Date modificate între timp. Reîncarcă istoricul.';end if;
end $$;
revoke all on function auto_ro.versions(uuid),auto_ro.recover(uuid,bigint,bigint),auto_ro.incident(uuid,int,text) from public,anon;
grant execute on function auto_ro.versions(uuid),auto_ro.recover(uuid,bigint,bigint),auto_ro.incident(uuid,int,text) to authenticated;
create index if not exists audit_recent_activity on auto_ro.audit(happened_at,school_id);
create function auto_ro.activity_month() returns table(school_id uuid,actors bigint,edits bigint,last_change timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not auto_ro.owner_access() then raise insufficient_privilege; end if;
 return query select a.school_id,count(distinct a.actor),count(*),max(a.happened_at) from auto_ro.audit a
 where a.happened_at>=now()-interval '30 days' and a.actor is not null and a.entity not in ('licenses','receipts')
 group by a.school_id;
end $$;
revoke all on function auto_ro.activity_month() from public,anon;
grant execute on function auto_ro.activity_month() to authenticated;
