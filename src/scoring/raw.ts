import type { ContributorBucket } from "../normalize/types.js";
import { mean, median } from "./math.js";
import type {
  AllRawMetrics,
  BusinessRaw,
  LeverageRaw,
  OwnershipRaw,
  QualityRaw,
  ShippingRaw,
} from "./types.js";

const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * D1 — Pure raw metrics for all pillars from one contributor bucket.
 *
 * Shipping `completion_rate` is 100% whenever `merged_prs > 0` because the rollup
 * only contains merged PRs in-window (no open/abandoned PR rows).
 *
 * Leverage `review_comments` is counted for audit/export; pillar scoring uses
 * `reviews_provided` and response-time medians from submitted reviews.
 */
export function computeAllRawMetrics(bucket: ContributorBucket): AllRawMetrics {
  const merged = bucket.mergedPullsAuthored;
  const mergedCount = merged.length;
  const login = bucket.login;

  const leadTimes = merged.map((p) => p.leadTimeHours);
  const sizes = merged.map((p) => p.linesChanged);

  const shipping: ShippingRaw = {
    total_prs: mergedCount,
    merged_prs: mergedCount,
    median_lead_time_hours: median(leadTimes),
    median_pr_size: median(sizes),
    completion_rate:
      mergedCount > 0
        ? 100
        : 0 /* rollup is merged-only; equals merged/total when total=merged */,
  };

  const issuesCreated = bucket.issuesCreated;
  const issuesCreatedCount = issuesCreated.length;
  const selfClosed = issuesCreated.filter(
    (i) => i.closerLogin === login,
  ).length;

  const ownership: OwnershipRaw = {
    issues_created: issuesCreatedCount,
    issues_closed: bucket.issuesClosedAsActor.length,
    self_closed_issues: selfClosed,
    initiation_completion_rate:
      issuesCreatedCount > 0 ? (selfClosed / issuesCreatedCount) * 100 : 0,
    long_running_prs: merged.filter((p) => p.longRunning).length,
  };

  const hotfix = merged.filter((p) => p.titleBodyHotfix).length;
  const rework = merged.filter((p) => p.isRework).length;
  const reverted = merged.filter((p) => p.titleRevert).length;

  const iterationCounts = merged.map((p) => p.changesRequestedReviewCount);
  const avgIterations = mean(iterationCounts);

  const reworkRate = mergedCount > 0 ? (rework / mergedCount) * 100 : 0;
  const hotfixRate = mergedCount > 0 ? (hotfix / mergedCount) * 100 : 0;
  const revertRate = mergedCount > 0 ? (reverted / mergedCount) * 100 : 0;

  const quality: QualityRaw = {
    merged_prs: mergedCount,
    hotfix_prs: hotfix,
    rework_prs: rework,
    reverted_prs: reverted,
    rework_rate: reworkRate,
    hotfix_rate: hotfixRate,
    revert_rate: revertRate,
    avg_review_iterations: avgIterations,
    stability_before_friction: 100 - reworkRate - hotfixRate - revertRate,
  };

  const reviews = bucket.reviewsGiven;
  const prsReviewed = new Set(reviews.map((r) => r.prNumber));

  const responseHours: number[] = [];
  for (const r of reviews) {
    if (!r.submittedAt) continue;
    const h =
      (Date.parse(r.submittedAt) - Date.parse(r.prCreatedAt)) / MS_PER_HOUR;
    if (Number.isFinite(h) && h >= 0) responseHours.push(h);
  }

  const crossTeamPrs = new Set<number>();
  for (const r of reviews) {
    if (
      r.prAuthorLogin !== null &&
      r.prAuthorLogin !== "" &&
      r.prAuthorLogin !== r.reviewerLogin
    ) {
      crossTeamPrs.add(r.prNumber);
    }
  }

  const leverage: LeverageRaw = {
    reviews_provided: prsReviewed.size,
    review_comments: bucket.reviewCommentsAuthored.length,
    median_response_hours: median(responseHours),
    cross_team_reviews: crossTeamPrs.size,
  };

  const criticalPrs = merged.filter((p) => p.titleBodyCritical).length;
  const criticalIssues = issuesCreated.filter((i) => i.titleBodyCritical)
    .length;
  const importantFiles = merged.filter((p) => p.touchesImportantPath).length;

  const business: BusinessRaw = {
    total_prs: mergedCount,
    total_issues: issuesCreatedCount,
    critical_prs: criticalPrs,
    critical_issues: criticalIssues,
    important_file_prs: importantFiles,
  };

  return { shipping, ownership, quality, leverage, business };
}
