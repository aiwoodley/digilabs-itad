-- Let ITAD admins delete an item the client declared on a job (itad_job_lines).
-- Declared lines are intake estimates, not custody records; the existing audit trigger
-- keeps a full copy of every deleted row in itad_audit_log. Devices stay void-only.
drop policy if exists itad_job_lines_admin_delete on public.itad_job_lines;
create policy itad_job_lines_admin_delete on public.itad_job_lines
  for delete to authenticated using (public.itad_is_admin());
grant delete on public.itad_job_lines to authenticated;
