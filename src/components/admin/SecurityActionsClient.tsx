"use client";

import { useActionState } from "react";
import { CheckCircle2, DatabaseBackup, Loader2, ShieldCheck } from "lucide-react";
import {
  createBackupAction,
  verifyBackupAction,
  type BackupActionState,
} from "@/app/(site)/[locale]/admin/security-actions";

export function CreateBackupButton({ locale }: { locale: "ar" | "en" }) {
  const [state, formAction, pending] = useActionState<BackupActionState | undefined, FormData>(createBackupAction, undefined);
  return (
    <div className="space-y-3">
      <form action={formAction}>
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" disabled={pending} className="btn-gold">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <DatabaseBackup className="h-4 w-4" />}
          إنشاء نسخة احتياطية مشفرة الآن
        </button>
      </form>
      {state?.message && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {state.message}
        </p>
      )}
      {state?.error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {state.error}
        </p>
      )}
    </div>
  );
}

export function VerifyBackupButton({ locale, backupId }: { locale: "ar" | "en"; backupId: string }) {
  const [state, formAction, pending] = useActionState<BackupActionState | undefined, FormData>(verifyBackupAction, undefined);
  return (
    <div className="space-y-1.5">
      <form action={formAction}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="backup_id" value={backupId} />
        <button type="submit" disabled={pending} className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-ivory/75 transition hover:border-gold hover:text-gold">
          {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}
          تحقق من التوقيع والتشفير
        </button>
      </form>
      {state?.message && <p className="text-[11px] text-emerald-300">{state.message}</p>}
      {state?.error && <p className="text-[11px] text-red-300">{state.error}</p>}
    </div>
  );
}
