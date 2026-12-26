# معمارية التشفير وحماية البيانات (Encryption Architecture)

- **المشروع:** منصة مؤسسة العمارة المختصة (`al-emara-al-mokhtasa`)
- **المرجع التنفيذي:** `src/lib/crypto.ts`, `src/lib/password.ts`, `src/lib/attachments.ts`, `src/lib/backup.ts`, `src/lib/db.ts`

---

## 1. المبادئ الأساسية المطبقة فعليًا

1. **تشفير موثق (Authenticated Encryption):** استخدام `AES-256-GCM` عبر `node:crypto` في Node.js 24 لكل من حقول البيانات الشخصية، المرفقات، والنسخ الاحتياطية (توفير السرية + التحقق من السلامة عبر Auth Tag بطول 128 بت).
2. **ربط السياق (Additional Authenticated Data — AAD):**
   - كل حقل مشفر مربوط بسياقه `field:<table>.<column>` بحيث لا يمكن نقل قيمة مشفرة من عمود أو جدول إلى آخر بنجاح.
   - كل مرفق مربوط بسياقه `attachment:<uuid>`.
   - كل ملف نسخة احتياطية مربوط بسياقه `backup:<backupId>:<relPath>`.
3. **فصل المفاتيح عن قاعدة البيانات:** المفاتيح تُقرأ حصريًا من متغيرات البيئة (`.env.local` في التطوير، وملف بيئة معزول/Secret Manager في الإنتاج) ولا تُكتب داخل قاعدة SQLite أو الكود المصدري.
4. **Fail-Closed في الإنتاج:** عند `NODE_ENV=production` يرفض `getDb()` الإقلاع إذا غابت أو ضعفت أي من المفاتيح الإلزامية (`DATA_ENCRYPTION_KEYS`, `BACKUP_ENCRYPTION_KEYS`, `BLIND_INDEX_KEY`, `AUDIT_LOG_KEY`) أو قل `SESSION_SECRET` عن المطلوب.
5. **كلمات المرور غير قابلة للعكس:** استخدام `scrypt` (`N=32768, r=8, p=1`, طول مفتاح 64 بايت، ملح عشوائي 16 بايت لكل حساب) مع دعم ترقية التجزئات القديمة (`needsRehash`) ومقارنة بتكلفة ثابتة زمنيًا (`verifyDummyPassword`) لتجنب كشف البريد.

---

## 2. تصنيف المفاتيح ومجال كل مفتاح

| المتغير | الطول والصيغة | الغرض |
| --- | --- | --- |
| `DATA_ENCRYPTION_KEYS` | `kid1:base64(32B),kid2:base64(32B)` | تشفير حقول PII في قاعدة البيانات + تشفير المرفقات وأسرار TOTP |
| `BACKUP_ENCRYPTION_KEYS` | `bk1:base64(32B),...` | تشفير ملفات النسخ الاحتياطية وتوقيع `manifest.json` (معزول عن مفتاح البيانات) |
| `BLIND_INDEX_KEY` | `base64(32B)` | حساب `HMAC-SHA256` للفهرس الأعمى (`email_bidx`, `contact_bidx`) |
| `AUDIT_LOG_KEY` | `base64(32B)` | حساب `HMAC-SHA256` لسلسلة سجل التدقيق (`audit_logs`) |
| `SESSION_SECRET` | `>= 32` حرفًا عشوائيًا | سر الجلسات/البيئة (مع أن رموز الجلسات تخزن كبصمة `SHA-256` عشوائية) |

---

## 3. صيغ التخزين

- **الحقول النصية (`encField`):**
  `enc:<kid>:<ivBase64Url>.<tagBase64Url>.<cipherBase64Url>`
- **الملفات والنسخ (`encryptBuffer`):**
  `AMENC1` (6 بايت) + `kidLength` (1 بايت) + `kid` + `IV` (12 بايت) + `Tag` (16 بايت) + `Ciphertext`
- **رموز الجلسات وإعادة التعيين:** يُخزن `SHA-256` فقط (`hashToken`), ولا يُخزن الرمز الخام في قاعدة البيانات.

---

## 4. الحقول المشفرة حاليًا عند التخزين

- `admin_users`: `email` (+ `email_bidx` للبحث), `mfa_secret_enc`
- `quote_requests`: `name`, `company`, `phone`, `email`, `description`, `admin_notes`, `attachment_name`
- `contact_messages`: `name`, `phone`, `email`, `subject`, `message`
- `attachments`: `original_name_enc` + ملف المرفق على القرص `<uuid>.enc`
- `consents`: `subject_name_enc`, `subject_contact_enc` (+ `subject_contact_bidx`)
- `dsr_requests`: `subject_name_enc`, `contact_enc` (+ `contact_bidx`), `details_enc`, `rejection_reason_enc`, `correspondence_enc`

> **ملاحظة نطاق البيانات:** لا توجد حاليًا جداول موظفين/رواتب/هويات/عقود في التطبيق؛ عند إضافتها في المرحلة الثانية تُدرج ضمن نفس طبقة `encField` + `DATA_ENCRYPTION_KEYS`.

---

## 5. تدوير المفاتيح (Key Rotation) دون فقدان البيانات

1. أنشئ مفتاحًا جديدًا `k2` وضعه **أولًا** قبل المفتاح القديم: `DATA_ENCRYPTION_KEYS=k2:<new>,k1:<old>`.
2. يقوم النظام بقراءة أي سجل مشفر وفق `kid` المخزن في بدايته، ويشفر السجلات الجديدة بـ `k2`.
3. شغّل أمر التدوير `npx tsx scripts/security-cli.ts keys:rotate-data` لإعادة تشفير جميع الحقول والملفات القديمة بـ `k2` داخل معاملة آمنة.
4. بعد التحقق، أزل `k1` من `DATA_ENCRYPTION_KEYS` وأعد تشغيل التطبيق.
5. لا يُسمح بتسجيل المفاتيح أو القيم المشفرة/المفكوكة في سجلات الخادم أو سجل التدقيق (`FORBIDDEN_META_KEYS` في `audit.ts`).
