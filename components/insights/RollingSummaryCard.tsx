"use client";

import { RefreshCw, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface RollingSummaryCardProps {
  rollingSummary: string | null;
  updating: boolean;
  canUpdate: boolean;
  onUpdate: () => void;
}

export function RollingSummaryCard({
  rollingSummary,
  updating,
  canUpdate,
  onUpdate,
}: RollingSummaryCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Radio className="h-4 w-4 text-rose-400" />
            Live Rolling Summary
          </CardTitle>
          <CardDescription className="mt-1">
            Incrementally updates every 2 minutes during live meetings.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onUpdate}
          disabled={updating || !canUpdate}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${updating ? "animate-spin" : ""}`}
          />
          {updating ? "Updating..." : "Update"}
        </Button>
      </CardHeader>
      <CardContent className="pt-4">
        {rollingSummary ? (
          <p className="text-sm text-slate-300 whitespace-pre-line leading-relaxed">
            {rollingSummary}
          </p>
        ) : (
          <p className="text-xs text-slate-400">
            No rolling summary generated yet. Start listening or click Update
            once transcript segments appear.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
