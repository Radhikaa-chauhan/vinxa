import { createSupabaseServerClient } from "./supabase-server";
import { isDatabaseConfigured } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";
import { cache } from "react";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
}

/**
 * Resolves the currently authenticated user from the server-side Supabase session.
 * Never trusts client-supplied user IDs. Ensures a corresponding User row exists in Postgres.
 */
export const getAuthenticatedUser = cache(async (): Promise<AuthenticatedUser | null> => {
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
    const existing = await prisma.user.findUnique({
      where: { id: user.id },
      select: { email: true, name: true },
    });
    if (!existing) {
      await prisma.user.upsert({
        where: { id: user.id },
        update: {},
        create: { id: user.id, email: user.email, name },
      });
    } else if (existing.email !== user.email || existing.name !== name) {
      await prisma.user.update({
        where: { id: user.id },
        data: { email: user.email, name },
      });
    }
  }

  return {
    id: user.id,
    email: user.email,
    name,
  };
});
