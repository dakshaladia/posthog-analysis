/**
 * D4 — Assert scoring matches golden contributor fixtures.
 * Usage: npm run verify:golden
 */
import assert from "node:assert/strict";

import { computeAllRawMetrics } from "../src/scoring/raw.js";
import { scoreContributor } from "../src/scoring/pillars.js";
import {
  goldenEmpty,
  goldenExpectations,
  goldenHighShipping,
  goldenQualityFriction,
} from "../src/scoring/fixtures/golden-fixtures.js";

const EPS = 1e-6;

const buckets = {
  golden_high_shipping: goldenHighShipping,
  golden_empty: goldenEmpty,
  golden_quality_friction: goldenQualityFriction,
};

function near(a: number, b: number, label: string): void {
  assert.ok(
    Math.abs(a - b) < EPS,
    `${label}: expected ${b}, got ${a} (diff ${a - b})`,
  );
}

for (const exp of goldenExpectations) {
  const bucket = buckets[exp.login as keyof typeof buckets];
  assert.ok(bucket, `Missing bucket for ${exp.login}`);
  const raw = computeAllRawMetrics(bucket);
  const scored = scoreContributor(bucket, raw);

  near(scored.impactScore, exp.impactScore, `${exp.login} impactScore`);
  near(scored.pillars.shipping.score, exp.shipping, `${exp.login} shipping`);
  near(
    scored.pillars.ownership.score,
    exp.ownership,
    `${exp.login} ownership`,
  );
  near(scored.pillars.quality.score, exp.quality, `${exp.login} quality`);
  near(
    scored.pillars.leverage.score,
    exp.leverage,
    `${exp.login} leverage`,
  );
  near(
    scored.pillars.businessCriticality.score,
    exp.businessCriticality,
    `${exp.login} businessCriticality`,
  );
}

console.error("OK: golden scoring fixtures passed.");
