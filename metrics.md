# Engineer impact metrics

This document is the **specification** for the scoring model: what we measure, **over which time period**, how each pillar score is computed (0–100), how the overall score combines them, and **known tradeoffs / biases**. Implementation lives under `src/scoring/` and `src/normalize/` (thresholds mirror this file in `src/scoring/thresholds.ts`).

---

## Analysis window and “period of calculation”

- **Default length:** `WINDOW_DAYS` from the environment (default **90**), matching the assignment minimum for PostHog/posthog.
- **Boundaries:** At fetch time, `until` is **now** (UTC instant) and `since` is **`windowDays` calendar days earlier** in UTC (`src/fetch/window.ts`). Snapshot metadata stores ISO8601 `since` / `until`.
- **What the window filters:**
  - **Merged PRs:** `mergedAt` must fall in **[since, until]** (GraphQL search uses UTC `merged:>=YYYY-MM-DD merged:<=YYYY-MM-DD`, then a precise ISO check).
  - **Issues:** REST `GET /repos/{owner}/{repo}/issues?state=all&since={since}` — GitHub returns issues with **`updated_at >= since`** (not “created in window”). Old issues that were updated recently can appear.
- **Single cohort:** Every raw count, rate, and median used in scoring is computed **only from events in that snapshot** (no rolling multi-window averages).

**Operational timestamps (not scoring inputs):** `metadata.fetchedAt`, rollup `generatedAt`, and leaderboard `generatedAt` record when artifacts were built; they do **not** extend the analysis window.

---

## Normalization and overall score

- Each **pillar** produces a **0–100** score from its sub-parts (documented per pillar below).
- **Overall impact score** (0–100):

  ```
  impact_score =
    shipping_score × 0.25 +
    ownership_score × 0.20 +
    quality_score × 0.20 +
    leverage_score × 0.20 +
    business_criticality_score × 0.15
  ```

- **Ranking tie-breaks** (after `impact_score`): higher `merged_prs` → higher `reviews_provided` → lower `login` lexicographically (`src/leaderboard/rank.ts`).

---

## Data coverage limits (affect interpretation)

1. **Merged-PR search cap:** GitHub search returns at most **1000** results per query. If more than 1000 PRs merged in the window, the snapshot is **truncated**; metadata flags `mergedPullsSearchTruncated`. Scores then describe the **fetched subset**, not the full repo.
2. **Enrichment cap:** Reviews, review comments, and file paths are loaded only for the **newest** `ENRICHMENT_MAX_PRS` merged PRs (or all, if unset). PRs without full enrichment contribute to **shipping / ownership / business** (from search payload) but **not** to review-based **quality** (CHANGES_REQUESTED count) or **leverage** (reviews, response times, cross-team counts) for that PR. `rollup.ts` skips attaching reviews/comments when `enrichmentStatus !== "full"`.
3. **Bots:** Logins in the configured bot list are excluded from contributor buckets (`src/config/default-bots.js` + `BOT_LOGINS_EXTRA`).
4. **Missing actors:** PRs/issues with no usable `user.login` are omitted from per-person rollups.

---

## Tradeoffs and biases (cross-cutting)

| Topic | Tradeoff |
|--------|-----------|
| **Keyword heuristics** | Hotfix / critical / rework labels infer intent from title+body (and path substrings). Fast and reproducible, but **noisy**: jargon, sarcasm, and routine wording move scores. Product signals (labels, projects) are not used. |
| **“Cross-team” reviews** | Counts PRs where reviewer ≠ author. **Proxy only** — does not know real org structure. |
| **Issue closure** | Closer is `closed_by` from the issues list API when present; **no timeline backfill** if GitHub omits it (`issue-closer.ts`). Under-counts closures for some issues. |
| **Quality stability term** | `stability_before_friction = 100 − rework_rate − hotfix_rate − revert_rate` (each rate is count/merged_prs×100). **The same PR can match multiple flags**, so rates are **not mutually exclusive** and can sum past 100% in edge cases; the pillar **clamps** the stability base to [0, 100] before subtracting review friction. |
| **Shipping “completion rate”** | Rollup includes **merged PRs only** in the window, so `total_prs = merged_prs` in raw metrics → completion is **100% whenever merged_prs > 0**. The sub-part exists for schema symmetry with `metrics.md` wording but does **not** discriminate authors on open/abandoned PRs (those are absent from this rollup). |
| **Medians** | Lead time, PR size, review response time use **medians** over merged PRs or review samples — robust to outliers, **insensitive** to tail behavior. |
| **Repo-local only** | Scores reflect **this repository**, not company-wide impact (e.g. design, mentoring, other repos). |

