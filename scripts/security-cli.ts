/* eslint-disable no-console */
/**
 * أداة سطر الأوامر لإدارة الأمان والصيانة (ترحيل، نسخ احتياطي، استعادة، تدوير مفاتيح، تدقيق، احتفاظ).
 * التشغيل: npx tsx scripts/security-cli.ts <command> [args]
 */
import fs from "node:fs";
import path from "node:path";
import { closeDb, getDataDir, getDb, getUploadDir } from "../src/lib/db";
import { createBackup, listBackups, restoreBackup, verifyBackup } from "../src/lib/backup";
import { verifyAuditChain, writeAudit } from "../src/lib/audit";
import { runRetention } from "../src/lib/retention";
import {
  bufferKeyId,
  decField,
  encField,
  fieldKeyId,
  getDataKeyring,
  getProductionSecretErrors,
  isEncryptedField,
  reencryptBuffer,
} from "../src/lib/crypto";
import { listTransfers } from "../src/lib/db-privacy";
import { hashPassword, validatePasswordPolicy } from "../src/lib/password";
import { blindIndex } from "../src/lib/crypto";
import { isRole } from "../src/lib/rbac";

function loadEnvIfPresent() {
  for (const candidate of [".env.local", ".env"]) {
    const full = path.resolve(process.cwd(), candidate);
    if (fs.existsSync(full)) {
      try {
        process.loadEnvFile(full);
      } catch {
        /* ignore */
      }
      break;
    }
  }
}

