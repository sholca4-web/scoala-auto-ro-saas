-- Instalați într-un proiect Supabase nou, ca proprietar cu BYPASSRLS.
begin;
create extension if not exists btree_gist;
create schema auto_ro;
revoke all on schema auto_ro from public;
grant usage on schema auto_ro to authenticated;
set local search_path=auto_ro, public, extensions;
create type category as enum ('A','B','C','CE','D');
create table schools(
 school_id uuid primary key default gen_random_uuid(), name text not null,
 cui text, address text, arr_number text, logo_path text, stamp_path text,
 buffer_minutes int not null default 10 check(buffer_minutes between 0 and 180)
);
create table owners(user_id uuid primary key references auth.users);
create table licenses(
 school_id uuid primary key references schools,
 key_hash bytea unique not null check(length(key_hash)=32),
 max_instructors int not null check(max_instructors>=0),
 max_vehicles int not null check(max_vehicles>=0),
 expires_at timestamptz not null, grace_until timestamptz,
 status text not null default 'active' check(status in ('active','grace_period','read_only','suspended')),
 check(grace_until>=expires_at)
);
create table members(
 school_id uuid references schools, user_id uuid references auth.users,
 role_name text not null check(role_name in ('admin','office','instructor','student')),
 display_name text not null, enabled boolean not null default true,
 primary key(school_id,user_id), unique(school_id,user_id,role_name)
);
create index on members(user_id,school_id);
create function owner_access() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auto_ro.owners where user_id=auth.uid())
$$;
create function access_role(s uuid,w boolean default false) returns text language sql stable security definer set search_path='' as $$
 select m.role_name from auto_ro.members m join auto_ro.licenses l using(school_id)
 where m.school_id=s and m.user_id=auth.uid() and m.enabled and l.status<>'suspended'
 and (not w or (l.status in ('active','grace_period') and
 (statement_timestamp()<l.expires_at or (l.status='grace_period' and statement_timestamp()<l.grace_until))))
$$;
create function validate_key(s uuid,k text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auto_ro.licenses where school_id=s and auto_ro.access_role(s,true)='admin'
 and key_hash=sha256(convert_to(k,'UTF8')))
$$;
alter table owners enable row level security;
alter table schools enable row level security;
alter table licenses enable row level security;
alter table members enable row level security;
grant select,insert,update on schools,licenses,members to authenticated;
create policy manage on schools for all using(owner_access());
create policy see on schools for select using(access_role(school_id) is not null);
create policy edit on schools for update using(access_role(school_id,true)='admin');
create policy manage on licenses for all using(owner_access());
create policy see on licenses for select using(access_role(school_id)='admin');
create policy manage on members for all using(access_role(school_id,true)='admin');
create policy see on members for select using(access_role(school_id) in ('admin','office') or
 (user_id=auth.uid() and access_role(school_id) is not null));
create policy bootstrap on members for insert with check(owner_access() and role_name='admin');
-- Niciun drept de modificare pentru jurnal.
create table audit(
 school_id uuid references schools, event_id bigint generated always as identity,
 actor uuid, happened_at timestamptz default clock_timestamp(), entity text, operation text,
 record_id uuid, before_values jsonb, after_values jsonb, primary key(school_id,event_id)
);
alter table audit enable row level security;
grant select on audit to authenticated;
create policy inspect on audit for select using(access_role(school_id)='admin' or
 (entity in ('schools','licenses') and owner_access()));
create function track() returns trigger language plpgsql security definer set search_path=auto_ro,pg_temp as $$
declare a jsonb:=to_jsonb(old); b jsonb:=to_jsonb(new);
 fields text[]:=array['amount','instructor_id','vehicle_id','status','role_name','enabled','slot','max_vehicles','max_instructors','expires_at','grace_until','starts_at','ends_at'];
begin
 if tg_op='UPDATE' and (old.school_id<>new.school_id or a->'id' is distinct from b->'id'
 or a->'user_id' is distinct from b->'user_id') then raise exception 'Identitate fixă'; end if;
 insert into audit(school_id,actor,entity,operation,record_id,before_values,after_values)
 values(coalesce(new.school_id,old.school_id),auth.uid(),tg_table_name,tg_op,
 coalesce((b->>'id')::uuid,(a->>'id')::uuid,(b->>'user_id')::uuid,(a->>'user_id')::uuid),
 (select jsonb_object_agg(key,value) from jsonb_each(a) where key=any(fields)),
 (select jsonb_object_agg(key,value) from jsonb_each(b) where key=any(fields)));
 return null;
