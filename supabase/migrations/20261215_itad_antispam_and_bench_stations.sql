-- 1) Stop bot submissions to the public intake RPC.
-- 2) Bench stations (Raspberry Pi twin) write scanned devices + custody moves into the ledger.
--
-- Spam is checked INSIDE itad_submit_intake because bots call the RPC directly
-- with the public anon key; nothing in the web form can stop that.

-- ================================================================ spam quarantine
alter table public.itad_jobs drop constraint if exists itad_jobs_status_check;
alter table public.itad_jobs add constraint itad_jobs_status_check
  check (status in ('new','quoted','scheduled','picked_up','received','processing','closed','cancelled','spam'));
alter table public.itad_jobs add column if not exists spam_reason text;
alter table public.itad_jobs add column if not exists submit_ip text;
create index if not exists itad_jobs_created_idx on public.itad_jobs (created_at);

-- "ptyEhyUmERTzGyRl": one long token of letters with capitals scattered inside.
create or replace function public.itad_looks_random(t text) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(t, '') ~ '^[A-Za-z]{10,}$'
     and length(regexp_replace(substr(t, 2), '[^A-Z]', '', 'g')) >= 2
$$;

create or replace function public.itad_submit_intake(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  j public.itad_jobs;
  line jsonb;
  i int := 0;
  v_types text[];
  v_flags text[] := '{}';
  v_industry text := left(nullif(trim(p->>'industry'), ''), 60);
  v_client text := p->>'client_type';
  v_email text := left(lower(trim(p->>'email')), 160);
  v_phone_digits text := regexp_replace(coalesce(p->>'phone', ''), '\D', '', 'g');
  v_zip text := trim(coalesce(p->>'zip', ''));
  v_notes text := lower(coalesce(p->>'customer_notes', ''));
  v_pref date;
  v_dead date;
  v_ip text := left(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1), 64);
  v_spam text := null;
  reject constant text := 'We couldn''t accept this request online. Please call 754-274-6614 and we''ll take it over the phone.';
