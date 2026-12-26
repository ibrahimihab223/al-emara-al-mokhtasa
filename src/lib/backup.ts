import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { decryptBuffer, encryptBuffer, getBackupKeyring, sha256Hex, type Keyring } from "./crypto";
import { getBackupDir, getDataDir, getDb, getUploadDir } from "./db";
import { writeAudit } from "./audit";

/**
 * نسخ احتياطية محلية مشفرة:
 *  - لقطة متسقة لقاعدة البيانات عبر VACUUM INTO + جميع ملفات المرفقات المشفرة.
 *  - كل ملف داخل النسخة يُشفَّر AES-256-GCM بمفتاح نسخ احتياطي مستقل (BACKUP_ENCRYPTION_KEYS/BACKUP_ENCRYPTION_KEY).
 *  - manifest.json يحتوي بصمات SHA-256 وأحجام ومعرّفات مفاتيح + توقيع HMAC-SHA256 بمفتاح النسخ النشط.
 *  - تدوير تلقائي (BACKUP_KEEP_NUMBER، افتراضي 7).
 *  - الاستعادة تتم إلى مجلد منفصل فقط (لا تستبدل البيانات الحية مباشرة) مع تحقق كامل قبل الكتابة.
 *  - النسخ خارج الموقع (Off-site) غير مفعلة في هذه المرحلة (موثّق في خطة النسخ والاستعادة).
 */

export interface BackupFileEntry {
  path: string;
  encPath: string;
  size: number;
  sha256: string;
  keyId: string;
}

export interface BackupManifest {
  format: "am-backup-v1";
  backupId: string;
  createdAt: string;
  signKeyId: string;
  files: BackupFileEntry[];
  totalPlainBytes: number;
}

export interface SignedBackupManifest extends BackupManifest {
  signature: string;
}

const BACKUP_ID_RE = /^backup-\d{8}-\d{6}(-[a-f0-9]{4})?$/;
const BACKUP_FORMAT = "am-backup-v1";

function signManifest(manifest: BackupManifest, ring: Keyring): string {
  const key = ring.keys.get(manifest.signKeyId);
  if (!key) throw new Error(`Unknown backup signing key id: ${manifest.signKeyId}`);
  return crypto.createHmac("sha256", key).update(JSON.stringify(manifest), "utf8").digest("base64url");
}

export function listBackupIds(backupRoot = getBackupDir()): string[] {
  if (!fs.existsSync(backupRoot)) return [];
  return fs
    .readdirSync(backupRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && BACKUP_ID_RE.test(d.name))
    .map((d) => d.name)
    .sort()
    .reverse();
}

