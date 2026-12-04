"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Creates a browser Supabase client when public Supabase env vars are present.
 * Returns null if Supabase is not yet configured.
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey || url.includes("[YOUR-PROJECT-REF]")) {
    return null;
  }

  return createBrowserClient(url, anonKey);
}
