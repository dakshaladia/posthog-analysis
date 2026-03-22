/**
 * Pillar and overall impact scoring (assignment categories D2/D3).
 * Thresholds and weights mirror `metrics.md` / `thresholds.ts`.
 */
import type { ContributorBucket } from "../normalize/types.js";
import { clamp } from "./math.js";
import {
  BUSINESS_PART_WEIGHTS,
  LEVERAGE_CROSS_TEAM_CAP,
  LEVERAGE_PART_WEIGHTS,
  LEVERAGE_RESPONSE_LT_12H,
  LEVERAGE_RESPONSE_LT_24H,
  LEVERAGE_RESPONSE_LT_4H,
  LEVERAGE_REVIEWS_CAP,
  OWNERSHIP_ISSUES_CLOSED_CAP,
  OWNERSHIP_LONG_RUN_CAP,
  OWNERSHIP_PART_WEIGHTS,
  PILLAR_WEIGHTS,
  QUALITY_REVIEW_FRICTION_CAP,
  QUALITY_REVIEW_FRICTION_PER_ITERATION,
  SHIPPING_LEAD_LT_168,
  SHIPPING_LEAD_LT_24,
  SHIPPING_LEAD_LT_72,
  SHIPPING_MERGED_CAP,
  SHIPPING_PART_WEIGHTS,
  SHIPPING_SIZE_LT_1000,
  SHIPPING_SIZE_LT_2000,
  SHIPPING_SIZE_LT_500,
} from "./thresholds.js";
import type {
  AllRawMetrics,
  ContributorScore,
  PillarResult,
  ScorePart,
} from "./types.js";

function combineParts(parts: ScorePart[]): number {
  return parts.reduce((s, p) => s + p.score * p.weightWithinPillar, 0);
}

function leadTimeScore(medianHours: number | null): { score: number; label: string } {
  if (medianHours === null)
    return { score: 40, label: "no merged PRs (treated as 168h+ bucket)" };
  if (medianHours < SHIPPING_LEAD_LT_24)
    return { score: 100, label: `<${SHIPPING_LEAD_LT_24}h` };
  if (medianHours < SHIPPING_LEAD_LT_72)
    return { score: 80, label: `${SHIPPING_LEAD_LT_24}–${SHIPPING_LEAD_LT_72}h` };
  if (medianHours < SHIPPING_LEAD_LT_168)
    return { score: 60, label: `${SHIPPING_LEAD_LT_72}–${SHIPPING_LEAD_LT_168}h` };
  return { score: 40, label: `${SHIPPING_LEAD_LT_168}h+` };
}

function prSizeScore(medianLines: number | null): { score: number; label: string } {
  if (medianLines === null)
    return { score: 50, label: "no merged PRs (neutral size tier)" };
  if (medianLines < SHIPPING_SIZE_LT_500)
    return { score: 100, label: `<${SHIPPING_SIZE_LT_500} lines` };
  if (medianLines < SHIPPING_SIZE_LT_1000)
    return { score: 90, label: `${SHIPPING_SIZE_LT_500}–${SHIPPING_SIZE_LT_1000} lines` };
  if (medianLines < SHIPPING_SIZE_LT_2000)
    return { score: 70, label: `${SHIPPING_SIZE_LT_1000}–${SHIPPING_SIZE_LT_2000} lines` };
  return { score: 50, label: `${SHIPPING_SIZE_LT_2000}+ lines` };
}

function leverageResponseScore(
  medianHours: number | null,
  hasReviews: boolean,
): { score: number; label: string } {
  if (!hasReviews)
    return { score: 0, label: "no reviews with submitted_at in window" };
  if (medianHours === null)
    return { score: 40, label: "no measurable response samples (24h+ tier)" };
  if (medianHours < LEVERAGE_RESPONSE_LT_4H)
    return { score: 100, label: `<${LEVERAGE_RESPONSE_LT_4H}h` };
  if (medianHours < LEVERAGE_RESPONSE_LT_12H)
    return { score: 80, label: `${LEVERAGE_RESPONSE_LT_4H}–${LEVERAGE_RESPONSE_LT_12H}h` };
  if (medianHours < LEVERAGE_RESPONSE_LT_24H)
    return { score: 60, label: `${LEVERAGE_RESPONSE_LT_12H}–${LEVERAGE_RESPONSE_LT_24H}h` };
  return { score: 40, label: `${LEVERAGE_RESPONSE_LT_24H}h+` };
}

