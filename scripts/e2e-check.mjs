/* eslint-disable no-console */
/**
 * فحص شامل للموقع عبر Playwright (يعمل على خادم إنتاجي).
 * التشغيل: BASE_URL=http://127.0.0.1:3100 SHOTS_DIR=... node scripts/e2e-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, request } from "playwright-core";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3100";
const SHOTS = process.env.SHOTS_DIR || path.join(process.env.TEMP || ".", "am-shots");
fs.mkdirSync(SHOTS, { recursive: true });

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PNGB64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const PNG = Buffer.from(PNGB64, "base64");

const results = [];
const issues = [];
function ok(name, extra = "") {
  results.push(`✓ ${name}${extra ? " — " + extra : ""}`);
}
function fail(name, err) {
  issues.push(`✗ ${name}: ${err instanceof Error ? err.message : String(err)}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** ينتظر حتى تصبح الصفحة مستجيبة (انتهاء تجهيز WebGL/الشيدرز في المتصفح البرمجي) */
async function settle(page, maxMs = 90000) {
  const start = Date.now();
  let streak = 0;
  while (Date.now() - start < maxMs) {
    const responsive = await Promise.race([
      page
        .evaluate(
          () =>
            new Promise((res) => {
              const timer = setTimeout(() => res(false), 900);
              requestAnimationFrame(() => {
                clearTimeout(timer);
                setTimeout(() => res(true), 40);
              });
            }),
        )
        .catch(() => false),
      sleep(2600).then(() => false),
    ]);
    streak = responsive ? streak + 1 : 0;
    if (streak >= 2) {
      await sleep(350);
      return true;
    }
    await sleep(350);
  }
  return false;
}

async function autoScroll(page) {
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.75);
    const max = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    for (let y = 0; y < max; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 90));
    }
    window.scrollTo(0, 0);
  });
  await sleep(700);
}

async function shot(page, name, fullPage = true) {
  await settle(page);
  await autoScroll(page);
  await settle(page, 20000);
  await page.screenshot({ path: path.join(SHOTS, name), fullPage, type: "jpeg", quality: 80, timeout: 60000 });
  results.push(`  📸 ${name}`);
}

