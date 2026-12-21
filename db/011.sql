create or replace function auto_ro.provision_email(s uuid,title text,mail text,secret_hash bytea,people int,cars int,expiry timestamptz)
returns void language plpgsql security invoker set search_path='' as $$
begin
if not auto_ro.owner_access() then raise insufficient_privilege; end if;
insert into auto_ro.schools(school_id,name) values(s,title);
insert into auto_ro.licenses(school_id,key_hash,max_instructors,max_vehicles,expires_at) values(s,secret_hash,people,cars,expiry);
if nullif(trim(mail),'') is not null then perform auto_ro.invite_admin(s,mail); end if;
end $$;

create function auto_ro.managed_school_ids() returns setof uuid language sql stable security definer set search_path='' as $$
 select distinct school_id from auto_ro.members where enabled and role_name='admin' and (select auto_ro.owner_access())
$$;
revoke all on function auto_ro.managed_school_ids() from public,anon;
grant execute on function auto_ro.managed_school_ids() to authenticated;
