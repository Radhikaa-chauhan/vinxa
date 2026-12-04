import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Lock,
  Mic,
  Search,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  isDatabaseConfigured,
  isEmbeddingConfigured,
  isLlmConfigured,
  isSttConfigured,
  isSupabaseConfigured,
} from "@/lib/config/env";

export default function HomePage() {
  const checks = [
    {
      name: "Supabase Auth & Storage",
      ready: isSupabaseConfigured(),
      hint: "NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY",
    },
    {
      name: "PostgreSQL + pgvector",
      ready: isDatabaseConfigured(),
      hint: "DATABASE_URL & DIRECT_URL",
    },
    {
      name: "Deepgram Streaming STT",
      ready: isSttConfigured(),
      hint: "STT_API_KEY (mock fallback active)",
    },
    {
      name: "Gemini LLM & Embeddings",
      ready: isLlmConfigured() && isEmbeddingConfigured(),
      hint: "LLM_API_KEY (mock fallback active)",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold tracking-tight">VINXA</span>
            <Badge variant="outline" className="ml-2">
              Phase 0 Foundation
            </Badge>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button size="sm">
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 space-y-16">
        <section className="max-w-3xl space-y-6">
          <Badge>Intelligent Conversation Layer</Badge>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl text-white">
            Turn spoken meetings into structured, searchable memory.
          </h1>
          <p className="text-lg text-slate-400 leading-relaxed">
            VINXA works alongside Google Meet, Zoom, Microsoft Teams, Discord,
            and in-person discussions to capture audio with consent, transcribe
            in real time with speaker labels, extract decisions and action
            items, and answer questions across past meetings.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/sessions/new">
              <Button size="lg">
                <Mic className="h-4 w-4" />
                New Listening Session
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button size="lg" variant="secondary">
                Go to Dashboard
              </Button>
            </Link>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <Mic className="h-5 w-5 text-indigo-400 mb-2" />
              <CardTitle>Real-Time STT & Diarization</CardTitle>
              <CardDescription>
                Live streaming transcription for English, Hindi, and Hinglish
                with speaker separation and renaming.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Database className="h-5 w-5 text-emerald-400 mb-2" />
              <CardTitle>Evidence-Backed Intelligence</CardTitle>
              <CardDescription>
                Summaries, decisions, action items, and topics linked directly
                to timestamped transcript segments.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Search className="h-5 w-5 text-amber-400 mb-2" />
              <CardTitle>Semantic Memory & RAG Chat</CardTitle>
              <CardDescription>
                pgvector semantic search and grounded Q&A across all your past
                sessions, with explicit consent and full deletion.
              </CardDescription>
            </CardHeader>
          </Card>
        </section>

        <section>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-indigo-400" />
                    Environment & Provider Readiness
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Configure keys in <code className="text-slate-200">.env.local</code>{" "}
                    using <code className="text-slate-200">.env.example</code>. Live
                    health endpoint:{" "}
                    <Link
                      href="/api/health"
                      className="text-indigo-400 underline underline-offset-4"
                    >
                      /api/health
                    </Link>
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {checks.map((item) => (
                <div
                  key={item.name}
                  className="flex items-start justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-4"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-slate-200">
                      {item.name}
                    </div>
                    <div className="text-xs text-slate-400">{item.hint}</div>
                  </div>
                  {item.ready ? (
                    <Badge variant="success" className="gap-1 shrink-0">
                      <CheckCircle2 className="h-3 w-3" />
                      Ready
                    </Badge>
                  ) : (
                    <Badge variant="warning" className="gap-1 shrink-0">
                      <AlertCircle className="h-3 w-3" />
                      Needs Env
                    </Badge>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
