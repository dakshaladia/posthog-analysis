import type {
  ContributorBucket,
  NormalizedPullRow,
} from "../../normalize/types.js";

function row(p: Partial<NormalizedPullRow> & Pick<NormalizedPullRow, "number">): NormalizedPullRow {
  return {
    authorLogin: "golden_user",
    mergedAt: "2025-01-15T12:00:00Z",
    createdAt: "2025-01-14T12:00:00Z",
    leadTimeHours: 12,
    linesChanged: 400,
    enrichmentFull: true,
    titleBodyHotfix: false,
    titleBodyCritical: false,
    titleRevert: false,
    titleBodyReworkWords: false,
    touchesImportantPath: false,
    isRework: false,
    changesRequestedReviewCount: 0,
    longRunning: false,
    ...p,
  };
}

/** Strong shipping + quality; no issues/reviews/business signal → partial overall. */
export const goldenHighShipping: ContributorBucket = {
  login: "golden_high_shipping",
  mergedPullsAuthored: Array.from({ length: 10 }, (_, i) =>
    row({
      number: i + 1,
      authorLogin: "golden_high_shipping",
      leadTimeHours: 12,
      linesChanged: 400,
    }),
  ),
  reviewsGiven: [],
  reviewCommentsAuthored: [],
  issuesCreated: [],
  issuesClosedAsActor: [],
};

/** No activity. */
export const goldenEmpty: ContributorBucket = {
  login: "golden_empty",
  mergedPullsAuthored: [],
  reviewsGiven: [],
  reviewCommentsAuthored: [],
  issuesCreated: [],
  issuesClosedAsActor: [],
};

/** Single PR with review friction (2× CHANGES_REQUESTED). */
export const goldenQualityFriction: ContributorBucket = {
  login: "golden_quality_friction",
  mergedPullsAuthored: [
    row({
      number: 1,
      authorLogin: "golden_quality_friction",
      leadTimeHours: 10,
      linesChanged: 100,
      changesRequestedReviewCount: 2,
    }),
  ],
  reviewsGiven: [],
  reviewCommentsAuthored: [],
  issuesCreated: [],
  issuesClosedAsActor: [],
};

export interface GoldenExpectation {
  login: string;
  impactScore: number;
  shipping: number;
  ownership: number;
  quality: number;
  leverage: number;
  businessCriticality: number;
}

export const goldenExpectations: GoldenExpectation[] = [
  {
    login: "golden_high_shipping",
    impactScore: 45,
    shipping: 100,
    ownership: 0,
    quality: 100,
    leverage: 0,
    businessCriticality: 0,
  },
  {
    login: "golden_empty",
    impactScore: 0,
    shipping: 0,
    ownership: 0,
    quality: 0,
    leverage: 0,
    businessCriticality: 0,
  },
  {
    login: "golden_quality_friction",
    impactScore: 34.25,
    shipping: 73,
    ownership: 0,
    quality: 80,
    leverage: 0,
    businessCriticality: 0,
  },
];
