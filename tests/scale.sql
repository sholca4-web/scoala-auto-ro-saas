-- Only on the disposable PGlite database
begin;
set local search_path=auto_ro,public;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
insert into schools(name) select 'Demo '||n from generate_series(1,50)n;
insert into licenses(school_id,key_hash,max_instructors,max_vehicles,expires_at) select school_id,sha256(convert_to(name,'UTF8')),5,10,now()+interval '30 days' from schools;
insert into students(school_id,registration,surname,given_name,category) select school_id,n::text,'Test','Elev '||n,'B' from schools cross join generate_series(1,200)n;
delete from auto_backup.daily;
select auto_backup.snapshot();
create temp table restored as select x.* from auto_backup.daily d cross join lateral jsonb_populate_recordset(null::auto_ro.students,d.rows_json)x where entity='students';
do $$begin
if (select count(*) from restored)<>10000 or exists(select * from students except select * from restored) then raise exception 'restore failed'; end if;
end$$;
rollback;