/** D2 + D3 — Shipping pillar. */
export function scoreShipping(raw: AllRawMetrics["shipping"]): PillarResult {
  const w = SHIPPING_PART_WEIGHTS;
  if (raw.merged_prs === 0) {
    const parts: ScorePart[] = [
      {
        name: "PR count",
        weightWithinPillar: w.prCount,
        score: 0,
        rationale: "No merged PRs in analysis window.",
        raw: { merged_prs: 0 },
      },
      {
        name: "Lead time",
        weightWithinPillar: w.leadTime,
        score: 0,
        rationale: "No merged PRs.",
        raw: {},
      },
      {
        name: "PR size",
        weightWithinPillar: w.prSize,
        score: 0,
        rationale: "No merged PRs.",
        raw: {},
      },
      {
        name: "Completion rate",
        weightWithinPillar: w.completionRate,
        score: 0,
        rationale: "No authored PRs in rollup.",
        raw: { note: "rollup_merged_only" },
      },
    ];
    return {
      id: "shipping",
      displayName: "Shipping",
      score: 0,
      parts,
    };
  }

  const prCountScore = Math.min(raw.merged_prs / SHIPPING_MERGED_CAP, 1) * 100;
  const lt = leadTimeScore(raw.median_lead_time_hours);
  const sz = prSizeScore(raw.median_pr_size);

  const parts: ScorePart[] = [
    {
      name: "PR count",
      weightWithinPillar: w.prCount,
      score: prCountScore,
      rationale: `min(merged_prs / ${SHIPPING_MERGED_CAP}, 1) × 100`,
      raw: {
        merged_prs: raw.merged_prs,
        cap: SHIPPING_MERGED_CAP,
      },
    },
    {
      name: "Lead time",
      weightWithinPillar: w.leadTime,
      score: lt.score,
      rationale: `Median lead time ${raw.median_lead_time_hours?.toFixed(1) ?? "n/a"}h → ${lt.label}`,
      raw: {
        median_lead_time_hours: raw.median_lead_time_hours,
        bucket: lt.label,
      },
    },
    {
      name: "PR size",
      weightWithinPillar: w.prSize,
      score: sz.score,
      rationale: `Median lines changed ${raw.median_pr_size?.toFixed(0) ?? "n/a"} → ${sz.label}`,
      raw: {
        median_pr_size: raw.median_pr_size,
        bucket: sz.label,
      },
    },
    {
      name: "Completion rate",
      weightWithinPillar: w.completionRate,
      score: clamp(raw.completion_rate, 0, 100),
      rationale:
        "Rollup includes merged PRs only; total_prs = merged_prs → 100% when merged > 0.",
      raw: {
        completion_rate: raw.completion_rate,
        total_prs: raw.total_prs,
        merged_prs: raw.merged_prs,
      },
    },
  ];

  return {
    id: "shipping",
    displayName: "Shipping",
    score: combineParts(parts),
    parts,
  };
}

