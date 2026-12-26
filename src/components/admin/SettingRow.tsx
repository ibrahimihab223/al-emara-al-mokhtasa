"use client";

import { useState } from "react";

export function SettingRow({ s, onUpdate }: { s: { key: string; value: string; type: string; description: string | null; updated_at: string }; onUpdate: (key: string, value: string) => void }) {
  const [localValue, setLocalValue] = useState(s.value);
  const [saving, setSaving] = useState(false);

  return (
    <tr key={s.key} className="border-b border-white/[0.05] align-top last:border-0">
      <td className="px-4 py-3 font-mono text-[11px] text-ivory/70">{s.key}</td>
      <td className="px-4 py-3">
        <input
          value={localValue}
          onChange={(e) => setLocalValue(e.target.value)}
          type={s.type === "url" ? "url" : s.type === "number" ? "number" : "text"}
          className="w-full rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-sm text-ivory focus:border-gold"
          disabled={saving}
        />
      </td>
      <td className="px-4 py-3 font-mono text-[10px] text-ivory/50">{s.type}</td>
      <td className="px-4 py-3 text-[11px] text-ivory/50">{s.description || "—"}</td>
      <td className="px-4 py-3 font-mono text-[10px] text-ivory/50">{new Date(s.updated_at).toLocaleString("ar-SA")}</td>
      <td className="px-4 py-3 text-right">
        <button
          onClick={() => onUpdate(s.key, localValue)}
          disabled={saving}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            saving ? "border-white/30 text-ivory/40 bg-white/[0.02]" : "border-gold/30 text-gold hover:bg-gold/10"
          }`}
        >
          {saving ? "جاري…" : "حفظ"}
        </button>
      </td>
    </tr>
  );
}
