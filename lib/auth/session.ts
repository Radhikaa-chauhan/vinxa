import { createSupabaseServerClient } from "./supabase-server";
import { isDatabaseConfigured } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
}

/**
 * Resolves the currently authenticated user from the server-side Supabase session.
 * Never trusts client-supplied user IDs. Ensures a corresponding User row exists in Postgres.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return null;
  }

  const name =
    (user.user_metadata?.name as string | undefined) ??
    user.email.split("@")[0] ??
    null;

  if (isDatabaseConfigured()) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: { email: user.email, ...(name ? { name } : {}) },
      create: { id: user.id, email: user.email, name },
    });
  }

  return {
    id: user.id,
    email: user.email,
    name,
  };
}
