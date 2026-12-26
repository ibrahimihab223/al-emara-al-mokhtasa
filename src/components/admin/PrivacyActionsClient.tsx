"use client";

import { useActionState } from "react";
import { Loader2, Search, Trash2, Play } from "lucide-react";
import {
  anonymizeDsrRecordAction,
  runRetentionAction,
  searchDsrRecordsAction,
  type DsrToolState,
  type RetentionUiState,
} from "@/app/(site)/[locale]/admin/privacy-actions";

export function DsrRecordSearchPanel({ locale, canManage }: { locale: "ar" | "en"; canManage: boolean }) {
  const [searchState, searchAction, searching] = useActionState<DsrToolState | undefined, FormData>(searchDsrRecordsAction, undefined);
  const [anonState, anonAction, anonymizing] = useActionState<DsrToolState | undefined, FormData>(anonymizeDsrRecordAction, undefined);

  return (
    <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
      <h3 className="font-display text-base font-bold text-ivory">البحث في السجلات الشخصية (لتنفيذ طلبات الوصول/النسخ/الإتلاف)</h3>
      <form action={searchAction} className="flex flex-wrap gap-3">
        <input
          name="query"
          placeholder="ابحث بالاسم أو الجوال أو البريد…"
          required
          className="min-w-[240px] flex-1 rounded-xl border border-white/10 bg-[#14161a] px-4 py-2.5 text-sm text-ivory focus:border-gold focus:outline-none"
        />
        <button type="submit" disabled={searching} className="btn-gold">
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          بحث
        </button>
      </form>

      {searchState?.error && <p className="text-xs text-red-300">{searchState.error}</p>}
      {searchState?.message && <p className="text-xs text-ivory/60">{searchState.message}</p>}
      {anonState?.error && <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">{anonState.error}</p>}
      {anonState?.message && <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{anonState.message}</p>}

      {searchState?.matches && searchState.matches.length > 0 && (
        <div className="space-y-2 pt-2">
          {searchState.matches.map((m) => (
            <div key={`${m.type}-${m.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-xs">
              <div className="min-w-0 space-y-1">
                <p className="font-bold text-gold-300" dir="ltr">
                  {m.ref} ({m.type}) — {m.name}
                </p>
                <p className="text-ivory/65" dir="ltr">
                  {m.phone} {m.email ? `· ${m.email}` : ""}
                </p>
                <p className="truncate text-ivory/45">{m.summary}</p>
              </div>
              {canManage && (
                <form action={anonAction}>
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="record_type" value={m.type} />
                  <input type="hidden" name="record_id" value={m.id} />
                  <input type="hidden" name="dsr_ref" value="admin-search" />
                  <button
                    type="submit"
                    disabled={anonymizing}
                    className="inline-flex items-center gap-1 rounded-full border border-red-400/35 bg-red-500/10 px-3 py-1.5 text-[11px] font-semibold text-red-200 transition hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3 w-3" />
                    إخفاء الهوية وحذف المرفق
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function RetentionRunnerPanel({ locale, categories }: { locale: "ar" | "en"; categories: string[] }) {
  const [state, formAction, pending] = useActionState<RetentionUiState | undefined, FormData>(runRetentionAction, undefined);
  return (
    <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
      <h3 className="font-display text-base font-bold text-ivory">تشغيل فحص/تطبيق سياسة الاحتفاظ</h3>
      <form action={formAction} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="locale" value={locale} />
        <select name="mode" defaultValue="dry" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-xs text-ivory">
          <option value="dry">معاينة تجريبية (Dry-run — بلا حذف)</option>
          <option value="apply">تنفيذ فعلي (يتجاوز السجلات المحجوزة قانونيًا)</option>
        </select>
        <select name="category" defaultValue="" className="rounded-xl border border-white/10 bg-[#14161a] px-3 py-2 text-xs text-ivory">
          <option value="">الفئات المفعّل لها auto_apply فقط</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              فئة محددة: {c}
            </option>
          ))}
        </select>
        <button type="submit" disabled={pending} className="btn-gold">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          تشغيل
        </button>
      </form>
      {state?.error && <p className="text-xs text-red-300">{state.error}</p>}
      {state?.result && (
        <div className="space-y-2 text-xs">
          <p className="font-semibold text-gold-300">
            الوضع: {state.result.dryRun ? "معاينة (Dry-run)" : "تنفيذ فعلي"} · مؤهل: {state.result.totals.eligible} · محجوز قانونيًا: {state.result.totals.held} · مُعالج: {state.result.totals.processed}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {state.result.categories.map((c) => (
              <div key={c.category} className="rounded-xl border border-white/10 bg-black/25 p-3">
                <p className="font-bold text-ivory" dir="ltr">
                  {c.category} ({c.action})
                </p>
                <p className="mt-1 text-ivory/60">
                  مؤهل: {c.eligible} · محجوز: {c.held} · قابل للتنفيذ: {c.processable} · نُفِّذ: {c.processed}
                </p>
                {c.note && <p className="mt-1 text-[11px] text-ivory/45">{c.note}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
