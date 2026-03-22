# Engineer Impact Metrics

This document describes all metrics I think can be valuable to calculate engineer impact in this codebase. The analysis follows a five-pillar model: each pillar produces a score from 0 to 100, and the overall impact score is a weighted sum of these pillar scores.

---

## Overview: Five Pillars and Weights

| Pillar | Weight | Focus |
|--------|--------|-------|
| Shipping | 25% | Delivery speed and consistency |
| Ownership | 20% | End-to-end ownership of work |
| Quality | 20% | Code stability and review friction |
| Leverage | 20% | Helping others through reviews |
| Business Criticality | 15% | Work on high-priority items |

---

## 1. Shipping Metrics (25% of impact score)

Shipping measures an engineer's ability to deliver code quickly and consistently.

### Raw Metrics

- **total_prs**: Total number of pull requests authored by the engineer.
- **merged_prs**: Number of PRs that were successfully merged.
- **median_lead_time_hours**: Median time in hours from PR creation to merge. Lower is better.
- **median_pr_size**: Median total lines changed per PR (additions + deletions). Smaller PRs are preferred for review quality.
- **completion_rate**: Percentage of authored PRs that were merged (merged_prs / total_prs * 100).

### Scoring Logic

The shipping score is a weighted combination of four components:

- **PR count (30%)**: `min(merged_prs / 10, 1.0) * 100`. Caps at 100 when reaching 10 merged PRs.
- **Lead time (30%)**:
  - Under 24 hours: 100
  - Under 72 hours: 80
  - Under 168 hours (1 week): 60
  - 168 hours or more: 40
- **PR size (20%)**:
  - Under 500 lines: 100
  - 500–1000 lines: 90
  - 1000–2000 lines: 70
  - Over 2000 lines: 50
- **Completion rate (20%)**: Direct percentage of PRs merged (0–100).

---

## 2. Ownership Metrics (20% of impact score)

Ownership measures an engineer's ability to own and complete work end-to-end.

### Raw Metrics

- **issues_created**: Total issues created by the engineer.
- **issues_closed**: Total issues closed by the engineer (includes closing others' issues).
- **self_closed_issues**: Number of issues that the engineer both created and closed. Indicates end-to-end ownership.
- **initiation_completion_rate**: Percentage of the engineer's created issues that they also closed (self_closed_issues / issues_created * 100).
- **long_running_prs**: Number of PRs that took more than 7 days from creation to merge. Used as a proxy for persistence on complex work.

### Scoring Logic

- **Issue closure (40%)**: `min(issues_closed / 5, 1.0) * 100`. Caps at 100 when reaching 5 closed issues.
- **Initiation-completion rate (30%)**: Direct percentage, capped at 100.
- **Persistence (30%)**: `min(long_running_prs / 3, 1.0) * 100`. Rewards engineers who shepherd complex PRs to completion.

---

## 3. Quality Metrics (20% of impact score)

Quality measures code stability and review friction.

### Raw Metrics

- **merged_prs**: Count of merged PRs (same as Shipping).
- **hotfix_prs**: PRs whose title or body contains keywords such as "hotfix", "urgent", "critical", "emergency", or "rollback".
- **rework_prs**: PRs considered to be fixing recent work. A PR is classified as rework if it was created within 7 days after another merged PR by the same engineer and its title or body contains fix-related keywords ("fix", "bug", "issue", "problem").
- **reverted_prs**: PRs whose title contains "revert".
- **rework_rate**: Percentage of merged PRs that are rework (rework_prs / merged_prs * 100).
- **avg_review_iterations**: Average number of "Changes Requested" reviews per merged PR. Higher values indicate more back-and-forth in review.
- **stability_score**: Starts at 100 and is reduced by rework_rate, hotfix rate, and revert rate: `100 - rework_rate - hotfix_rate - revert_rate`.

### Scoring Logic

- Start with stability_score (0–100).
- Apply a review friction penalty: `min(avg_review_iterations * 10, 30)`.
- Final quality score: `max(0, stability_score - review_friction_penalty)`.

---

## 4. Leverage Metrics (20% of impact score)

Leverage measures an engineer's ability to amplify impact through code reviews and collaboration.

### Raw Metrics

- **reviews_provided**: Number of pull requests the engineer has reviewed.
- **review_comments**: Number of review comments (line-by-line comments on PRs) made by the engineer.
- **median_response_hours**: Median time in hours from PR creation to when the engineer submitted their review. Lower is better.
- **cross_team_reviews**: Number of reviews the engineer provided on PRs authored by someone else. Used as a proxy for cross-team collaboration.

### Scoring Logic

- **Review count (40%)**: `min(reviews_provided / 20, 1.0) * 100`. Caps at 100 when reaching 20 reviews.
- **Response time (30%)**:
  - Under 4 hours: 100
  - Under 12 hours: 80
  - Under 24 hours: 60
  - 24 hours or more: 40
- **Cross-team collaboration (30%)**: `min(cross_team_reviews / 10, 1.0) * 100`. Caps at 100 when reaching 10 cross-team reviews.

---

## 5. Business Criticality Metrics (15% of impact score)

Business Criticality measures work on high-priority features and critical system components.

### Raw Metrics

- **critical_prs**: PRs whose title or body contains keywords such as "critical", "urgent", "high-priority", "p0", "p1", "incident", "outage", "security", or "vulnerability".
- **critical_issues**: Issues with the same critical keywords in title or body.
- **important_file_prs**: PRs that modify files whose paths contain patterns such as "core", "api", "auth", "payment", "database", "security", "migration", or "config". File paths are derived from commits and their modified files.
- **critical_work_percentage**: Composite of the percentage of PRs that are critical and the percentage of issues that are critical, each weighted 50%.

### Scoring Logic

- **Critical work percentage (60%)**: `(critical_prs / total_prs * 100) * 0.5 + (critical_issues / total_issues * 100) * 0.5`.
- **Important surface area (40%)**: Percentage of PRs that touch important files: `important_file_prs / total_prs * 100`.

---

## 6. Overall Impact Score

The overall impact score is the weighted sum of the five pillar scores:

```
impact_score = 
    shipping_score * 0.25 +
    ownership_score * 0.20 +
    quality_score * 0.20 +
    leverage_score * 0.20 +
    business_criticality_score * 0.15
```

The result is a value from 0 to 100, with higher scores indicating higher estimated impact.

---

## Data Sources

All metrics are computed from GitHub data:

- **Pull requests**: Author, state, merged_at, additions, deletions, title, body, created_at, updated_at.
- **Reviews**: Reviewer, state (APPROVED, CHANGES_REQUESTED, COMMENTED), submitted_at.
- **Review comments**: Commenter and created_at.
- **Commits** (per PR): Author, files (filenames).
- **Issues**: Creator, closer (closed_by), state, title, body, created_at, closed_at.

PR enrichment (reviews, review comments, commits) is limited to the first N PRs per fetch to manage GitHub API rate limits. Engineers whose contributions appear primarily in non-enriched PRs may have incomplete leverage and quality data.