---

## Pillar reference

### Overview: weights

| Pillar | Weight | Focus |
|--------|--------|-------|
| Shipping | 25% | Delivery speed and consistency |
| Ownership | 20% | End-to-end ownership of work |
| Quality | 20% | Code stability and review friction |
| Leverage | 20% | Helping others through reviews |
| Business criticality | 15% | Work on high-priority–like items |

---

### 1. Shipping (25%)

**Raw metrics (windowed merged PRs for the contributor):**

- `merged_prs`, `total_prs` (equal in current rollup), `median_lead_time_hours` (created → merged), `median_pr_size` (additions + deletions per PR), `completion_rate` (see caveat above).

**Sub-score weights (within pillar):** PR count 30%, lead time 30%, PR size 20%, completion rate 20%.

- **PR count:** `min(merged_prs / 10, 1) × 100`.
- **Lead time (median hours):** `<24` → 100; `<72` → 80; `<168` → 60; else → 40. If no merged PRs, shipping pillar is 0.

**PR size (median lines changed):** `<500` → 100; `<1000` → 90; `<2000` → 70; else → 50.

---

### 2. Ownership (20%)

**Raw metrics:**

- Issues **created** in rollup, **closed** (as attributed closer), **self_closed_issues**, `initiation_completion_rate` = self_closed / issues_created × 100 (0 if no issues created), `long_running_prs` (lead time > 7 days).

**Sub-scores:** Issue closure 40%, initiation-completion 30%, persistence 30%.

- **Issue closure:** `min(issues_closed / 5, 1) × 100`.
- **Initiation-completion:** percentage capped at 100.
- **Persistence:** `min(long_running_prs / 3, 1) × 100`.

---

### 3. Quality (20%)

**Raw metrics:**

- Counts of merged PRs flagged as **hotfix** (title/body keywords), **rework** (fix keywords + merged sibling within 7 days — see `derive-pr.ts`), **revert** (title). **Rates** = count / `merged_prs` × 100. `avg_review_iterations` = mean count of `CHANGES_REQUESTED` reviews per merged PR (**enriched PRs only**; else 0). `stability_before_friction` as above; final pillar = `max(0, clamp(stability,0,100) − min(avg_iterations×10, 30))`.

---

### 4. Leverage (20%)

**Raw metrics:**

- `reviews_provided`: distinct PRs with a submitted review by this login (**enriched PRs only**). `review_comments`: line comments count (**collected** in raw metrics for transparency; **not** a separate pillar sub-score — the model emphasizes submitted reviews). `median_response_hours`: median (PR `created_at` → review `submitted_at`) over reviews with timestamps. `cross_team_reviews`: distinct PRs reviewed where author ≠ reviewer.

**Sub-scores:** Review count 40%, response time 30%, cross-team 30% (caps at 20 and 10 PRs respectively for the normalized components — see `thresholds.ts`).

---

### 5. Business criticality (15%)

**Raw metrics:**

- Keyword matches for “critical”-like work on **merged PRs** and on **issues the contributor created**. `important_file_prs`: merged PRs where any enriched file path hits heuristic substrings (`keywords.ts`).

**Sub-scores:** Critical work % (60%) = average of PR critical % and issue critical %; important surface (40%) = important_file_prs / total_prs × 100.

---

## Data sources (GitHub fields)

- **Pull requests:** author, state, `merged_at`, additions, deletions, title, body, timestamps; plus enriched reviews, review comments, files.
- **Reviews:** reviewer, state, `submitted_at`.
- **Issues:** creator, `closed_by`, state, title, body, timestamps.

For query semantics and caps, see `metadata` inside `data/snapshot.json` after a fetch.
