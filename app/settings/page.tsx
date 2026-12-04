import { Shield } from "lucide-react";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { DeleteAllDataCard } from "@/components/settings/DeleteAllDataCard";
import { ThinkNCollabCard } from "@/components/settings/ThinkNCollabCard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <AuthenticatedShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Privacy & Workspace Settings
          </h1>
          <p className="text-sm text-zinc-400">
            Manage recording preferences, consent records, and permanent data
            deletion.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-zinc-400" />
              Data Ownership & Consent
            </CardTitle>
            <CardDescription>
              All user records are isolated via Supabase Row Level Security and
              server-side ownership verification.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-zinc-400">
            Consent logs are recorded per session prior to issuing temporary
            STT credentials or accepting uploaded audio.
          </CardContent>
        </Card>

        <ThinkNCollabCard />

        <DeleteAllDataCard />
      </div>
    </AuthenticatedShell>
  );
}
