/* eslint-disable no-console */
/**
 * اختبار E2E متكامل على بيئة Staging المعزولة (بيانات اصطناعية فقط):
 *  - يفحص ترويسات الأمان، CSP nonce، منع Cross-Origin CSRF، منع الوصول غير المصرح به.
 *  - يختبر الموقع العام + 3D + نماذج العروض والتواصل + الخصوصية (إشعار + DSR + إلغاء اشتراك).
 *  - يختبر لوحة التحكم: دخول، تغيير كلمة مرور، تفعيل MFA، دخول بـ TOTP، صلاحيات RBAC (منع accountant من المرفقات/المستخدمين)،
 *    سجل التدقيق وسلامة السلسلة، النسخ الاحتياطي والتحقق، وحدة الخصوصية، مع رصد أخطاء المتصفح وCSP.
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { chromium, request } from "playwright-core";
import { totpCode, currentTotpStep } from "../src/lib/totp";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3190";
const SHOTS = process.env.SHOTS_DIR || path.join(process.env.TEMP || ".", "am-staging-shots");
fs.mkdirSync(SHOTS, { recursive: true });

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const results: string[] = [];
const issues: string[] = [];
function ok(name: string, extra = "") {
  results.push(`✓ ${name}${extra ? " — " + extra : ""}`);
}
function fail(name: string, err: unknown) {
  issues.push(`✗ ${name}: ${err instanceof Error ? err.message : String(err)}`);
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || "staging-admin@synthetic.example";
  const initialAdminPw = process.env.ADMIN_PASSWORD || "";
  assert.ok(initialAdminPw.length >= 12, "ADMIN_PASSWORD must be loaded from .env.staging.local");

  // 1) فحص الترويسات والأمان والـ CSRF عبر HTTP مباشر
  try {
    const anon = await request.newContext({ baseURL: BASE });
    const rHome = await anon.get("/ar", { maxRedirects: 0 });
    assert.equal(rHome.status(), 200);
    const h = rHome.headers();
    assert.ok(h["content-security-policy"]?.includes("nonce-"), "missing CSP nonce");
    assert.equal(h["x-frame-options"], "DENY");
    assert.equal(h["x-content-type-options"], "nosniff");
    assert.ok(h["strict-transport-security"], "missing HSTS in prod");
    assert.ok(h["cross-origin-opener-policy"], "missing COOP");

    const rAdmin = await anon.get("/ar/admin", { maxRedirects: 0 });
    assert.equal(rAdmin.status(), 307);
    const rLogin = await anon.get("/ar/admin/login");
    assert.ok((rLogin.headers()["cache-control"] || "").includes("no-store"));

    const rAtt = await anon.get("/api/admin/attachments/1");
    assert.equal(rAtt.status(), 401);

    // Cross-origin CSRF attempt on all public POST APIs
    for (const ep of ["/api/quotes", "/api/contact", "/api/privacy/dsr"]) {
      const csrf = await anon.post(ep, {
        headers: { Origin: "https://evil.attacker.example", "Content-Type": "application/json" },
        data: JSON.stringify({}),
      });
      assert.equal(csrf.status(), 403, `${ep} allowed cross-origin`);
    }

    // Valid API submissions
    const rDsr = await anon.post("/api/privacy/dsr", {
      headers: { Origin: BASE, "Content-Type": "application/json" },
      data: JSON.stringify({
        request_type: "access",
        name: "سعد الاختباري",
        contact: "saad@synthetic.example",
        details: "أرجو الاطلاع على بياناتي في بيئة الاختبار الاصطناعية.",
      }),
    });
    assert.equal(rDsr.status(), 200);
    const dsrJson = (await rDsr.json()) as { ok: boolean; ref: string };
    assert.equal(dsrJson.ok, true);
    assert.match(dsrJson.ref, /^DSR-\d{4}-\d{4}$/);

    await anon.dispose();
    ok("HTTP security headers + CSRF Origin + API auth + DSR API", `dsr=${dsrJson.ref}`);
  } catch (e) {
    fail("HTTP security checks", e);
  }

  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(CHROME) ? CHROME : undefined,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--enable-webgl",
      "--disable-dev-shm-usage",
    ],
  });

  const browserErrors: string[] = [];
  const cspViolations: string[] = [];

  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA", reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") {
        const txt = m.text();
        if (txt.toLowerCase().includes("content security policy")) cspViolations.push(txt);
        browserErrors.push(`[console] ${txt.slice(0, 300)}`);
      }
    });
    page.on("pageerror", (e) => browserErrors.push(`[pageerror] ${e.message.slice(0, 300)}`));

    // 2) الصفحات العامة + 3D + صفحات الخصوصية
    try {
      for (const route of ["/ar", "/en", "/ar/metal-coating", "/ar/advertising", "/ar/privacy", "/ar/privacy/request", "/ar/unsubscribe"]) {
        const resp = await page.goto(BASE + route, { waitUntil: "load", timeout: 60000 });
        assert.ok(resp && resp.status() === 200, `${route} -> ${resp?.status()}`);
        await sleep(500);
      }
      await page.goto(BASE + "/ar", { waitUntil: "load", timeout: 60000 });
      await sleep(2500);
      const canvases = await page.locator("canvas").count();
      assert.ok(canvases >= 1, "expected 3D canvas on home page");
      ok("public pages + privacy pages + 3D canvas", `canvases=${canvases}`);
    } catch (e) {
      fail("public pages", e);
    }

    // 3) إرسال طلب عرض سعر بمرفق + موافقة تسويقية من الواجهة
    let quoteRef = "";
    try {
      await page.goto(BASE + "/ar/quote?sector=metal&finish=walnut", { waitUntil: "load", timeout: 60000 });
      await page.selectOption("#service", { index: 1 });
      await page.locator("form button.btn-gold[type=button]").click();
      await page.waitForSelector("#description", { timeout: 10000 });
      await page.fill("#description", "طلب اختباري اصطناعي لواجهة ألومنيوم باللون الخشبي على بيئة Staging.");
      await page.setInputFiles("#attachment", { name: "staging-plan.png", mimeType: "image/png", buffer: PNG });
      await page.locator("form button.btn-gold[type=button]").click();
      await page.waitForSelector("#name", { timeout: 10000 });
      await page.fill("#name", "طارق الاختباري");
      await page.fill("#phone", "0509988776");
      await page.fill("#email", "tariq@synthetic.example");
      const mktBox = page.locator('input[type="checkbox"]').first();
      if (await mktBox.count()) await mktBox.check();
      await page.locator("form button[type=submit]").click();
      await page.waitForSelector("text=AM-", { timeout: 20000 });
      const txt = await page.locator("main").innerText();
      const m = txt.match(/AM-\d{4}-\d{4}/);
      assert.ok(m, "missing AM ref");
      quoteRef = m[0];
      ok("quote UI submit (with encrypted attachment)", quoteRef);
    } catch (e) {
      fail("quote UI submit", e);
    }

    // 4) لوحة التحكم: دخول، تفاصيل الطلب، مرفق، تغيير كلمة المرور، تفعيل MFA، دخول بـ MFA، مستخدمين وRBAC، تدقيق، أمان، خصوصية
    let changedAdminPw = `StgNew#${crypto.randomBytes(6).toString("base64url")}!88`;
    let accountantEmail = "acc-synth@synthetic.example";
    let accountantPw = "";

    try {
      await page.goto(BASE + "/ar/admin/login", { waitUntil: "load", timeout: 60000 });
      await page.fill("#admin-email", adminEmail);
      await page.fill("#admin-password", "WrongPass#12345");
      await page.locator("form button[type=submit]").click();
      await page.waitForSelector("[role=alert]", { timeout: 15000 });

      await page.fill("#admin-password", initialAdminPw);
      await page.locator("form button[type=submit]").click();
      await page.waitForURL((u) => new URL(u).pathname === "/ar/admin", { timeout: 20000 });

      if (quoteRef) {
        await page.locator(`a:has-text("${quoteRef}")`).first().click();
        await page.waitForURL(/\/ar\/admin\/quotes\/\d+/, { timeout: 15000 });
        const detailTxt = await page.locator("main").innerText();
        assert.ok(detailTxt.includes("طارق الاختباري") && detailTxt.includes("staging-plan.png"));
        const idMatch = page.url().match(/quotes\/(\d+)/)!;
        const dl = await ctx.request.get(`${BASE}/api/admin/attachments/${idMatch[1]}`);
        assert.equal(dl.status(), 200);
        assert.ok((dl.headers()["content-type"] || "").includes("image/png"));
        await page.screenshot({ path: path.join(SHOTS, "staging-quote-detail.jpg"), type: "jpeg", quality: 80 });
      }

      // حسابي: تغيير كلمة المرور + تفعيل TOTP
      await page.goto(BASE + "/ar/admin/account", { waitUntil: "load", timeout: 60000 });
      await page.fill("#pw-current", initialAdminPw);
      await page.fill("#pw-next", changedAdminPw);
      await page.fill("#pw-confirm", changedAdminPw);
      await page.locator("button:has-text('تحديث كلمة المرور')").click();
      await page.waitForSelector("text=تم تحديث كلمة المرور", { timeout: 15000 });

      // تفعيل MFA
      await page.locator("button:has-text('بدء إعداد المصادقة الثنائية')").click();
      await page.waitForSelector("#totp-confirm", { timeout: 15000 });
      const secretFormatted = (await page.getByTestId("mfa-secret").innerText()).replace(/\s+/g, "");
      const code1 = totpCode(secretFormatted, currentTotpStep());
      await page.fill("#totp-confirm", code1);
      await page.locator("button:has-text('تأكيد وتفعيل MFA')").click();
      await page.waitForSelector("text=تم تفعيل المصادقة الثنائية بنجاح", { timeout: 15000 });

      // إنشاء مستخدم Accountant لاختبار RBAC
      await page.goto(BASE + "/ar/admin/users", { waitUntil: "load", timeout: 60000 });
      await page.fill("#new-name", "محاسب اختباري");
      await page.fill("#new-email", accountantEmail);
      await page.selectOption("#new-role", "accountant");
      await page.locator("button:has-text('إنشاء مستخدم')").click();
      await page.waitForSelector("text=تم إنشاء الحساب", { timeout: 15000 });
      accountantPw = (await page.getByTestId("created-temp-pw").innerText()).trim();
      assert.ok(accountantPw.length >= 12, "temp password missing");

      // سجل التدقيق
      await page.goto(BASE + "/ar/admin/audit", { waitUntil: "load", timeout: 60000 });
      const auditTxt = await page.locator("main").innerText();
      assert.ok(auditTxt.includes("سلامة السلسلة موثّقة"), "audit chain verification failed in UI");

      // الأمان والنسخ الاحتياطي
      await page.goto(BASE + "/ar/admin/security", { waitUntil: "load", timeout: 60000 });
      await page.locator("button:has-text('إنشاء نسخة احتياطية مشفرة الآن')").click();
      await page.waitForSelector("text=تم إنشاء النسخة المشفرة", { timeout: 15000 });
      await page.reload({ waitUntil: "load" });
      await page.locator("button:has-text('تحقق من التوقيع والتشفير')").first().click();
      await page.waitForSelector("text=سليمة بالكامل", { timeout: 15000 });

      // الخصوصية
      for (const sec of ["dsr", "consents", "notices", "transfers", "retention", "incidents", "ropa", "dpia", "inventory"]) {
        const r = await page.goto(`${BASE}/ar/admin/privacy?section=${sec}`, { waitUntil: "load", timeout: 60000 });
        assert.ok(r && r.status() === 200, `privacy ${sec} -> ${r?.status()}`);
      }
      await page.screenshot({ path: path.join(SHOTS, "staging-privacy.jpg"), type: "jpeg", quality: 80 });

      // خروج ثم دخول بـ MFA
      await page.locator("header form button[type=submit]").click();
      await page.waitForURL("**/ar/admin/login**", { timeout: 15000 });

      await page.fill("#admin-email", adminEmail);
      await page.fill("#admin-password", changedAdminPw);
      await page.locator("form button[type=submit]").click();
      await page.waitForSelector("#mfa-code", { timeout: 15000 });
      // إذا كنا في نفس خطوة TOTP قد يرفض إعادة استخدام الرمز — نتحقق عبر رمز الاسترداد أو الخطوة التالية:
      // نستخدم رمز الخطوة التالية أو الانتظار إن طابقت الخطوة؛ هنا ننتظر إذا لزم أو نمرر خطوة TOTP+1 المسموحة ضمن window=1
      const stepNext = currentTotpStep() + 1;
      await page.fill("#mfa-code", totpCode(secretFormatted, stepNext));
      await page.locator("form button[type=submit]").click();
      await page.waitForURL((u) => new URL(u).pathname === "/ar/admin", { timeout: 20000 });
      ok("admin full security flow (password change + TOTP MFA + audit + encrypted backup + PDPL)");
    } catch (e) {
      fail("admin security flow", e);
    }

    // 5) اختبار RBAC باستخدام مستخدم Accountant في سياق جديد معزول
    try {
      const actx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "ar-SA" });
      const ap = await actx.newPage();
      await ap.goto(BASE + "/ar/admin/login", { waitUntil: "load", timeout: 60000 });
      await ap.fill("#admin-email", accountantEmail);
      await ap.fill("#admin-password", accountantPw);
      await ap.locator("form button[type=submit]").click();
      // يجب أن يُجبر على تغيير كلمة المرور المؤقتة أولًا
      await ap.waitForURL("**/ar/admin/account?must=1", { timeout: 15000 });
      const accNewPw = `AccNew#${crypto.randomBytes(6).toString("base64url")}!99`;
      await ap.fill("#pw-current", accountantPw);
      await ap.fill("#pw-next", accNewPw);
      await ap.fill("#pw-confirm", accNewPw);
      await ap.locator("button:has-text('تحديث كلمة المرور')").click();
      await ap.waitForSelector("text=تم تحديث كلمة المرور", { timeout: 15000 });

      // المحاسب يستطيع عرض الطلبات، لكنه يُمنع من المستخدمين ومن تنزيل المرفقات (403)
      await ap.goto(BASE + "/ar/admin", { waitUntil: "load", timeout: 60000 });
      assert.equal(new URL(ap.url()).pathname, "/ar/admin");
      await ap.goto(BASE + "/ar/admin/users", { waitUntil: "load", timeout: 60000 });
      assert.equal(new URL(ap.url()).pathname, "/ar/admin/no-access");
      await ap.goto(BASE + "/ar/admin/audit", { waitUntil: "load", timeout: 60000 });
      assert.equal(new URL(ap.url()).pathname, "/ar/admin/no-access");

      const attDenied = await actx.request.get(`${BASE}/api/admin/attachments/1`);
      assert.equal(attDenied.status(), 403, `expected 403 for accountant attachment download, got ${attDenied.status()}`);
      await actx.close();
      ok("RBAC enforcement (mustChangePassword + no-access + 403 attachment download)");
    } catch (e) {
      fail("RBAC enforcement", e);
    }

    await ctx.close();
  } finally {
    await browser.close();
  }

  console.log("\n===== STAGING E2E RESULTS =====");
  for (const r of results) console.log(r);
  if (issues.length) {
    console.log("\n===== ISSUES =====");
    for (const i of issues) console.log(i);
  }
  const realErrors = browserErrors.filter((e) => !e.includes("favicon"));
  if (cspViolations.length || realErrors.length) {
    console.log("\n===== BROWSER / CSP ERRORS =====");
    for (const e of [...new Set([...cspViolations, ...realErrors])]) console.log(e);
  }
  console.log(`\nSHOTS: ${SHOTS}`);
  if (issues.length || cspViolations.length || realErrors.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error("FATAL", err);
  process.exit(1);
});
