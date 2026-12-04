"use client";

import { ListTree } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatTimestampMs } from "@/lib/utils";
import type { TopicDTO } from "@/types/vinxa";

interface TopicTimelineProps {
  topics: TopicDTO[];
  onJumpToTime: (timestampMs: number) => void;
}

export function TopicTimeline({ topics, onJumpToTime }: TopicTimelineProps) {
  return (
    <Card>
      <CardHeader className="border-b border-slate-800/80 pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <ListTree className="h-4 w-4 text-sky-400" />
          Topics ({topics.length})
        </CardTitle>
        <CardDescription>
          Jump directly to any topic section in the transcript.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4">
        {topics.length === 0 ? (
          <p className="text-sm text-slate-400 py-4 text-center">
            No topic sections detected yet.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {topics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => onJumpToTime(topic.startMs)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-left text-xs hover:border-indigo-500/50 hover:bg-slate-900 transition-colors"
              >
                <span className="font-mono text-indigo-300">
                  {formatTimestampMs(topic.startMs)}–
                  {formatTimestampMs(topic.endMs)}
                </span>
                <span className="font-medium text-slate-200">{topic.title}</span>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
