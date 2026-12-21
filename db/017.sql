-- Only simulator commands and synthetic profile identifiers. No login material or student payload.
alter table auto_ro.modules add column arr_connect boolean not null default false;
create schema auto_connect;
revoke all on schema auto_connect from public,anon,authenticated;
create table auto_connect.pairs(
 id uuid primary key default gen_random_uuid(),school uuid not null references auto_ro.schools,
 actor uuid not null references auth.users,device uuid not null,installation uuid not null,
 active boolean not null default true,unique(school,actor,device,installation));
create table auto_connect.jobs(
 id uuid primary key default gen_random_uuid(),pair uuid not null references auto_connect.pairs,
 request uuid not null,kind text not null check(kind in ('read','fill','conflict','captcha','changed','uncertain')),
 profile text not null check(profile in ('a','b')),created timestamptz not null default clock_timestamp(),
 state text not null default 'queued' check(state in ('queued','uncertain','done','conflict','captcha','changed','closed','cancelled')),
 started timestamptz,finished timestamptz,unique(pair,request));
create unique index arr_one_pending on auto_connect.jobs(pair,profile,kind) where state in ('queued','uncertain');
create index arr_recent on auto_connect.jobs(pair,created desc);
alter table auto_connect.pairs enable row level security;
alter table auto_connect.jobs enable row level security;
revoke all on all tables in schema auto_connect from public,anon,authenticated;

create function auto_ro.arr_sim(s uuid,installation_id uuid,cmd text,request_id uuid default null,mode_name text default null,fixture text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); dev uuid; link auto_connect.pairs; j auto_connect.jobs; enabled boolean; result jsonb;
begin
 if installation_id is null or auto_ro.access_role(s,true) is distinct from 'admin' then raise insufficient_privilege;end if;
 select d.id into dev from auto_devices.links l join auto_devices.devices d on d.id=l.device
 join auto_devices.accounts a on a.uid=d.uid join auth.sessions ts on ts.id=l.sid and ts.user_id=u
 where d.uid=u and d.state='approved' and not a.blocked and l.sid::text=auth.jwt()->>'session_id';
 -- Super Admin sessions use the existing owner gate in place of a device link.
 if dev is null and auto_ro.owner_access() then dev:=u; end if;
 if dev is null then raise insufficient_privilege; end if;
 select arr_connect into enabled from auto_ro.modules where school_id=s for share;
 if enabled is not true then return jsonb_build_object('enabled',false); end if;
 if cmd='pair' then
 insert into auto_connect.pairs(school,actor,device,installation) values(s,u,dev,installation_id)
 on conflict (school,actor,device,installation) do update set active=true;
 end if;
 select * into link from auto_connect.pairs where school=s and actor=u and device=dev and installation=installation_id for update;
 if link.active is not true then return jsonb_build_object('enabled',true,'paired',false);end if;
 if cmd='unpair' then
 update auto_connect.pairs set active=false where id=link.id;
 update auto_connect.jobs set state='cancelled',finished=now() where pair=link.id and state='queued';
 return jsonb_build_object('enabled',true,'paired',false);
 elsif cmd='add' then
 if request_id is null or mode_name is null or fixture is null then raise exception 'Cerere incompletă';end if;
 insert into auto_connect.jobs(pair,request,kind,profile)values(link.id,request_id,mode_name,fixture) on conflict do nothing;
 if not found then return jsonb_build_object('duplicate',true);end if;
 elsif cmd='claim' then
 -- No lease expiry: a lost response may have already caused an effect.
 if exists(select from auto_connect.jobs where pair=link.id and state='uncertain') then return '{}'::jsonb;end if;
 select * into j from auto_connect.jobs where pair=link.id and state='queued' order by created,id limit 1 for update;
 if not found then return '{}'::jsonb; end if;
 update auto_connect.jobs set state='uncertain',started=clock_timestamp() where id=j.id;
 return jsonb_build_object('job',jsonb_build_object('id',j.id,'kind',j.kind,'profile',j.profile,'installation',installation_id));
 elsif cmd='finish' then
 update auto_connect.jobs set state=mode_name,finished=clock_timestamp() where pair=link.id and id=request_id and state='uncertain'
 and (mode_name in ('changed','captcha','conflict') or (mode_name='done' and kind in ('fill','read')));
 if not found then raise exception 'Rezultat neacceptat';end if;
 elsif cmd='close' then
 update auto_connect.jobs set state='closed',finished=clock_timestamp() where pair=link.id and id=request_id and state='uncertain';
 elsif cmd='cancel' then
 update auto_connect.jobs set state='cancelled',finished=clock_timestamp() where pair=link.id and id=request_id and state='queued';
 elsif cmd not in ('status','pair') or cmd is null then raise exception 'Comandă necunoscută';
 end if;
 select coalesce(jsonb_agg(x),'[]'::jsonb) into result from
 (select id,kind,profile,state,created from auto_connect.jobs where pair=link.id
 order by (state in ('queued','uncertain')) desc,created desc limit 30)x;
 return jsonb_build_object('enabled',true,'paired',true,'jobs',result);
end $$;
revoke all on function auto_ro.arr_sim(uuid,uuid,text,uuid,text,text) from public,anon;
grant execute on function auto_ro.arr_sim(uuid,uuid,text,uuid,text,text) to authenticated;

alter table auto_ro.vehicles add column make text, add column model text,
 add column photo text check (length(photo)<=180000 and photo ~ '^data:image/webp;base64,[A-Za-z0-9+/]+=*$');
