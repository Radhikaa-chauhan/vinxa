"use client";

import { ShieldCheck } from "lucide-react";
import { RECORDING_CONSENT_STATEMENT } from "@/types/vinxa";

interface ConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function ConsentCheckbox({
  checked,
  onChange,
  disabled = false,
}: ConsentCheckboxProps) {
  return (
    <label className="flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 cursor-pointer hover:border-zinc-700 transition-colors">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 rounded border-zinc-600 bg-zinc-900 text-zinc-600 focus:ring-2 focus:ring-zinc-500"
      />
      <div className="space-y-1 text-sm">
        <div className="flex items-center gap-1.5 font-medium text-zinc-100">
          <ShieldCheck className="h-4 w-4 text-zinc-400" />
          Recording Consent Required
        </div>
        <p className="text-zinc-300 leading-relaxed">
          {RECORDING_CONSENT_STATEMENT}
        </p>
        <p className="text-xs text-zinc-500">
          Your consent timestamp is recorded before any audio capture or
          transcription credentials are issued.
        </p>
      </div>
    </label>
  );
}
