-- The existing "quota" trigger runs first and locks the school's license.
-- A vehicle's slot represents capacity, not its identity.
create function auto_ro.resolve_vehicle_slot() returns trigger
language plpgsql security invoker set search_path='' as $$
declare available integer;
begin
 if new.slot is null or new.slot < 1 then return new; end if;
 if tg_op='UPDATE' and new.slot is not distinct from old.slot then return new; end if;
 if not exists(select from auto_ro.vehicles v where v.school_id=new.school_id and v.slot=new.slot and v.id<>new.id) then return new; end if;
 if tg_op='UPDATE' and old.slot is not null then
   new.slot:=old.slot;
   return new;
 end if;
 select min(candidate) into available
 from (select 1 as candidate union all select v.slot+1 from auto_ro.vehicles v
       where v.school_id=new.school_id and v.slot is not null and v.slot<2147483647) slots
 join auto_ro.licenses l on l.school_id=new.school_id and candidate<=l.max_vehicles
 where not exists(select from auto_ro.vehicles v where v.school_id=new.school_id and v.slot=candidate);
 if available is null then
   raise exception 'Toate locurile pentru vehicule sunt ocupate. Eliberează un loc sau mărește limita licenței.';
 end if;
 new.slot:=available;
 return new;
end $$;
revoke all on function auto_ro.resolve_vehicle_slot() from public,anon,authenticated;
create trigger resolve_vehicle_slot before insert or update of slot on auto_ro.vehicles
 for each row execute function auto_ro.resolve_vehicle_slot();
