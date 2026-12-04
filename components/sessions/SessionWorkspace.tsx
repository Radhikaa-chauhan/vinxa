"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Globe,
  Loader2,
  PlugZap,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RecorderControls } from "@/components/recorder/RecorderControls";
import { TranscriptPanel } from "@/components/transcript/TranscriptPanel";
import { SummaryCard } from "@/components/insights/SummaryCard";
import { RollingSummaryCard } from "@/components/insights/RollingSummaryCard";
import { DecisionList } from "@/components/insights/DecisionList";
import { ActionTable } from "@/components/insights/ActionTable";
import { TopicTimeline } from "@/components/insights/TopicTimeline";
import { useRecorder } from "@/hooks/useRecorder";
import { formatDateTime } from "@/lib/utils";
import type { AudioSourceMode } from "@/lib/audio/capture";
import { useLiveSessionStore } from "@/stores/useLiveSessionStore";
import type {
  ActionItemDTO,
  DecisionDTO,
  SessionOverviewDTO,
  SpeakerDTO,
  SummaryDTO,
  TopicDTO,
  TranscriptSegmentDTO,
} from "@/types/vinxa";

interface SessionWorkspaceProps {
  session: SessionOverviewDTO;
  initialSpeakers: SpeakerDTO[];
  initialSegments: TranscriptSegmentDTO[];
  initialSummary: SummaryDTO | null;
  initialDecisions: DecisionDTO[];
  initialActionItems: ActionItemDTO[];
  initialTopics: TopicDTO[];
  currentUserName?: string | null;
  thinkNCollabConnected?: boolean;
  defaultThinkNCollabRoom?: { id: string; name: string } | null;
  initialHighlightSegmentId?: string | null;
  initialHighlightTimestampMs?: number | null;
}

