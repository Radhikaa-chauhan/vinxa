"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  Loader2,
  MessageSquare,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { RagCitation } from "@/lib/ai/rag";
import { formatTimestampMs } from "@/lib/utils";

export interface ChatMessageView {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  citations?: RagCitation[] | null;
}

interface SessionOption {
  id: string;
  title: string;
}

interface RagChatPanelProps {
  sessions: SessionOption[];
  initialMessages: ChatMessageView[];
  initialSessionId?: string;
}

export function RagChatPanel({
  sessions,
  initialMessages,
  initialSessionId = "",
}: RagChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageView[]>(initialMessages);
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    setError(null);
    setQuestion("");
    const optimisticId = `user-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: optimisticId, role: "USER", content: trimmed },
    ]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          ...(sessionId ? { sessionId } : {}),
        }),
      });

      const data = (await res.json()) as {
        answer?: string;
        citations?: RagCitation[];
        error?: string;
      };

      if (!res.ok || !data.answer) {
        throw new Error(data.error || "Failed to get answer.");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "ASSISTANT",
          content: data.answer!,
          citations: data.citations ?? [],
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ask question.");
    } finally {
      setLoading(false);
    }
  }

  async function handleClear() {
    const params = sessionId
      ? `?sessionId=${encodeURIComponent(sessionId)}`
      : "";
    await fetch(`/api/chat${params}`, { method: "DELETE" });
    setMessages([]);
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="border-b border-slate-800/80 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="h-4 w-4 text-emerald-400" />
              Chat With Past Meetings (RAG)
            </CardTitle>
            <CardDescription className="mt-1">
              Answers are grounded in retrieved meeting transcripts with source
              citations.
            </CardDescription>
          </div>
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleClear()}
              title="Clear chat history"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        <select
          value={sessionId}
          onChange={(e) => setSessionId(e.target.value)}
          className="mt-2 h-9 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 text-xs text-slate-200"
        >
          <option value="">All meetings (cross-session memory)</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              Only: {s.title}
            </option>
          ))}
        </select>
      </CardHeader>

      <CardContent className="pt-4 flex flex-col gap-4">
        <div className="max-h-[380px] overflow-y-auto space-y-3 pr-1">
          {messages.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 space-y-2">
              <p>Ask a question about your meetings, for example:</p>
              <p className="text-slate-300">
                &ldquo;What deadlines were decided?&rdquo; or &ldquo;Who owns
                the backend implementation?&rdquo;
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg p-3 text-sm ${
                  msg.role === "USER"
                    ? "ml-6 bg-indigo-600/20 border border-indigo-500/30 text-slate-100"
                    : "mr-4 bg-slate-950/70 border border-slate-800 text-slate-200"
                }`}
              >
                <p className="whitespace-pre-line leading-relaxed">
                  {msg.content}
                </p>

                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                    {msg.citations.map((cit) => {
                      const href = `/sessions/${cit.sessionId}?${
                        cit.segmentId
                          ? `segment=${encodeURIComponent(cit.segmentId)}&`
                          : ""
                      }t=${cit.startMs}`;
                      return (
                        <Link
                          key={cit.chunkId}
                          href={href}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-indigo-300 hover:border-indigo-500"
                        >
                          <span>{cit.sessionTitle}</span>
                          <span className="font-mono">
                            @{formatTimestampMs(cit.startMs)}
                          </span>
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {error && (
          <p className="text-xs text-rose-400" role="alert">
            {error}
          </p>
        )}

        <form onSubmit={handleAsk} className="flex gap-2">
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about decisions, owners, deadlines..."
            disabled={loading}
          />
          <Button type="submit" disabled={loading || !question.trim()}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
