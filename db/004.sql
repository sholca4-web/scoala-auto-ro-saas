begin;
set local search_path=auto_ro,public;
create table drafts(
 school_id uuid not null, id uuid default gen_random_uuid(), student_id uuid not null,
 kind text not null, payload jsonb not null check(jsonb_typeof(payload)='object'),
 revision bigint not null default 1, primary key(school_id,id),
 foreign key(school_id,student_id) references students(school_id,id),
 unique(school_id,student_id,kind)
);
alter table drafts enable row level security;
grant select,insert,update on drafts to authenticated;
create policy read_drafts on drafts for select using (
 access_role(school_id) in ('admin','office') or
 (kind='book' and access_role(school_id)='instructor' and student_id in
 (select id from students where instructor_id=auth.uid() and school_id=drafts.school_id)));
create policy write_drafts on drafts for all using (
 access_role(school_id,true) in ('admin','office') or
 (kind='book' and access_role(school_id,true)='instructor' and student_id in
 (select id from students where instructor_id=auth.uid() and school_id=drafts.school_id)));
create trigger version before insert or update on drafts for each row execute function bump();
create trigger history after insert or update or delete on drafts for each row execute function track();
create or replace function sync_batch(s uuid,token uuid,ops jsonb) returns void language plpgsql set search_path=auto_ro,pg_temp as $$
declare op jsonb; t text; r jsonb; cols text; k text; n int;
begin
 insert into mutations(school_id,id) values(s,token) on conflict do nothing;
 if not found then return; end if;
 for op in select * from jsonb_array_elements(ops) loop
 t:=op->>'table';
 if t not in ('schools','members','instructors','students','identities','documents','exams','vehicles','assignments','lessons','trips','fuel','packages','charges','payments','series','printed','templates','drafts') then raise exception 'Tabel invalid'; end if;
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
commit;
