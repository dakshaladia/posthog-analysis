/**
 * Pillar weights and within-pillar thresholds from metrics.md (repo root).
 */

export const PILLAR_WEIGHTS = {
  shipping: 0.25,
  ownership: 0.2,
  quality: 0.2,
  leverage: 0.2,
  business_criticality: 0.15,
} as const;

/** Shipping sub-weights (sum = 1). */
export const SHIPPING_PART_WEIGHTS = {
  prCount: 0.3,
  leadTime: 0.3,
  prSize: 0.2,
  completionRate: 0.2,
} as const;

export const SHIPPING_MERGED_CAP = 10;

/** Lead time buckets (hours, upper bound exclusive except last). */
export const SHIPPING_LEAD_LT_24 = 24;
export const SHIPPING_LEAD_LT_72 = 72;
export const SHIPPING_LEAD_LT_168 = 168;

export const SHIPPING_SIZE_LT_500 = 500;
export const SHIPPING_SIZE_LT_1000 = 1000;
export const SHIPPING_SIZE_LT_2000 = 2000;

/** Ownership */
export const OWNERSHIP_PART_WEIGHTS = {
  issueClosure: 0.4,
  initiationCompletion: 0.3,
  persistence: 0.3,
} as const;

export const OWNERSHIP_ISSUES_CLOSED_CAP = 5;
export const OWNERSHIP_LONG_RUN_CAP = 3;

/** Quality */
export const QUALITY_REVIEW_FRICTION_PER_ITERATION = 10;
export const QUALITY_REVIEW_FRICTION_CAP = 30;

/** Leverage */
export const LEVERAGE_PART_WEIGHTS = {
  reviewCount: 0.4,
  responseTime: 0.3,
  crossTeam: 0.3,
} as const;

export const LEVERAGE_REVIEWS_CAP = 20;
export const LEVERAGE_CROSS_TEAM_CAP = 10;

export const LEVERAGE_RESPONSE_LT_4H = 4;
export const LEVERAGE_RESPONSE_LT_12H = 12;
export const LEVERAGE_RESPONSE_LT_24H = 24;

/** Business criticality */
export const BUSINESS_PART_WEIGHTS = {
  criticalWorkPct: 0.6,
  importantSurface: 0.4,
} as const;
