import type { ContributorRollup } from "../normalize/types.js";
import { computeAllRawMetrics } from "./raw.js";
import { scoreContributor } from "./pillars.js";
import type { ContributorScore } from "./types.js";

/** Score every contributor in a rollup (deterministic map order not guaranteed — sort in E). */
export function scoreAllContributors(rollup: ContributorRollup): ContributorScore[] {
  return Object.values(rollup.contributors).map((bucket) => {
    const raw = computeAllRawMetrics(bucket);
    return scoreContributor(bucket, raw);
  });
}
