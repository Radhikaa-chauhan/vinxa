import { NextResponse } from "next/server";
import { getAuthenticatedUser, type AuthenticatedUser } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/config/env";
import { prisma } from "@/lib/db/prisma";

export type AuthGuardResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse };

/**
 * Verifies server-side Supabase authentication and DB readiness for API routes.
 */
export async function requireAuthenticatedUser(): Promise<AuthGuardResult> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Database is not configured." },
        { status: 503 }
      ),
    };
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  return { ok: true, user };
}

/**
 * Verifies that a session exists and belongs to the authenticated user.
 */
export async function requireOwnedSession(sessionId: string, userId: string) {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, userId },
  });
  return session;
}
