"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession, metaFromHeaders } from "@/lib/auth";
import { acknowledgeAlert, closeAlert, writeAudit } from "@/lib/audit";
import { createBackup, verifyBackup } from "@/lib/backup";
import { hasPermission } from "@/lib/rbac";
import { fieldInt, fieldStr, safeLocale } from "@/lib/admin-guard";

export async function acknowledgeAlertAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "security:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "alert.acknowledge", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }
  const id = fieldInt(formData, "id");
  if (id) {
    const ok = acknowledgeAlert(id, session.id);
    writeAudit({ actorId: session.id, actorRole: session.role, action: "alert.acknowledge", entityType: "security_alert", entityId: id, result: ok ? "success" : "failure", ip: meta.ip, userAgent: meta.userAgent });
  }
  revalidatePath(`/${locale}/admin/security`);
  redirect(`/${locale}/admin/security`);
}

export async function closeAlertAction(formData: FormData): Promise<void> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) redirect(`/${locale}/admin/login`);
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "security:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "alert.close", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    redirect(`/${locale}/admin/no-access`);
  }
  const id = fieldInt(formData, "id");
  if (id) {
    const ok = closeAlert(id, session.id);
    writeAudit({ actorId: session.id, actorRole: session.role, action: "alert.close", entityType: "security_alert", entityId: id, result: ok ? "success" : "failure", ip: meta.ip, userAgent: meta.userAgent });
  }
  revalidatePath(`/${locale}/admin/security`);
  redirect(`/${locale}/admin/security`);
}

export interface BackupActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

export async function createBackupAction(_prev: BackupActionState | undefined, formData: FormData): Promise<BackupActionState> {
  const locale = safeLocale(formData.get("locale"));
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة." };
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "security:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "backup.create", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    return { error: "ليست لديك صلاحية إدارة النسخ الاحتياطية." };
  }
  try {
    const res = createBackup();
    revalidatePath(`/${locale}/admin/security`);
    return {
      ok: true,
      message: `تم إنشاء النسخة المشفرة ${res.backupId} (${res.fileCount} ملف، ${(res.totalPlainBytes / 1024).toFixed(1)} KB).`,
    };
  } catch {
    return { error: "تعذر إنشاء النسخة الاحتياطية." };
  }
}

export async function verifyBackupAction(_prev: BackupActionState | undefined, formData: FormData): Promise<BackupActionState> {
  const session = await getSession();
  if (!session) return { error: "انتهت الجلسة." };
  const meta = await metaFromHeaders();
  if (!hasPermission(session.role, "security:manage")) {
    writeAudit({ actorId: session.id, actorRole: session.role, action: "backup.verify", result: "denied", ip: meta.ip, userAgent: meta.userAgent, reason: "missing_permission" });
    return { error: "ليست لديك صلاحية التحقق من النسخ." };
  }
  const backupId = fieldStr(formData, "backup_id", 80);
  if (!backupId) return { error: "معرّف النسخة غير صالح." };
  const res = verifyBackup(backupId);
  writeAudit({
    actorId: session.id,
    actorRole: session.role,
    action: "backup.verify",
    entityType: "backup",
    entityId: backupId,
    result: res.ok ? "success" : "failure",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { files: res.files, errorCount: res.errors.length },
  });
  if (!res.ok) return { error: `فشل التحقق من ${backupId}: ${res.errors.join(", ")}` };
  return { ok: true, message: `النسخة ${backupId} سليمة بالكامل (${res.files} ملف مشفر وموقّع).` };
}
