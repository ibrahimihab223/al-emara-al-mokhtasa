"use server";

import { getSession } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { metaFromHeaders } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { encField } from "@/lib/crypto";
import { getDb } from "@/lib/db";

export async function updateSettingAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) {
    throw new Error("unauthorized");
  }
  if (!hasPermission(session.role, "users:manage")) {
    throw new Error("forbidden");
  }

  const meta = await metaFromHeaders();
  const db = getDb();

  const key = String(formData.get("setting_key") ?? "").trim();
  const value = String(formData.get("setting_value") ?? "").trim();
  const type = String(formData.get("setting_type") ?? "text").trim();
  const description = String(formData.get("setting_description") ?? "").trim() || null;

  if (!key || !value) {
    throw new Error("missing_key_or_value");
  }

  try {
    db.prepare(
      `INSERT INTO site_settings (setting_key, setting_value_enc, setting_type, description, is_public, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, datetime('now'), datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET
         setting_value_enc = excluded.setting_value_enc,
         setting_type = excluded.setting_type,
         description = excluded.description,
         updated_at = datetime('now')`,
    ).run(key, encField(value, `site_settings.${key}`), type, description);

    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "setting.upsert",
      entityType: "site_setting",
      entityId: key,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { key, type },
    });
  } catch {
    throw new Error("server");
  }
}
