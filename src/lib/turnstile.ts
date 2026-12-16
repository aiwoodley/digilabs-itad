// Cloudflare Turnstile (bot check on the intake form).
// The site key is public (it ships to every browser), so it has a hardcoded
// fallback like the Supabase config. Widget "DigiLabs ITAD intake form" (Cloudflare account admin@digi-labs.org).
// The server only enforces the check when TURNSTILE_SECRET_KEY is set in Netlify.
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "0x4AAAAAAGx11WxwUDylhpbk";
