/**
 * Public Supabase config for the dollhouse message window.
 *
 * SUPABASE_ANON_KEY is the publishable anon key (safe to ship in a frontend).
 * Never put a service-role key, webhook secret, or routine bearer token here.
 *
 * Billy pastes the project URL and anon key after creating the project.
 * Leave both strings empty to run in local demo mode (localStorage).
 */
export const SUPABASE_URL = 'https://ueerojhndofigpdfcjvt.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_phiFS8_G2nI08K03E_vQ9A_Zi5_Q9Uu';

export function isConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}
