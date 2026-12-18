begin;
set local search_path=auto_ro,public;
alter table printed add column issued_number text;
alter table schools add column contract_text text;
create table mutations(school_id uuid references schools,user_id uuid default auth.uid(),id uuid,primary key(school_id,user_id,id));
alter table mutations enable row level security;
create policy mine on mutations for insert with check(user_id=auth.uid() and access_role(school_id,true) is not null);
grant insert on mutations to authenticated;
-- Funcție invoker. PostgreSQL aplică RLS fiecărei operații.
create function sync_batch(s uuid,token uuid,ops jsonb) returns void language plpgsql set search_path=auto_ro,pg_temp as $$
declare op jsonb; t text; r jsonb; cols text; k text; n int;
begin
 insert into mutations(school_id,id) values(s,token) on conflict do nothing;
 if not found then return; end if;
 for op in select * from jsonb_array_elements(ops) loop
 t:=op->>'table';
 if t not in ('schools','members','instructors','students','identities','documents','exams','vehicles','assignments','lessons','trips','fuel','packages','charges','payments','series','printed','templates') then raise exception 'Tabel invalid'; end if;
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
create function provision(s uuid,title text,admin_id uuid,secret_hash bytea,people int,cars int,expiry timestamptz)
returns void language plpgsql set search_path=auto_ro,pg_temp as $$
begin
 if not owner_access() then raise insufficient_privilege; end if;
 insert into schools(school_id,name) values(s,title);
 insert into licenses(school_id,key_hash,max_instructors,max_vehicles,expires_at) values(s,secret_hash,people,cars,expiry);
 insert into members(school_id,user_id,role_name,display_name) values(s,admin_id,'admin','Administrator');
end $$;
revoke all on function sync_batch,provision from public;
grant execute on function sync_batch,provision to authenticated;
commit;
