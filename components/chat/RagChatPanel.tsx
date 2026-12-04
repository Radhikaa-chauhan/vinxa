"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bot,
  Database,
  Loader2,
  MessageSquareText,
  Send,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  _count: { segments: number };
}

interface RagChatPanelProps {
  sessions: SessionOption[];
  initialMessages: ChatMessageView[];
  initialSessionId?: string;
}

const suggestedQuestions = [
  "What was discussed in this conversation?",
  "What decisions were made?",
  "Summarize the key action items.",
];

export function RagChatPanel({
  sessions,
  initialMessages,
  initialSessionId = "",
}: RagChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageView[]>(initialMessages);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const conversationRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = initialSessionId;
  const selectedSession = sessions.find((session) => session.id === sessionId);

  useEffect(() => {
    conversationRef.current?.scrollTo({
      top: conversationRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  async function ask(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError(null);
    setQuestion("");
    setMessages((current) => [
      ...current,
      { id: `user-${Date.now()}`, role: "USER", content: trimmed },
    ]);
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          ...(sessionId ? { sessionId } : {}),
        }),
      });
      const data = (await response.json()) as {
        answer?: string;
        citations?: RagCitation[];
        error?: string;
      };

      if (!response.ok || !data.answer) {
        throw new Error(data.error || "Failed to get an answer.");
      }
      const answer = data.answer;

      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "ASSISTANT",
          content: answer,
          citations: data.citations ?? [],
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ask question.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    void ask(question);
  }

  function changeSession(nextSessionId: string) {
    const params = new URLSearchParams(searchParams);
    if (nextSessionId) params.set("sessionId", nextSessionId);
    else params.delete("sessionId");
    router.push(`/search?${params}`);
  }

  async function handleClear() {
    const params = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : "";
    const response = await fetch(`/api/chat${params}`, { method: "DELETE" });
    if (!response.ok) {
      setError("Failed to clear this conversation.");
      return;
    }
    setMessages([]);
  }

  return (
    <Card className="flex min-h-[calc(100vh-8rem)] flex-col overflow-hidden bg-zinc-950/80">
      <header className="border-b border-zinc-800 px-5 py-4 sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-zinc-100 text-zinc-950">
              <MessageSquareText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-semibold tracking-tight">Chat with your meetings</h1>
              <p className="text-xs text-zinc-400">
                Answers grounded in your saved transcriptions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="meeting-memory">
              Conversation to search
            </label>
            <select
              id="meeting-memory"
              value={sessionId}
              disabled={loading}
              onChange={(event) => changeSession(event.target.value)}
              className="h-9 max-w-64 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs text-zinc-200 outline-none focus:border-zinc-500"
            >
              <option value="">All saved conversations</option>
              {sessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.title}
                </option>
              ))}
            </select>
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => void handleClear()}
                aria-label="Clear chat"
                title="Clear chat"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <div
        ref={conversationRef}
        className="flex-1 overflow-y-auto px-4 py-6 sm:px-8"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center py-12 text-center">
            <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-zinc-700 bg-zinc-900">
              <Sparkles className="h-6 w-6 text-zinc-200" />
            </div>
            <h2 className="text-xl font-semibold">What would you like to know?</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-zinc-400">
              {selectedSession?._count.segments === 0
                ? `“${selectedSession.title}” does not have a saved transcript yet. Record or upload it first, then I can answer questions about the conversation.`
                : selectedSession
                ? `Ask anything about the transcript from “${selectedSession.title}”.`
                : "Ask across all your saved meeting and conversation transcripts."}
            </p>
            {selectedSession?._count.segments !== 0 && (
              <div className="mt-7 grid w-full gap-2 sm:grid-cols-3">
                {suggestedQuestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void ask(suggestion)}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-left text-xs leading-5 text-zinc-300 transition hover:border-zinc-600 hover:bg-zinc-900"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.map((message) => (
              <ChatBubble key={message.id} message={message} />
            ))}
            {loading && (
              <div className="flex items-start gap-3">
                <Avatar role="ASSISTANT" />
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Reading your transcriptions...
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-zinc-800 bg-zinc-950/95 p-4 sm:px-8 sm:py-5">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
          {error && (
            <p className="mb-2 text-xs text-rose-300" role="alert">
              {error}
            </p>
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-zinc-700 bg-zinc-900 p-2 focus-within:border-zinc-500">
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void ask(question);
                }
              }}
              placeholder={
                selectedSession
                  ? `Ask about ${selectedSession.title}...`
                  : "Ask about your past conversations..."
              }
              disabled={loading}
              rows={1}
              className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500"
            />
            <Button
              type="submit"
              size="icon"
              disabled={loading || !question.trim()}
              aria-label="Send question"
              className="h-10 w-10 shrink-0 rounded-xl"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
            <Database className="h-3 w-3" />
            VINXA answers only from your stored transcripts and links its sources.
          </p>
        </form>
      </div>
    </Card>
  );
}

function Avatar({ role }: { role: ChatMessageView["role"] }) {
  return (
    <div
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
        role === "USER"
          ? "bg-zinc-700 text-zinc-100"
          : "bg-zinc-100 text-zinc-950"
      }`}
    >
      {role === "USER" ? (
        <UserRound className="h-4 w-4" />
      ) : (
        <Bot className="h-4 w-4" />
      )}
    </div>
  );
}

function ChatBubble({ message }: { message: ChatMessageView }) {
  const isUser = message.role === "USER";
  return (
    <div className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <Avatar role={message.role} />
      <div className={`max-w-[85%] ${isUser ? "text-right" : ""}`}>
        <div
          className={`inline-block rounded-2xl px-4 py-3 text-left text-sm leading-6 ${
            isUser
              ? "rounded-tr-sm bg-zinc-100 text-zinc-950"
              : "rounded-tl-sm border border-zinc-800 bg-zinc-900 text-zinc-200"
          }`}
        >
          <p className="whitespace-pre-wrap">{message.content}</p>
        </div>
        {!isUser && message.citations && message.citations.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {message.citations.map((citation) => {
              if ("kind" in citation) {
                return (
                  <details
                    key={citation.chunkId}
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-left text-[11px] text-zinc-400"
                  >
                    <summary className="cursor-pointer">
                      Chat · {citation.sessionTitle}
                    </summary>
                    <blockquote className="mt-2 max-w-sm whitespace-pre-wrap pb-1">
                      {citation.snippet}
                    </blockquote>
                  </details>
                );
              }

              const href = `/sessions/${citation.sessionId}?${
                citation.segmentId
                  ? `segment=${encodeURIComponent(citation.segmentId)}&`
                  : ""
              }t=${citation.startMs}`;
              return (
                <Link
                  key={citation.chunkId}
                  href={href}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-200"
                >
                  <span>{citation.sessionTitle}</span>
                  <span className="font-mono">
                    {formatTimestampMs(citation.startMs)}
                  </span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
