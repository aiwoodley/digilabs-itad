"use server";

import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/notify";

export interface IntakeLine {
  device_type: string;
  quantity: number;
  brand_model: string;
  approx_age: string;
  powers_on: string;
  condition: string;
  storage_inside: string;
  lock_status: string;
  battery_issue: boolean;
  crt: boolean;
  notes: string;
}

export interface IntakeInput {
  client_type: "individual" | "business";
  business_name?: string;
  industry?: string;
  contact_name: string;
  contact_title?: string;
  email?: string;
  phone?: string;
  preferred_contact?: string;
  address?: string;
  city?: string;
  zip?: string;
  service_type?: string;
  preferred_date?: string;
  deadline?: string;
  site_access?: string;
  pallet_estimate?: string;
  po_number?: string;
  onsite_contact?: string;
  data_types: string[];
  destruction_preference?: string;
  wants_serialized_cert?: boolean;
  needs_partner_certs?: boolean;
  resale_share_interest?: boolean;
  equipment_leased?: boolean;
  lessor_name?: string;
  customer_notes?: string;
  lines: IntakeLine[];
  attest_owner: boolean;
  attest_authorized: boolean;
  attest_destruction: boolean;
  attest_backup: boolean;
  attest_privacy: boolean;
  user_agent?: string;
  website?: string; // honeypot: hidden from people, bots fill it in
  captcha_token?: string; // Cloudflare Turnstile token
}

// All validation, field truncation, regulatory flagging (HIPAA/GLBA/FERPA/FIPA)
// and the ITAD-admin-only storage happen inside the security-definer
// itad_submit_intake() RPC. The anon key can call that function and nothing
// else in the itad_ tables.
export async function submitIntake(input: IntakeInput): Promise<{ ok: true; jobNumber: string } | { ok: false; error: string }> {
  const lines = (input.lines ?? []).map((l) => ({ ...l, crt: l.crt || /CRT/i.test(l.device_type) }));

  // Bot check: verified here on the server, never trusted from the browser.
  const turnstileSecret = runtimeEnv("TURNSTILE_SECRET_KEY");
  if (turnstileSecret) {
    const ok = await verifyTurnstile(turnstileSecret, input.captcha_token);
    if (!ok) return { ok: false, error: "The quick security check didn't go through. Please try it again, or call 754-274-6614." };
  }
  const { captcha_token: _drop, ...rest } = input;
  void _drop;

  const supabase = await createClient();
  // intake_secret proves the request came through this server (and its bot check).
  // The database rejects direct calls without it once the secret is set there.
  const { data, error } = await supabase.rpc("itad_submit_intake", {
    p: { ...rest, lines, intake_secret: runtimeEnv("ITAD_INTAKE_SECRET") || undefined },
  });
  if (error || !data) {
    console.error("itad_submit_intake failed", error);
    const msg = error?.message && !/permission|function|schema/i.test(error.message)
      ? error.message
      : "Something went wrong. Please call 754-274-6614 and we'll take it over the phone.";
    return { ok: false, error: msg };
  }
  // The RPC prefixes "~" when it quarantined the request as spam: no confirmation email then.
  const raw = data as string;
  const quarantined = raw.startsWith("~");
  const jobNumber = quarantined ? raw.slice(1) : raw;
  if (quarantined) return { ok: true, jobNumber };
  const summary = lines
    .filter((l) => l.device_type)
    .map((l) => `${l.quantity} × ${l.device_type}${l.brand_model ? ` (${l.brand_model})` : ""}`)
    .join(", ");
  sendEmail("dropoff_confirmation", input.email, { name: input.contact_name, ticket: jobNumber, summary });
  return { ok: true, jobNumber };
}

async function verifyTurnstile(secret: string, token?: string): Promise<boolean> {
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
    });
    const out = (await res.json()) as { success?: boolean };
    return out.success === true;
  } catch (e) {
    console.error("turnstile verify failed", e);
    return false;
  }
}

// Read secrets at request time only. A computed key keeps the bundler from
// inlining or tracking the value at build time.
function runtimeEnv(name: string): string | undefined {
  const env = process.env as Record<string, string | undefined>;
  return env[name];
}
