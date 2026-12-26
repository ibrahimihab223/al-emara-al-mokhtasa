"use server";

import { getSession } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { metaFromHeaders } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { encField } from "@/lib/crypto";
import { getDb } from "@/lib/db";

export async function createProjectAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) {
    throw new Error("unauthorized");
  }
  if (!hasPermission(session.role, "users:manage")) {
    throw new Error("forbidden");
  }

  const meta = await metaFromHeaders();
  const db = getDb();

  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const category = String(formData.get("category") ?? "other").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const client_name = String(formData.get("client_name") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const completed_at = String(formData.get("completed_at") ?? "").trim() || null;
  const image_url = String(formData.get("image_url") ?? "").trim() || null;

  if (!title || !slug) {
    throw new Error("missing_title_or_slug");
  }
  if (!["metal", "advertising", "wood", "other"].includes(category)) {
    throw new Error("invalid_category");
  }

  try {
    const result = db.prepare(
      `INSERT INTO projects (title_enc, slug, category, description_enc, client_name_enc, location_enc, completed_at, image_url, gallery_json, testimonial_enc, testimonial_client_enc, is_visible, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, 1, 0, datetime('now'), datetime('now'))`,
    ).run(
      encField(title, `projects.${slug}.title`),
      slug,
      category,
      description ? encField(description, `projects.${slug}.description`) : null,
      client_name ? encField(client_name, `projects.${slug}.client`) : null,
      location ? encField(location, `projects.${slug}.location`) : null,
      completed_at,
      image_url,
    );

    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "project.create",
      entityType: "project",
      entityId: Number(result.lastInsertRowid),
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { slug, category },
    });
  } catch {
    throw new Error("server");
  }
}