begin
  -- ---- bot traps (hard reject, no row written)
  if coalesce(trim(p->>'website'), '') <> '' then raise exception '%', reject; end if;               -- honeypot field
  if public.itad_looks_random(p->>'contact_name') or public.itad_looks_random(p->>'city')
     or public.itad_looks_random(p->>'address') or public.itad_looks_random(p->>'customer_notes') then
    raise exception '%', reject;
  end if;
  begin
    v_pref := nullif(p->>'preferred_date', '')::date;
    v_dead := nullif(p->>'deadline', '')::date;
  exception when others then raise exception '%', reject;
  end;
  if (v_pref is not null and (v_pref < current_date - 1 or v_pref > current_date + 400))
     or (v_dead is not null and (v_dead < current_date - 1 or v_dead > current_date + 400)) then
    raise exception 'Please choose a date between today and next year.';
  end if;
  if v_zip <> '' and v_zip !~ '^\d{5}$' then raise exception 'Please enter a 5-digit ZIP code.'; end if;
  if v_phone_digits <> '' and length(v_phone_digits) not between 10 and 11 then
    raise exception 'Please enter a 10-digit phone number.';
  end if;

  -- ---- rate limits
  if (select count(*) from public.itad_jobs where source = 'web' and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'We''re receiving a lot of requests right now. Please call 754-274-6614.';
  end if;
  if v_ip <> '' and (select count(*) from public.itad_jobs where submit_ip = v_ip and created_at > now() - interval '1 hour') >= 5 then
    raise exception '%', reject;
  end if;
  if (select count(*) from public.itad_jobs where source = 'web' and created_at > now() - interval '24 hours'
        and ((v_email <> '' and email = v_email)
          or (v_phone_digits <> '' and regexp_replace(coalesce(phone, ''), '\D', '', 'g') = v_phone_digits))) >= 3 then
    raise exception 'We already have your request. We''ll be in touch, or call 754-274-6614.';
  end if;

  -- ---- soft signals: keep the row but quarantine it as spam
  if v_notes ~ '(bid ?list|we buy used|buyer of used|wholesale|inventory (list|emails)|price list|backlink|seo services|guest post|crypto)' then
    v_spam := 'solicitation';
  elsif v_zip ~ '^\d{5}$' and (v_zip::int < 32000 or v_zip::int > 34999) then
    v_spam := 'zip outside Florida';
  end if;

  -- ---- original validation
  if v_client not in ('individual','business') then raise exception 'Choose individual or business.'; end if;
  if coalesce(trim(p->>'contact_name'), '') = '' then raise exception 'Your name is required.'; end if;
  if coalesce(trim(p->>'phone'), '') = '' and coalesce(trim(p->>'email'), '') = '' then raise exception 'A phone number or email is required.'; end if;
  if v_client = 'business' and coalesce(trim(p->>'business_name'), '') = '' then raise exception 'Business name is required.'; end if;
  if not (coalesce((p->>'attest_owner')::boolean, false) and coalesce((p->>'attest_authorized')::boolean, false)
          and coalesce((p->>'attest_destruction')::boolean, false) and coalesce((p->>'attest_backup')::boolean, false)
          and coalesce((p->>'attest_privacy')::boolean, false)) then
    raise exception 'Please confirm all of the statements at the bottom of the form.';
  end if;
  if jsonb_typeof(p->'lines') <> 'array' or jsonb_array_length(p->'lines') = 0 then raise exception 'Add at least one device.'; end if;
  if jsonb_array_length(p->'lines') > 60 then raise exception 'Too many device lines; call us for large inventories.'; end if;

  select coalesce(array_agg(left(x, 30)), '{}') into v_types
  from jsonb_array_elements_text(coalesce(p->'data_types', '[]'::jsonb)) x
  where x in ('none','personal','health','financial','student','customer','employee','government','unsure');

  if 'health' = any(v_types) or v_industry = 'healthcare' then v_flags := array_append(v_flags, 'HIPAA'); end if;
  if 'financial' = any(v_types) or v_industry = 'finance' then v_flags := array_append(v_flags, 'GLBA'); end if;
  if 'student' = any(v_types) or v_industry = 'education' then v_flags := array_append(v_flags, 'FERPA'); end if;
  if v_industry = 'government' or 'government' = any(v_types) then v_flags := array_append(v_flags, 'GOVT'); end if;
  if 'personal' = any(v_types) or 'customer' = any(v_types) or 'employee' = any(v_types) then v_flags := array_append(v_flags, 'FIPA'); end if;

  insert into public.itad_jobs (
    source, status, spam_reason, submit_ip, client_type, business_name, industry, contact_name, contact_title, email, phone, preferred_contact,
    address, city, state, zip, service_type, preferred_date, deadline, site_access, pallet_estimate, po_number,
    onsite_contact, data_types, destruction_preference, wants_serialized_cert, needs_partner_certs,
    resale_share_interest, equipment_leased, lessor_name, attest_owner, attest_authorized, attest_destruction,
    attest_backup, attest_privacy, attested_at, attested_user_agent, regulatory_flags, baa_required, customer_notes)
  values (
    'web', case when v_spam is null then 'new' else 'spam' end, v_spam, nullif(v_ip, ''),
    v_client, left(p->>'business_name', 160), v_industry, left(trim(p->>'contact_name'), 120), left(p->>'contact_title', 80),
    v_email, left(p->>'phone', 40), left(p->>'preferred_contact', 20),
    left(p->>'address', 200), left(p->>'city', 80), coalesce(left(nullif(p->>'state',''), 2), 'FL'), left(v_zip, 10),
    case when p->>'service_type' = 'dropoff' then 'dropoff' else 'pickup' end,
    v_pref, v_dead,
    left(p->>'site_access', 300), left(p->>'pallet_estimate', 60), left(p->>'po_number', 60), left(p->>'onsite_contact', 160),
    v_types,
    case when p->>'destruction_preference' in ('wipe_ok','shred_only','onsite_shred','unsure') then p->>'destruction_preference' else 'unsure' end,
    coalesce((p->>'wants_serialized_cert')::boolean, true), coalesce((p->>'needs_partner_certs')::boolean, false),
    coalesce((p->>'resale_share_interest')::boolean, false), coalesce((p->>'equipment_leased')::boolean, false),
    left(p->>'lessor_name', 160), true, true, true, true, true, now(), left(p->>'user_agent', 300),
    v_flags, 'HIPAA' = any(v_flags), left(p->>'customer_notes', 2000))
  returning * into j;

  for line in select * from jsonb_array_elements(p->'lines') loop
    i := i + 1;
    if coalesce(trim(line->>'device_type'), '') = '' then continue; end if;
    insert into public.itad_job_lines (job_id, line_number, device_type, quantity, brand_model, approx_age, powers_on,
      condition, storage_inside, lock_status, battery_issue, crt, notes)
    values (j.id, i, left(line->>'device_type', 60),
      greatest(1, least(coalesce(nullif(line->>'quantity','')::int, 1), 100000)),
      left(line->>'brand_model', 120), left(line->>'approx_age', 30),
      case when line->>'powers_on' in ('yes','no','unknown') then line->>'powers_on' else 'unknown' end,
      left(line->>'condition', 40),
      case when line->>'storage_inside' in ('yes','no','removed','unknown') then line->>'storage_inside' else 'unknown' end,
      case when line->>'lock_status' in ('none','released','locked','unknown') then line->>'lock_status' else 'unknown' end,
      coalesce((line->>'battery_issue')::boolean, false), coalesce((line->>'crt')::boolean, false),
      left(line->>'notes', 500));
  end loop;

  insert into public.itad_custody_events (job_id, event_type, actor, notes)
  values (j.id, 'note', 'website',
          case when v_spam is null then 'Intake submitted online; attestations accepted.'
               else 'Quarantined as spam (' || v_spam || ').' end);

  -- '~' tells the web app not to send a confirmation email to a quarantined sender.
  return case when v_spam is null then j.job_number else '~' || j.job_number end;
end $$;
revoke all on function public.itad_submit_intake(jsonb) from public;
grant execute on function public.itad_submit_intake(jsonb) to anon, authenticated;

-- ================================================================ bench stations
create table if not exists public.itad_stations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  location text,
  active boolean not null default true,
  added_at timestamptz not null default now()
);
alter table public.itad_stations enable row level security;
drop policy if exists itad_stations_admin on public.itad_stations;
create policy itad_stations_admin on public.itad_stations for all to authenticated
  using (public.itad_is_admin()) with check (public.itad_is_admin());

