/* eslint-disable no-console */
/**
 * تجهيز بيئة Staging معزولة تمامًا ببيانات اصطناعية ومفاتيح 32 بايت مولّدة حديثًا.
 * لا ينقل أي بيانات شخصية حقيقية من قاعدة بيانات الإنتاج أو التطوير.
 * التشغيل: npx tsx deploy/staging-setup.mjs
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const stagingDir = path.join(root, ".staging-data");
const envPath = path.join(root, ".env.staging.local");

fs.rmSync(stagingDir, { recursive: true, force: true });
fs.mkdirSync(stagingDir, { recursive: true });

const b64Key = () => crypto.randomBytes(32).toString("base64");
const hexSecret = () => crypto.randomBytes(32).toString("hex");
const syntheticAdminPw = `Stg-${crypto.randomBytes(6).toString("base64url")}-9!`;

const envContent = [
  "# بيئة Staging معزولة — بيانات اصطناعية فقط (لا تنقل بيانات حقيقية)",
  `NODE_ENV=production`,
  `DATA_DIR=${stagingDir}`,
  `SESSION_SECRET=${hexSecret()}`,
  `DATA_ENCRYPTION_KEYS=stg1:${b64Key()}`,
  `BACKUP_ENCRYPTION_KEYS=stgb1:${b64Key()}`,
  `BLIND_INDEX_KEY=${b64Key()}`,
  `AUDIT_LOG_KEY=${b64Key()}`,
  `ADMIN_EMAIL=staging-admin@synthetic.example`,
  `ADMIN_PASSWORD=${syntheticAdminPw}`,
  `ADMIN_NAME=مدير اختبار Staging`,
  `TRUST_PROXY=0`,
  `BACKUP_KEEP_NUMBER=5`,
  `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3190`,
].join("\n");

fs.writeFileSync(envPath, envContent + "\n", { mode: 0o600 });
process.loadEnvFile(envPath);

// تهيئة قاعدة Staging المعزولة وترحيلها بدون أي بيانات عملاء حقيقية
const { getDb, closeDb } = await import("../src/lib/db");
const db = getDb();
const version = db.prepare("PRAGMA user_version").get();
closeDb();

console.log(
  JSON.stringify(
    {
      ok: true,
      stagingDataDir: stagingDir,
      envFile: ".env.staging.local",
      userVersion: version,
      syntheticAdminEmail: "staging-admin@synthetic.example",
      syntheticAdminPasswordNote: "Saved only in .env.staging.local (gitignored)",
      realDataCopied: false,
    },
    null,
    2,
  ),
);
