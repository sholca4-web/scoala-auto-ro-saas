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
insert into storage.objects values('autopilot-ci',auth.uid()::text||'/'||auth.uid()::text||'.jpg','{"size":200}');
insert into ci_copies values(auth.uid(),auth.uid(),'data:image/jpeg;base64,/9j/AAAAA');
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
do $$begin if exists(select from storage.objects) then raise exception 'CI storage leak';end if; begin perform business_stats();raise exception 'stats exposed';exception when insufficient_privilege then null;end;end$$;
do $$begin if exists(select from ci_copies) then raise exception 'copie CI expusă instructorului'; end if; end$$;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$begin if not exists(select from ci_copies) then raise exception 'CI inaccesibil'; end if; end$$;
delete from ci_copies where school_id=auth.uid();
do $$
declare s uuid:=auth.uid(); i uuid:='00000000-0000-0000-0000-000000000002';
begin
 if (select count(*) from students)<>1 or not validate_key(s,s::text) then raise exception 'RLS'; end if;
 perform sync_batch(s,s,jsonb_build_array(jsonb_build_object('table','packages','row',jsonb_build_object('name','Test','category','B','amount',100))));
 perform sync_batch(s,s,'[]');
 perform sync_batch(s,gen_random_uuid(),jsonb_build_array(jsonb_build_object('table','students','edit',true,'row',jsonb_build_object('id',s,'revision',1,'phone','test'))));
 if not exists(select from students where phone='test' and revision=2) then raise exception 'Update offline'; end if;
 begin
  perform sync_batch(s,gen_random_uuid(),jsonb_build_array(jsonb_build_object('table','students','edit',true,'row',jsonb_build_object('id',s,'revision',1,'phone','stale'))));
  raise exception 'Versiune veche acceptată';
 exception when raise_exception then if sqlerrm<>'Conflict de versiune sau acces revocat' then raise; end if; end;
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
do $$
declare s uuid:=auth.uid();
begin
 update vehicles set rca=current_date-1;
 begin
  insert into lessons(school_id,student_id,instructor_id,vehicle_id,starts_at,ends_at)
   select school_id,student_id,instructor_id,vehicle_id,now()+interval '3 hours',now()+interval '4 hours' from lessons;
  raise exception 'RCA';
 exception when raise_exception then if sqlerrm<>'Alocare sau valabilitate incorectă' then raise; end if; end;
 insert into students(school_id,registration,surname,given_name,category) values(s,'2','A','B','B');
 insert into identities(school_id,student_id) values(s,s);
 insert into series(school_id,id,kind,prefix) values(s,s,'contract','C');
 insert into templates(school_id,id,kind,version,html) values(s,s,'contract',1,'test');
 insert into printed(school_id,student_id,template_id,series_id) values(s,s,s,s),(s,s,s,s);
 perform sync_batch(s,gen_random_uuid(),jsonb_build_array(jsonb_build_object('table','drafts','row',jsonb_build_object('id',s,'student_id',s,'kind','form-1','payload','{}'::jsonb))));
 if (select sum(number) from printed)<>3 then raise exception 'Serie'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
do $$ begin
 if (select count(*) from students where school_id<>auth.uid())<>1 or exists(select from identities)
 then raise exception 'Instructor'; end if;
 if exists(select from drafts) then raise exception 'Instructor vede acte private'; end if;
 insert into drafts(school_id,student_id,kind,payload) select school_id,id,'book','{}' from students where school_id<>auth.uid();
 if (select count(*) from drafts)<>1 then raise exception 'Caiet inaccesibil'; end if;
 begin
  update drafts set kind='form-2';
  raise exception 'Instructor schimbă tipul';
 exception when insufficient_privilege then null; end;
end $$;
-- Același instructor și aceleași ID-uri locale, în două școli.
reset role;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; b uuid:='00000000-0000-0000-0000-000000000002';
begin
 insert into auth.users values(auth.uid()); insert into members(school_id,user_id,role_name,display_name) values(b,auth.uid(),'admin','Test');
 update members set role_name='instructor' where school_id=b and user_id=b;
 insert into instructors(school_id,id,slot,categories) values(b,b,1,'{B}');
 insert into vehicles(school_id,id,slot,plate,category,km,itp,rca) values(b,a,1,'TEST','B',0,current_date+30,current_date+30);
 insert into students(school_id,id,registration,surname,given_name,category) values(b,a,'2','X','Y','B');
 insert into exams(school_id,student_id,starts_at) values(b,a,now()),(a,a,now());
end $$;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
do $$
declare a uuid:='00000000-0000-0000-0000-000000000001'; b uuid:=auth.uid();
begin
 if (select count(*) from my_schools())<>2 or (select count(*) from exams)<>1 or
 (select count(*) from vehicles)<>1 or exists(select from vehicles where school_id=b) then raise exception 'Coliziune între școli'; end if;
 begin
  insert into fuel(school_id,instructor_id,vehicle_id,km,liters,amount) values(b,b,a,1,1,1);
  raise exception 'Alocare din altă școală acceptată';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Cursantul vede numai fișa proprie chiar dacă identificatorii coincid.
