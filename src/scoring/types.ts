/** One sub-component inside a pillar (maps to metrics.md weights within pillar). */
export interface ScorePart {
  name: string;
  /** 0–1; parts with the same pillar usually sum to 1 (quality uses 0 for informational friction). */
  weightWithinPillar: number;
  /** 0–100 */
  score: number;
  rationale: string;
  /** Optional numbers/strings for UI drill-down. */
  raw?: Record<string, number | string | boolean | null>;
}

export interface PillarResult {
  id:
    | "shipping"
    | "ownership"
    | "quality"
    | "leverage"
    | "business_criticality";
  displayName: string;
  /** 0–100 */
  score: number;
  parts: ScorePart[];
}

export interface ShippingRaw {
  /** Rollup only includes merged PRs in window; we set total_prs = merged_prs (see rationale). */
  total_prs: number;
  merged_prs: number;
  median_lead_time_hours: number | null;
  median_pr_size: number | null;
  completion_rate: number;
}

export interface OwnershipRaw {
  issues_created: number;
  issues_closed: number;
  self_closed_issues: number;
  initiation_completion_rate: number;
  long_running_prs: number;
}

export interface QualityRaw {
  merged_prs: number;
  hotfix_prs: number;
  rework_prs: number;
  reverted_prs: number;
  rework_rate: number;
  hotfix_rate: number;
  revert_rate: number;
  avg_review_iterations: number;
  stability_before_friction: number;
}

export interface LeverageRaw {
  reviews_provided: number;
  review_comments: number;
  median_response_hours: number | null;
  cross_team_reviews: number;
}

export interface BusinessRaw {
  total_prs: number;
  total_issues: number;
  critical_prs: number;
  critical_issues: number;
  important_file_prs: number;
}

export interface AllRawMetrics {
  shipping: ShippingRaw;
  ownership: OwnershipRaw;
  quality: QualityRaw;
  leverage: LeverageRaw;
  business: BusinessRaw;
}

export interface ContributorScore {
  login: string;
  /** 0–100 weighted sum of pillars. */
  impactScore: number;
  /** Raw inputs used for scoring (UI / audit). */
  rawMetrics: AllRawMetrics;
  pillars: {
    shipping: PillarResult;
    ownership: PillarResult;
    quality: PillarResult;
    leverage: PillarResult;
    businessCriticality: PillarResult;
  };
}
