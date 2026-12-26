/* eslint-disable no-console */
/**
 * اختبارات الأمان والخصوصية الشاملة باستخدام بيانات اصطناعية فقط وفي مجلد معزول تمامًا.
 * لا يتصل بقاعدة البيانات الحية أو الإنتاجية إطلاقًا.
 * التشغيل: npx tsx scripts/security-test.ts
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "al-emara-sec-test-"));
const dataDir = path.join(tempRoot, "data");
fs.mkdirSync(dataDir, { recursive: true });

const key1 = crypto.randomBytes(32).toString("base64");
const key2 = crypto.randomBytes(32).toString("base64");
const bkey1 = crypto.randomBytes(32).toString("base64");
const blindKey = crypto.randomBytes(32).toString("base64");
const auditKey = crypto.randomBytes(32).toString("base64");

process.env.DATA_DIR = dataDir;
process.env.SESSION_SECRET = crypto.randomBytes(32).toString("hex");
process.env.DATA_ENCRYPTION_KEYS = `k1:${key1}`;
process.env.BACKUP_ENCRYPTION_KEYS = `b1:${bkey1}`;
process.env.BLIND_INDEX_KEY = blindKey;
process.env.AUDIT_LOG_KEY = auditKey;
process.env.ADMIN_EMAIL = "synth-admin@synthetic.test";
process.env.ADMIN_PASSWORD = "Synth#Admin$2026!Secure";
process.env.ADMIN_NAME = "مدير اختبار اصطناعي";

const passed: string[] = [];
async function runTest(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed.push(name);
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`, err);
    throw err;
  }
}

async function main() {
  const {
    closeDb,
    countActiveSuperAdmins,
    createAdminUser,
    createMessage,
    createPasswordResetRow,
    createQuote,
    getAdminAuthByEmail,
    getAdminAuthById,
    getAttachmentByQuoteId,
    getDb,
    getPasswordResetByHash,
    getQuote,
    listQuotes,
    registerLoginFailure,
    revokeOtherUserSessions,
    setMfaLastUsedStep,
    setMfaSecretEnc,
    setUserActive,
    consumePasswordReset,
    enableMfa,
  } = await import("../src/lib/db");
  const {
    createSessionForUser,
    resolveSessionToken,
  } = await import("../src/lib/auth");
  const { hashPassword, needsRehash, validatePasswordPolicy, verifyDummyPassword, verifyPassword } = await import("../src/lib/password");
  const { generateTotpSecret, totpCode, currentTotpStep, verifyTotp } = await import("../src/lib/totp");
  const { consumeRecoveryCode, generateRecoveryCodes, verifySecondFactor } = await import("../src/lib/mfa");
  const { hasPermission, permissionsOf, ROLES } = await import("../src/lib/rbac");
  const { processAndStoreUpload, readAndDecryptAttachment } = await import("../src/lib/attachments");
  const { rateLimit, rateLimitReset } = await import("../src/lib/rate-limit");
  const { sanitizeAuditMetadata, verifyAuditChain, writeAudit } = await import("../src/lib/audit");
  const { createBackup, restoreBackup, verifyBackup } = await import("../src/lib/backup");
  const {
    addLegalHold,
    createConsent,
    createDsr,
    createIncident,
    getPublishedNotice,
    releaseLegalHold,
    searchPersonalRecords,
    updateIncident,
    withdrawConsentByToken,
  } = await import("../src/lib/db-privacy");
  const { runRetention } = await import("../src/lib/retention");
  const {
    bufferKeyId,
    decField,
    encField,
    fieldKeyId,
    getDataKeyring,
    hashToken,
    isEncryptedField,
    randomToken,
    reencryptBuffer,
  } = await import("../src/lib/crypto");

  const validPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  const validPdf = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF", "ascii");

  try {
    await runTest("1. Password policy, scrypt hashing, and legacy rehash detection", () => {
      assert.equal(validatePasswordPolicy("short").ok, false);
      assert.equal(validatePasswordPolicy("aaaaaaaaaaaaA1!").ok, false);
      assert.equal(validatePasswordPolicy("AlEmara@2026!!").ok, false);
      assert.equal(validatePasswordPolicy("TariqUser@2026!", { email: "tariq@synthetic.test", name: "Tariq Alharbi" }).ok, false);
      assert.equal(validatePasswordPolicy("V3ry$tr0ngSynthKey!92").ok, true);

      const h = hashPassword("V3ry$tr0ngSynthKey!92");
      assert.equal(h.startsWith("scrypt$32768$8$1$"), true);
      assert.equal(verifyPassword("V3ry$tr0ngSynthKey!92", h), true);
      assert.equal(verifyPassword("WrongPass12345!", h), false);
      assert.equal(needsRehash(h), false);
      assert.equal(needsRehash("scrypt$abcd$1234"), true);
      verifyDummyPassword("any-password");
    });

    await runTest("2. DB encryption at rest (zero plaintext PII in SQLite or uploads)", async () => {
      const db = getDb();
      const up = await processAndStoreUpload({ name: "synthetic-plan.png", type: "image/png", buffer: validPng });
      assert.equal(up.ok, true);
      if (!up.ok) throw new Error("upload failed");

      const created = createQuote({
        sector: "metal",
        service: "تشطيب خشابي",
        description: "وصف اختبار اصطناعي لمشروع واجهة فيلا اختبارية",
        name: "طلال الاختباري",
        company: "شركة تجريبية اصطناعية",
        phone: "0500001122",
        email: "talal@synthetic.test",
        privacy_notice_version: "1.0",
        marketing_consent: true,
        attachment: up.stored,
      });

      createMessage({
        name: "نورة الاصطناعية",
        phone: "0550003344",
        email: "noura@synthetic.test",
        subject: "استفسار اصطناعي",
        message: "رسالة اختبار اصطناعية للتحقق من التشفير في قاعدة البيانات.",
        privacy_notice_version: "1.0",
        marketing_consent: false,
      });

      const rawQ = db.prepare("SELECT name, phone, email, description, attachment_name FROM quote_requests WHERE id = ?").get(created.id) as Record<
        string,
        string
      >;
      for (const field of ["name", "phone", "email", "description", "attachment_name"]) {
        assert.equal(isEncryptedField(rawQ[field]), true, `${field} must be encrypted`);
        assert.equal(rawQ[field].includes("طلال"), false);
        assert.equal(rawQ[field].includes("0500001122"), false);
      }

      const q = getQuote(created.id);
      assert.ok(q);
      assert.equal(q.name, "طلال الاختباري");
      assert.equal(q.email, "talal@synthetic.test");

      const diskFile = fs.readFileSync(path.join(dataDir, "uploads", up.stored.storageKey));
      assert.equal(diskFile.subarray(0, 6).toString("ascii"), "AMENC1");
      assert.equal(diskFile.includes(validPng), false);

      const decryptedBuf = await readAndDecryptAttachment(up.stored.storageKey, up.stored.uuid);
      assert.ok(decryptedBuf && decryptedBuf.equals(validPng));
    });

    await runTest("3. Auth sessions, idle/revocation, MFA (TOTP + recovery), lockout, and reset tokens", () => {
      const admin = getAdminAuthByEmail("synth-admin@synthetic.test");
      assert.ok(admin);

      const { token, sessionId } = createSessionForUser(admin, { ip: "127.0.0.1", userAgent: "test-agent" });
      const db = getDb();
      const sRow = db.prepare("SELECT token_hash FROM auth_sessions WHERE id = ?").get(sessionId) as { token_hash: string };
      assert.notEqual(sRow.token_hash, token);
      assert.equal(sRow.token_hash, hashToken(token));

      const resolved = resolveSessionToken(token);
      assert.ok(resolved);
      assert.equal(resolved.id, admin.id);

      // TOTP & Replay protection
      const secret = generateTotpSecret();
      setMfaSecretEnc(admin.id, encField(secret, "admin_users.mfa_secret_enc"));
      const rec = generateRecoveryCodes(4);
      enableMfa(admin.id, rec.hashesJson);
      const step = currentTotpStep();
      const code = totpCode(secret, step);
      const adminMfa = getAdminAuthById(admin.id)!;

      const v1 = verifySecondFactor(adminMfa, code);
      assert.equal(v1.ok, true);
      assert.equal(v1.method, "totp");
      setMfaLastUsedStep(admin.id, v1.step!);

      // Replay of same step must fail
      const adminMfa2 = getAdminAuthById(admin.id)!;
      const vReplay = verifySecondFactor(adminMfa2, code);
      assert.equal(vReplay.ok, false);

      // Recovery code works once then fails
      const vRec = verifySecondFactor(adminMfa2, rec.codes[0]);
      assert.equal(vRec.ok, true);
      assert.equal(vRec.method, "recovery");
      consumeRecoveryCode(adminMfa2, vRec.recoveryIndex!);
      const adminMfa3 = getAdminAuthById(admin.id)!;
      assert.equal(verifySecondFactor(adminMfa3, rec.codes[0]).ok, false);

      // Temporary user, lockout, reset token, and session revocation on deactivation
      const salesId = createAdminUser({
        email: "sales@synthetic.test",
        name: "موظف مبيعات اصطناعي",
        role: "sales_employee",
        passwordHash: hashPassword("Sales#Test$2026!Qx"),
        mustChangePassword: true,
      });
      const sales = getAdminAuthById(salesId)!;
      const salesSess = createSessionForUser(sales, { ip: "10.0.0.5", userAgent: "ua" });
      assert.ok(resolveSessionToken(salesSess.token));

      for (let i = 0; i < 4; i += 1) assert.equal(registerLoginFailure(salesId, 5, 15).locked, false);
      assert.equal(registerLoginFailure(salesId, 5, 15).locked, true);

      // Reset token single-use
      const resetToken = randomToken(24);
      createPasswordResetRow(salesId, hashToken(resetToken), admin.id, 30);
      const resetRow = getPasswordResetByHash(hashToken(resetToken));
      assert.ok(resetRow);
      consumePasswordReset(resetRow.id);
      assert.ok(getPasswordResetByHash(hashToken(resetToken))?.used_at);

      // Disable user invalidates session immediately
      setUserActive(salesId, false);
      assert.equal(resolveSessionToken(salesSess.token), null);
      assert.equal(revokeOtherUserSessions(admin.id, null, "test_cleanup"), 1);
      assert.equal(resolveSessionToken(token), null);

      // Rate limiter
      rateLimitReset("test:key");
      for (let i = 0; i < 3; i += 1) assert.equal(rateLimit("test:key", 3, 60_000).ok, true);
      assert.equal(rateLimit("test:key", 3, 60_000).ok, false);
      void verifyTotp;
    });

    await runTest("4. RBAC matrix (10 roles) and last super_admin guard", () => {
      assert.equal(ROLES.length, 10);
      assert.equal(permissionsOf("super_admin").length, 11);
      assert.equal(hasPermission("accountant", "quotes:view"), true);
      assert.equal(hasPermission("accountant", "attachments:download"), false);
      assert.equal(hasPermission("accountant", "users:manage"), false);
      assert.equal(hasPermission("sales_employee", "attachments:download"), true);
      assert.equal(hasPermission("sales_employee", "audit:view"), false);
      assert.equal(hasPermission("hr_manager", "quotes:view"), false);
      assert.equal(hasPermission("customer", "quotes:view"), false);
      assert.equal(hasPermission("supplier", "quotes:view"), false);
      const admin = getAdminAuthByEmail("synth-admin@synthetic.test")!;
      assert.equal(countActiveSuperAdmins(admin.id), 0);
    });

    await runTest("5. File upload validation (magic bytes, EICAR, PDF JS, path traversal)", async () => {
      const badExt = await processAndStoreUpload({ name: "x.html", type: "text/html", buffer: Buffer.from("<script>alert(1)</script>") });
      assert.equal(badExt.ok, false);

      const spoofPng = await processAndStoreUpload({ name: "evil.png", type: "image/png", buffer: Buffer.from("MZfake-exe-payload") });
      assert.equal(spoofPng.ok, false);

      const eicarPdf = await processAndStoreUpload({
        name: "eicar.pdf",
        type: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\nX5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*\n%%EOF"),
      });
      assert.equal(eicarPdf.ok, false);
      if (!eicarPdf.ok) assert.equal(eicarPdf.code, "infected");

      const jsPdf = await processAndStoreUpload({
        name: "js.pdf",
        type: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n1 0 obj<</OpenAction 2 0 R /JavaScript (app.alert(1))>>endobj\n%%EOF"),
      });
      assert.equal(jsPdf.ok, false);

      const cleanPdf = await processAndStoreUpload({ name: "clean.pdf", type: "application/pdf", buffer: validPdf });
      assert.equal(cleanPdf.ok, true);

      assert.equal(await readAndDecryptAttachment("../app.db", "00000000-0000-0000-0000-000000000000"), null);
    });

    await runTest("6. Audit log append-only triggers, PII redaction, and HMAC chain verification", async () => {
      const cleaned = sanitizeAuditMetadata({ password: "123", email: "x@y.com", sector: "metal", count: 2 });
      assert.ok(cleaned && !cleaned.includes("123") && !cleaned.includes("x@y.com") && cleaned.includes("metal"));

      const logId = writeAudit({ action: "test.synthetic_event", result: "success", metadata: { ok: true } });
      const db = getDb();
      assert.throws(() => db.prepare("UPDATE audit_logs SET action = 'tampered' WHERE id = ?").run(logId));
      assert.throws(() => db.prepare("DELETE FROM audit_logs WHERE id = ?").run(logId));

      const verified = verifyAuditChain();
      assert.equal(verified.ok, true);
      assert.ok(verified.count >= 1);

      // Copy DB and tamper after removing trigger to prove HMAC chain catches tampering
      const copyDir = path.join(tempRoot, "tamper-dir");
      fs.mkdirSync(copyDir, { recursive: true });
      const copyPath = path.join(copyDir, "app.db");
      db.exec(`VACUUM INTO '${copyPath.replace(/'/g, "''")}'`);
      const copyDb = new DatabaseSync(copyPath);
      copyDb.exec("DROP TRIGGER audit_logs_no_update");
      copyDb.prepare("UPDATE audit_logs SET action = 'tampered.action' WHERE id = ?").run(logId);
      const tamperedRow = copyDb.prepare("SELECT * FROM audit_logs WHERE id = ?").get(logId) as Record<string, unknown>;
      copyDb.close();
      const { auditHmac } = await import("../src/lib/crypto");
      const recomputed = auditHmac(
        [
          tamperedRow.prev_hash ?? "",
          tamperedRow.ts,
          tamperedRow.actor_id ?? "",
          tamperedRow.actor_role ?? "",
          tamperedRow.action,
          tamperedRow.entity_type ?? "",
          tamperedRow.entity_id ?? "",
          tamperedRow.result,
          tamperedRow.ip ?? "",
          tamperedRow.user_agent ?? "",
          tamperedRow.reason ?? "",
          tamperedRow.metadata ?? "",
        ].join("|"),
      );
      assert.notEqual(recomputed, tamperedRow.entry_hash, "tampered audit entry must fail HMAC verification");
    });

    await runTest("7. PDPL notices, separate consent & withdrawal, DSR, Legal Hold, Retention & Incidents", () => {
      assert.ok(getPublishedNotice("ar"));
      assert.ok(getPublishedNotice("en"));

      const c = createConsent({
        name: "طلال الاختباري",
        contact: "talal@synthetic.test",
        purpose: "marketing",
        noticeVersion: "1.0",
        source: "quote_form",
        method: "explicit_checkbox",
      });
      const w1 = withdrawConsentByToken(c.unsubscribeToken);
      assert.equal(w1.ok, true);
      const w2 = withdrawConsentByToken(c.unsubscribeToken);
      assert.equal(w2.alreadyWithdrawn, true);

      const dsr = createDsr({
        requestType: "delete",
        name: "طلال الاختباري",
        contact: "talal@synthetic.test",
        details: "أرجو إتلاف بياناتي الاختبارية.",
      });
      assert.match(dsr.ref, /^DSR-\d{4}-\d{4}$/);
      assert.ok(searchPersonalRecords("talal@synthetic.test").length >= 1);

      // Legal Hold blocks retention anonymization even on aged quote (> 60 months rule)
      const quotes = listQuotes();
      const targetQuote = quotes[quotes.length - 1];
      const db = getDb();
      const oldDate = new Date(Date.now() - 62 * 30 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare("UPDATE quote_requests SET created_at = ? WHERE id = ?").run(oldDate, targetQuote.id);

      const holdId = addLegalHold({ entityType: "quote_requests", entityId: String(targetQuote.id), reason: "نزاع اختباري", createdBy: 1 });
      const dryHeld = runRetention({ apply: true, categories: ["quote_requests"], performedBy: "test" });
      const qPlanHeld = dryHeld.categories.find((x) => x.category === "quote_requests")!;
      assert.equal(qPlanHeld.held >= 1, true);
      assert.equal(qPlanHeld.processed, 0);

      // Release hold and run retention -> anonymizes quote & removes encrypted attachment
      releaseLegalHold(holdId, 1);
      const applied = runRetention({ apply: true, categories: ["quote_requests"], performedBy: "test" });
      const qApplied = applied.categories.find((x) => x.category === "quote_requests")!;
      assert.equal(qApplied.anonymized >= 1, true);
      assert.equal(getAttachmentByQuoteId(targetQuote.id), null);

      const inc = createIncident({ title: "حادثة اختبارية", type: "unauthorized_access", severity: "high" });
      assert.match(inc.ref, /^INC-\d{4}-\d{4}$/);
      assert.equal(updateIncident(inc.id, { status: "contained" }), true);
    });

    await runTest("8. Key rotation (k2,k1 -> k2 only) without data loss", async () => {
      // Create a fresh quote under k1
      const up = await processAndStoreUpload({ name: "rotate.png", type: "image/png", buffer: validPng });
      assert.equal(up.ok, true);
      if (!up.ok) throw new Error("upload failed");
      const q = createQuote({
        sector: "advertising",
        service: "حروف بارزة",
        description: "طلب اختباري للتحقق من تدوير مفاتيح التشفير بنجاح.",
        name: "فهد التدويري",
        phone: "0512233445",
        email: "fahad@synthetic.test",
        attachment: up.stored,
      });

      // Rotate to k2 while k1 is still present
      process.env.DATA_ENCRYPTION_KEYS = `k2:${key2},k1:${key1}`;
      const ring2 = getDataKeyring();
      assert.equal(ring2.activeId, "k2");

      const db = getDb();
      const row = db.prepare("SELECT name FROM quote_requests WHERE id = ?").get(q.id) as { name: string };
      assert.equal(fieldKeyId(row.name), "k1");
      const plainName = decField(row.name, "quote_requests.name");
      db.prepare("UPDATE quote_requests SET name = ? WHERE id = ?").run(encField(plainName!, "quote_requests.name"), q.id);

      const attPath = path.join(dataDir, "uploads", up.stored.storageKey);
      const oldBuf = fs.readFileSync(attPath);
      assert.equal(bufferKeyId(oldBuf), "k1");
      const rotBuf = reencryptBuffer(oldBuf, `attachment:${up.stored.uuid}`, ring2);
      fs.writeFileSync(attPath, rotBuf);
      assert.equal(bufferKeyId(fs.readFileSync(attPath)), "k2");

      // Remove k1 completely and verify decryption with k2 only
      process.env.DATA_ENCRYPTION_KEYS = `k2:${key2}`;
      const decNameOnlyK2 = decField((db.prepare("SELECT name FROM quote_requests WHERE id = ?").get(q.id) as { name: string }).name, "quote_requests.name");
      assert.equal(decNameOnlyK2, "فهد التدويري");
      const decFileOnlyK2 = await readAndDecryptAttachment(up.stored.storageKey, up.stored.uuid);
      assert.ok(decFileOnlyK2 && decFileOnlyK2.equals(validPng));
    });

    await runTest("9. Encrypted backup creation, tamper detection, and isolated restore", () => {
      const b = createBackup();
      assert.ok(b.fileCount >= 2);
      const v1 = verifyBackup(b.backupId);
      assert.equal(v1.ok, true, `verifyBackup failed: ${JSON.stringify(v1)}`);

      // Refuse restoring over live data dir
      const refuse = restoreBackup(b.backupId, dataDir);
      assert.equal(refuse.ok, false);
      assert.ok(refuse.errors.includes("refuse_live_data_dir"));

      // Restore to separate directory
      const restoreTarget = path.join(tempRoot, "restored");
      const rest = restoreBackup(b.backupId, restoreTarget);
      assert.equal(rest.ok, true, `restoreBackup failed: ${JSON.stringify(rest)}`);
      assert.ok(fs.existsSync(path.join(restoreTarget, "app.db")));

      // Verify restored DB contains our rotated synthetic quote and decrypts cleanly
      const restoredDb = new DatabaseSync(path.join(restoreTarget, "app.db"), { readOnly: true });
      const rows = restoredDb.prepare("SELECT id, name FROM quote_requests WHERE anonymized_at IS NULL").all() as { id: number; name: string }[];
      restoredDb.close();
      assert.ok(rows.some((r) => decField(r.name, "quote_requests.name") === "فهد التدويري"));

      // Tamper backup file and confirm verifyBackup catches it
      const dbEncPath = path.join(dataDir, "backups", b.backupId, "app.db.enc");
      const raw = fs.readFileSync(dbEncPath);
      raw[raw.length - 1] ^= 0xff;
      fs.writeFileSync(dbEncPath, raw);
      const vTamper = verifyBackup(b.backupId);
      assert.equal(vTamper.ok, false);
    });

    console.log(`\nALL ${passed.length} SECURITY UNIT/INTEGRATION TESTS PASSED.`);
  } finally {
    closeDb();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