insert into auth.users values ('00000000-0000-0000-0000-000000000004');
insert into members(school_id,user_id,role_name,display_name)
 select school_id,'00000000-0000-0000-0000-000000000004','student','Test' from schools;
update students set portal_id='00000000-0000-0000-0000-000000000004' where registration='1';
insert into identities(school_id,student_id)
 select school_id,id from students where registration='2' and school_id='00000000-0000-0000-0000-000000000002';
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000004';
set local role authenticated;
do $$ begin
 if (select count(*) from identities)<>1 or (select count(*) from exams)<>1 then raise exception 'Fișe amestecate'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
reset role;
update licenses set expires_at=now()-interval '1 minute';
set local role authenticated;
do $$ begin
 update students set surname='Forbidden';
 if found or (select count(*) from students)<>2 then raise exception 'Read-only'; end if;
end $$;
reset role;
update licenses set status='suspended';
set local role authenticated;
do $$ begin
 if exists(select from students) or exists(select from my_schools()) then raise exception 'Suspension'; end if;
end $$;
rollback;

begin;
set local search_path=auto_ro,public;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
set local request.jwt.claims='{"session_id":"00000000-0000-0000-0000-000000000001","aal":"aal1"}';
insert into auth.users values(auth.uid(),'owner@example.invalid',now()),('00000000-0000-0000-0000-000000000002','admin@example.invalid',null);
insert into auth.sessions values(auth.uid(),auth.uid(),now(),now(),'test');
insert into owners values(auth.uid());
set local role authenticated;
select provision_email(auth.uid(),'Test',null,sha256('abc'),3,3,now()+interval '14 days');
select business_stats();
insert into templates(school_id,id,kind,version,html) values(auth.uid(),auth.uid(),'scan-'||auth.uid()::text,1,'{}');
update templates set html='{"title":"Test"}' where id=auth.uid();
do $$begin if not exists(select from templates where revision=2) then raise exception 'scan edit failed';end if;end$$;
do $$begin if not exists(select from schools where school_id=auth.uid()) or exists(select from admin_invites) or exists(select from managed_school_ids()) then raise exception 'unassigned school'; end if;end$$;
update schools set name='Configured' where school_id=auth.uid();
select invite_admin(auth.uid(),'admin@example.invalid');
insert into receipts(school_id,paid_on,amount) values(auth.uid(),current_date,100);
update licenses set status='suspended',archived_status='active';
select restore_license((select version_id from license_versions() limit 1));
do $$begin if not exists(select from licenses where status='active' and archived_status is null) or not exists(select from owner_sessions()) then raise exception 'restore failed'; end if; end$$;
reset role;
insert into auth.mfa_factors values(auth.uid(),'verified');
set local role authenticated;
do $$begin if owner_access() or register_device(repeat('e',72),'Laptop')<>'mfa' then raise exception 'MFA bypass'; end if;end$$;
set local request.jwt.claims='{"session_id":"00000000-0000-0000-0000-000000000001","aal":"aal2"}';
do $$begin if not owner_access() then raise exception 'MFA failed'; end if;end$$;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
select accept_admin();
do $$begin if exists(select from my_schools()) then raise exception 'unverified'; end if;end$$;
reset role;
update auth.users set email_confirmed_at=now() where id=auth.uid();
set local role authenticated;
select accept_admin();
do $$begin if not exists(select from my_schools()) or exists(select from receipts) or exists(select from license_versions()) or exists(select from owner_sessions()) then raise exception 'isolation failed'; end if;end$$;
do $$begin if exists(select from managed_school_ids()) then raise exception 'owner only'; end if;end$$;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$begin if not exists(select from managed_school_ids()) or exists(select from admin_invites) then raise exception 'admin association'; end if;end$$;
rollback;

begin;
set local search_path=auto_ro,public;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
insert into auth.users values(auth.uid());
insert into schools(school_id,name) values(auth.uid(),'School');
insert into licenses(school_id,key_hash,max_instructors,max_vehicles,expires_at) values(auth.uid(),sha256('demo'),1,1,now()+interval '1 day');
insert into members(school_id,user_id,role_name,display_name) values(auth.uid(),auth.uid(),'office','Office');
set local role authenticated;
select sync_batch(auth.uid(),gen_random_uuid(),jsonb_build_array(jsonb_build_object('table','cohorts','row',jsonb_build_object('id',auth.uid(),'year',2026,'series','10','name','B','category','B','capacity',1,'starts',current_date,'ends',current_date+30))));
insert into students(school_id,registration,surname,given_name,category,cohort_id) values(auth.uid(),'1','X','A','B',auth.uid());
do $$begin
begin
insert into students(school_id,registration,surname,given_name,category,cohort_id) values(auth.uid(),'2','Y','B','B',auth.uid());
raise exception 'overflow';
exception when raise_exception then if sqlerrm<>'Grupă completă' then raise;end if;end;
end $$;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
do $$begin if exists(select from cohorts) then raise exception 'group leak'; end if;end$$;
rollback;
