import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getServerEnv, isSupabaseConfigured } from "@/lib/config/env";

/**
 * Creates a cookie-bound Supabase client for Server Components and Route Handlers.
 * Returns null if Supabase environment variables have not been configured yet.
 */
export async function createSupabaseServerClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const env = getServerEnv();
  const cookieStore = await cookies();

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Calling setAll from a Server Component is a no-op; middleware handles refresh.
          }
        },
      },
    }
  );
}
