/**
 * G2 — Sanity-check static bundle size (excluding sourcemaps). Run after `npm run web:build`.
 * Usage: npm run perf:check
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dist = path.join(root, "dist-web");

const CODE_BUDGET_BYTES = 600 * 1024;
const JSON_WARN_BYTES = 3 * 1024 * 1024;

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

function main(): void {
  const files = walk(dist);
  if (files.length === 0) {
    console.error("perf:check: dist-web/ is missing — run npm run web:build first.");
    process.exitCode = 1;
    return;
  }

  let codeBytes = 0;
  let jsonBytes = 0;
  let mapBytes = 0;

  for (const f of files) {
    const rel = f.slice(dist.length + 1);
    const sz = fs.statSync(f).size;
    if (rel.endsWith(".map")) {
      mapBytes += sz;
      continue;
    }
    if (rel === "leaderboard.json" || rel.endsWith(".json")) {
      jsonBytes += sz;
      continue;
    }
    codeBytes += sz;
  }

  console.error(
    `perf:check: code (html+js+css, no .map) = ${(codeBytes / 1024).toFixed(1)} KiB`,
  );
  console.error(
    `perf:check: leaderboard.json = ${(jsonBytes / 1024).toFixed(1)} KiB`,
  );
  console.error(
    `perf:check: sourcemaps (not served to users by default) = ${(mapBytes / 1024).toFixed(1)} KiB`,
  );

  if (codeBytes > CODE_BUDGET_BYTES) {
    console.error(
      `perf:check: WARN code bundle over soft budget ${CODE_BUDGET_BYTES / 1024} KiB — may hurt cold load on slow networks.`,
    );
  }

  if (jsonBytes > JSON_WARN_BYTES) {
    console.error(
      `perf:check: WARN leaderboard.json is large (>${JSON_WARN_BYTES / 1024 / 1024} MiB). Consider ENRICHMENT_MAX_PRS / smaller window for <10s goal.`,
    );
  }

  console.error("perf:check: OK (soft checks only — test in browser DevTools throttling for real <10s).");
}

main();