export function scoreOwnership(raw: AllRawMetrics["ownership"]): PillarResult {
  const w = OWNERSHIP_PART_WEIGHTS;
  const closureScore =
    Math.min(raw.issues_closed / OWNERSHIP_ISSUES_CLOSED_CAP, 1) * 100;
  const initScore = clamp(raw.initiation_completion_rate, 0, 100);
  const persistScore =
    Math.min(raw.long_running_prs / OWNERSHIP_LONG_RUN_CAP, 1) * 100;

  const parts: ScorePart[] = [
    {
      name: "Issue closure",
      weightWithinPillar: w.issueClosure,
      score: closureScore,
      rationale: `min(issues_closed / ${OWNERSHIP_ISSUES_CLOSED_CAP}, 1) × 100`,
      raw: {
        issues_closed: raw.issues_closed,
        cap: OWNERSHIP_ISSUES_CLOSED_CAP,
      },
    },
    {
      name: "Initiation-completion",
      weightWithinPillar: w.initiationCompletion,
      score: initScore,
      rationale: "self_closed_issues / issues_created × 100",
      raw: {
        self_closed_issues: raw.self_closed_issues,
        issues_created: raw.issues_created,
        initiation_completion_rate: raw.initiation_completion_rate,
      },
    },
    {
      name: "Persistence (long-running PRs)",
      weightWithinPillar: w.persistence,
      score: persistScore,
      rationale: `min(long_running_prs / ${OWNERSHIP_LONG_RUN_CAP}, 1) × 100`,
      raw: {
        long_running_prs: raw.long_running_prs,
        cap: OWNERSHIP_LONG_RUN_CAP,
      },
    },
  ];

  return {
    id: "ownership",
    displayName: "Ownership",
    score: combineParts(parts),
    parts,
  };
}

export function scoreQuality(raw: AllRawMetrics["quality"]): PillarResult {
  if (raw.merged_prs === 0) {
    const parts: ScorePart[] = [
      {
        name: "Stability",
        weightWithinPillar: 1,
        score: 0,
        rationale: "No merged PRs — quality pillar not applicable.",
        raw: { merged_prs: 0 },
      },
    ];
    return {
      id: "quality",
      displayName: "Quality",
      score: 0,
      parts,
    };
  }

  const stability = clamp(raw.stability_before_friction, 0, 100);
  const friction = Math.min(
    raw.avg_review_iterations * QUALITY_REVIEW_FRICTION_PER_ITERATION,
    QUALITY_REVIEW_FRICTION_CAP,
  );
  const finalScore = clamp(stability - friction, 0, 100);

  return {
    id: "quality",
    displayName: "Quality",
    score: finalScore,
    parts: [
      {
        name: "Stability base",
        weightWithinPillar: 1,
        score: stability,
        rationale:
          "100 − rework_rate − hotfix_rate − revert_rate (rates are % of merged PRs)",
        raw: {
          rework_rate: raw.rework_rate,
          hotfix_rate: raw.hotfix_rate,
          revert_rate: raw.revert_rate,
          merged_prs: raw.merged_prs,
        },
      },
      {
        name: "Review friction (subtracted)",
        weightWithinPillar: 0,
        score: friction,
        rationale: `Penalty min(avg_iterations × ${QUALITY_REVIEW_FRICTION_PER_ITERATION}, ${QUALITY_REVIEW_FRICTION_CAP}); pillar score = max(0, stability − penalty)`,
        raw: {
          avg_review_iterations: raw.avg_review_iterations,
          penalty: friction,
          final_after_penalty: finalScore,
        },
      },
    ],
  };
}

export function scoreLeverage(raw: AllRawMetrics["leverage"]): PillarResult {
  const w = LEVERAGE_PART_WEIGHTS;
  const hasReviews = raw.reviews_provided > 0;
  const revScore =
    Math.min(raw.reviews_provided / LEVERAGE_REVIEWS_CAP, 1) * 100;
  const resp = leverageResponseScore(
    raw.median_response_hours,
    hasReviews,
  );
  const crossScore =
    Math.min(raw.cross_team_reviews / LEVERAGE_CROSS_TEAM_CAP, 1) * 100;

  const parts: ScorePart[] = [
    {
      name: "Reviews (distinct PRs)",
      weightWithinPillar: w.reviewCount,
      score: revScore,
      rationale: `min(reviews_provided / ${LEVERAGE_REVIEWS_CAP}, 1) × 100`,
      raw: {
        reviews_provided: raw.reviews_provided,
        cap: LEVERAGE_REVIEWS_CAP,
      },
    },
    {
      name: "Response time",
      weightWithinPillar: w.responseTime,
      score: resp.score,
      rationale: `Median hours from PR open to review submit → ${resp.label}`,
      raw: {
        median_response_hours: raw.median_response_hours,
        bucket: resp.label,
      },
    },
    {
      name: "Cross-team reviews",
      weightWithinPillar: w.crossTeam,
      score: crossScore,
      rationale: `Distinct PRs reviewed where author ≠ reviewer; min(... / ${LEVERAGE_CROSS_TEAM_CAP}, 1) × 100`,
      raw: {
        cross_team_reviews: raw.cross_team_reviews,
        cap: LEVERAGE_CROSS_TEAM_CAP,
      },
    },
  ];

  return {
    id: "leverage",
    displayName: "Leverage",
    score: combineParts(parts),
    parts,
  };
}