async function main() {
  // 1) إعادة التوجيه
  try {
    const anon = await request.newContext({ baseURL: BASE });
    const r1 = await anon.get("/", { maxRedirects: 0 });
    const r2 = await anon.get("/about", { maxRedirects: 0 });
    const r3 = await anon.get("/metal-coating", { maxRedirects: 0 });
    const r4 = await anon.get("/admin", { maxRedirects: 0 });
    const r5 = await anon.get("/api/admin/attachments/1", { maxRedirects: 0 });
    if (r1.status() < 300 || r1.status() >= 400 || !(r1.headers()["location"] || "").endsWith("/ar"))
      throw new Error(`/ -> ${r1.status()} ${r1.headers()["location"]}`);
    if (!(r2.headers()["location"] || "").endsWith("/ar/about")) throw new Error(`/about -> ${r2.headers()["location"]}`);
    if (!(r3.headers()["location"] || "").endsWith("/ar/metal-coating")) throw new Error(`/metal-coating -> ${r3.headers()["location"]}`);
    if (r4.status() < 300 || r4.status() >= 400) throw new Error(`/admin -> ${r4.status()}`);
    if (r5.status() !== 401) throw new Error(`attachment anon -> ${r5.status()}`);
    const r404 = await anon.get("/ar/does-not-exist");
    if (r404.status() !== 404) throw new Error(`404 page status ${r404.status()}`);
    await anon.dispose();
    ok("redirects + 404 + auth guard", `/→${r1.status()} /about→${r2.status()} /admin→${r4.status()} attach→${r5.status()} 404→${r404.status()}`);
  } catch (e) {
    fail("redirects", e);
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
      "--hide-scrollbars",
    ],
  });

  const webglErrors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA", reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") webglErrors.push(`[console] ${m.text().slice(0, 300)}`);
    });
    page.on("pageerror", (e) => webglErrors.push(`[pageerror] ${e.message.slice(0, 300)}`));

    // 2) الرئيسية عربي
    try {
      await page.goto(BASE + "/", { waitUntil: "load", timeout: 60000 });
      await page.waitForURL("**/ar", { timeout: 15000 });
      await sleep(1500);
      await settle(page);
      await sleep(2500);
      await settle(page);
      const info = await page.evaluate(() => {
        const c = document.createElement("canvas");
        const gl = c.getContext("webgl2") || c.getContext("webgl");
        return {
          lang: document.documentElement.lang,
          dir: document.documentElement.dir,
          webgl: Boolean(gl),
          canvases: document.querySelectorAll("canvas").length,
          sections: ["#sectors", "#studio", "#wood-tones", "#quote-requirements"].filter((s) => document.querySelector(s)),
        };
      });
      ok("home AR loaded", JSON.stringify(info));
      await shot(page, "ar-home.jpg");
    } catch (e) {
      fail("home AR", e);
    }

    // 3) استوديو التشطيب ثلاثي الأبعاد
    try {
      await page.locator("#studio").scrollIntoViewIfNeeded();
      await settle(page);
      await sleep(4500);
      await settle(page);
      await page.locator("#studio canvas").first().waitFor({ timeout: 30000 });
      const canvasCount = await page.locator("#studio canvas").count();
      const swatches = page.locator("#studio .card-dark button[title]");
      const swatchCount = await swatches.count();
      if (swatchCount < 6) throw new Error(`swatches=${swatchCount}`);
      await page.locator('#studio .card-dark button[title="جوز"]').click();
      await page.locator("#studio .card-dark div.grid-cols-2 button").nth(1).click();
      await settle(page, 20000);
      await sleep(900);
      const cta = await page.locator("#studio a.btn-gold").getAttribute("href");
      if (!cta || !cta.includes("finish=walnut")) throw new Error(`cta href=${cta}`);
      await page.locator("#studio").scrollIntoViewIfNeeded();
      await sleep(500);
      await page.screenshot({ path: path.join(SHOTS, "ar-studio.jpg"), type: "jpeg", quality: 82 });
      ok("finish studio 3D", `studioCanvases=${canvasCount} swatches=${swatchCount} cta=${cta}`);
    } catch (e) {
      fail("studio", e);
    }

    // 4) صفحات عامة (سطح المكتب)
    for (const [route, name] of [
      ["/en", "en-home.jpg"],
      ["/ar/metal-coating", "ar-metal.jpg"],
      ["/en/metal-coating", "en-metal.jpg"],
      ["/ar/advertising", "ar-advertising.jpg"],
      ["/ar/projects", "ar-projects.jpg"],
      ["/ar/about", "ar-about.jpg"],
      ["/ar/contact", "ar-contact.jpg"],
      ["/ar/quote", "ar-quote.jpg"],
    ]) {
      try {
        const resp = await page.goto(BASE + route, { waitUntil: "load", timeout: 60000 });
        if (!resp || resp.status() !== 200) throw new Error(`status ${resp && resp.status()}`);
        await sleep(1400);
        await settle(page);
        await sleep(600);
        await shot(page, name);
        ok(`page ${route}`, `status ${resp.status()}`);
      } catch (e) {
        fail(`page ${route}`, e);
      }
    }

    // 5) نموذج طلب عرض السعر + مرفق
    let quoteRef = "";
    try {
      await page.goto(BASE + "/ar/quote?sector=metal&finish=walnut", { waitUntil: "load", timeout: 60000 });
      await sleep(1200);
      // الخطوة 1
      const metalPressed = await page.locator("form button[aria-pressed]").first().getAttribute("aria-pressed");
      if (metalPressed !== "true") throw new Error("sector not prefilled");
      const finishVal = await page.locator("#finish").inputValue();
      if (finishVal !== "walnut") throw new Error(`finish prefill=${finishVal}`);
      await page.selectOption("#service", { index: 1 });
      await page.locator("form button.btn-gold[type=button]").click();
      await page.waitForSelector("#description", { timeout: 10000 });
      // الخطوة 2
      await page.fill("#description", "مطلوب دهان بودرة خشبي على بروفايلات ألمنيوم لواجهة فيلا بمدينة الدمام مع توريد وتركيب.");
      await page.fill("#dimensions", "24 متر طول × 3.2 متر ارتفاع");
      await page.fill("#quantity", "حوالي 180 متر طولي");
      await page.fill("#city", "الدمام");
      await page.selectOption("#timeline", { index: 1 });
      await page.fill("#budget", "حسب العرض");
      await page.setInputFiles("#attachment", { name: "مخطط-اختبار.png", mimeType: "image/png", buffer: PNG });
      await sleep(400);
      const attached = await page.locator("text=مخطط-اختبار.png").count();
      if (!attached) throw new Error("attachment name not shown");
      await page.locator("form button.btn-gold[type=button]").click();
      await page.waitForSelector("#name", { timeout: 10000 });
      // الخطوة 3
      await page.fill("#name", "خالد الدوسري");
      await page.fill("#company", "شركة تطوير العقارية");
      await page.fill("#phone", "0501234567");
      await page.fill("#email", "khaled@example.com");
      await page.locator("fieldset button", { hasText: "واتساب" }).click();
      await page.screenshot({ path: path.join(SHOTS, "ar-quote-form-step3.jpg"), type: "jpeg", quality: 82 });
      await page.locator("form button[type=submit]").click();
      await page.waitForSelector("text=AM-", { timeout: 20000 });
      await sleep(800);
      const body = await page.locator("main").innerText();
      const match = body.match(/AM-\d{4}-\d{4}/);
      if (!match) throw new Error("no ref found");
      quoteRef = match[0];
      await page.screenshot({ path: path.join(SHOTS, "ar-quote-success.jpg"), type: "jpeg", quality: 82 });
      ok("quote form submit", `ref=${quoteRef}`);
    } catch (e) {
      fail("quote submit", e);
      try {
        await page.screenshot({ path: path.join(SHOTS, "error-quote.jpg"), type: "jpeg", quality: 80 });
      } catch {}
    }

    // 6) نموذج التواصل
    try {
      await page.goto(BASE + "/ar/contact", { waitUntil: "load", timeout: 60000 });
      await sleep(1200);
      await page.fill("#c-name", "سارة العتيبي");
      await page.fill("#c-phone", "0559876543");
      await page.fill("#c-email", "sara@example.com");
      await page.fill("#c-subject", "استفسار عن تشطيب واجهة");
      await page.fill("#c-message", "السلام عليكم، أرغب في معرفة تفاصيل تشطيب واجهة فيلا سكنية بالدمام ومواعيد المعاينة.");
      await page.locator("form button[type=submit]").click();
      await page.waitForSelector("text=وصلتنا رسالتك", { timeout: 15000 });
      await page.locator("#c-message").waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
      await sleep(500);
      await page.screenshot({ path: path.join(SHOTS, "ar-contact-success.jpg"), type: "jpeg", quality: 82 });
      ok("contact form submit");
    } catch (e) {
      fail("contact submit", e);
    }

    // 7) لوحة التحكم
    try {
      await page.goto(BASE + "/ar/admin", { waitUntil: "load", timeout: 60000 });
      await page.waitForURL("**/ar/admin/login**", { timeout: 15000 });
      await sleep(800);
      await page.screenshot({ path: path.join(SHOTS, "ar-admin-login.jpg"), type: "jpeg", quality: 82 });
      // بيانات خاطئة
      await page.fill("#admin-email", "admin@al-emara.sa");
      await page.fill("#admin-password", "wrong-password");
      await page.locator("form button[type=submit]").click();
      await page.waitForSelector("[role=alert]", { timeout: 15000 });
      // بيانات صحيحة
      const emailKept = await page.inputValue("#admin-email");
      if (emailKept !== "admin@al-emara.sa") {
        await page.fill("#admin-email", "admin@al-emara.sa");
      }
      await page.fill("#admin-password", process.env.ADMIN_PASSWORD || "Emara@2026");
      await page.locator("form button[type=submit]").click();
      await page.waitForURL((u) => new URL(u).pathname === "/ar/admin", { timeout: 20000 });
      await page.locator("main", { hasText: quoteRef || "طلبات عروض الأسعار" }).first().waitFor({ timeout: 20000 });
      await sleep(600);
      let dash = await page.locator("main").innerText();
      if (!dash.includes(quoteRef) && quoteRef) throw new Error(`new quote ${quoteRef} not in dashboard`);
      await shot(page, "ar-admin-dashboard.jpg");
      ok("admin login + dashboard", quoteRef ? `shows ${quoteRef}` : "");

      // تفاصيل الطلب
      if (quoteRef) {
        await page.locator(`a:has-text("${quoteRef}")`).first().click();
        await page.waitForURL(/\/ar\/admin\/quotes\/\d+/, { timeout: 15000 });
        await sleep(1000);
        const detail = await page.locator("main").innerText();
        for (const needle of ["خالد الدوسري", "0501234567", "مخطط-اختبار.png"]) {
          if (!detail.includes(needle)) throw new Error(`detail missing ${needle}`);
        }
        const attImgLoaded = await page
          .locator('img[src^="/api/admin/attachments/"]')
          .first()
          .evaluate((img) => img.complete && img.naturalWidth > 0)
          .catch(() => false);
        await shot(page, "ar-admin-quote-detail.jpg");
        await page.selectOption("#status", "review");
        await page.fill("#notes", "تم التواصل مع العميل عبر الواتساب وإرسال العرض المبدئي.");
        await page.locator("main form button[type=submit]", { hasText: "حفظ" }).click();
        await page.waitForURL("**saved=1", { timeout: 15000 });
        await sleep(800);
        const savedText = await page.locator("main").innerText();
        if (!savedText.includes("قيد المراجعة") || !savedText.includes("تم حفظ تحديث الحالة")) throw new Error("status not updated");
        await shot(page, "ar-admin-quote-saved.jpg");
        const idMatch = page.url().match(/quotes\/(\d+)/);
        const dl = await ctx.request.get(`${BASE}/api/admin/attachments/${idMatch[1]}`);
        if (dl.status() !== 200) throw new Error(`attachment download ${dl.status()}`);
        const ct = dl.headers()["content-type"] || "";
        if (!ct.includes("image/png")) throw new Error(`attachment content-type ${ct}`);
        ok("admin quote detail + status + attachment", `imgLoaded=${attImgLoaded} attach=${dl.status()} ${ct}`);
      }

      // الرسائل
      await page.goto(BASE + "/ar/admin?tab=messages", { waitUntil: "load", timeout: 60000 });
      await sleep(1200);
      const msgText = await page.locator("main").innerText();
      if (!msgText.includes("سارة العتيبي")) throw new Error("contact message not listed");
      await shot(page, "ar-admin-messages.jpg");
      const markBtn = page.locator("main form button[type=submit]", { hasText: "تحديد كمقروءة" }).first();
      if (await markBtn.count()) {
        await markBtn.click();
        await sleep(1500);
      }
      ok("admin messages", "sara message visible");

      // تسجيل الخروج
      await page.locator("header form button[type=submit]").click();
      await page.waitForURL("**/ar/admin/login**", { timeout: 15000 });
      ok("admin logout");
    } catch (e) {
      fail("admin flow", e);
      try {
        await page.screenshot({ path: path.join(SHOTS, "error-admin.jpg"), type: "jpeg", quality: 80 });
      } catch {}
    }
    await ctx.close();

    // 8) الجوال
    try {
      const mctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        locale: "ar-SA",
        reducedMotion: "reduce",
      });
      const mp = await mctx.newPage();
      await mp.goto(BASE + "/ar", { waitUntil: "load", timeout: 60000 });
      await sleep(1500);
      await settle(mp);
      await sleep(2500);
      await settle(mp);
      await shot(mp, "mobile-ar-home.jpg");
      await mp.goto(BASE + "/ar/quote", { waitUntil: "load", timeout: 60000 });
      await sleep(1200);
      await settle(mp, 15000);
      await atcShot(mp, "mobile-ar-quote.jpg");
      await mp.goto(BASE + "/en", { waitUntil: "load", timeout: 60000 });
      await sleep(1200);
      await settle(mp);
      await sleep(1500);
      await shot(mp, "mobile-en-home.jpg");
      await mctx.close();
      ok("mobile screenshots");
    } catch (e) {
      fail("mobile", e);
    }
  } finally {
    await browser.close();
  }

  console.log("\n===== RESULTS =====");
  for (const r of results) console.log(r);
  if (issues.length) {
    console.log("\n===== ISSUES =====");
    for (const i of issues) console.log(i);
  }
  const browserErrors = webglErrors.filter((e) => !e.includes("favicon"));
  if (browserErrors.length) {
    console.log("\n===== BROWSER CONSOLE ERRORS =====");
    for (const e of [...new Set(browserErrors)].slice(0, 25)) console.log(e);
  }
  console.log(`\nSHOTS: ${SHOTS}`);
  process.exitCode = issues.length ? 1 : 0;
}

async function atcShot(page, name) {
  await sleep(400);
  await page.screenshot({ path: path.join(SHOTS, name), type: "jpeg", quality: 82 });
  results.push(`  📸 ${name}`);
}

main().catch((err) => {
  console.error("FATAL", err);
  process.exit(1);
});
