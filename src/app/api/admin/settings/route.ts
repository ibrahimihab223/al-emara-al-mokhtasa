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

/* ───────────────────────────── إعدادات الموقع ───────────────────────────── */

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session.role, "users:manage")) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const db = getDb();
  const rows = db
    .prepare("SELECT setting_key, setting_value_enc, setting_type, description, is_public, updated_at FROM site_settings ORDER BY setting_key")
    .all() as unknown as Array<{
      setting_key: string;
      setting_value_enc: string | null;
      setting_type: string;
      description: string | null;
      is_public: number;
      updated_at: string;
    }>;

  const settings = rows.map((r) => ({
    key: r.setting_key,
    value: decField(r.setting_value_enc ?? "", `site_settings.${r.setting_key}`) ?? "",
    type: r.setting_type,
    description: r.description,
    is_public: r.is_public === 1,
    updated_at: r.updated_at,
  }));

  return NextResponse.json({ ok: true, settings });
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

  const key = strVal(body.setting_key, 100);
  const value = strVal(body.setting_value, 2000);
  const type = strVal(body.setting_type, 20) || "text";
  const description = strVal(body.setting_description, 500) || null;

  if (!key || !value) {
    return NextResponse.json({ ok: false, error: "missing_key_or_value" }, { status: 422 });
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

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}
