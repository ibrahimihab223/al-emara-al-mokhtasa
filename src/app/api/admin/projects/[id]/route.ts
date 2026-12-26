import { NextResponse } from "next/server";
import { getSession, metaFromHeaders } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { hasPermission } from "@/lib/rbac";
import { encField, decField } from "@/lib/crypto";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function strVal(v: unknown, max = 2000): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function intVal(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session.role, "users:manage")) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const meta = await metaFromHeaders();
  const db = getDb();

  const { id: rawId } = await context.params;
  const id = intVal(rawId);
  if (!id) {
    return NextResponse.json({ ok: false, error: "missing_id" }, { status: 422 });
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const title = strVal(body.title, 200);
  const slug = strVal(body.slug, 100);
  const category = strVal(body.category, 20) || "other";
  const description = strVal(body.description, 5000) || null;
  const client_name = strVal(body.client_name, 200) || null;
  const location = strVal(body.location, 200) || null;
  const completed_at = strVal(body.completed_at, 50) || null;
  const image_url = strVal(body.image_url, 500) || null;
  const gallery_json = body.gallery_json ? JSON.stringify(body.gallery_json) : null;
  const testimonial = strVal(body.testimonial, 5000) || null;
  const testimonial_client = strVal(body.testimonial_client, 200) || null;
  const is_visible = body.is_visible === true || body.is_visible === 1 ? 1 : 0;
  const sort_order = intVal(body.sort_order) || 0;

  if (!title || !slug) {
    return NextResponse.json({ ok: false, error: "missing_title_or_slug" }, { status: 422 });
  }

  try {
    db.prepare(
      `UPDATE projects SET
        title_enc = ?, slug = ?, category = ?, description_enc = ?, client_name_enc = ?, location_enc = ?,
        completed_at = ?, image_url = ?, gallery_json = ?, testimonial_enc = ?, testimonial_client_enc = ?,
        is_visible = ?, sort_order = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      encField(title, `projects.${slug}.title`),
      slug,
      category,
      description ? encField(description, `projects.${slug}.description`) : null,
      client_name ? encField(client_name, `projects.${slug}.client`) : null,
      location ? encField(location, `projects.${slug}.location`) : null,
      completed_at,
      image_url,
      gallery_json,
      testimonial ? encField(testimonial, `projects.${slug}.testimonial`) : null,
      testimonial_client ? encField(testimonial_client, `projects.${slug}.testimonial_client`) : null,
      is_visible,
      sort_order,
      id,
    );

    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "project.update",
      entityType: "project",
      entityId: id,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { slug, category },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session.role, "users:manage")) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const meta = await metaFromHeaders();
  const db = getDb();

  const { id: rawId } = await context.params;
  const id = intVal(rawId);
  if (!id) {
    return NextResponse.json({ ok: false, error: "missing_id" }, { status: 422 });
  }

  try {
    db.prepare("DELETE FROM projects WHERE id = ?").run(id);

    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "project.delete",
      entityType: "project",
      entityId: id,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}