function rotateDataKeys(): { fieldsRotated: number; filesRotated: number } {
  const db = getDb();
  const ring = getDataKeyring();
  const activeId = ring.activeId;
  let fieldsRotated = 0;
  let filesRotated = 0;

  const targets: { table: string; cols: string[] }[] = [
    { table: "admin_users", cols: ["email", "mfa_secret_enc"] },
    { table: "quote_requests", cols: ["name", "company", "phone", "email", "description", "admin_notes", "attachment_name"] },
    { table: "contact_messages", cols: ["name", "phone", "email", "subject", "message"] },
    { table: "attachments", cols: ["original_name_enc"] },
    { table: "consents", cols: ["subject_name_enc", "subject_contact_enc"] },
    { table: "dsr_requests", cols: ["subject_name_enc", "contact_enc", "details_enc", "rejection_reason_enc", "correspondence_enc"] },
  ];

  db.exec("BEGIN IMMEDIATE");
  try {
    for (const { table, cols } of targets) {
      for (const col of cols) {
        const aad = table === "attachments" && col === "original_name_enc" ? "quote_requests.attachment_name" : `${table}.${col}`;
        const rows = db.prepare(`SELECT id, ${col} AS val FROM ${table} WHERE ${col} IS NOT NULL AND ${col} != ''`).all() as unknown as {
          id: number;
          val: string;
        }[];
        const upd = db.prepare(`UPDATE ${table} SET ${col} = ? WHERE id = ?`);
        for (const row of rows) {
          if (!isEncryptedField(row.val) || fieldKeyId(row.val) !== activeId) {
            const plain = decField(row.val, aad);
            if (plain !== null) {
              upd.run(encField(plain, aad), row.id);
              fieldsRotated += 1;
            }
          }
        }
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  const uploadsDir = getUploadDir();
  if (fs.existsSync(uploadsDir)) {
    const attRows = db.prepare("SELECT id, uuid, storage_key FROM attachments WHERE deleted_at IS NULL").all() as unknown as {
      id: number;
      uuid: string;
      storage_key: string;
    }[];
    const updKey = db.prepare("UPDATE attachments SET key_id = ? WHERE id = ?");
    for (const att of attRows) {
      const safe = path.basename(att.storage_key);
      if (!/^[a-f0-9-]{36}\.enc$/i.test(safe)) continue;
      const full = path.join(uploadsDir, safe);
      if (!fs.existsSync(full)) continue;
      const buf = fs.readFileSync(full);
      if (bufferKeyId(buf) !== activeId) {
        const rotated = reencryptBuffer(buf, `attachment:${att.uuid}`, ring);
        const tmp = `${full}.rot-${process.pid}`;
        fs.writeFileSync(tmp, rotated, { mode: 0o600 });
        fs.renameSync(tmp, full);
        updKey.run(activeId, att.id);
        filesRotated += 1;
      }
    }
  }

  writeAudit({
    action: "keys.rotate_data",
    entityType: "keyring",
    entityId: activeId,
    metadata: { fieldsRotated, filesRotated },
  });
  return { fieldsRotated, filesRotated };
}

async function main() {
  loadEnvIfPresent();
  const [, , cmd, ...args] = process.argv;

  switch (cmd) {
    case "db:migrate": {
      const db = getDb();
      const v = db.prepare("PRAGMA user_version").get() as { user_version: number };
      console.log(JSON.stringify({ ok: true, dataDir: getDataDir(), userVersion: v.user_version }));
      break;
    }
    case "backup:create": {
      const res = createBackup();
      console.log(JSON.stringify({ ok: true, backupId: res.backupId, files: res.fileCount, totalPlainBytes: res.totalPlainBytes, removedOld: res.removedOld }));
      break;
    }
    case "backup:list": {
      console.log(JSON.stringify(listBackups(), null, 2));
      break;
    }
    case "backup:verify": {
      const id = args[0];
      if (!id) throw new Error("Usage: backup:verify <backupId>");
      const res = verifyBackup(id);
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) process.exitCode = 1;
      break;
    }
    case "backup:restore": {
      const [id, target] = args;
      const force = args.includes("--force");
      if (!id || !target) throw new Error("Usage: backup:restore <backupId> <targetDir> [--force]");
      const res = restoreBackup(id, target, { force });
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) process.exitCode = 1;
      break;
    }
    case "audit:verify": {
      const res = verifyAuditChain();
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) process.exitCode = 1;
      break;
    }
    case "retention:dry-run": {
      const res = runRetention({ apply: false, performedBy: "cli:dry-run" });
      console.log(JSON.stringify(res, null, 2));
      break;
    }
    case "retention:apply": {
      const catArg = args.find((a) => a.startsWith("--categories="));
      const categories = catArg ? catArg.slice("--categories=".length).split(",").filter(Boolean) : [];
      const res = runRetention({ apply: true, categories, performedBy: "cli:retention" });
      console.log(JSON.stringify(res, null, 2));
      break;
    }
    case "keys:rotate-data": {
      const res = rotateDataKeys();
      console.log(JSON.stringify({ ok: true, ...res }));
      break;
    }
    case "admin:create": {
      const email = (process.env.NEW_ADMIN_EMAIL || args[0] || "").trim().toLowerCase();
      const name = (process.env.NEW_ADMIN_NAME || args[1] || "مسؤول النظام").trim();
      const role = (process.env.NEW_ADMIN_ROLE || args[2] || "super_admin").trim();
      const pw = process.env.NEW_ADMIN_PASSWORD || "";
      if (!email || !pw) throw new Error("Provide email and NEW_ADMIN_PASSWORD env var.");
      if (!isRole(role)) throw new Error(`Invalid role: ${role}`);
      const policy = validatePasswordPolicy(pw, { email, name });
      if (!policy.ok) throw new Error(policy.error);
      const db = getDb();
      const { createAdminUser, getAdminAuthByEmail } = await import("../src/lib/db");
      if (getAdminAuthByEmail(email)) throw new Error("Account already exists.");
      const id = createAdminUser({ email, name, role, passwordHash: hashPassword(pw), mustChangePassword: false });
      void db;
      writeAudit({ action: "user.create_cli", entityType: "admin_user", entityId: id, metadata: { role } });
      console.log(JSON.stringify({ ok: true, id, role }));
      break;
    }
    case "readiness:check": {
      const secretErrors = getProductionSecretErrors();
      const sessionSecret = process.env.SESSION_SECRET?.trim() ?? "";
      if (sessionSecret.length < 32) secretErrors.push("SESSION_SECRET must be >= 32 characters");
      getDb();
      const chain = verifyAuditChain();
      const pendingTransfers = listTransfers().filter((t) => t.status === "pending_review").length;
      const ready = secretErrors.length === 0 && chain.ok;
      console.log(
        JSON.stringify(
          {
            readyForTechnicalDeployment: ready,
            secretErrors,
            auditChain: chain,
            pendingComplianceTransfers: pendingTransfers,
            clamavConfigured: Boolean(process.env.CLAMAV_HOST?.trim()),
            trustProxy: process.env.TRUST_PROXY === "1",
            note: "Technical readiness does not replace legal sign-off on pending compliance reviews.",
          },
          null,
          2,
        ),
      );
      if (!ready) process.exitCode = 1;
      break;
    }
    case "mail:test": {
      const to = args[0] || process.env.SMTP_USER || "";
      if (!to) throw new Error("Usage: mail:test <recipient-email>");
      const { sendSystemMail } = await import("../src/lib/mail");
      const configured = Boolean(process.env.SMTP_HOST?.trim() && process.env.MAIL_FROM?.trim());
      console.log(JSON.stringify({ smtpConfigured: configured, from: process.env.MAIL_FROM?.trim() || "(not set)" }, null, 2));
      const res = await sendSystemMail({
        to,
        subject: "اختبار إعدادات SMTP — مؤسسة العمارة المختصة",
        text: "هذه رسالة اختبار لتأكيد أن إعدادات SMTP تعمل بشكل صحيح. إذا وصلك هذه الرسالة، فقد تم تفعيل الإرسال بنجاح.\n\n— مؤسسة العمارة المختصة (الدمام)",
        templateKey: "manual",
        createdBy: null,
        meta: { test: true, to },
      });
      console.log(JSON.stringify({ ok: res.ok, skipped: res.skipped, logId: res.logId, error: res.error }, null, 2));
      if (!res.ok || res.skipped) process.exitCode = 1;
      break;
    }
    default: {
      console.log(
        "Commands: db:migrate | backup:create | backup:list | backup:verify <id> | backup:restore <id> <target> [--force] | audit:verify | retention:dry-run | retention:apply [--categories=a,b] | keys:rotate-data | readiness:check | mail:test <email>",
      );
      if (cmd) process.exitCode = 1;
    }
  }
  closeDb();
}

main().catch((err) => {
  console.error("CLI Error:", err instanceof Error ? err.message : String(err));
  closeDb();
  process.exit(1);
});
