-- Stage protection until the compatible web client is live.
create schema auto_devices;
revoke all on schema auto_devices from public,anon,authenticated;
create table auto_devices.activation(enabled boolean primary key check(enabled));
create table auto_devices.accounts(
 uid uuid primary key references auth.users on delete cascade,
 cap integer not null default 2 check(cap between 1 and 100),
 blocked boolean not null default false, manual boolean not null default false,
 invitation bytea, expires timestamptz);
create table auto_devices.devices(
 id uuid primary key default gen_random_uuid(), uid uuid not null references auto_devices.accounts on delete cascade,
 fingerprint bytea not null, label text not null, seen timestamptz not null default now(),
 state text not null check(state in ('approved','pending','revoked')), unique(uid,fingerprint));
create table auto_devices.links(
 sid uuid primary key,
 device uuid not null references auto_devices.devices on delete cascade);
create index on auto_devices.links(device);
revoke all on all tables in schema auto_devices from public,anon,authenticated;

create or replace function auto_ro.owner_access() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auto_ro.owners where user_id=auth.uid())
 and exists(select from auth.sessions where user_id=auth.uid() and id::text=auth.jwt()->>'session_id')
 and (coalesce(auth.jwt()->>'aal','')='aal2' or
 (not exists(select from auto_devices.activation) and not exists(select from auth.mfa_factors where user_id=auth.uid() and status='verified')))
$$;

create function auto_devices.allowed() returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from auto_devices.activation) or auto_ro.owner_access() or exists(
 select from auto_devices.links l join auto_devices.devices d on d.id=l.device
 join auto_devices.accounts a using(uid)
 where exists(select from auth.sessions s where s.id=l.sid and s.user_id=d.uid) and l.sid=(auth.jwt()->>'session_id')::uuid and d.uid=auth.uid() and d.state='approved' and not a.blocked)
$$;
create or replace function auto_ro.access_role(s uuid,w boolean default false) returns text language sql stable security definer set search_path='' as $$
 select m.role_name from auto_ro.members m join auto_ro.licenses l using(school_id)
 where m.school_id=s and m.user_id=auth.uid() and m.enabled and (select auto_devices.allowed())
 and (m.role_name<>'instructor' or exists(select from auto_ro.instructors i
 where i.school_id=s and i.id=m.user_id and i.slot is not null)) and l.status<>'suspended'
 and (not w or (l.status in ('active','grace_period') and
 (statement_timestamp()<l.expires_at or (l.status='grace_period' and statement_timestamp()<l.grace_until))))
$$;

create function auto_ro.register_device(secret text, label_in text, code text default '') returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); session_key uuid:=(auth.jwt()->>'session_id')::uuid;
 a auto_devices.accounts; d auto_devices.devices; n int; permit boolean; new_state text;
begin
 if not exists(select from auth.sessions where user_id=u and id=session_key) then return 'expired'; end if;
 if exists(select from auto_ro.owners where user_id=u) then
   if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa'; end if;
   return 'approved';
 end if;
 if not exists(select from auto_ro.members where user_id=u and enabled) then return 'unknown'; end if;
 if secret is null or length(secret)<>72 then raise exception 'Dispozitiv invalid'; end if;
 insert into auto_devices.accounts(uid) values(u) on conflict do nothing;
 select * into a from auto_devices.accounts where uid=u for update;
 if a.blocked then return 'blocked'; end if;
 select * into d from auto_devices.devices where uid=u and fingerprint=sha256(convert_to(secret,'UTF8'));
 if exists(select from auto_devices.links where sid=session_key and device is distinct from d.id) then return 'expired'; end if;
 if d.state='revoked' then return 'revoked'; end if;
 if d.state is distinct from 'approved' then
   select count(*) into n from auto_devices.devices where uid=u and state='approved';
   permit:=coalesce(a.expires>now() and a.invitation=sha256(convert_to(upper(trim(code)),'UTF8')),false);
   if permit or (not a.manual and n<a.cap and d.id is null) then
     if n>=100 then return 'limit'; end if;
     new_state:='approved';
     if permit then update auto_devices.accounts set invitation=null,expires=null,cap=greatest(cap,n+1) where uid=u; end if;
   else
     if d.id is null and (select count(*) from auto_devices.devices where uid=u and state='pending')>=10 then return 'limit'; end if;
     new_state:='pending';
   end if;
   insert into auto_devices.devices(uid,fingerprint,label,state)
   values(u,sha256(convert_to(secret,'UTF8')),left(coalesce(label_in,'Browser'),80),new_state)
   on conflict(uid,fingerprint) do update set state=excluded.state,seen=now() returning * into d;
 elsif d.seen<now()-interval '1 minute' then
   update auto_devices.devices set seen=now() where id=d.id;
 end if;
 if d.state='approved' then
   insert into auto_devices.links values(session_key,d.id) on conflict do nothing;
   delete from auto_devices.links l where l.device=d.id and not exists(select from auth.sessions s where s.id=l.sid);
   return 'approved';
 end if;
 return 'pending:'||left(d.id::text,8);