end $$;
create function bump() returns trigger language plpgsql as $$
begin
 new.revision:=case when tg_op='INSERT' then 1 else old.revision+1 end;
 return new;
end $$;

create table instructors(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 slot int check(slot>0), unique(school_id,slot), kind text generated always as ('instructor'::text) stored,
 foreign key(school_id,id,kind) references members(school_id,user_id,role_name),
 categories category[] not null, certificate_until date
);
alter table instructors enable row level security;
grant select,insert,update on instructors to authenticated;
create policy see on instructors for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='instructor' and id=auth.uid()));
create policy add_row on instructors for insert with check (access_role(school_id,true)='admin');
create policy edit on instructors for update using (access_role(school_id,true)='admin');

create table vehicles(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 slot int check(slot>0), unique(school_id,slot), plate text not null, vin text, category category not null, coupling text, trailer text,
 km int not null check(km>=0), itp date not null, rca date not null, casco date, vignette date, tachograph date,
 unique(school_id,plate), unique(school_id,vin)
);
alter table vehicles enable row level security;
grant select,insert,update on vehicles to authenticated;
create policy add_row on vehicles for insert with check (access_role(school_id,true)='admin');
create policy edit on vehicles for update using (access_role(school_id,true)='admin');

create table assignments(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 instructor_id uuid, vehicle_id uuid, unique(school_id,instructor_id,vehicle_id), check(instructor_id is not null and vehicle_id is not null),
 foreign key(school_id,instructor_id) references instructors(school_id,id),
 foreign key(school_id,vehicle_id) references vehicles(school_id,id)
);
alter table assignments enable row level security;
grant select,insert,update on assignments to authenticated;
create policy see on assignments for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='instructor' and instructor_id=auth.uid()));
create policy add_row on assignments for insert with check (access_role(school_id,true)='admin');
create policy edit on assignments for update using (access_role(school_id,true)='admin');
create index on assignments(school_id,instructor_id);
create index on assignments(school_id,vehicle_id);

create table packages(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 name text not null, category category not null, minutes int check(minutes>0), amount numeric(12,2) not null check(amount>=0)
);
alter table packages enable row level security;
grant select,insert,update on packages to authenticated;
create policy see on packages for select using (access_role(school_id) in ('admin','office'));
create policy add_row on packages for insert with check (access_role(school_id,true)='admin');
create policy edit on packages for update using (access_role(school_id,true)='admin');

create table students(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 surname text not null, given_name text not null, phone text, registration text not null,
 category category not null, course_type text, instructor_id uuid, portal_id uuid, target_minutes int check(target_minutes>0),
 kind text generated always as ('student'::text) stored,
 foreign key(school_id,portal_id,kind) references members(school_id,user_id,role_name),
 unique(school_id,registration), status text not null default 'inscris' check(status in
 ('inscris','acte_complete','teorie','admis_sala','practica','programat_traseu','admis','respins')),
 foreign key(school_id,instructor_id) references instructors(school_id,id)
);
alter table students enable row level security;
grant select,insert,update on students to authenticated;
create policy see on students for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='instructor' and instructor_id=auth.uid()) or (access_role(school_id)='student' and portal_id=auth.uid()));
create policy add_row on students for insert with check (access_role(school_id,true) in ('admin','office'));
create policy edit on students for update using (access_role(school_id,true) in ('admin','office'));
create index on students(school_id,instructor_id);

create table identities(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 student_id uuid not null, cnp text check(cnp ~ '^[1-9][0-9]{12}$'), address text, email text, ci_series text, ci_number text,
 issuer text, issued_on date, expires_on date, ocr_path text, verified_at timestamptz,
 unique(school_id,student_id), check(expires_on>=issued_on),
 foreign key(school_id,student_id) references students(school_id,id)
);
alter table identities enable row level security;
grant select,insert,update on identities to authenticated;
create policy see on identities for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where portal_id=auth.uid())));
create policy add_row on identities for insert with check (access_role(school_id,true) in ('admin','office'));
create policy edit on identities for update using (access_role(school_id,true) in ('admin','office'));
create index on identities(school_id,student_id);

