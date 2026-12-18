begin;
set local search_path=auto_ro,public;
-- Identificatorii sunt unici numai în interiorul școlii.

alter policy see on identities using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where students.school_id=identities.school_id and portal_id=auth.uid())));

alter policy see on documents using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where students.school_id=documents.school_id and portal_id=auth.uid())));

alter policy see on exams using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where students.school_id=exams.school_id and portal_id=auth.uid())) or (access_role(school_id)='instructor' and student_id in (select id from students where students.school_id=exams.school_id and instructor_id=auth.uid())));

alter policy see on charges using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where students.school_id=charges.school_id and portal_id=auth.uid())));

alter policy see on payments using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='student' and student_id in (select id from students where students.school_id=payments.school_id and portal_id=auth.uid())));

alter policy see on lessons using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='instructor' and instructor_id=auth.uid()) or (access_role(school_id)='student' and student_id in (select id from students where students.school_id=lessons.school_id and portal_id=auth.uid())));

alter policy add_row on lessons with check ((access_role(school_id,true) in ('admin','office')) or ((access_role(school_id,true)='instructor' and instructor_id=auth.uid()) and vehicle_id in (select vehicle_id from assignments where assignments.school_id=lessons.school_id and instructor_id=auth.uid()) and (access_role(school_id,true)='instructor' and student_id in (select id from students where students.school_id=lessons.school_id and instructor_id=auth.uid()))));

alter policy edit on lessons using ((access_role(school_id,true) in ('admin','office')) or ((access_role(school_id,true)='instructor' and instructor_id=auth.uid()) and vehicle_id in (select vehicle_id from assignments where assignments.school_id=lessons.school_id and instructor_id=auth.uid()) and (access_role(school_id,true)='instructor' and student_id in (select id from students where students.school_id=lessons.school_id and instructor_id=auth.uid()))));

alter policy add_row on trips with check ((access_role(school_id,true) in ('admin','office')) or (access_role(school_id,true)='instructor' and instructor_id=auth.uid() and vehicle_id in (select vehicle_id from assignments where assignments.school_id=trips.school_id and instructor_id=auth.uid())));

alter policy edit on trips using ((access_role(school_id,true) in ('admin','office')) or (access_role(school_id,true)='instructor' and instructor_id=auth.uid() and vehicle_id in (select vehicle_id from assignments where assignments.school_id=trips.school_id and instructor_id=auth.uid())));

alter policy add_row on fuel with check ((access_role(school_id,true) in ('admin','office')) or (access_role(school_id,true)='instructor' and instructor_id=auth.uid() and vehicle_id in (select vehicle_id from assignments where assignments.school_id=fuel.school_id and instructor_id=auth.uid())));

alter policy edit on fuel using ((access_role(school_id,true) in ('admin','office')) or (access_role(school_id,true)='instructor' and instructor_id=auth.uid() and vehicle_id in (select vehicle_id from assignments where assignments.school_id=fuel.school_id and instructor_id=auth.uid())));

alter policy see on vehicles using ((access_role(school_id) in ('admin','office')) or (access_role(school_id)='instructor' and id in (select vehicle_id from assignments where assignments.school_id=vehicles.school_id and instructor_id=auth.uid())));

-- Expune doar starea necesară membrului, fără cheia licenței.
create function my_schools() returns table(school_id uuid,name text,role_name text,display_name text,status text,expires_at timestamptz,grace_until timestamptz)
language sql stable security definer set search_path='' as $$
 select s.school_id,s.name,m.role_name,m.display_name,l.status,l.expires_at,l.grace_until
 from auto_ro.members m join auto_ro.schools s on s.school_id=m.school_id
 join auto_ro.licenses l on l.school_id=m.school_id
 where m.user_id=auth.uid() and auto_ro.access_role(m.school_id)=m.role_name
 order by s.name,s.school_id
$$;
revoke all on function my_schools() from public;
grant execute on function my_schools() to authenticated;
commit;
