"use client";

import { useState } from "react";
import {
  CheckSquare,
  Square,
  Pencil,
  Check,
  X,
  ArrowUpRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatTimestampMs } from "@/lib/utils";
import type { ActionItemDTO } from "@/types/vinxa";

interface ActionTableProps {
  items: ActionItemDTO[];
  onUpdateItem: (
    id: string,
    patch: Partial<Pick<ActionItemDTO, "task" | "owner" | "deadline" | "status">>
  ) => Promise<void>;
  onJumpToSegment: (segmentId: string | null, timestampMs: number) => void;
}

export function ActionTable({
  items,
  onUpdateItem,
  onJumpToSegment,
}: ActionTableProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTask, setDraftTask] = useState("");
  const [draftOwner, setDraftOwner] = useState("");
  const [draftDeadline, setDraftDeadline] = useState("");

  function startEdit(item: ActionItemDTO) {
    setEditingId(item.id);
    setDraftTask(item.task);
    setDraftOwner(item.owner ?? "");
    setDraftDeadline(item.deadline ?? "");
  }

  async function saveEdit(id: string) {
    if (!draftTask.trim()) return;
    await onUpdateItem(id, {
      task: draftTask.trim(),
      owner: draftOwner.trim() || null,
      deadline: draftDeadline.trim() || null,
    });
    setEditingId(null);
  }

  return (
    <Card>
      <CardHeader className="border-b border-slate-800/80 pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <CheckSquare className="h-4 w-4 text-amber-400" />
          Action Items ({items.length})
        </CardTitle>
        <CardDescription>
          Tasks extracted from the meeting. Edit owners, deadlines, or mark
          complete.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4 space-y-2.5">
        {items.length === 0 ? (
          <p className="text-sm text-slate-400 py-4 text-center">
            No action items extracted yet.
          </p>
        ) : (
          items.map((item) => {
            const isEditing = editingId === item.id;
            const isDone = item.status === "DONE";

            return (
              <div
                key={item.id}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 space-y-2"
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      value={draftTask}
                      onChange={(e) => setDraftTask(e.target.value)}
                      placeholder="Task description"
                      className="w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100"
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        value={draftOwner}
                        onChange={(e) => setDraftOwner(e.target.value)}
                        placeholder="Owner (optional)"
                        className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                      />
                      <input
                        value={draftDeadline}
                        onChange={(e) => setDraftDeadline(e.target.value)}
                        placeholder="Deadline (optional)"
                        className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void saveEdit(item.id)}
                        className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateItem(item.id, {
                            status: isDone ? "OPEN" : "DONE",
                          })
                        }
                        className="mt-0.5 text-slate-400 hover:text-indigo-400"
                        aria-label={isDone ? "Reopen task" : "Mark task done"}
                      >
                        {isDone ? (
                          <CheckSquare className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>

                      <div className="space-y-1">
                        <p
                          className={`text-sm ${
                            isDone
                              ? "line-through text-slate-500"
                              : "text-slate-100"
                          }`}
                        >
                          {item.task}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <Badge variant={isDone ? "success" : "warning"}>
                            {item.status}
                          </Badge>
                          <span>Owner: {item.owner ?? "Unassigned"}</span>
                          <span>Deadline: {item.deadline ?? "None"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="rounded-md border border-slate-800 p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                        title="Edit action item"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToSegment(item.segmentId, item.timestampMs)
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-xs text-indigo-300 hover:bg-slate-800"
                      >
                        {formatTimestampMs(item.timestampMs)}
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
