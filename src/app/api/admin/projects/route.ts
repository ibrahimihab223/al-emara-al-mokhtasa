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

/* ───────────────────────────── المشاريع ───────────────────────────── */

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session.role, "users:manage")) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") || undefined;
  const visible = searchParams.get("visible");

  const db = getDb();
  let sql = `SELECT id, title_enc, slug, category, description_enc, client_name_enc, location_enc, completed_at, image_url, gallery_json, testimonial_enc, testimonial_client_enc, is_visible, sort_order, created_at, updated_at FROM projects`;
  const params: (string | number | null)[] = [];
  const conditions: string[] = [];
  if (category) {
    conditions.push("category = ?");
    params.push(category);
  }
  if (visible !== undefined) {
    conditions.push("is_visible = ?");
    params.push(visible === "1" ? 1 : 0);
  }
  if (conditions.length) sql += " WHERE " + conditions.join(" AND ");
  sql += " ORDER BY sort_order, id DESC";

  const rows = db.prepare(sql).all(...params) as unknown as Array<{
    id: number;
    title_enc: string;
    slug: string;
    category: string;
    description_enc: string | null;
    client_name_enc: string | null;
    location_enc: string | null;
    completed_at: string | null;
    image_url: string | null;
    gallery_json: string | null;
    testimonial_enc: string | null;
    testimonial_client_enc: string | null;
    is_visible: number;
    sort_order: number;
    created_at: string;
    updated_at: string;
  }>;

  const projects = rows.map((r) => ({
    id: r.id,
    title: decField(r.title_enc, `projects.${r.slug}.title`) ?? "",
    slug: r.slug,
    category: r.category,
    description: decField(r.description_enc ?? "", `projects.${r.slug}.description`) ?? null,
    client_name: decField(r.client_name_enc ?? "", `projects.${r.slug}.client`) ?? null,
    location: decField(r.location_enc ?? "", `projects.${r.slug}.location`) ?? null,
    completed_at: r.completed_at,
    image_url: r.image_url,
    gallery: r.gallery_json ? JSON.parse(r.gallery_json) : [],
    testimonial: decField(r.testimonial_enc ?? "", `projects.${r.slug}.testimonial`) ?? null,
    testimonial_client: decField(r.testimonial_client_enc ?? "", `projects.${r.slug}.testimonial_client`) ?? null,
    is_visible: r.is_visible === 1,
    sort_order: r.sort_order,
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));

  return NextResponse.json({ ok: true, projects });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session.role, "users:manage")) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const meta = await metaFromHeaders();
  const db = getDb();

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
  if (!["metal", "advertising", "wood", "other"].includes(category)) {
    return NextResponse.json({ ok: false, error: "invalid_category" }, { status: 422 });
  }

  try {
    const result = db.prepare(
      `INSERT INTO projects (title_enc, slug, category, description_enc, client_name_enc, location_enc, completed_at, image_url, gallery_json, testimonial_enc, testimonial_client_enc, is_visible, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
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

    return NextResponse.json({ ok: true, id: Number(result.lastInsertRowid) });
  } catch {
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}
