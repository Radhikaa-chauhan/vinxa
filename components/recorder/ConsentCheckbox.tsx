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
    <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 cursor-pointer hover:border-slate-700 transition-colors">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-2 focus:ring-indigo-500"
      />
      <div className="space-y-1 text-sm">
        <div className="flex items-center gap-1.5 font-medium text-slate-100">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Recording Consent Required
        </div>
        <p className="text-slate-300 leading-relaxed">
          {RECORDING_CONSENT_STATEMENT}
        </p>
        <p className="text-xs text-slate-500">
          Your consent timestamp is recorded before any audio capture or
          transcription credentials are issued.
        </p>
      </div>
    </label>
  );
}