-- Retries from the Pi's offline queue must not double-log a move.
create table if not exists public.itad_station_events (
  event_id uuid primary key,
  station_id uuid not null references public.itad_stations(user_id),
  received_at timestamptz not null default now(),
  kind text not null,
  payload jsonb not null,
  result jsonb
);
alter table public.itad_station_events enable row level security;
drop policy if exists itad_station_events_admin_read on public.itad_station_events;
create policy itad_station_events_admin_read on public.itad_station_events for select to authenticated using (public.itad_is_admin());

create or replace function public.itad_station_name() returns text
language sql stable security definer set search_path = public as $$
  select name from public.itad_stations where user_id = auth.uid() and active
$$;

-- Custody events written by a station are signed with the station's name.
create or replace function public.itad_actor() returns text language sql stable security definer set search_path = public as $$
  select coalesce((select display_name from public.itad_admins where user_id = auth.uid()),
                  (select 'Station: ' || name from public.itad_stations where user_id = auth.uid() and active),
                  'system');
$$;

create or replace function public.itad_station_jobs() returns table (
  job_number text, label text, status text, expected_devices bigint, logged_devices bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.itad_station_name() is null and not public.itad_is_admin() then raise exception 'Not a registered bench station.'; end if;
  return query
    select j.job_number, coalesce(nullif(j.business_name, ''), j.contact_name), j.status,
           (select coalesce(sum(l.quantity), 0) from public.itad_job_lines l where l.job_id = j.id)::bigint,
           (select count(*) from public.itad_assets a where a.job_id = j.id and a.status <> 'void'),
           j.created_at
    from public.itad_jobs j
    where j.status not in ('closed', 'cancelled', 'spam')
    order by j.created_at desc
    limit 50;
end $$;

-- One entry point for everything a bench station sends.
--   kind 'intake': {event_id, job_number, serial, device_type, make, model, has_storage, zone, evidence_path, evidence_sha256}
--   kind 'move':   {event_id, serial | asset_tag, job_number?, zone, evidence_path, evidence_sha256, source}
create or replace function public.itad_station_event(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_station text := public.itad_station_name();
  v_event uuid := (p->>'event_id')::uuid;
  v_kind text := p->>'kind';
  v_zone text := left(coalesce(p->>'zone', ''), 40);
  v_loc text := 'Bench' || coalesce(' ' || v_station, '') || ' · ' || coalesce(nullif(v_zone, ''), 'unknown');
  v_evidence text := case when p->>'evidence_path' is not null
                          then ' Evidence: ' || left(p->>'evidence_path', 200) || coalesce(' sha256 ' || left(p->>'evidence_sha256', 64), '') else '' end;
  v_src text := case when p->>'source' = 'manual' then ' (entered manually at the bench)' else '' end;
  j public.itad_jobs;
  a public.itad_assets;
  prior jsonb;
  res jsonb;
  missing int;
begin
  if v_station is null then raise exception 'Not a registered bench station.'; end if;
  if v_event is null then raise exception 'event_id is required.'; end if;
  select result into prior from public.itad_station_events where event_id = v_event;
  if found then return prior; end if;   -- already processed (retry)

  if v_kind = 'intake' then
    select * into j from public.itad_jobs where job_number = p->>'job_number';
    if not found then raise exception 'Job % not found.', p->>'job_number'; end if;
    if j.status in ('closed', 'cancelled', 'spam') then raise exception 'Job % is %; pick an open job.', j.job_number, j.status; end if;
    if coalesce(trim(p->>'serial'), '') = '' then raise exception 'A serial number is required.'; end if;

    select * into a from public.itad_assets
      where job_id = j.id and serial_number = trim(p->>'serial') and status <> 'void' limit 1;
    if found then
      res := jsonb_build_object('ok', true, 'asset_tag', a.asset_tag, 'duplicate', true);
    else
      insert into public.itad_assets (job_id, device_type, make, model, serial_number, has_storage, status, location, created_by)
      values (j.id, left(coalesce(nullif(p->>'device_type', ''), 'Unknown device'), 60), left(p->>'make', 80), left(p->>'model', 120),
              left(trim(p->>'serial'), 120), coalesce((p->>'has_storage')::boolean, true), 'received', v_loc, public.itad_actor())
      returning * into a;
      if v_evidence <> '' or v_src <> '' then
        insert into public.itad_custody_events (job_id, asset_id, event_type, actor, location, notes)
        values (j.id, a.id, 'note', public.itad_actor(), v_loc, 'Bench intake' || v_src || '.' || v_evidence);
      end if;
      res := jsonb_build_object('ok', true, 'asset_tag', a.asset_tag, 'duplicate', false);
    end if;

  elsif v_kind = 'move' then
    if p->>'asset_tag' is not null then
      select * into a from public.itad_assets where asset_tag = p->>'asset_tag';
    else
      select a2.* into a from public.itad_assets a2 join public.itad_jobs j2 on j2.id = a2.job_id
        where a2.serial_number = trim(p->>'serial') and a2.status <> 'void'
          and (p->>'job_number' is null or j2.job_number = p->>'job_number')
        order by a2.created_at desc limit 1;
    end if;
    if a.id is null then raise exception 'No logged device for %.', coalesce(p->>'asset_tag', p->>'serial'); end if;

    res := jsonb_build_object('ok', true, 'asset_tag', a.asset_tag, 'warnings', '[]'::jsonb);

    if v_zone = 'Certified/Out' and a.has_storage then
      select count(*) into missing from public.itad_storage_media m
        where m.asset_id = a.id and m.status <> 'void'
          and not exists (select 1 from public.itad_sanitization s where s.media_id = m.id and s.result = 'pass');
      if missing > 0 or not exists (select 1 from public.itad_storage_media m where m.asset_id = a.id and m.status <> 'void') then
        insert into public.itad_custody_events (job_id, asset_id, event_type, actor, location, notes)
        values (a.job_id, a.id, 'note', public.itad_actor(), v_loc,
                'EXCEPTION: reached Certified/Out with no passing sanitization record on file.' || v_evidence);
        res := jsonb_set(res, '{warnings}', '["no passing sanitization record"]'::jsonb);
      end if;
    end if;

    if v_zone = 'Sanitization Queue' and a.status = 'received' then
      update public.itad_assets set status = 'awaiting_sanitization', location = v_loc where id = a.id;
    elsif a.location is distinct from v_loc then
      update public.itad_assets set location = v_loc where id = a.id;   -- custody trigger logs the move
    end if;
    if v_evidence <> '' or v_src <> '' then
      insert into public.itad_custody_events (job_id, asset_id, event_type, actor, location, notes)
      values (a.job_id, a.id, 'note', public.itad_actor(), v_loc, 'Bench move to ' || v_zone || v_src || '.' || v_evidence);
    end if;
  else
    raise exception 'Unknown station event kind %.', v_kind;
  end if;

  insert into public.itad_station_events (event_id, station_id, kind, payload, result)
  values (v_event, auth.uid(), v_kind, p, res);
  return res;
end $$;

revoke all on function public.itad_station_jobs() from public, anon;
revoke all on function public.itad_station_event(jsonb) from public, anon;
revoke all on function public.itad_station_name() from public, anon;
grant execute on function public.itad_station_jobs() to authenticated;
grant execute on function public.itad_station_event(jsonb) to authenticated;
grant execute on function public.itad_station_name() to authenticated;
revoke all on function public.itad_looks_random(text) from public, anon;

-- Stations may upload evidence photos under bench/ only, and never read or overwrite.
drop policy if exists itad_files_station_write on storage.objects;
create policy itad_files_station_write on storage.objects for insert to authenticated
  with check (bucket_id = 'itad-files' and name like 'bench/%' and public.itad_station_name() is not null);

notify pgrst, 'reload schema';