function timestampId(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `backup-${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
}

export interface CreateBackupOptions {
  keep?: number;
  dataDir?: string;
}

export interface CreateBackupResult {
  backupId: string;
  dir: string;
  fileCount: number;
  totalPlainBytes: number;
  removedOld: string[];
  manifest: BackupManifest;
}

export function createBackup(opts: CreateBackupOptions = {}): CreateBackupResult {
  const dataDir = path.resolve(opts.dataDir ?? getDataDir());
  const backupRoot = path.join(dataDir, "backups");
  const uploadsDir = path.join(dataDir, "uploads");
  const dbPath = path.join(dataDir, "app.db");
  if (!fs.existsSync(dbPath)) throw new Error("قاعدة البيانات غير موجودة — لا يمكن إنشاء نسخة احتياطية.");
  fs.mkdirSync(backupRoot, { recursive: true });

  // ضمان أن قاعدة البيانات المفتوحة تشير إلى نفس المجلد
  if (getDataDir() !== dataDir) throw new Error("dataDir must match the active DATA_DIR for backup.");
  const db = getDb();

  let backupId = timestampId();
  if (fs.existsSync(path.join(backupRoot, backupId))) {
    backupId = `${backupId}-${crypto.randomBytes(2).toString("hex")}`;
  }

  const tmpDir = path.join(backupRoot, `.tmp-${backupId}-${crypto.randomBytes(4).toString("hex")}`);
  const finalDir = path.join(backupRoot, backupId);
  const snapshotPath = path.join(tmpDir, "app.db.snapshot");
  fs.mkdirSync(tmpDir, { recursive: true, mode: 0o700 });
  fs.mkdirSync(path.join(tmpDir, "uploads"), { recursive: true, mode: 0o700 });

  try {
    // لقطة متسقة لقاعدة البيانات (VACUUM INTO)
    db.exec(`VACUUM INTO '${snapshotPath.replace(/'/g, "''")}'`);
    const ring = getBackupKeyring();
    const files: BackupFileEntry[] = [];

    const addFile = (relPath: string, sourcePath: string) => {
      const plain = fs.readFileSync(sourcePath);
      const enc = encryptBuffer(plain, `backup:${backupId}:${relPath}`, ring);
      const encPath = `${relPath}.enc`;
      const target = path.join(tmpDir, encPath);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, enc, { mode: 0o600 });
      files.push({
        path: relPath,
        encPath,
        size: plain.length,
        sha256: sha256Hex(plain),
        keyId: ring.activeId,
      });
    };

    addFile("app.db", snapshotPath);
    if (fs.existsSync(uploadsDir)) {
      const uploadFiles = fs
        .readdirSync(uploadsDir, { withFileTypes: true })
        .filter((d) => d.isFile() && !d.name.startsWith("."))
        .map((d) => d.name)
        .sort();
      for (const name of uploadFiles) {
        addFile(`uploads/${name}`, path.join(uploadsDir, name));
      }
    }

    // التحقق من أن اللقطة قاعدة SQLite صالحة قبل الاعتماد عليها
    const snapshotHeader = fs.readFileSync(snapshotPath).subarray(0, 16).toString("ascii");
    if (!snapshotHeader.startsWith("SQLite format 3")) throw new Error("Database snapshot is not a valid SQLite file.");

    const manifest: BackupManifest = {
      format: BACKUP_FORMAT,
      backupId,
      createdAt: new Date().toISOString(),
      signKeyId: ring.activeId,
      files,
      totalPlainBytes: files.reduce((sum, f) => sum + f.size, 0),
    };
    const signed: SignedBackupManifest = { ...manifest, signature: signManifest(manifest, ring) };
    fs.writeFileSync(path.join(tmpDir, "manifest.json"), JSON.stringify(signed, null, 2), { mode: 0o600 });

    // إزالة اللقطة المؤقتة غير المشفرة فقط ثم نقل المجلد النهائي (بما فيه uploads المشفرة) ذريًا
    fs.unlinkSync(snapshotPath);
    fs.renameSync(tmpDir, finalDir);

    // تدوير النسخ القديمة
    const keepRaw = Number(opts.keep ?? process.env.BACKUP_KEEP_NUMBER ?? 7);
    const keep = Math.max(1, Math.floor(Number.isFinite(keepRaw) && keepRaw > 0 ? keepRaw : 7));
    const removedOld: string[] = [];
    for (const oldId of listBackupIds(backupRoot).slice(keep)) {
      fs.rmSync(path.join(backupRoot, oldId), { recursive: true, force: true });
      removedOld.push(oldId);
    }

    try {
      writeAudit({
        action: "backup.create",
        entityType: "backup",
        entityId: backupId,
        metadata: { files: files.length, bytes: manifest.totalPlainBytes, removed: removedOld.length, keyId: ring.activeId },
      });
    } catch {
      /* السجل قد لا يكون متاحًا في بعض سياقات CLI الأولية */
    }

    return { backupId, dir: finalDir, fileCount: files.length, totalPlainBytes: manifest.totalPlainBytes, removedOld, manifest };
  } catch (error) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw error;
  }
}

function readSignedManifest(dir: string): SignedBackupManifest {
  const raw = fs.readFileSync(path.join(dir, "manifest.json"), "utf8");
  const parsed = JSON.parse(raw) as SignedBackupManifest;
  if (!parsed || parsed.format !== BACKUP_FORMAT || !Array.isArray(parsed.files)) {
    throw new Error("ملف البيان (manifest) غير صالح.");
  }
  return parsed;
}

export interface VerifyBackupResult {
  ok: boolean;
  backupId: string;
  files: number;
  errors: string[];
  createdAt?: string;
}

