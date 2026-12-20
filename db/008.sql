create table auto_ro.ci_copies (
 school_id uuid not null, student_id uuid not null,
 photo text not null check(length(photo) between 30 and 3000000 and left(photo,23)='data:image/jpeg;base64,'),
 primary key(school_id,student_id),
 foreign key(school_id,student_id) references auto_ro.students(school_id,id) on delete cascade
);
alter table auto_ro.ci_copies enable row level security;
revoke all on auto_ro.ci_copies from public, anon, authenticated;
grant select,insert,delete on auto_ro.ci_copies to authenticated;
create policy manage_ci on auto_ro.ci_copies for all to authenticated
 using (auto_ro.access_role(school_id,true) in ('admin','office'))
 with check (auto_ro.access_role(school_id,true) in ('admin','office'));