create table documents(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 student_id uuid not null, kind text not null check(kind in ('medical','psihologic','cazier','taxa','ci')),
 expires_on date, object_path text, verified boolean not null default false, unique(school_id,student_id,kind),
 foreign key(school_id,student_id) references students(school_id,id)
);
alter table documents enable row level security;
grant select,insert,update on documents to authenticated;
create policy see on documents for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where portal_id=auth.uid())));
create policy add_row on documents for insert with check (access_role(school_id,true) in ('admin','office'));
create policy edit on documents for update using (access_role(school_id,true) in ('admin','office'));
create index on documents(school_id,student_id);

create table exams(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 student_id uuid not null, starts_at timestamptz not null, kind text check(kind in ('sala','traseu')), result text,
 foreign key(school_id,student_id) references students(school_id,id)
);
alter table exams enable row level security;
grant select,insert,update on exams to authenticated;
create policy see on exams for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where portal_id=auth.uid())) or (access_role(school_id)='instructor' and student_id in (select id from students where instructor_id=auth.uid())));
create policy add_row on exams for insert with check (access_role(school_id,true) in ('admin','office'));
create policy edit on exams for update using (access_role(school_id,true) in ('admin','office'));
create index on exams(school_id,student_id);

create table templates(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 kind text not null, version int not null, html text not null, unique(school_id,kind,version)
);
alter table templates enable row level security;
grant select,insert,update on templates to authenticated;
create policy see on templates for select using (access_role(school_id) in ('admin','office'));
create policy add_row on templates for insert with check (access_role(school_id,true)='admin');
create policy edit on templates for update using (access_role(school_id,true)='admin');

create table series(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 kind text not null, prefix text not null, unique(school_id,kind,prefix)
);
alter table series enable row level security;
grant select,insert,update on series to authenticated;
create policy see on series for select using (access_role(school_id) in ('admin','office'));
create policy add_row on series for insert with check (access_role(school_id,true)='admin');
create policy edit on series for update using (access_role(school_id,true)='admin');

create table charges(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 student_id uuid not null, package_id uuid, kind text not null, due_on date, amount numeric(12,2) not null check(amount>0), unique(school_id,student_id,id),
 foreign key(school_id,student_id) references students(school_id,id),
 foreign key(school_id,package_id) references packages(school_id,id)
);
alter table charges enable row level security;
grant select,insert,update on charges to authenticated;
create policy see on charges for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where portal_id=auth.uid())));
create policy add_row on charges for insert with check (access_role(school_id,true) in ('admin','office'));
create policy edit on charges for update using (access_role(school_id,true) in ('admin','office'));
create index on charges(school_id,student_id);
create index on charges(school_id,package_id);

create table payments(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 student_id uuid not null, charge_id uuid not null, paid_at timestamptz not null default now(), method text not null,
 amount numeric(12,2) not null check(amount<>0), reason text, check(amount>0 or reason is not null),
 foreign key(school_id,student_id,charge_id) references charges(school_id,student_id,id), unique(school_id,student_id,id),
 foreign key(school_id,student_id) references students(school_id,id)
);
alter table payments enable row level security;
grant select,insert on payments to authenticated;
create policy see on payments for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where portal_id=auth.uid())));
create policy add_row on payments for insert with check (access_role(school_id,true) in ('admin','office'));
create index on payments(school_id,student_id);

create table printed(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 student_id uuid not null, template_id uuid not null, series_id uuid, number bigint, payment_id uuid, pdf_path text,
 foreign key(school_id,student_id,payment_id) references payments(school_id,student_id,id),
 unique(school_id,series_id,number), unique(school_id,payment_id),
 foreign key(school_id,student_id) references students(school_id,id),
 foreign key(school_id,template_id) references templates(school_id,id),
 foreign key(school_id,series_id) references series(school_id,id)
);
alter table printed enable row level security;
grant select,insert on printed to authenticated;
create policy see on printed for select using (access_role(school_id) in ('admin','office'));
create policy add_row on printed for insert with check (access_role(school_id,true) in ('admin','office'));
create index on printed(school_id,student_id);
create index on printed(school_id,template_id);
create index on printed(school_id,series_id);