export function SessionWorkspace({
  session,
  initialSpeakers,
  initialSegments,
  initialSummary,
  initialDecisions,
  initialActionItems,
  initialTopics,
  currentUserName = null,
  thinkNCollabConnected = false,
  defaultThinkNCollabRoom = null,
  initialHighlightSegmentId = null,
  initialHighlightTimestampMs = null,
}: SessionWorkspaceProps) {
  const router = useRouter();
  const [sourceMode, setSourceMode] = useState<AudioSourceMode>("mic");
  const [sessionStatus, setSessionStatus] = useState(session.status);
  const [endingSession, setEndingSession] = useState(false);
  const [deletingSession, setDeletingSession] = useState(false);
  const [actionItems, setActionItems] =
    useState<ActionItemDTO[]>(initialActionItems);
  const [highlightedSegmentId, setHighlightedSegmentId] = useState<
    string | null
  >(initialHighlightSegmentId);
  const [rollingSummary, setRollingSummary] = useState<string | null>(
    initialSummary?.rollingSummary ?? null
  );
  const [updatingRolling, setUpdatingRolling] = useState(false);
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null);
  const lastRollingSeqRef = useRef(-1);

  const hydrate = useLiveSessionStore((s) => s.hydrate);
  const reset = useLiveSessionStore((s) => s.reset);
  const recordingState = useLiveSessionStore((s) => s.recordingState);
  const sttStatus = useLiveSessionStore((s) => s.sttStatus);
  const autoScroll = useLiveSessionStore((s) => s.autoScroll);
  const setAutoScroll = useLiveSessionStore((s) => s.setAutoScroll);
  const error = useLiveSessionStore((s) => s.error);
  const setError = useLiveSessionStore((s) => s.setError);
  const speakers = useLiveSessionStore((s) => s.speakers);
  const segments = useLiveSessionStore((s) => s.segments);
  const interim = useLiveSessionStore((s) => s.interim);
  const renameSpeakerLocal = useLiveSessionStore((s) => s.renameSpeakerLocal);

  const handleVoiceAssign = useCallback(
    (result: {
      actionItem?: ActionItemDTO;
      syncedToThinkNCollab?: boolean;
      syncError?: string | null;
    }) => {
      const item = result.actionItem;
      if (!item) return;
      setActionItems((prev) =>
        prev.some((a) => a.id === item.id) ? prev : [...prev, item]
      );
      if (result.syncedToThinkNCollab) {
        setVoiceBanner(
          `Assigned "${item.task}" to ${
            item.owner ?? "team"
          } in ThinkNCollab.`
        );
      } else if (result.syncError) {
        setError(
          `Saved action item, but ThinkNCollab sync failed: ${result.syncError}`
        );
      } else {
        setVoiceBanner(`Created action item "${item.task}".`);
      }
    },
    [setError]
  );

  const recorder = useRecorder(
    session.id,
    session.language,
    currentUserName,
    handleVoiceAssign
  );

  useEffect(() => {
    hydrate(session.id, initialSpeakers, initialSegments);
    if (initialHighlightSegmentId || initialHighlightTimestampMs !== null) {
      let targetId = initialHighlightSegmentId;
      if (!targetId && initialHighlightTimestampMs !== null && initialSegments.length > 0) {
        const closest = initialSegments.reduce((best, seg) =>
          Math.abs(seg.startMs - initialHighlightTimestampMs) <
          Math.abs(best.startMs - initialHighlightTimestampMs)
            ? seg
            : best
        );
        targetId = closest.id;
      }
      if (targetId) {
        setAutoScroll(false);
        setTimeout(() => {
          document
            .getElementById(`segment-${targetId}`)
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 120);
      }
    }
    return () => {
      reset();
    };
  }, [
    hydrate,
    initialHighlightSegmentId,
    initialHighlightTimestampMs,
    initialSegments,
    initialSpeakers,
    reset,
    session.id,
    setAutoScroll,
  ]);

  // Poll processing status while background intelligence extraction runs
  useEffect(() => {
    if (sessionStatus !== "PROCESSING") return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/sessions/${session.id}/status`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          status: SessionOverviewDTO["status"];
          job?: { errorDetail?: string | null } | null;
        };
        if (data.status !== "PROCESSING") {
          setSessionStatus(data.status);
          if (data.status === "FAILED" && data.job?.errorDetail) {
            setError(data.job.errorDetail);
          }
          router.refresh();
        }
      } catch {
        // ignore transient poll error
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [router, session.id, sessionStatus, setError]);

  async function handleRenameSpeaker(speakerId: string, displayName: string) {
    renameSpeakerLocal(speakerId, displayName);
    const res = await fetch(
      `/api/sessions/${session.id}/speakers/${speakerId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName }),
      }
    );

    if (!res.ok) {
      setError("Failed to save speaker name.");
    }
  }

  async function handleEndSession() {
    setEndingSession(true);
    try {
      await recorder.stop();
      const res = await fetch(`/api/sessions/${session.id}/end`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Failed to end session.");
      }
      setSessionStatus("PROCESSING");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to end session.");
    } finally {
      setEndingSession(false);
    }
  }

  async function handleRegenerate() {
    setError(null);
    setSessionStatus("PROCESSING");
    const res = await fetch(`/api/sessions/${session.id}/reprocess`, {
      method: "POST",
    });
    if (!res.ok) {
      setSessionStatus("FAILED");
      setError("Failed to start regeneration.");
    }
  }

  async function handleUpdateActionItem(
    id: string,
    patch: Partial<Pick<ActionItemDTO, "task" | "owner" | "deadline" | "status">>
  ) {
    setActionItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
    const res = await fetch(`/api/actions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      setError("Failed to update action item.");
    }
  }

  const handleUpdateRollingSummary = useCallback(async () => {
    setUpdatingRolling(true);
    try {
      const res = await fetch(`/api/sessions/${session.id}/rolling-summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ afterSeq: lastRollingSeqRef.current }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        rollingSummary?: string;
        lastSeq?: number;
      };
      if (data.rollingSummary) {
        setRollingSummary(data.rollingSummary);
      }
      if (typeof data.lastSeq === "number") {
        lastRollingSeqRef.current = data.lastSeq;
      }
    } finally {
      setUpdatingRolling(false);
    }
  }, [session.id]);

  // Generate the first rolling summary as soon as transcript data exists, then
  // keep it current during the meeting.
  useEffect(() => {
    if (recordingState !== "recording") return;
    const firstUpdate = setTimeout(() => {
      if (useLiveSessionStore.getState().segments.length > 0) {
        void handleUpdateRollingSummary();
      }
    }, 15000);
    const timer = setInterval(() => {
      if (useLiveSessionStore.getState().segments.length > 0) {
        void handleUpdateRollingSummary();
      }
    }, 60_000);
    return () => {
      clearTimeout(firstUpdate);
      clearInterval(timer);
    };
  }, [handleUpdateRollingSummary, recordingState]);

  async function handleDeleteSession() {
    if (
      !window.confirm(
        "Permanently delete this session, its transcript, extracted insights, embeddings, and audio? This cannot be undone."
      )
    ) {
      return;
    }
    setDeletingSession(true);
    try {
      const res = await fetch(`/api/sessions/${session.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Failed to delete session.");
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete session."
      );
      setDeletingSession(false);
    }
  }

  async function handleSyncThinkNCollab(actionId: string) {
    setError(null);
    const res = await fetch(`/api/actions/${actionId}/sync-thinkncollab`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = (await res.json()) as {
      actionItem?: ActionItemDTO;
      assignee?: string | null;
      error?: string;
    };
    if (!res.ok || !data.actionItem) {
      setError(data.error || "Failed to sync task to ThinkNCollab.");
      return;
    }
    setActionItems((prev) =>
      prev.map((a) => (a.id === actionId ? data.actionItem! : a))
    );
    setVoiceBanner(
      `Synced "${data.actionItem.task}"${
        data.assignee ? ` (assigned to ${data.assignee})` : ""
      } to ThinkNCollab.`
    );
  }

  function jumpToSegment(segmentId: string | null, timestampMs: number) {
    let targetId = segmentId;
    if (!targetId && segments.length > 0) {
      const closest = segments.reduce((best, seg) =>
        Math.abs(seg.startMs - timestampMs) <
        Math.abs(best.startMs - timestampMs)
          ? seg
          : best
      );
      targetId = closest.id;
    }

    if (!targetId) return;
    setAutoScroll(false);
    setHighlightedSegmentId(targetId);
    const el = document.getElementById(`segment-${targetId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">
              {session.title}
            </h1>
            <Badge
              variant={
                sessionStatus === "LIVE"
                  ? "default"
                  : sessionStatus === "READY"
                  ? "success"
                  : sessionStatus === "FAILED"
                  ? "destructive"
                  : "warning"
              }
            >
              {sessionStatus}
            </Badge>
            <Badge variant="outline">
              {session.type.replace("_", " ")}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
            <span className="flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {formatDateTime(session.startedAt)}
            </span>
            <span className="flex items-center gap-1">
              <Globe className="h-3.5 w-3.5" />
              Language: {session.language}
            </span>
            {thinkNCollabConnected && (
              <span className="flex items-center gap-1 text-indigo-300">
                <PlugZap className="h-3.5 w-3.5" />
                ThinkNCollab:{" "}
                {session.thinkNCollabRoomName ??
                  defaultThinkNCollabRoom?.name ??
                  "Connected (set default room in Settings)"}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a href={`/api/sessions/${session.id}/export?format=md`}>
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export MD
            </Button>
          </a>
          <a href={`/api/sessions/${session.id}/export?format=pdf`}>
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </Button>
          </a>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleDeleteSession()}
            disabled={deletingSession}
            className="text-zinc-400 hover:text-zinc-300 hover:bg-zinc-950/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deletingSession ? "Deleting..." : "Delete"}
          </Button>
        </div>
      </div>

      {sessionStatus === "PROCESSING" && (
        <div className="flex items-center gap-2.5 rounded-xl border border-zinc-500/30 bg-zinc-500/10 p-4 text-sm text-zinc-200">
          <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
          <span>
            Generating AI summary, decisions, action items, and topics...
          </span>
        </div>
      )}

      {voiceBanner && (
        <div
          role="status"
          className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{voiceBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setVoiceBanner(null)}
            className="text-xs text-emerald-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-zinc-500/40 bg-zinc-500/10 p-4 text-sm text-zinc-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-zinc-400" />
          <span>{error}</span>
        </div>
      )}

      <RecorderControls
        sessionStatus={sessionStatus}
        recordingState={recordingState}
        sttStatus={sttStatus}
        sourceMode={sourceMode}
        onSourceModeChange={setSourceMode}
        onStart={() => void recorder.start(sourceMode)}
        onPause={recorder.pause}
        onResume={recorder.resume}
        onStop={() => void recorder.stop()}
        onEndSession={() => void handleEndSession()}
        endingSession={endingSession}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <TranscriptPanel
            segments={segments}
            speakers={speakers}
            interim={interim}
            autoScroll={autoScroll}
            onToggleAutoScroll={setAutoScroll}
            onRenameSpeaker={handleRenameSpeaker}
            highlightedSegmentId={highlightedSegmentId}
          />
        </div>

        <div className="lg:col-span-5 space-y-6">
          <RollingSummaryCard
            rollingSummary={rollingSummary}
            updating={updatingRolling}
            canUpdate={segments.length > 0}
            onUpdate={() => void handleUpdateRollingSummary()}
          />

          <SummaryCard
            summary={initialSummary}
            processing={sessionStatus === "PROCESSING"}
            onRegenerate={() => void handleRegenerate()}
          />

          <TopicTimeline
            topics={initialTopics}
            onJumpToTime={(ms) => jumpToSegment(null, ms)}
          />

          <DecisionList
            decisions={initialDecisions}
            speakers={speakers}
            onJumpToSegment={jumpToSegment}
          />

          <ActionTable
            items={actionItems}
            thinkNCollabConnected={thinkNCollabConnected}
            onUpdateItem={handleUpdateActionItem}
            onSyncThinkNCollab={handleSyncThinkNCollab}
            onJumpToSegment={jumpToSegment}
          />
        </div>
      </div>
    </div>
  );
}
