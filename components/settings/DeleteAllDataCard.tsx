"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function DeleteAllDataCard() {
  const router = useRouter();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleDeleteAll() {
    if (confirmText !== "DELETE") return;
    setDeleting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/me/data", { method: "DELETE" });
      const data = (await res.json()) as {
        deleted?: boolean;
        deletedAudioCount?: number;
        error?: string;
      };

      if (!res.ok || !data.deleted) {
        throw new Error(data.error || "Failed to delete user data.");
      }

      setConfirmText("");
      setSuccess(
        `All sessions, transcripts, intelligence, embeddings, chat history, and ${
          data.deletedAudioCount ?? 0
        } stored audio file(s) were permanently deleted.`
      );
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete user data."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card className="border-rose-900/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-rose-300">
          <Trash2 className="h-4 w-4" />
          Permanent Data Deletion
        </CardTitle>
        <CardDescription>
          Permanently erase all your sessions, transcript segments, speakers,
          summaries, decisions, action items, topics, pgvector embeddings, chat
          history, consent logs, and stored audio files.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
          <span>
            This action is irreversible. Type <strong>DELETE</strong> below to
            confirm permanent removal of all your VINXA data.
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <Input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder='Type "DELETE" to confirm'
            className="max-w-xs"
          />
          <Button
            variant="destructive"
            disabled={confirmText !== "DELETE" || deleting}
            onClick={() => void handleDeleteAll()}
          >
            {deleting ? "Deleting..." : "Delete All My Data"}
          </Button>
        </div>

        {error && (
          <p className="text-sm text-rose-400" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="text-sm text-emerald-400" role="status">
            {success}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
