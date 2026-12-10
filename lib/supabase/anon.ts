/**
 * Supabase with the public key and nowhere to keep a session: for asking for
 * a sign-in code and checking it on the server without touching the cookies
 * of the browser that asked («Додати пошту», app/api/account/add-email).
 * Server only. `null` until the Supabase variables are set.
 */

import { createClient } from "@supabase/supabase-js";

export function getSupabaseAnon() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: "implicit" },
  });
}
