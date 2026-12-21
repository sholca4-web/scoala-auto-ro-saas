-- Exclusiv pe baza de test cu auth.users simulat.
begin;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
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
reset role;
update licenses set max_vehicles=3;
set local role authenticated;
do $$
declare s uuid:=auth.uid(); token uuid:=gen_random_uuid(); batch jsonb;
begin
 insert into vehicles(school_id,slot,plate,category,km,itp,rca)
 values(s,1,'A','B',1,current_date,current_date),(s,3,'B','B',1,current_date,current_date);
 batch:=jsonb_build_array(jsonb_build_object('table','vehicles','row',jsonb_build_object('id',gen_random_uuid(),'plate','C','slot',1,'category','B','km',0,'itp',current_date,'rca',current_date)));
 perform sync_batch(s,token,batch);
 perform sync_batch(s,token,batch);
 if (select count(*) from vehicles)<>3 or not exists(select from vehicles where plate='C' and slot=2) then raise exception 'failed allocation'; end if;
 update vehicles set slot=1 where plate='B';
 if not exists(select from vehicles where plate='B' and slot=3) then raise exception 'lost old slot';end if;
 begin
 insert into vehicles(school_id,slot,plate,category,km,itp,rca) values(s,1,'D','B',1,current_date,current_date);
 raise exception 'overflow';
 exception when raise_exception then if sqlerrm not like 'Toate locurile%' then raise;end if;end;
 update vehicles set slot=null where plate='A';
 insert into vehicles(school_id,slot,plate,category,km,itp,rca) values(s,3,'D','B',1,current_date,current_date);
 if not exists(select from vehicles where plate='D' and slot=1) then raise exception 'slot not reused';end if;
end $$;
rollback;
