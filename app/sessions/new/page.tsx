"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, Upload, ArrowRight } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ConsentCheckbox } from "@/components/recorder/ConsentCheckbox";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RECORDING_CONSENT_STATEMENT, type SessionType } from "@/types/vinxa";

const SESSION_TYPES: Array<{ value: SessionType; label: string }> = [
  { value: "TEAM_MEETING", label: "Team meeting" },
  { value: "CLIENT_CALL", label: "Client call" },
  { value: "LECTURE", label: "Lecture" },
  { value: "INTERVIEW", label: "Interview" },
  { value: "OTHER", label: "Other" },
];

const LANGUAGES = [
  { value: "multi", label: "Multilingual (English / Hindi / Hinglish)" },
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
];

export default function NewSessionPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"live" | "upload">("live");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<SessionType>("TEAM_MEETING");
  const [language, setLanguage] = useState("multi");
  const [file, setFile] = useState<File | null>(null);
  const [consentGiven, setConsentGiven] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!consentGiven || !title.trim()) return;
    if (mode === "upload" && !file) {
      setError("Please select an audio file to upload.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (mode === "live") {
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            type,
            language,
            consentGiven: true,
            consentStatement: RECORDING_CONSENT_STATEMENT,
          }),
        });

        const data = (await res.json()) as {
          session?: { id: string };
          error?: string;
        };

        if (!res.ok || !data.session) {
          throw new Error(data.error || "Could not create session.");
        }

        router.push(`/sessions/${data.session.id}`);
      } else {
        const formData = new FormData();
        formData.set("title", title.trim());
        formData.set("type", type);
        formData.set("language", language);
        formData.set("consentGiven", "true");
        if (file) {
          formData.set("file", file);
        }

        const res = await fetch("/api/sessions/upload", {
          method: "POST",
          body: formData,
        });

        const data = (await res.json()) as {
          session?: { id: string };
          error?: string;
        };

        if (!res.ok || !data.session) {
          throw new Error(data.error || "Failed to upload and transcribe audio.");
        }

        router.push(`/sessions/${data.session.id}`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create session."
      );
      setSubmitting(false);
    }
  }

  return (
    <AppShell supabaseConfigured>
      <div className="mx-auto max-w-2xl space-y-8">
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">New session</p>
          <h1 className="text-4xl font-semibold tracking-[-0.04em]">Capture a conversation</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Start a live listening session or upload an existing recording,
            gated by participant consent.
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  {mode === "live" ? (
                    <Mic className="h-5 w-5 text-zinc-400" />
                  ) : (
                    <Upload className="h-5 w-5 text-zinc-400" />
                  )}
                  Session details
                </CardTitle>
                <CardDescription className="mt-1">
                  VINXA works alongside Google Meet, Zoom, Teams, Discord, or
                  in-person conversations.
                </CardDescription>
              </div>

              <div className="flex rounded-lg border border-zinc-700 bg-zinc-950 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMode("live")}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                    mode === "live"
                      ? "bg-zinc-100 text-zinc-950"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  Live
                </button>
                <button
                  type="button"
                  onClick={() => setMode("upload")}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                    mode === "upload"
                      ? "bg-zinc-100 text-zinc-950"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Audio
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="title">Session Title</Label>
                <Input
                  id="title"
                  required
                  placeholder="e.g., Q4 Architecture Sync or Client Discovery Call"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="type">Session Type</Label>
                  <select
                    id="type"
                    value={type}
                    onChange={(e) => setType(e.target.value as SessionType)}
                    className="flex h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950/80 px-3 py-2 text-sm text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
                  >
                    {SESSION_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="language">Language Mode</Label>
                  <select
                    id="language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950/80 px-3 py-2 text-sm text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang.value} value={lang.value}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {mode === "upload" && (
                <div className="space-y-2">
                  <Label htmlFor="audio-file">
                    Audio File (MP3, WAV, M4A, WebM — max 25 MB)
                  </Label>
                  <Input
                    id="audio-file"
                    type="file"
                    accept="audio/*"
                    required
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </div>
              )}

              <ConsentCheckbox
                checked={consentGiven}
                onChange={setConsentGiven}
                disabled={submitting}
              />

              {error && (
                <p className="text-sm text-zinc-400" role="alert">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={
                  !consentGiven ||
                  !title.trim() ||
                  (mode === "upload" && !file) ||
                  submitting
                }
              >
                {submitting
                  ? mode === "live"
                    ? "Creating session..."
                    : "Uploading & transcribing..."
                  : mode === "live"
                  ? "Create & Open Live Studio"
                  : "Upload, Transcribe & Analyze"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
