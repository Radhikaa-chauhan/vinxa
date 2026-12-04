"use client";

import { useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import type { SpeakerDTO } from "@/types/vinxa";

interface SpeakerChipProps {
  speaker?: SpeakerDTO | null;
  fallbackLabel?: string;
  onRename?: (speakerId: string, newName: string) => Promise<void>;
  editable?: boolean;
}

export function SpeakerChip({
  speaker,
  fallbackLabel = "Speaker 1",
  onRename,
  editable = true,
}: SpeakerChipProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(speaker?.displayName ?? fallbackLabel);
  const [saving, setSaving] = useState(false);

  const label = speaker?.displayName ?? fallbackLabel;
  const color = speaker?.color ?? "#818cf8";

  async function save() {
    if (!speaker || !onRename || !draft.trim()) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onRename(speaker.id, draft.trim());
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  if (editing && speaker) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void save();
            if (e.key === "Escape") setEditing(false);
          }}
          className="w-28 bg-transparent text-xs text-slate-100 focus:outline-none"
          autoFocus
        />
        <button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="text-emerald-400 hover:text-emerald-300"
          aria-label="Save speaker name"
        >
          <Check className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="text-slate-400 hover:text-slate-200"
          aria-label="Cancel rename"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-950/80 px-2.5 py-0.5 text-xs font-medium text-slate-200">
      <span
        className="h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: color }}
      />
      <span>{label}</span>
      {editable && speaker && onRename && (
        <button
          type="button"
          onClick={() => {
            setDraft(speaker.displayName);
            setEditing(true);
          }}
          className="text-slate-500 hover:text-slate-200 transition-colors"
          title="Rename speaker"
        >
          <Pencil className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
