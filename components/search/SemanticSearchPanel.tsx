"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Filter, Loader2, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { MemoryHit, MemorySource } from "@/lib/db/memory-search";
import { formatTimestampMs } from "@/lib/utils";
import type { SessionType } from "@/types/vinxa";

interface SessionOption {
  id: string;
  title: string;
}

interface SemanticSearchPanelProps {
  sessions: SessionOption[];
  initialQuery?: string;
  initialSessionId?: string;
  initialResults?: MemoryHit[];
}

export function SemanticSearchPanel({
  sessions,
  initialQuery = "",
  initialSessionId = "",
  initialResults = [],
}: SemanticSearchPanelProps) {
  const [query, setQuery] = useState(initialQuery);
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [sessionType, setSessionType] = useState<"" | SessionType>("");
  const [speaker, setSpeaker] = useState("");
  const [results, setResults] = useState<MemoryHit[]>(initialResults);
  const [source, setSource] = useState<MemorySource>("all");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(Boolean(initialQuery.trim()));
  const [error, setError] = useState<string | null>(null);

  async function runSearch(qText: string) {
    const trimmed = qText.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      const params = new URLSearchParams({ q: trimmed, source });
      if (sessionId) params.set("sessionId", sessionId);
      if (sessionType) params.set("type", sessionType);
      if (source !== "chats" && speaker.trim()) params.set("speaker", speaker.trim());

      const res = await fetch(`/api/search?${params.toString()}`);
      const data = (await res.json()) as {
        results?: MemoryHit[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || "Search failed.");
      }

      setResults(data.results ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runSearch(query);
  }

  return (
    <Card>
      <CardHeader className="border-b border-zinc-800/80 pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Search className="h-4 w-4 text-zinc-400" />
          Semantic Search
        </CardTitle>
        <CardDescription>
          Search your chat history, transcripts, decisions, and action items.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-5 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='e.g., "Which database did we agree to use?"'
            />
            <Button type="submit" disabled={loading || !query.trim()}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Search
            </Button>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <select aria-label="Search sources" value={source}
              onChange={(e) => setSource(e.target.value as MemorySource)}
              className="h-9 rounded-lg border border-zinc-700 bg-zinc-950 px-2 text-xs">
              <option value="all">Meetings and chats</option>
              <option value="meetings">Meetings only</option>
              <option value="chats">Chats only</option>
            </select>
            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
              <select
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className="h-9 w-full rounded-lg border border-zinc-700 bg-zinc-950/80 px-2.5 text-xs text-zinc-200"
              >
                <option value="">All sessions</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={sessionType}
              onChange={(e) =>
                setSessionType(e.target.value as "" | SessionType)
              }
              className="h-9 w-full rounded-lg border border-zinc-700 bg-zinc-950/80 px-2.5 text-xs text-zinc-200"
            >
              <option value="">All session types</option>
              <option value="TEAM_MEETING">Team meeting</option>
              <option value="CLIENT_CALL">Client call</option>
              <option value="LECTURE">Lecture</option>
              <option value="INTERVIEW">Interview</option>
              <option value="OTHER">Other</option>
            </select>

            <Input
              value={speaker}
              disabled={source === "chats"}
              onChange={(e) => setSpeaker(e.target.value)}
              placeholder="Filter by speaker (optional)"
              className="h-9 text-xs"
            />
          </div>
        </form>

        {error && (
          <p className="text-sm text-zinc-400" role="alert">
            {error}
          </p>
        )}

        {!searched ? (
          <p className="py-8 text-center text-sm text-zinc-400">
            Enter a concept or question above to search your meeting memory.
          </p>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-zinc-400">
            Searching your memory...
          </p>
        ) : results.length === 0 ? (
          <p className="py-8 text-center text-sm text-zinc-400">
            No matching records found.
          </p>
        ) : (
          <div className="space-y-2.5">
            {results.map((hit) => {
              if (hit.kind === "CHAT") return (
                <details key={`chat-${hit.id}`} className="rounded-lg border border-zinc-800 p-3.5 text-sm">
                  <summary className="cursor-pointer">Chat · {hit.sessionTitle} · {hit.role === "USER" ? "You" : "Assistant"}: {hit.text.slice(0, 100)}</summary>
                  <p className="mt-2 whitespace-pre-wrap">{hit.text}</p>
                </details>
              );
              const targetSegment = hit.segmentIds?.[0] ?? "";
              const href = `/sessions/${hit.sessionId}?${
                targetSegment ? `segment=${encodeURIComponent(targetSegment)}&` : ""
              }t=${hit.startMs}`;

              return (
                <Link
                  key={hit.id}
                  href={href}
                  className="block rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5 hover:border-zinc-500/50 hover:bg-zinc-900/70 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-zinc-100">
                        {hit.sessionTitle}
                      </span>
                      <Badge variant="outline">{hit.kind}</Badge>
                      {hit.speakerLabel && (
                        <span className="text-xs text-zinc-400">
                          {hit.speakerLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-zinc-300">
                      <span className="font-mono">
                        {formatTimestampMs(hit.startMs)}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <p className="text-xs text-zinc-300 line-clamp-3 leading-relaxed">
                    {hit.text}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