create table lessons(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 student_id uuid not null, instructor_id uuid not null, vehicle_id uuid not null, starts_at timestamptz not null, ends_at timestamptz not null, occupied tstzrange not null,
 recurrence_id uuid, rrule text, actual_start timestamptz, actual_end timestamptz,
 km_start int check(km_start>=0), km_end int check(km_end>=km_start), maneuvers text[], notes text,
 student_signature_path text, instructor_signature_path text, reason text,
 status text not null default 'planned' check(status in ('planned','active','done','cancelled','late_cancel','interrupted')),
 check(ends_at>starts_at), check(actual_end>=actual_start),
 exclude using gist(school_id with =, instructor_id with =, occupied with &&) where(status not in ('cancelled','late_cancel')),
 exclude using gist(school_id with =, vehicle_id with =, occupied with &&) where(status not in ('cancelled','late_cancel')),
 exclude using gist(school_id with =, student_id with =, occupied with &&) where(status not in ('cancelled','late_cancel')),
 foreign key(school_id,student_id) references students(school_id,id),
 foreign key(school_id,instructor_id) references instructors(school_id,id),
 foreign key(school_id,vehicle_id) references vehicles(school_id,id)
);
alter table lessons enable row level security;
grant select,insert,update on lessons to authenticated;
create policy see on lessons for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='instructor' and instructor_id=auth.uid()) or (access_role(school_id)='student' and student_id in (select id from students where portal_id=auth.uid())));
create policy add_row on lessons for insert with check ((access_role(school_id,true) in ('admin','office')) or ((access_role(school_id,true)='instructor' and instructor_id=auth.uid()) and vehicle_id in (select vehicle_id from assignments where instructor_id=auth.uid()) and (access_role(school_id,true)='instructor' and student_id in (select id from students where instructor_id=auth.uid()))));
create policy edit on lessons for update using ((access_role(school_id,true) in ('admin','office')) or ((access_role(school_id,true)='instructor' and instructor_id=auth.uid()) and vehicle_id in (select vehicle_id from assignments where instructor_id=auth.uid()) and (access_role(school_id,true)='instructor' and student_id in (select id from students where instructor_id=auth.uid()))));
create index on lessons(school_id,student_id);
create index on lessons(school_id,instructor_id);
create index on lessons(school_id,vehicle_id);

create table trips(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 instructor_id uuid not null, vehicle_id uuid not null, departed_at timestamptz not null, route text, km_start int not null, km_end int check(km_end>=km_start),
 foreign key(school_id,instructor_id) references instructors(school_id,id),
 foreign key(school_id,vehicle_id) references vehicles(school_id,id)
);
alter table trips enable row level security;
grant select,insert,update on trips to authenticated;
create policy see on trips for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='instructor' and instructor_id=auth.uid()));
create policy add_row on trips for insert with check ((access_role(school_id,true) in ('admin','office')) or (access_role(school_id,true)='instructor' and instructor_id=auth.uid() and vehicle_id in (select vehicle_id from assignments where instructor_id=auth.uid())));
create policy edit on trips for update using ((access_role(school_id,true) in ('admin','office')) or (access_role(school_id,true)='instructor' and instructor_id=auth.uid() and vehicle_id in (select vehicle_id from assignments where instructor_id=auth.uid())));
create index on trips(school_id,instructor_id);
create index on trips(school_id,vehicle_id);

