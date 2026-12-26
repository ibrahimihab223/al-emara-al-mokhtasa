"use server";

import { getSession } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { metaFromHeaders } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { encField } from "@/lib/crypto";
import { getDb } from "@/lib/db";

export async function updateContentAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) {
    throw new Error("unauthorized");
  }
  if (!hasPermission(session.role, "users:manage")) {
    throw new Error("forbidden");
  }

  const meta = await metaFromHeaders();
  const db = getDb();

  const key = String(formData.get("content_key") ?? "").trim();
  const locale = String(formData.get("locale") ?? "ar").trim();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim() || null;

  if (!key) {
    throw new Error("missing_key");
  }

  try {
    db.prepare(
      `INSERT INTO site_content (content_key, locale, title_enc, body_enc, image_url, link_url, is_visible, sort_order, updated_at)
       VALUES (?, ?, ?, ?, NULL, NULL, 1, 0, datetime('now'))
       ON CONFLICT(content_key, locale) DO UPDATE SET
         title_enc = excluded.title_enc,
         body_enc = excluded.body_enc,
         updated_at = datetime('now')`,
    ).run(key, locale, encField(title, `site_content.${key}.${locale}`), body ? encField(body, `site_content.${key}.${locale}`) : null);

    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "content.upsert",
      entityType: "site_content",
      entityId: `${key}:${locale}`,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { key, locale },
    });
  } catch {
    throw new Error("server");
  }
}
