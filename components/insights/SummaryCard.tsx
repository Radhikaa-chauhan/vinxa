"use client";

import { RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SummaryDTO } from "@/types/vinxa";

interface SummaryCardProps {
  summary: SummaryDTO | null;
  processing: boolean;
  onRegenerate: () => void;
}

export function SummaryCard({
  summary,
  processing,
  onRegenerate,
}: SummaryCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-zinc-800/80 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-zinc-400" />
            AI Meeting Summary
          </CardTitle>
          <CardDescription className="mt-1">
            Grounded executive takeaways and detailed context from the
            transcript.
          </CardDescription>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onRegenerate}
          disabled={processing}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${processing ? "animate-spin" : ""}`}
          />
          {processing ? "Processing..." : "Regenerate"}
        </Button>
      </CardHeader>

      <CardContent className="pt-5 space-y-5">
        {!summary ? (
          <p className="text-sm text-zinc-400">
            {processing
              ? "Generating executive and detailed summaries..."
              : "The summary will be generated automatically when the session ends, or you can click Regenerate."}
          </p>
        ) : (
          <>
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Executive Summary
              </h4>
              <ul className="space-y-1.5 text-sm text-zinc-200 list-disc pl-5">
                {summary.executive.map((point, idx) => (
                  <li key={idx}>{point}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Detailed Summary
              </h4>
              <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
                {summary.detailed}
              </p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
