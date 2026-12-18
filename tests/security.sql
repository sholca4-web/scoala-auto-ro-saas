-- Exclusiv pe baza de test cu auth.users simulat.
begin;
set local search_path=auto_ro,public;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into schools(school_id,name) select id,id::text from auth.users;
insert into licenses(school_id,key_hash,max_instructors,max_vehicles,expires_at)
 select id,sha256(convert_to(id::text,'UTF8')),1,1,now()+interval '1 day' from auth.users;
insert into members(school_id,user_id,role_name,display_name) select id,id,'admin','Admin' from auth.users;
insert into members(school_id,user_id,role_name,display_name) values
 ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','instructor','I');
insert into students(school_id,id,registration,surname,given_name,category) select id,id,'1','X','Y','B' from auth.users;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$
declare s uuid:=auth.uid(); i uuid:='00000000-0000-0000-0000-000000000002';
begin
 if (select count(*) from students)<>1 or not validate_key(s,s::text) then raise exception 'RLS'; end if;
 update students set surname='Z' where school_id=i;
 if found then raise exception 'Cross write'; end if;
 begin
  insert into documents(school_id,student_id,kind) values(s,i,'ci');
  raise exception 'Cross FK';
 exception when foreign_key_violation then null; end;
 insert into instructors(school_id,id,slot,categories) values(s,i,1,'{B}');
 update students set instructor_id=i;
 insert into vehicles(school_id,id,slot,plate,category,km,itp,rca) values(s,s,1,'TEST','B',0,current_date+10,current_date+10);
 begin
  update vehicles set slot=2;
  raise exception 'Quota';
 exception when raise_exception then if sqlerrm<>'Limită de licență depășită' then raise; end if; end;
 insert into assignments(school_id,instructor_id,vehicle_id) values(s,i,s);
 insert into lessons(school_id,student_id,instructor_id,vehicle_id,starts_at,ends_at) values(s,s,i,s,now(),now()+interval '1 hour');
 begin
  insert into lessons(school_id,student_id,instructor_id,vehicle_id,starts_at,ends_at) values(s,s,i,s,now()+interval '65 minutes',now()+interval '2 hours');
  raise exception 'Buffer';
 exception when exclusion_violation then null; end;
 begin
  delete from audit;
  raise exception 'Audit';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
update licenses set expires_at=now()-interval '1 minute';
set local role authenticated;
do $$ begin
 update students set surname='Forbidden';
 if found or (select count(*) from students)<>1 then raise exception 'Read-only'; end if;
end $$;
reset role;
update licenses set status='suspended';
set local role authenticated;
do $$ begin
 if exists(select from students) then raise exception 'Suspension'; end if;
end $$;
rollback;
