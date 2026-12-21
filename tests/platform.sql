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
insert into support(school_id,body) values(auth.uid(),'Ajutor');
select incident(auth.uid(),1,'Error');
update students set surname='New' where school_id=auth.uid();
do $$declare v record;begin
select * into strict v from versions(auth.uid());
if v.who<>'Admin' then raise exception 'missing actor';end if;
perform recover(auth.uid(),v.version_id,v.current_revision);
if not exists(select from students where surname='X' and school_id=auth.uid()) then raise exception 'restore failed';end if;
begin perform recover(auth.uid(),v.version_id,v.current_revision);raise exception 'stale';exception when raise_exception then if sqlerrm='stale' then raise;end if;end;
begin insert into modules(school_id) values(auth.uid());raise exception 'modules';exception when insufficient_privilege then null;end;
end$$;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
do $$begin
if exists(select from support) or exists(select from incidents) then raise exception 'support leak';end if;
begin perform versions('00000000-0000-0000-0000-000000000001');raise exception 'history leak'; exception when insufficient_privilege then null;end;
end$$;
reset role;
delete from students where school_id=auth.uid();
set local role authenticated;
select recover(auth.uid(),version_id,null) from versions(auth.uid()) where action_name='DELETE';
do $$begin if not exists(select from students where school_id=auth.uid()) then raise exception 'missing deleted student';end if;end$$;
reset role;
insert into auth.sessions(id,user_id) select id,id from auth.users;
insert into owners values(auth.uid());
set local request.jwt.claims='{"session_id":"00000000-0000-0000-0000-000000000002","aal":"aal2"}';
set local role authenticated;
insert into modules(school_id,scanner) values('00000000-0000-0000-0000-000000000001',false);
insert into news(body) values('Mesaj');
update support set reply='Rezolvat',closed=true;
do $$begin if not exists(select from activity_month()) or not exists(select from incidents) then raise exception 'missing metrics';end if;end$$;
set local request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$begin
if not exists(select from news) or not exists(select from support where closed) then raise exception 'missing reply';end if;
begin insert into templates(school_id,id,kind,version,html) values(auth.uid(),auth.uid(),'scan-'||auth.uid()::text,1,'{}');raise exception 'disabled scanner';exception when insufficient_privilege then null;end;
end$$;
rollback;