end $$;

create function auto_ro.device_panel() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not auto_ro.owner_access() or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise insufficient_privilege; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object(
 'uid',u.id,'email',u.email,'schools',u.names,'cap',coalesce(a.cap,2),'blocked',coalesce(a.blocked,false),
 'manual',coalesce(a.manual,false),'devices',(select coalesce(jsonb_agg(jsonb_build_object(
 'id',d.id,'label',d.label,'seen',d.seen,'state',d.state) order by d.seen desc),'[]') from auto_devices.devices d where d.uid=u.id)
 ) order by u.email),'[]') from (
 select x.id,x.email,string_agg(s.name||' · '||m.display_name,' / ') as names
 from auth.users x join auto_ro.members m on x.id=m.user_id join auto_ro.schools s using(school_id)
 where not exists(select from auto_ro.owners where user_id=x.id) group by x.id,x.email
 ) u left join auto_devices.accounts a on a.uid=u.id);
end $$;

create function auto_ro.device_action(target uuid, act text, item uuid default null, amount int default null)
returns text language plpgsql security definer set search_path='' as $$
declare a auto_devices.accounts; n int; token text;
begin
 if not auto_ro.owner_access() or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise insufficient_privilege; end if;
 if exists(select from auto_ro.owners where user_id=target) or not exists(select from auto_ro.members where user_id=target) then raise insufficient_privilege; end if;
 insert into auto_devices.accounts(uid) values(target) on conflict do nothing;
 select * into a from auto_devices.accounts where uid=target for update;
 select count(*) into n from auto_devices.devices where uid=target and state='approved';
 if act='invite' then
   if a.blocked or n>=100 then raise exception 'Cont blocat sau limită atinsă'; end if;
   token:=upper(left(replace(gen_random_uuid()::text,'-',''),16));
   update auto_devices.accounts set invitation=sha256(convert_to(token,'UTF8')),expires=now()+interval '10 minutes' where uid=target;
   return token;
 elsif act='limit' then
   if amount<n or amount not between 1 and 100 then raise exception 'Revocă întâi dispozitivele care depășesc limita.'; end if;
   update auto_devices.accounts set cap=amount,invitation=null where uid=target;
 elsif act in ('block','unblock','manual','auto') then
   update auto_devices.accounts set blocked=case when act in ('block','unblock') then act='block' else blocked end,
   manual=case when act in ('manual','auto') then act='manual' else manual end,invitation=null where uid=target;
 elsif act in ('approve','revoke') then
   update auto_devices.devices set state=case when act='approve' then 'approved' else 'revoked' end
   where id=item and uid=target and (act='revoke' or state<>'approved');
   if not found then raise exception 'Actualizează lista.'; end if;
   update auto_devices.accounts set cap=case when act='approve' then greatest(cap,n+1) else cap end,
   manual=manual or act='revoke', invitation=null where uid=target;
 else raise insufficient_privilege;
 end if;
 return 'ok';
end $$;
revoke all on function auto_ro.register_device,auto_ro.device_panel,auto_ro.device_action from public,anon;
grant execute on function auto_ro.register_device,auto_ro.device_panel,auto_ro.device_action to authenticated;