export function scoreBusinessCriticality(
  raw: AllRawMetrics["business"],
): PillarResult {
  const w = BUSINESS_PART_WEIGHTS;
  if (raw.total_prs === 0) {
    const parts: ScorePart[] = [
      {
        name: "Critical work %",
        weightWithinPillar: w.criticalWorkPct,
        score: 0,
        rationale: "No merged PRs.",
        raw: {},
      },
      {
        name: "Important surface",
        weightWithinPillar: w.importantSurface,
        score: 0,
        rationale: "No merged PRs.",
        raw: {},
      },
    ];
    return {
      id: "business_criticality",
      displayName: "Business criticality",
      score: 0,
      parts,
    };
  }

  const prCritPct = (raw.critical_prs / raw.total_prs) * 100;
  const issueCritPct =
    raw.total_issues > 0
      ? (raw.critical_issues / raw.total_issues) * 100
      : 0;
  const criticalWorkScore =
    prCritPct * 0.5 + issueCritPct * 0.5;

  const importantPct = (raw.important_file_prs / raw.total_prs) * 100;

  const parts: ScorePart[] = [
    {
      name: "Critical work %",
      weightWithinPillar: w.criticalWorkPct,
      score: clamp(criticalWorkScore, 0, 100),
      rationale:
        "0.5 × (critical_prs/total_prs×100) + 0.5 × (critical_issues/total_issues×100); issue term 0 if no issues created",
      raw: {
        critical_prs: raw.critical_prs,
        critical_issues: raw.critical_issues,
        total_prs: raw.total_prs,
        total_issues: raw.total_issues,
        pr_critical_pct: prCritPct,
        issue_critical_pct: issueCritPct,
      },
    },
    {
      name: "Important surface",
      weightWithinPillar: w.importantSurface,
      score: clamp(importantPct, 0, 100),
      rationale: "important_file_prs / total_prs × 100",
      raw: {
        important_file_prs: raw.important_file_prs,
        total_prs: raw.total_prs,
      },
    },
  ];

  return {
    id: "business_criticality",
    displayName: "Business criticality",
    score: combineParts(parts),
    parts,
  };
}

export function computeImpactScore(pillars: ContributorScore["pillars"]): number {
  const p = pillars;
  return (
    p.shipping.score * PILLAR_WEIGHTS.shipping +
    p.ownership.score * PILLAR_WEIGHTS.ownership +
    p.quality.score * PILLAR_WEIGHTS.quality +
    p.leverage.score * PILLAR_WEIGHTS.leverage +
    p.businessCriticality.score * PILLAR_WEIGHTS.business_criticality
  );
}

/**
 * D2/D3 — Full score card for one contributor.
 */
export function scoreContributor(bucket: ContributorBucket, raw: AllRawMetrics): ContributorScore {
  const shipping = scoreShipping(raw.shipping);
  const ownership = scoreOwnership(raw.ownership);
  const quality = scoreQuality(raw.quality);
  const leverage = scoreLeverage(raw.leverage);
  const businessCriticality = scoreBusinessCriticality(raw.business);

  const pillars = {
    shipping,
    ownership,
    quality,
    leverage,
    businessCriticality,
  };

  return {
    login: bucket.login,
    impactScore: computeImpactScore(pillars),
    rawMetrics: raw,
    pillars,
  };
}
