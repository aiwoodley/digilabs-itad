// Cloudflare Turnstile (bot check on the intake form).
// The site key is public (it ships to every browser), so it has a hardcoded
// fallback like the Supabase config. Paste it here once Turnstile is set up.
// Until a site key exists, the widget is hidden and the form works as before.
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
