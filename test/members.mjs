#!/usr/bin/env node
// Every member of window.spiced, as @spiced-gg/sdk-types declares it, must be
// referenced as `.member` somewhere in example/src (Kit Anatomy: the example
// exercises every public SDK member). Also checks that the sdk-types member
// list matches the vendored dev-tools table (tools/generated/sdk-members.json),
// so the two published packages agree on N.
//
//   node test/members.mjs        (after `npm ci --prefix example`)
//
// Node standard library only. Exit 0 = every member referenced; 1 = not.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "..", "..");
const dts = readFileSync(join(root, "example/node_modules/@spiced-gg/sdk-types/dist/spiced.d.ts"), "utf8");
const body = /export interface Spiced \{([\s\S]*?)\n\}/.exec(dts);
if (!body) {
  console.error("members: no `export interface Spiced` in sdk-types' spiced.d.ts");
  process.exit(1);
}
const typed = [...body[1].matchAll(/^\s*readonly (\w+)\??:/gm)].map((m) => m[1]);
const table = JSON.parse(readFileSync(join(root, "tools/generated/sdk-members.json"), "utf8")).members.map((m) => m.name);

function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(m?js|ts)$/.test(n) ? [p] : [];
  });
}
const src = files(join(root, "example/src")).map((f) => readFileSync(f, "utf8")).join("\n");

let failed = false;
if (JSON.stringify([...typed].sort()) !== JSON.stringify([...table].sort())) {
  console.error(`FAIL sdk-types (${typed.length}) and tools/generated/sdk-members.json (${table.length}) list different members`);
  failed = true;
}
for (const name of typed) {
  const hits = src.match(new RegExp(`\\.${name}\\b`, "g"))?.length ?? 0;
  console.log(`${hits ? "ok  " : "MISS"} ${name.padEnd(18)} ${hits} reference(s)`);
  if (!hits) failed = true;
}
console.log(`members: ${typed.filter((n) => new RegExp(`\\.${n}\\b`).test(src)).length} of ${typed.length} sdk-types members referenced in example/src`);
process.exit(failed ? 1 : 0);
