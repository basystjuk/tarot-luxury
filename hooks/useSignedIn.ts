"use client";

/**
 * Whether someone is signed in, for the look of the interface only (the
 * account button in the header). It reads the session the browser already
 * keeps, so a visitor who never signed in costs no request, and it follows
 * signing in and out. Never use it to protect data: every account API checks
 * the session on the server.
 */

import { useEffect, useState } from "react";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase/client";

/** null until the browser has been asked (first render), then true or false. */
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(() => (isSupabaseConfigured() ? null : false));

  useEffect(() => {
    const supa = getSupabaseBrowser();
    if (!supa) return;
    let alive = true;
    supa.auth
      .getSession()
      .then((res: { data: { session: unknown } }) => { if (alive) setSignedIn(Boolean(res.data.session)); })
      .catch(() => { if (alive) setSignedIn(false); });
    const { data } = supa.auth.onAuthStateChange((_event: string, session: unknown) => {
      if (alive) setSignedIn(Boolean(session));
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return signedIn;
}
