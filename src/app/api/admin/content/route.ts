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

/* ───────────────────────────── محتوى الموقع ───────────────────────────── */

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session.role, "users:manage")) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const locale = searchParams.get("locale") || "ar";

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT content_key, locale, title_enc, body_enc, image_url, link_url, is_visible, sort_order, updated_at
       FROM site_content WHERE locale = ? ORDER BY sort_order, content_key`,
    )
    .all(locale) as unknown as Array<{
      content_key: string;
      locale: string;
      title_enc: string | null;
      body_enc: string | null;
      image_url: string | null;
      link_url: string | null;
      is_visible: number;
      sort_order: number;
      updated_at: string;
    }>;

  const content = rows.map((r) => ({
    key: r.content_key,
    locale: r.locale,
    title: decField(r.title_enc ?? "", `site_content.${r.content_key}.${r.locale}`) ?? "",
    body: decField(r.body_enc ?? "", `site_content.${r.content_key}.${r.locale}`) ?? null,
    image_url: r.image_url,
    link_url: r.link_url,
    is_visible: r.is_visible === 1,
    sort_order: r.sort_order,
    updated_at: r.updated_at,
  }));

  return NextResponse.json({ ok: true, content, locale });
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

  const key = strVal(body.content_key, 100);
  const locale = strVal(body.locale, 10) || "ar";
  const title = strVal(body.title, 500) || "";
  const bodyText = strVal(body.body, 5000) || null;
  const image_url = strVal(body.image_url, 500) || null;
  const link_url = strVal(body.link_url, 500) || null;
  const is_visible = body.is_visible === true || body.is_visible === 1 ? 1 : 0;
  const sort_order = Number(body.sort_order) || 0;

  if (!key) {
    return NextResponse.json({ ok: false, error: "missing_key" }, { status: 422 });
  }

  try {
    db.prepare(
      `INSERT INTO site_content (content_key, locale, title_enc, body_enc, image_url, link_url, is_visible, sort_order, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(content_key, locale) DO UPDATE SET
         title_enc = excluded.title_enc,
         body_enc = excluded.body_enc,
         image_url = excluded.image_url,
         link_url = excluded.link_url,
         is_visible = excluded.is_visible,
         sort_order = excluded.sort_order,
         updated_at = datetime('now')`,
    ).run(
      key,
      locale,
      encField(title, `site_content.${key}.${locale}`),
      bodyText ? encField(bodyText, `site_content.${key}.${locale}`) : null,
      image_url,
      link_url,
      is_visible,
      sort_order,
    );

    writeAudit({
      actorId: session.id,
      actorRole: session.role,
      action: "content.upsert",
      entityType: "site_content",
      entityId: `${key}:${locale}`,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { key, locale, is_visible },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}
