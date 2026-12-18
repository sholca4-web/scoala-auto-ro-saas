create schema auto_backup;
revoke all on schema auto_backup from public,anon,authenticated;
create table auto_backup.history(id bigint generated always as identity primary key, at_time timestamptz default now(), entity text, operation text, payload jsonb);
alter table auto_backup.history enable row level security;
create index on auto_backup.history(at_time);
do $$ declare t text; begin
for t in select tablename from pg_tables where schemaname='auto_ro' loop
execute format('insert into auto_backup.history(entity,operation,payload) select %L,''BASE'',to_jsonb(x) from auto_ro.%I x',t,t);
end loop;
end $$;
alter table auto_ro.schools add column brand_color text default '#5843d8' check(brand_color ~ '^#[0-9a-fA-F]{6}$');
alter table auto_ro.licenses add column archived_status text;
create or replace function auto_ro.owner_access() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auto_ro.owners where user_id=auth.uid())
 and exists(select from auth.sessions where user_id=auth.uid() and id::text=auth.jwt()->>'session_id')
 and (coalesce(auth.jwt()->>'aal','')='aal2' or not exists(select from auth.mfa_factors where user_id=auth.uid() and status='verified'))
$$;
create function auto_ro.owner_sessions() returns table(id uuid,created_at timestamptz,updated_at timestamptz,user_agent text)
language sql stable security definer set search_path='' as $$
select id,created_at,updated_at,user_agent from auth.sessions where user_id=auth.uid() and auto_ro.owner_access() order by updated_at desc
$$;
create table auto_ro.receipts(id uuid primary key default gen_random_uuid(),school_id uuid not null references auto_ro.schools,paid_on date not null check(paid_on<=current_date+1),amount numeric(12,2) not null check(amount>0 and amount<'NaN'::numeric));
create table auto_ro.admin_invites(id uuid primary key default gen_random_uuid(),school_id uuid not null references auto_ro.schools, email text not null,valid_until timestamptz default now()+interval '7 days',unique(school_id,email));
alter table auto_ro.receipts enable row level security;
alter table auto_ro.admin_invites enable row level security;
revoke all on auto_ro.receipts,auto_ro.admin_invites from public,anon,authenticated;
grant select on auto_ro.receipts,auto_ro.admin_invites to authenticated;
grant insert on auto_ro.receipts to authenticated;
grant delete on auto_ro.admin_invites to authenticated;
create policy manage on auto_ro.receipts for all using(auto_ro.owner_access());
create policy manage on auto_ro.admin_invites for all using(auto_ro.owner_access());
create policy owner_events on auto_ro.audit for select using(entity in ('receipts','admin_invites') and auto_ro.owner_access());
create trigger history after insert on auto_ro.receipts for each row execute function auto_ro.track();
create trigger history after insert or update or delete on auto_ro.admin_invites for each row execute function auto_ro.track();
create function auto_ro.invite_admin(s uuid, mail text) returns void language plpgsql security definer set search_path='' as $$
begin
if not auto_ro.owner_access() then raise insufficient_privilege; end if;
if trim(mail) !~ '^[^ @]+@[^ @]+[.][^ @]+$' then raise exception 'E-mail invalid'; end if;
insert into auto_ro.admin_invites(school_id,email) values(s,lower(trim(mail))) on conflict(school_id,email) do update set valid_until=excluded.valid_until;
end $$;
create function auto_ro.provision_email(s uuid,title text,mail text,secret_hash bytea,people int,cars int,expiry timestamptz)
returns void language plpgsql security invoker set search_path='' as $$
begin
if not auto_ro.owner_access() then raise insufficient_privilege; end if;
insert into auto_ro.schools(school_id,name) values(s,title);
insert into auto_ro.licenses(school_id,key_hash,max_instructors,max_vehicles,expires_at) values(s,secret_hash,people,cars,expiry);
perform auto_ro.invite_admin(s,mail);
end $$;
create function auto_ro.accept_admin() returns void language plpgsql security definer set search_path='' as $$
declare m text; r record; begin
select lower(email) into m from auth.users where id=auth.uid() and email_confirmed_at is not null;
for r in select * from auto_ro.admin_invites where email=m and valid_until>now() for update loop
insert into auto_ro.members(school_id,user_id,role_name,display_name) values(r.school_id,auth.uid(),'admin','Administrator') on conflict do nothing;
if exists(select from auto_ro.members where school_id=r.school_id and user_id=auth.uid() and role_name='admin' and enabled) then
delete from auto_ro.admin_invites where id=r.id;
end if;
end loop;
end $$;
create function auto_backup.capture() returns trigger language plpgsql security definer set search_path='' as $$
begin
insert into auto_backup.history(entity,operation,payload) values(tg_table_name,tg_op,to_jsonb(old));
return old;
end $$;
do $$ declare t text; begin
for t in select tablename from pg_tables where schemaname='auto_ro' and tablename not in ('audit','mutations') loop
execute format('create trigger save_previous after update or delete on auto_ro.%I for each row execute function auto_backup.capture()',t);
end loop;
end $$;
create function auto_ro.license_versions() returns table(version_id bigint,s uuid,saved timestamptz,state text,expiry timestamptz)
language sql stable security definer set search_path='' as $$
select id,(payload->>'school_id')::uuid,at_time,payload->>'status',(payload->>'expires_at')::timestamptz from auto_backup.history where entity='licenses' and auto_ro.owner_access() and at_time>now()-interval '30 days' order by id desc limit 200
$$;
create function auto_ro.restore_license(version_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare l auto_ro.licenses; begin
if not auto_ro.owner_access() then raise insufficient_privilege; end if;
select * into strict l from jsonb_populate_record(null::auto_ro.licenses,(select payload from auto_backup.history where entity='licenses' and id=version_id and at_time>now()-interval '30 days'));
update auto_ro.licenses set status=l.status,expires_at=l.expires_at,grace_until=l.grace_until,max_instructors=l.max_instructors,max_vehicles=l.max_vehicles,archived_status=l.archived_status where school_id=l.school_id;
if not found then raise exception 'Versiune indisponibilă'; end if;
end $$;
revoke all on function auto_ro.owner_sessions(),auto_ro.invite_admin,auto_ro.provision_email,auto_ro.accept_admin(),auto_ro.license_versions(),auto_ro.restore_license from public,anon;
grant execute on function auto_ro.owner_sessions(),auto_ro.invite_admin,auto_ro.provision_email,auto_ro.accept_admin(),auto_ro.license_versions(),auto_ro.restore_license to authenticated;

-- Copii zilnice în aceeași bază. Nu includ autentificarea sau fișiere externe.
create table auto_backup.daily(day date,entity text,rows_json jsonb not null, primary key(day,entity));
alter table auto_backup.daily enable row level security;
create function auto_backup.snapshot() returns void language plpgsql security definer set search_path='' as $$
declare t text; begin
for t in select tablename from pg_catalog.pg_tables where schemaname='auto_ro' loop
execute format('insert into auto_backup.daily select current_date,%L,coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb) from auto_ro.%I x on conflict do nothing',t,t);
end loop;
delete from auto_backup.daily where day<=current_date-30;
delete from auto_backup.history where at_time<now()-interval '30 days' and operation<>'BASE';
end $$;
revoke all on function auto_backup.snapshot(),auto_backup.capture() from public,anon,authenticated;
select auto_backup.snapshot();
do $$ begin
if exists(select from pg_available_extensions where name='pg_cron') then
create extension if not exists pg_cron;
perform cron.schedule('auto-ro-daily','15 2 * * *','select auto_backup.snapshot()');
end if;
end $$;