create table fuel(
 school_id uuid references schools, id uuid default gen_random_uuid(),
 created_at timestamptz not null default now(), revision bigint not null default 1,
 primary key(school_id,id),
 instructor_id uuid not null, vehicle_id uuid not null, filled_at timestamptz not null, station text, km int not null check(km>=0), liters numeric(9,3) not null check(liters>0), amount numeric(12,2) not null check(amount>0), full_tank boolean not null default true,
 foreign key(school_id,instructor_id) references instructors(school_id,id),
 foreign key(school_id,vehicle_id) references vehicles(school_id,id)
);
alter table fuel enable row level security;
grant select,insert,update on fuel to authenticated;
create policy see on fuel for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='instructor' and instructor_id=auth.uid()));
create policy add_row on fuel for insert with check ((access_role(school_id,true) in ('admin','office')) or (access_role(school_id,true)='instructor' and instructor_id=auth.uid() and vehicle_id in (select vehicle_id from assignments where instructor_id=auth.uid())));
create policy edit on fuel for update using ((access_role(school_id,true) in ('admin','office')) or (access_role(school_id,true)='instructor' and instructor_id=auth.uid() and vehicle_id in (select vehicle_id from assignments where instructor_id=auth.uid())));
create index on fuel(school_id,instructor_id);
create index on fuel(school_id,vehicle_id);
create trigger history after insert or update or delete on schools for each row execute function track();
create trigger history after insert or update or delete on members for each row execute function track();
create trigger history after insert or update or delete on licenses for each row execute function track();
create trigger history after insert or update or delete on instructors for each row execute function track();
create trigger version before insert or update on instructors for each row execute function bump();
create trigger history after insert or update or delete on vehicles for each row execute function track();
create trigger version before insert or update on vehicles for each row execute function bump();
create trigger history after insert or update or delete on assignments for each row execute function track();
create trigger version before insert or update on assignments for each row execute function bump();
create trigger history after insert or update or delete on packages for each row execute function track();
create trigger version before insert or update on packages for each row execute function bump();
create trigger history after insert or update or delete on students for each row execute function track();
create trigger version before insert or update on students for each row execute function bump();
create trigger history after insert or update or delete on identities for each row execute function track();
create trigger version before insert or update on identities for each row execute function bump();
create trigger history after insert or update or delete on documents for each row execute function track();
create trigger version before insert or update on documents for each row execute function bump();
create trigger history after insert or update or delete on exams for each row execute function track();
create trigger version before insert or update on exams for each row execute function bump();
create trigger history after insert or update or delete on templates for each row execute function track();
create trigger version before insert or update on templates for each row execute function bump();
create trigger history after insert or update or delete on series for each row execute function track();
create trigger version before insert or update on series for each row execute function bump();
create trigger history after insert or update or delete on charges for each row execute function track();
create trigger version before insert or update on charges for each row execute function bump();
create trigger history after insert or update or delete on payments for each row execute function track();
create trigger version before insert or update on payments for each row execute function bump();
create trigger history after insert or update or delete on printed for each row execute function track();
create trigger version before insert or update on printed for each row execute function bump();
create trigger history after insert or update or delete on lessons for each row execute function track();
create trigger version before insert or update on lessons for each row execute function bump();
create trigger history after insert or update or delete on trips for each row execute function track();
create trigger version before insert or update on trips for each row execute function bump();
create trigger history after insert or update or delete on fuel for each row execute function track();
create trigger version before insert or update on fuel for each row execute function bump();
create policy see on vehicles for select using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='instructor' and id in (select vehicle_id from assignments where instructor_id=auth.uid())));
-- Slotul NULL înseamnă resursă arhivată. Unicitatea rezolvă concurența.
create function capacity() returns trigger language plpgsql security definer set search_path=auto_ro,pg_temp as $$
declare l licenses;
begin
 if tg_table_name='licenses' then
  if exists(select from instructors where school_id=new.school_id and slot>new.max_instructors)
   or exists(select from vehicles where school_id=new.school_id and slot>new.max_vehicles)
   then raise exception 'Realocați sloturile înainte de reducerea limitei'; end if;
 elsif new.slot is not null then
  if access_role(new.school_id,true) is distinct from 'admin' then raise insufficient_privilege; end if;
  select * into strict l from licenses where school_id=new.school_id for update;
  if new.slot > (case when tg_table_name='vehicles' then l.max_vehicles else l.max_instructors end)
   then raise exception 'Limită de licență depășită'; end if;
 end if;
 return new;
end $$;
create trigger quota before insert or update on vehicles for each row execute function capacity();
create trigger quota before insert or update on instructors for each row execute function capacity();
create trigger quota before update on licenses for each row execute function capacity();

create function booking() returns trigger language plpgsql security definer set search_path=auto_ro,pg_temp as $$
declare d date:=(new.ends_at at time zone 'Europe/Bucharest')::date;
begin
 if coalesce(access_role(new.school_id,true),'') not in ('admin','office','instructor')
 or (access_role(new.school_id,true)='instructor' and new.instructor_id<>auth.uid())
 then raise insufficient_privilege; end if;
 if tg_op='UPDATE' and (new.starts_at,new.ends_at,new.instructor_id,new.vehicle_id,new.student_id)
 is not distinct from (old.starts_at,old.ends_at,old.instructor_id,old.vehicle_id,old.student_id)
 and old.status not in ('cancelled','late_cancel') then
  new.occupied:=old.occupied;
  if new.status<>'active' then return new; end if;
 end if;
 if not exists(select from vehicles v join assignments a on a.school_id=v.school_id and a.vehicle_id=v.id
 join instructors i on i.school_id=a.school_id and i.id=a.instructor_id
 join members m on m.school_id=i.school_id and m.user_id=i.id
 join students s on s.school_id=i.school_id and s.instructor_id=i.id
 where v.school_id=new.school_id and v.id=new.vehicle_id and i.id=new.instructor_id and s.id=new.student_id
 and v.slot is not null and i.slot is not null and m.enabled and v.itp>=d and v.rca>=d for share)
 then raise exception 'Alocare sau valabilitate incorectă'; end if;
 new.occupied:=tstzrange(new.starts_at,new.ends_at+make_interval(mins=>(select buffer_minutes from schools
 where school_id=new.school_id)),'[)');
 return new;
