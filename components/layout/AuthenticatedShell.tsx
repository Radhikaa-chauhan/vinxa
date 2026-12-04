import { Suspense, type ReactNode } from "react";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/config/env";
import { AppShell } from "./AppShell";

async function ShellLoader({ children }: { children: ReactNode }) {
  const user = await getAuthenticatedUser();
  return (
    <AppShell
      userEmail={user?.email ?? null}
      supabaseConfigured={isSupabaseConfigured()}
    >
      {children}
    </AppShell>
  );
}

export function AuthenticatedShell({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <AppShell userEmail={null} supabaseConfigured={false}>
          {children}
        </AppShell>
      }
    >
      <ShellLoader>{children}</ShellLoader>
    </Suspense>
  );
}
