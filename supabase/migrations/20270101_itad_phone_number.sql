-- The DigiLabs ITAD line is now 754-764-1538. Update the number in the intake
-- functions' customer-facing messages; nothing else in them changes.
-- create or replace keeps the existing owner and grants.
do $$
declare f record;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('itad_submit_intake', 'itad_submit_intake_core')
      and p.prosrc like '%754-274-6614%'
  loop
    execute replace(pg_get_functiondef(f.oid), '754-274-6614', '754-764-1538');
  end loop;
end $$;
