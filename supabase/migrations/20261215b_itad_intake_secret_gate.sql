-- Gate the public intake RPC behind a secret only the website's server knows.
-- Bots that call /rest/v1/rpc/itad_submit_intake directly (skipping the form and
-- its Cloudflare Turnstile check) don't have it, so they are refused.
-- Inactive until a row ('intake_secret', ...) exists in itad_settings.
-- Rollout: set ITAD_INTAKE_SECRET in Netlify and deploy FIRST, then insert the row.

create table if not exists public.itad_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.itad_settings enable row level security;   -- no policies: only security-definer functions read it
revoke all on table public.itad_settings from anon, authenticated;

alter function public.itad_submit_intake(jsonb) rename to itad_submit_intake_core;
revoke all on function public.itad_submit_intake_core(jsonb) from public, anon, authenticated;

create or replace function public.itad_submit_intake(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  select value into s from public.itad_settings where key = 'intake_secret';
  if s is not null and coalesce(p->>'intake_secret', '') <> s then
    raise exception 'We couldn''t accept this request online. Please call 754-274-6614 and we''ll take it over the phone.';
  end if;
  return public.itad_submit_intake_core(p - 'intake_secret');
end $$;
revoke all on function public.itad_submit_intake(jsonb) from public;
grant execute on function public.itad_submit_intake(jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
