-- Only school-specific scanned layouts, no access to student records.
create policy owner_scan_read on auto_ro.templates for select to authenticated using (kind='scan-'||id::text and auto_ro.owner_access());
create policy owner_scan_add on auto_ro.templates for insert to authenticated with check (kind='scan-'||id::text and auto_ro.owner_access());
create policy owner_scan_edit on auto_ro.templates for update to authenticated using (kind='scan-'||id::text and auto_ro.owner_access()) with check (kind='scan-'||id::text and auto_ro.owner_access());
