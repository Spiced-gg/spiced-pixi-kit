#!/usr/bin/env node
// The example's ?selftest=1 in headless Chromium, against the dev-tools mock.
//
//   node test/selftest.mjs [dist]       (default: example/dist, built first)
//
// Starts the vendored `serve` (tools/dist/cli.js) as its own process on a free
// port, loads the build twice, once signed in (?selftest=1) and once as a
// guest (?selftest=1&guest=1), and asserts for each: the page used the
// mock, every one of the N sdk-types members was checked and passed, every
// rejection carried a published error code, and the page logged 0 console
// errors, 0 uncaught errors and 0 failed requests. Every wait is bounded.
//
// Needs Playwright (test/package.json) and its Chromium; the CI image
// mcr.microsoft.com/playwright:v1.62.1-noble has both.

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(fileURLToPath(import.meta.url), "..", "..");
const dist = process.argv[2] ?? join(root, "example/dist");
const CLI = join(root, "tools/dist/cli.js");
const START_MS = 15_000;
const PAGE_MS = 30_000;
const STOP_MS = 10_000;

const dts = readFileSync(join(root, "example/node_modules/@spiced-gg/sdk-types/dist/spiced.d.ts"), "utf8");
const MEMBERS = [.../export interface Spiced \{([\s\S]*?)\n\}/.exec(dts)[1].matchAll(/^\s*readonly (\w+)\??:/gm)].map((m) => m[1]);
const CODES = JSON.parse(readFileSync(join(root, "tools/generated/error-codes.json"), "utf8")).codes.map((c) => c.code);

function startServe() {
  const child = spawn(process.execPath, [CLI, "serve", dist, "--port", "0"], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  let err = "";
  const url = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`serve did not start in ${START_MS} ms\n${out}\n${err}`)), START_MS);
    child.stdout.on("data", (b) => {
      out += b;
      const m = /serving .* at (http:\/\/\S+) \(/.exec(out);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    child.stderr.on("data", (b) => (err += b));
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`serve exited ${code} before serving\n${out}\n${err}`));
    });
  });
  return { child, url, stderr: () => err };
}

function stopServe(child) {
  if (child.exitCode !== null) return Promise.resolve(child.exitCode);
  return new Promise((resolve) => {
    const timer = setTimeout(() => child.kill("SIGKILL"), STOP_MS);
    child.once("exit", (code, signal) => {
      clearTimeout(timer);
      resolve(code ?? signal);
    });
    child.kill("SIGINT");
  });
}

async function runOnce(browser, base, query) {
  const page = await browser.newPage();
  const problems = [];
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console.error: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`uncaught: ${e.message}`));
  page.on("requestfailed", (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
  const res = await page.goto(`${base}${query}`, { timeout: PAGE_MS });
  if (res?.status() !== 200) problems.push(`page status ${res?.status()}`);
  await page.waitForSelector("#selftest-report[data-done]", { state: "attached", timeout: PAGE_MS });
  const report = JSON.parse(await page.textContent("#selftest-report"));
  const headline = await page.textContent("#selftest h1");
  await page.close();
  return { report, headline, problems };
}

const serve = startServe();
let browser;
let failures = 0;
try {
  const base = (await serve.url).replace(/\/$/, "/");
  browser = await chromium.launch({ headless: true, timeout: PAGE_MS });
  console.log(`selftest: ${chromium.name()} ${browser.version()}, serving ${dist} at ${base}`);
  console.log(`selftest: sdk-types declares ${MEMBERS.length} members`);
  for (const query of ["?selftest=1", "?selftest=1&guest=1"]) {
    const { report, headline, problems } = await runOnce(browser, base, query);
    console.log(`\n== ${query}: ${headline}`);
    for (const m of report.members ?? []) console.log(`  ${m.ok ? "PASS" : "FAIL"} ${m.member}: ${m.note}`);
    const errs = [];
    if (report.error) errs.push(report.error);
    if (report.mock !== true) errs.push("window.spiced was not the dev-tools mock");
    const checked = (report.members ?? []).map((m) => m.member).sort();
    if (JSON.stringify(checked) !== JSON.stringify([...MEMBERS].sort())) {
      errs.push(`checked members differ from sdk-types: ${checked.join(",")}`);
    }
    if (report.passed !== MEMBERS.length || report.total !== MEMBERS.length) {
      errs.push(`${report.passed} of ${report.total} passed, expected ${MEMBERS.length} of ${MEMBERS.length}`);
    }
    for (const m of report.members ?? []) {
      if (m.code !== undefined && !CODES.includes(m.code)) errs.push(`${m.member} rejected with unpublished code ${m.code}`);
    }
    errs.push(...problems);
    console.log(`  ${report.passed}/${MEMBERS.length} passed, ${problems.length} console error(s)`);
    for (const e of errs) console.error(`  FAIL ${e}`);
    failures += errs.length;
  }
  // The demo itself, not the selftest: boot it (signed in and as a guest),
  // see it connect, press "Submit score" on the canvas, and see the mock
  // receive that score, with 0 console errors.
  for (const query of ["", "?guest=1"]) {
    const page = await browser.newPage();
    const problems = [];
    const infos = [];
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(`console.error: ${m.text()}`);
      else infos.push(m.text());
    });
    page.on("pageerror", (e) => problems.push(`uncaught: ${e.message}`));
    page.on("requestfailed", (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
    const status = page.waitForEvent("console", { predicate: (m) => /\[kit\] SDK v1, (signed in as|playing as a guest)/.test(m.text()), timeout: PAGE_MS });
    await page.goto(`${base}${query}`, { timeout: PAGE_MS });
    await page.waitForSelector("#game-container canvas", { timeout: PAGE_MS });
    const line = (await status).text();
    if (query === "?guest=1" ? !line.includes("playing as a guest") : !line.includes("signed in as")) problems.push(`wrong status: ${line}`);
    // The buttons are HTML over the PixiJS canvas: a real click on "Submit score".
    const result = page.waitForEvent("console", { predicate: (m) => /\[kit\] Submit score: /.test(m.text()), timeout: PAGE_MS });
    await page.getByRole("button", { name: "Submit score", exact: true }).click({ timeout: PAGE_MS });
    const pressed = (await result).text();
    const want = query === "?guest=1" ? /no_session/ : /accepted=(true|false) score=100/;
    if (!want.test(pressed)) problems.push(`Submit score printed: ${pressed}`);
    await page.waitForTimeout(1_000);
    await page.close();
    console.log(`\n== demo ${query || "(signed in)"}: ${line} | ${pressed}; ${problems.length} console error(s)`);
    for (const e of problems) console.error(`  FAIL ${e}`);
    failures += problems.length;
  }
} finally {
  if (browser) await browser.close();
  const code = await stopServe(serve.child);
  if (serve.stderr().trim()) console.log(`serve stderr: ${serve.stderr().trim()}`);
  if (code !== 0) {
    console.error(`FAIL serve exited ${code} on SIGINT`);
    failures += 1;
  }
}
console.log(failures ? `\nselftest: FAILED (${failures} problem(s))` : "\nselftest: OK");
process.exit(failures ? 1 : 0);
