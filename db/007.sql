-- Instantaneu înainte de extinderea schemei
insert into auto_backup.history(entity,operation,payload)
select 'students','PRE_GROUPS',to_jsonb(t) from auto_ro.students t union all
select 'identities','PRE_GROUPS',to_jsonb(t) from auto_ro.identities t union all
select 'schools','PRE_GROUPS',to_jsonb(t) from auto_ro.schools t;
alter table auto_ro.schools add column paperwork jsonb default '{}' check(jsonb_typeof(paperwork)='object');
alter table auto_ro.identities add column details jsonb default '{}' check(jsonb_typeof(details)='object');
create table auto_ro.cohorts(
 school_id uuid not null references auto_ro.schools, id uuid default gen_random_uuid(),revision bigint not null default 1,
 primary key(school_id,id),year integer not null check(year between 1900 and 2200),series text not null, name text not null,
 category auto_ro.category not null, capacity int not null check(capacity between 1 and 30),
 starts date not null,ends date not null check(ends>=starts),series_start date,series_end date,check(series_end>=series_start),
 teacher text,instructor_id uuid, timetable jsonb default '{}' check(jsonb_typeof(timetable)='object'),
 foreign key(school_id,instructor_id) references auto_ro.instructors(school_id,id),unique(school_id,year,series,name));
alter table auto_ro.cohorts enable row level security;
revoke all on auto_ro.cohorts from public,anon,authenticated;
grant select,insert,update on auto_ro.cohorts to authenticated;
create policy read_groups on auto_ro.cohorts for select using(auto_ro.access_role(school_id) in ('admin','office'));
create policy manage_groups on auto_ro.cohorts for all using(auto_ro.access_role(school_id,true) in ('admin','office'));
create trigger version before insert or update on auto_ro.cohorts for each row execute function auto_ro.bump();
create trigger history after insert or update or delete on auto_ro.cohorts for each row execute function auto_ro.track();
create trigger save_previous after update or delete on auto_ro.cohorts for each row execute function auto_backup.capture();
alter table auto_ro.students add column archived boolean not null default false;
alter table auto_ro.students add column cohort_id uuid, add foreign key(school_id,cohort_id) references auto_ro.cohorts(school_id,id);
create index on auto_ro.students(school_id,cohort_id);
create function auto_ro.check_group() returns trigger language plpgsql set search_path='' as $$
declare g auto_ro.cohorts;
begin
if tg_table_name='cohorts' then g:=new;
else
 if ((tg_op='UPDATE' and new.archived is distinct from old.archived) or (tg_op='INSERT' and new.archived)) and auto_ro.access_role(new.school_id,true) is distinct from 'admin' then raise insufficient_privilege;end if;
 if new.archived or new.cohort_id is null then return new; end if;
 select * into strict g from auto_ro.cohorts where school_id=new.school_id and id=new.cohort_id for update;
 if new.category<>g.category then raise exception 'Categoria elevului diferă de grupă'; end if;
 if (select count(*) from auto_ro.students where school_id=g.school_id and not archived and cohort_id=g.id and id<>new.id)>=g.capacity then raise exception 'Grupă completă';end if;
 return new;
end if;
if (select count(*) from auto_ro.students where school_id=g.school_id and not archived and cohort_id=g.id)>g.capacity or exists(select from auto_ro.students where school_id=g.school_id and not archived and cohort_id=g.id and category<>g.category) then raise exception 'Verifică elevii grupei înainte de modificare';end if;
return new;
end $$;
create trigger check_capacity before insert or update of cohort_id,category,archived on auto_ro.students for each row execute function auto_ro.check_group();
create trigger check_capacity before update on auto_ro.cohorts for each row execute function auto_ro.check_group();
create or replace function auto_ro.sync_batch(s uuid,token uuid,ops jsonb) returns void language plpgsql set search_path=auto_ro,pg_temp as $$
declare op jsonb; t text; r jsonb; cols text; k text; n int;
begin
 insert into mutations(school_id,id) values(s,token) on conflict do nothing;
 if not found then return; end if;
 for op in select * from jsonb_array_elements(ops) loop
 t:=op->>'table';
 if t not in ('schools','members','instructors','students','identities','documents','exams','vehicles','assignments','lessons','trips','fuel','packages','charges','payments','series','printed','templates','drafts','cohorts') then raise exception 'Tabel invalid'; end if;
 r:=(op->'row')||jsonb_build_object('school_id',s);
 k:=case when t='members' then 'user_id' when t='schools' then 'school_id' else 'id' end;
 select string_agg(quote_ident(key),',') into cols from jsonb_object_keys(r) key
 where key not in ('revision','created_at','occupied','number','issued_number')
 and not (key='kind' and t in ('students','instructors'));
 if coalesce((op->>'edit')::boolean,false) then
 execute format('update %I set (%s)=(select %s from jsonb_populate_record(null::%I,$1)) where school_id=$2 and %I=$3 %s',t,cols,cols,t,k,
 case when t in ('schools','members') then '' else 'and revision=$4' end)
 using r,s,(r->>k)::uuid,(r->>'revision')::bigint;
 get diagnostics n=row_count;
 if n<>1 then raise exception 'Conflict de versiune sau acces revocat'; end if;
 else
 execute format('insert into %I (%s) select %s from jsonb_populate_record(null::%I,$1)',t,cols,cols,t) using r;
 end if;
 end loop;
end $$;
