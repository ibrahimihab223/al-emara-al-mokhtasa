/* eslint-disable no-console */
/**
 * تشغيل خادم Staging المعزول على المنفذ 3190 وتنفيذ اختبارات Playwright الأمنية والوظيفية ثم إغلاق الخادم بأمان.
 * التشغيل: node deploy/run-staging-e2e.mjs
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const envFile = path.join(root, ".env.staging.local");
if (!fs.existsSync(envFile)) {
  console.error("Missing .env.staging.local — run `npm run staging:setup` first.");
  process.exit(1);
}
process.loadEnvFile(envFile);

const port = process.env.STAGING_PORT || "3190";
const baseUrl = `http://127.0.0.1:${port}`;
process.env.BASE_URL = baseUrl;

const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const server = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", port], {
  cwd: root,
  env: { ...process.env, NODE_ENV: "production" },
  stdio: ["ignore", "pipe", "pipe"],
});

server.stdout.on("data", (d) => process.stdout.write(`[staging] ${d}`));
server.stderr.on("data", (d) => process.stderr.write(`[staging:err] ${d}`));

async function waitForReady(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { redirect: "manual" });
      if (res.status >= 200 && res.status < 500) return;
    } catch {
      /* waiting */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Staging server did not respond within ${timeoutMs}ms`);
}

let exitCode = 1;
try {
  await waitForReady(`${baseUrl}/ar`);
  const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
  exitCode = await new Promise((resolve) => {
    const child = spawn(process.execPath, [tsxCli, path.join(root, "scripts", "security-e2e.mjs")], {
      cwd: root,
      env: { ...process.env, BASE_URL: baseUrl },
      stdio: "inherit",
    });
    child.on("close", (code) => resolve(code ?? 1));
  });
} finally {
  server.kill("SIGTERM");
  await new Promise((r) => setTimeout(r, 800));
  if (!server.killed) server.kill("SIGKILL");
}

process.exit(exitCode);
