begin;
set local search_path=auto_ro,public;
create function advance_km() returns trigger language plpgsql security definer set search_path=auto_ro,pg_temp as $$
begin
 update vehicles set km=new.km_end where school_id=new.school_id and id=new.vehicle_id and km<new.km_end;
 return null;
end $$;
create trigger km after insert on trips for each row execute function advance_km();
revoke execute on function advance_km from public;
create unique index active_driver on lessons(school_id,instructor_id) where status='active';
create unique index active_car on lessons(school_id,vehicle_id) where status='active';
commit;
