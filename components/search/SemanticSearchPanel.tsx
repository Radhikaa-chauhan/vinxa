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
import type { VectorSearchHit } from "@/lib/db/vector";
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
  initialResults?: VectorSearchHit[];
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
  const [results, setResults] = useState<VectorSearchHit[]>(initialResults);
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
      const params = new URLSearchParams({ q: trimmed });
      if (sessionId) params.set("sessionId", sessionId);
      if (sessionType) params.set("type", sessionType);
      if (speaker.trim()) params.set("speaker", speaker.trim());

      const res = await fetch(`/api/search?${params.toString()}`);
      const data = (await res.json()) as {
        results?: VectorSearchHit[];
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
      <CardHeader className="border-b border-slate-800/80 pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Search className="h-4 w-4 text-indigo-400" />
          Semantic Search
        </CardTitle>
        <CardDescription>
          Search by meaning across transcripts, decisions, and action items
          (powered by pgvector).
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
            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              <select
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 text-xs text-slate-200"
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
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 text-xs text-slate-200"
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
              onChange={(e) => setSpeaker(e.target.value)}
              placeholder="Filter by speaker (optional)"
              className="h-9 text-xs"
            />
          </div>
        </form>

        {error && (
          <p className="text-sm text-rose-400" role="alert">
            {error}
          </p>
        )}

        {!searched ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Enter a concept or question above to search your meeting memory.
          </p>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Searching pgvector index...
          </p>
        ) : results.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No matching meeting segments found.
          </p>
        ) : (
          <div className="space-y-2.5">
            {results.map((hit) => {
              const targetSegment = hit.segmentIds?.[0] ?? "";
              const href = `/sessions/${hit.sessionId}?${
                targetSegment ? `segment=${encodeURIComponent(targetSegment)}&` : ""
              }t=${hit.startMs}`;

              return (
                <Link
                  key={hit.id}
                  href={href}
                  className="block rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 hover:border-indigo-500/50 hover:bg-slate-900/70 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-slate-100">
                        {hit.sessionTitle}
                      </span>
                      <Badge variant="outline">{hit.kind}</Badge>
                      {hit.speakerLabel && (
                        <span className="text-xs text-slate-400">
                          {hit.speakerLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-indigo-300">
                      <span className="font-mono">
                        {formatTimestampMs(hit.startMs)}
                      </span>
                      <span>{Math.round(hit.score * 100)}%</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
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