end $$;
create trigger schedule before insert or update on lessons for each row execute function booking();
create or replace function access_role(s uuid,w boolean default false) returns text language sql stable security definer set search_path='' as $$
 select m.role_name from auto_ro.members m join auto_ro.licenses l using(school_id)
 where m.school_id=s and m.user_id=auth.uid() and m.enabled
 and (m.role_name<>'instructor' or exists(select from auto_ro.instructors i
 where i.school_id=s and i.id=m.user_id and i.slot is not null)) and l.status<>'suspended'
 and (not w or (l.status in ('active','grace_period') and
 (statement_timestamp()<l.expires_at or (l.status='grace_period' and statement_timestamp()<l.grace_until))))
$$;
create table counters(
 school_id uuid, series_id uuid, last_number bigint not null, primary key(school_id,series_id),
 foreign key(school_id,series_id) references series(school_id,id)
);
alter table counters enable row level security;
create function numbering() returns trigger language plpgsql security definer set search_path=auto_ro,pg_temp as $$
begin
 if coalesce(access_role(new.school_id,true),'') not in ('admin','office') then raise insufficient_privilege; end if;
 new.number:=null;
 if new.series_id is not null then
  insert into counters values(new.school_id,new.series_id,1)
  on conflict(school_id,series_id) do update set last_number=counters.last_number+1 returning last_number into new.number;
 elsif new.payment_id is not null then raise exception 'Lipsește seria'; end if;
 return new;
end $$;
create trigger issue before insert on printed for each row execute function numbering();
create index on lessons(school_id,starts_at);
create index on students(school_id,status,surname);
create index on students(school_id,portal_id);
create index on documents(school_id,expires_on);
create index on payments(school_id,charge_id);
create index on fuel(school_id,vehicle_id,filled_at);
create view balances with (security_invoker=true) as
 select c.school_id,c.student_id,c.id,c.amount,coalesce(sum(p.amount),0) paid,
 case when coalesce(sum(p.amount),0)<=0 then 'neachitat' when sum(p.amount)>=c.amount then 'integral' else 'partial' end status
 from charges c left join payments p on p.school_id=c.school_id and p.charge_id=c.id group by c.school_id,c.id;
create view expirations with (security_invoker=true) as
 select school_id,id,kind,due,due-(now() at time zone 'Europe/Bucharest')::date days_left
 from vehicles cross join lateral (values('ITP',itp),('RCA',rca),('CASCO',casco),('Rovinietă',vignette),('Tahograf',tachograph)) x(kind,due)
 where slot is not null and due is not null
 union all select school_id,id,'Atestat',certificate_until,certificate_until-(now() at time zone 'Europe/Bucharest')::date
 from instructors where slot is not null and certificate_until is not null;
-- De la primul plin până la ultimul, incluzând alimentările parțiale intermediare.
create view consumption with (security_invoker=true) as
 with readings as (
 select *,sum(liters) over(partition by school_id,vehicle_id order by filled_at,id) total
 from fuel
 ), fills as (
 select *, km-lag(km) over w distance, total-lag(total) over w used
 from readings where full_tank window w as (partition by school_id,vehicle_id order by filled_at,id)
 )
 select school_id,vehicle_id,round(100*sum(used)/sum(distance),2) liters_per_100km
 from fills where distance>0 group by school_id,vehicle_id;
grant select on consumption,balances,expirations to authenticated;
revoke execute on all functions in schema auto_ro from public,anon,authenticated;
grant execute on function owner_access(),access_role(uuid,boolean),validate_key(uuid,text) to authenticated;
commit;
