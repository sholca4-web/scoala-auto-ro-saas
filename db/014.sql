create or replace function auto_ro.owner_access() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auto_ro.owners where user_id=auth.uid())
 and exists(select from auth.sessions where user_id=auth.uid() and id::text=auth.jwt()->>'session_id')
 and (coalesce(auth.jwt()->>'aal','')='aal2' or
 (not exists(select from auth.mfa_factors where user_id=auth.uid() and status='verified')))
$$;

create or replace function auto_ro.register_device(secret text, label_in text, code text default '') returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); session_key uuid:=(auth.jwt()->>'session_id')::uuid;
 a auto_devices.accounts; d auto_devices.devices; n int; permit boolean; new_state text;
begin
 if not exists(select from auth.sessions where user_id=u and id=session_key) then return 'expired'; end if;
 if exists(select from auto_ro.owners where user_id=u) then
   if not auto_ro.owner_access() then return 'mfa'; end if;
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

