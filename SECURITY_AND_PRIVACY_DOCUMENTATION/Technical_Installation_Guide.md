# دليل التثبيت التقني وتجهيز Staging والنشر (Technical Installation & Deployment Guide)

- **التطبيق:** `al-emara-al-mokhtasa` (Next.js 15.5.31 / Node.js 24 / `node:sqlite`)
- **الملفات المساعدة:** `deploy/nginx-al-emara.conf.example`, `deploy/systemd-al-emara.service.example`, `deploy/ecosystem.config.cjs.example`, `deploy/staging-setup.mjs`, `scripts/security-cli.ts`

---

## 1. المتطلبات الأساسية للخادم

- **Node.js 24 LTS** (يدعم `node:sqlite` المدمج).
- **مستخدم نظام مخصص غير جذري** (مثل `alemara`) — لا تشغّل التطبيق بحساب `root`.
- **وكيل عكسي HTTPS/TLS** (مثل Nginx) أمام المنفذ المحلي `127.0.0.1:3000`.
- *(اختياري موصى به)* خدمة **ClamAV** (`clamd`) على شبكة محلية لفحص المرفقات عبر `CLAMAV_HOST` / `CLAMAV_PORT`.

---

## 2. تجهيز بيئة Staging المعزولة (بيانات اصطناعية فقط)

> **قاعدة صارمة:** لا تنقل `data/app.db` أو ملفات عملاء حقيقية إلى Staging.

```bash
# 1) تثبيت الحزم وبناء التطبيق
npm ci
npm run build

# 2) إنشاء بيئة Staging معزولة بمفاتيح جديدة (32 بايت) وقاعدة بيانات فارغة
npm run staging:setup
```

تولّد أداة `deploy/staging-setup.mjs`:
- مجلد `.staging-data/` مع قاعدة بيانات مرحّلة إلى `user_version = 2`.
- ملف `.env.staging.local` يحتوي على مفاتيح عشوائية معزولة وحساب اختباري اصطناعي.

---

## 3. متغيرات البيئة المطلوبة للإنتاج (`env.production`)

انسخ `.env.example` إلى `/etc/al-emara/env.production` بصلاحيات `0600` (`chown alemara:alemara`):

```bash
# توليد مفاتيح 32 بايت:
node -e "for (const k of ['DATA_ENCRYPTION_KEYS=k1:', 'BACKUP_ENCRYPTION_KEYS=bk1:', 'BLIND_INDEX_KEY=', 'AUDIT_LOG_KEY=']) console.log(k + require('crypto').randomBytes(32).toString('base64'))"
node -e "console.log('SESSION_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
```

اضبط كذلك:
- `NODE_ENV=production`
- `DATA_DIR=/var/lib/al-emara/data` (خارج مجلد التطبيق العام، بصلاحيات `0700`)
- `TRUST_PROXY=1` (عند التشغيل خلف Nginx الموثوق فقط)
- `NEXT_PUBLIC_SITE_URL=https://your-domain.example`
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` (كلمة مرور أولية قوية تُغيَّر فور الدخول الأول)، `ADMIN_NAME`

---

## 4. خطوات النشر والترحيل

1. فحص جاهزية البيئة قبل التشغيل:
   ```bash
   npm run security:cli -- readiness:check
   ```
2. تنفيذ ترحيل قاعدة البيانات (بعد أخذ نسخة احتياطية قبل الترقية):
   ```bash
   npm run security:cli -- db:migrate
   ```
3. تفعيل خدمة التطبيق (`deploy/systemd-al-emara.service.example` أو `deploy/ecosystem.config.cjs.example`) وإعداد Nginx (`deploy/nginx-al-emara.conf.example`) مع حظر الوصول إلى `/data`, `/backups`, `/.env*`.
4. تسجيل الدخول الأول بحساب المدير، وتفعيل **المصادقة الثنائية (MFA)** فورًا من `/ar/admin/account`.
5. جدولة النسخ الاحتياطي اليومي (`npm run security:cli -- backup:create`) واختبار الاستعادة دوريًا في مجلد معزول.

---

## 5. خطة التراجع (Rollback Plan)

1. قبل أي ترقية، نفّذ `npm run security:cli -- backup:create` وتأكد من `backup:verify <id>`.
2. عند فشل الترقية، أوقف الخدمة، استعد النسخة إلى مجلد تحقّق عبر `backup:restore <id> /tmp/verify-restore` ثم استبدل الملفات بعد التحقق، وأعد تشغيل الإصدار السابق من التطبيق.

---

## 6. قائمة التحقق قبل السماح بالإطلاق العام

- [ ] إغلاق جميع الثغرات الحرجة والعالية تقنيًا (تم في التطوير؛ التحقق في الإنتاج بعد ضبط الأسرار).
- [ ] تفعيل MFA لجميع حسابات الإدارة العليا.
- [ ] تفعيل HTTPS/TLS على الوكيل العكسي وضبط `TRUST_PROXY=1`.
- [ ] استكمال قرار الاستضافة وتقييم النقل الدولي (إغلاق `Pending Compliance Review` في `transfer_records`).
- [ ] اعتماد إشعار الخصوصية والبريد الرسمي ومدد الاحتفاظ من المستشار القانوني.
- [ ] تفعيل Off-site Backup متوافق مع PDPL وتحديد صلاحيات الوصول ومراقبة التوفر.