/** التحقق من التوقيع وفك تشفير كل ملف والتحقق من بصمة SHA-256 */
export function verifyBackup(backupId: string, opts: { backupRoot?: string } = {}): VerifyBackupResult {
  const backupRoot = opts.backupRoot ?? getBackupDir();
  const dir = path.join(backupRoot, backupId);
  const errors: string[] = [];
  if (!BACKUP_ID_RE.test(backupId) || !fs.existsSync(dir)) {
    return { ok: false, backupId, files: 0, errors: ["backup_not_found"] };
  }
  let signed: SignedBackupManifest;
  try {
    signed = readSignedManifest(dir);
  } catch {
    return { ok: false, backupId, files: 0, errors: ["manifest_invalid"] };
  }

  const ring = getBackupKeyring();
  const { signature, ...manifest } = signed;
  try {
    const { signature: _omit, ...unsigned } = signed;
    void _omit;
    const expected = signManifest(unsigned as BackupManifest, ring);
    const a = Buffer.from(signature ?? "", "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) errors.push("manifest_signature_mismatch");
  } catch {
    errors.push("manifest_signature_error");
  }
  void manifest;

  for (const file of signed.files) {
    try {
      const encPath = path.join(dir, file.encPath);
      if (!encPath.startsWith(dir + path.sep)) {
        errors.push(`path_traversal:${file.path}`);
        continue;
      }
      const enc = fs.readFileSync(encPath);
      const plain = decryptBuffer(enc, `backup:${signed.backupId}:${file.path}`, { ring });
      if (plain.length !== file.size) errors.push(`size_mismatch:${file.path}`);
      if (sha256Hex(plain) !== file.sha256) errors.push(`hash_mismatch:${file.path}`);
    } catch {
      errors.push(`decrypt_failed:${file.path}`);
    }
  }
  return { ok: errors.length === 0, backupId: signed.backupId, files: signed.files.length, errors, createdAt: signed.createdAt };
}

export interface RestoreBackupResult {
  ok: boolean;
  backupId: string;
  restoredTo: string;
  files: string[];
  errors: string[];
}

/**
 * استعادة نسخة إلى مجلد هدف منفصل (لا يُسمح بالاستعادة فوق مجلد البيانات الحي).
 * إن كان المجلد الهدف غير فارغ يلزم تمرير force=true.
 */
export function restoreBackup(backupId: string, targetDir: string, opts: { force?: boolean; backupRoot?: string; liveDataDir?: string } = {}): RestoreBackupResult {
  const backupRoot = opts.backupRoot ?? getBackupDir();
  const dir = path.join(backupRoot, backupId);
  const resolvedTarget = path.resolve(targetDir);
  const liveDir = path.resolve(opts.liveDataDir ?? getDataDir());
  if (!BACKUP_ID_RE.test(backupId) || !fs.existsSync(dir)) {
    return { ok: false, backupId, restoredTo: resolvedTarget, files: [], errors: ["backup_not_found"] };
  }
  if (resolvedTarget === liveDir) {
    return { ok: false, backupId, restoredTo: resolvedTarget, files: [], errors: ["refuse_live_data_dir"] };
  }
  if (fs.existsSync(resolvedTarget) && fs.readdirSync(resolvedTarget).length > 0 && !opts.force) {
    return { ok: false, backupId, restoredTo: resolvedTarget, files: [], errors: ["target_not_empty_use_force"] };
  }

  const verified = verifyBackup(backupId, { backupRoot });
  if (!verified.ok) {
    return { ok: false, backupId, restoredTo: resolvedTarget, files: [], errors: verified.errors };
  }

  const signed = readSignedManifest(dir);
  const ring = getBackupKeyring();
  const decrypted: { relPath: string; plain: Buffer }[] = [];
  try {
    for (const file of signed.files) {
      const relPath = file.path.replace(/\\/g, "/");
      if (relPath.includes("..") || path.isAbsolute(relPath)) throw new Error("invalid_path");
      const enc = fs.readFileSync(path.join(dir, file.encPath));
      const plain = decryptBuffer(enc, `backup:${signed.backupId}:${file.path}`, { ring });
      if (sha256Hex(plain) !== file.sha256) throw new Error("hash_mismatch");
      decrypted.push({ relPath, plain });
    }
  } catch (error) {
    return { ok: false, backupId, restoredTo: resolvedTarget, files: [], errors: [`restore_failed:${(error as Error).message}`] };
  }

  // كتابة ذرية إلى مجلد مؤقت ثم نقل
  const staging = `${resolvedTarget}.restore-${crypto.randomBytes(4).toString("hex")}`;
  fs.mkdirSync(staging, { recursive: true, mode: 0o700 });
  try {
    for (const { relPath, plain } of decrypted) {
      const outPath = path.join(staging, relPath);
      fs.mkdirSync(path.dirname(outPath), { recursive: true, mode: 0o700 });
      fs.writeFileSync(outPath, plain, { mode: 0o600 });
    }
    fs.mkdirSync(resolvedTarget, { recursive: true });
    for (const { relPath } of decrypted) {
      const dest = path.join(resolvedTarget, relPath);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(path.join(staging, relPath), dest);
    }
    fs.rmSync(staging, { recursive: true, force: true });
  } catch (error) {
    fs.rmSync(staging, { recursive: true, force: true });
    return { ok: false, backupId, restoredTo: resolvedTarget, files: [], errors: [`write_failed:${(error as Error).message}`] };
  }

  try {
    writeAudit({ action: "backup.restore", entityType: "backup", entityId: backupId, metadata: { files: decrypted.length } });
  } catch {
    /* ignore */
  }
  return { ok: true, backupId, restoredTo: resolvedTarget, files: decrypted.map((d) => d.relPath), errors: [] };
}

export interface BackupInfo {
  id: string;
  createdAt: string | null;
  fileCount: number;
  totalBytes: number;
  encryptedFiles: number;
}

export function listBackups(backupRoot = getBackupDir()): BackupInfo[] {
  const out: BackupInfo[] = [];
  for (const id of listBackupIds(backupRoot)) {
    try {
      const signed = readSignedManifest(path.join(backupRoot, id));
      let encryptedFiles = 0;
      const dir = path.join(backupRoot, id);
      for (const f of fs.readdirSync(dir)) {
        if (f.endsWith(".enc")) encryptedFiles += 1;
      }
      const upDir = path.join(dir, "uploads");
      if (fs.existsSync(upDir)) {
        for (const f of fs.readdirSync(upDir)) {
          if (f.endsWith(".enc")) encryptedFiles += 1;
        }
      }
      out.push({ id, createdAt: signed.createdAt ?? null, fileCount: signed.files.length, totalBytes: signed.totalPlainBytes ?? 0, encryptedFiles });
    } catch {
      out.push({ id, createdAt: null, fileCount: 0, totalBytes: 0, encryptedFiles: 0 });
    }
  }
  return out;
}
