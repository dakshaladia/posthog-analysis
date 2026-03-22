---
name: PostHog Impact Dashboard
overview: Build a reproducible GitHub data pipeline for PostHog/posthog (≥90 days), compute your five-pillar impact model from [metrics.md](metrics.md), and ship a single-page, sub-10s interactive dashboard that ranks top 5 engineers with transparent, drill-down explanations—plus concrete upgrades to reduce gaming, noise, and unfair comparisons.
todos:
  - id: A1-tooling-repo
    content: "Init toolchain (Node or Python): package manifest, scripts, lockfile, README skeleton; no secrets in repo"
    status: completed
  - id: A2-config-module
    content: Central config module — owner, repo, window_days, UTC policy, bot_logins[], enrichment_max_prs (optional null=all), API host; fail fast if required env missing
    status: completed
  - id: A3-artifact-paths
    content: Define artifact paths (e.g. data/snapshot.json, data/leaderboard.json), schema version constants, .gitignore for .env and local caches
    status: completed
  - id: B1-http-client
    content: Modular GitHub HTTP client — token from env, User-Agent, rate-limit read after responses, retry/backoff on 403/429 per GitHub guidance
    status: completed
  - id: B2-fetch-merged-prs
    content: Fetch all PRs merged in [since, now] (pagination); store minimal fields needed for metrics.md + ids for follow-up requests
    status: completed
  - id: B3-fetch-issues
    content: Fetch issues in window (document query — e.g. created vs updated vs closed); fields for creator, state, timestamps, labels
    status: completed
  - id: B4-enrich-reviews
    content: "Per PR (respect enrichment cap from config): fetch reviews and review comments; map reviewer login and submitted_at"
    status: completed
  - id: B5-enrich-pr-files
    content: "Per PR (same cap): fetch changed files for path-based business-criticality; handle file list pagination if API returns truncated results"
    status: completed
  - id: B6-snapshot-assemble
    content: Write snapshot.json — payload + metadata (fetched_at, since, rate_limit_remaining, commit SHA of tool version optional)
    status: completed
  - id: B7-snapshot-validate
    content: Validate snapshot — non-empty or explicit reason, required keys, merged_at in range; log summary counts for manual sanity check
    status: completed
  - id: C1-actors-bots
    content: Module — normalize actor to login; apply bot filter from config; document what happens to null users
    status: completed
  - id: C2-per-pr-derivations
    content: Module — derive per-PR lead_time_hours, lines changed, keyword flags (shared constants with scoring); single source of truth for regex/keywords
    status: completed
  - id: C3-issue-closer
    content: Resolve issue closer reliably (REST field vs timeline events); document chosen API and limitation in metadata
    status: completed
  - id: C4-rollup-by-login
    content: Module — aggregate events per login (author, reviewer, issue creator/closer); output intermediate structure consumed only by scoring
    status: completed
  - id: D1-raw-metrics-all-pillars
    content: Implement raw metric calculators per pillar (shipping, ownership, quality, leverage, business criticality) — pure inputs/outputs, no I/O
    status: completed
  - id: D2-pillar-scores
    content: Implement pillar score functions + overall weighted sum; centralize thresholds (lead time buckets, line buckets, caps) in one constants/thresholds file
    status: completed
  - id: D3-explainability
    content: For each pillar emit sub-scores + human-readable rationale strings tied to thresholds; include raw numbers for UI drill-down
    status: completed
  - id: D4-golden-fixtures
    content: Add 2–3 golden JSON fixtures (synthetic rollups) asserting expected pillar/overall scores — prevents silent formula drift
    status: completed
  - id: E1-ranking-tiebreak
    content: Sort by impact_score desc; deterministic tie-break (merged_prs, reviews_provided, login); optional rank 6–10 in output
    status: completed
  - id: E2-write-leaderboard-json
    content: Write leaderboard.json — schema_version, generated_at, cohort_note, users[] with scores + explainability + raw; validate against JSON schema or TS type
    status: completed
  - id: F1-ui-scaffold
    content: Scaffold static SPA (e.g. Vite + vanilla/Preact); load leaderboard.json from public/ or fetch; no GitHub token in client
    status: completed
  - id: F2-ui-top5
    content: Top 5 layout — avatar, login, impact score, one-line summary; laptop-first CSS
    status: completed
  - id: F3-ui-drilldown
    content: Interactive drill-down — pillar breakdown + raw metrics + how tier/bucket was chosen (maps to D3 payload)
    status: completed
  - id: F4-ui-trust-copy
    content: Footer — data window UTC, snapshot time, repo scope, enrichment cap disclaimer, link to methodology (metrics.md or embedded copy)
    status: completed
  - id: G1-build-deploy
    content: Production build pipeline; deploy to GitHub Pages or Vercel/Netlify; verify public URL in incognito
    status: completed
  - id: G2-perf-qa
    content: Cold load <10s (throttled network test once); fix blocking assets if needed
    status: completed
  - id: G3-data-spotcheck
    content: Manually compare 2–3 PRs/issues from UI numbers to github.com PostHog/posthog
    status: completed
  - id: H1-approach-300
    content: Write ≤300 character approach (file or README section); char-count verify
    status: completed
  - id: H2-timer-and-agent-export
    content: Record elapsed timer per assignment; document how to export Cursor agent sessions for submission
    status: completed
isProject: false
---

# PostHog engineer impact: implementation plan

## Goals (from [project.md](project.md))

- Answer **who the top 5 most impactful engineers are and why**, for a busy eng leader.
- **≥90 days** of repo data; **single laptop screen**; **interactive**; **hosted** and load **<10s**.
- **Avoid red flags**: accessible link, complete/correct data for the chosen window, no opaque “score: 207” without breakdown, working UI.

Your [metrics.md](metrics.md) five-pillar model (weights, raw fields, scoring) is a strong foundation and aligns with [.cursor/impact-model.mdc](.cursor/impact-model.mdc) (multi-dimensional, explainable). Implementation should **surface raw counts + sub-scores + formula hints** in the UI so findings are **validatable**.

---

## Explicit assumptions (do not rely on unstated defaults)

Everything below must be **decided and written down** in config or snapshot metadata. If unknown, choose a conservative rule and **document it in the UI**.


| Topic                | What to pin down                                                 | Where it lives          |
| -------------------- | ---------------------------------------------------------------- | ----------------------- |
| Time                 | UTC vs local; inclusive/exclusive bounds for `since`             | `A2`, snapshot metadata |
| Cohort               | “Impact” = repo-only; which org/repo                             | `A2`                    |
| Identity             | Canonical key = `user.login`; bots excluded by configurable list | `C1`, `A2`              |
| Issues API semantics | Whether window is by `created`, `updated`, or `closed`           | `B3`, README/footer     |
| Issue closer         | REST `closed_by` vs timeline `closed` event                      | `C3`                    |
| PR enrichment        | All merged PRs vs cap N; random vs chronological if capped       | `A2`, `B4`–`B5`, footer |
| File list truncation | GitHub may paginate or omit patches; important for path metrics  | `B5`, footer            |
| Co-authors / squash  | Whether secondary authors get credit (v1 often: author only)     | README limitations      |
| API choice           | REST vs GraphQL for this project                                 | `B1`–`B5` docs          |


---

## Modular code layout (suggested)

Keep **I/O at the edges**; **pure logic in the middle**. Suggested separation (exact folder names are flexible; dependency direction is not):

```text
src/
  config/           # A2 — reads env + exports frozen config object
  github/           # B1 — client only
  fetch/            # B2–B5 — orchestration, uses github + config
  snapshot/         # B6–B7 — schema types, writer, validator
  normalize/        # C1–C4 — snapshot → per-login rollups
  scoring/
    keywords.ts     # C2/D — single keyword list for PRs/issues
    thresholds.ts   # D2 — bucket boundaries from metrics.md
    raw_metrics.ts  # D1
    pillars.ts      # D2
    explain.ts      # D3
  leaderboard/      # E1–E2 — rank + JSON emit
scripts/
  fetch_snapshot.*  # entry: fetch → snapshot.json
  build_leaderboard.* # entry: snapshot.json → leaderboard.json
web/                # F* — UI only; consumes leaderboard.json
```

Rules:

- **No** GitHub calls inside `scoring/`*.
- **No** scoring formulas inside `fetch/`*.
- **Shared keywords** live in one module so quality/criticality/rework stay consistent.
- **JSON schema or types** for snapshot and leaderboard to avoid “assumed shape” drift between pipeline and UI.

---

## Architecture

```mermaid
flowchart LR
  subgraph fetch [Fetch]
    GH[GitHub REST or GraphQL]
    Cache[Cached JSON snapshot]
  end
  subgraph build [Build]
    Norm[Normalize actors and time window]
    Metrics[Pillar metrics and scores]
    Rank[Rank top 5 with explainability payload]
  end
  subgraph ui [UI]
    SPA[Single-page dashboard]
  end
  GH --> Cache
  Cache --> Norm --> Metrics --> Rank
  Rank --> SPA
```



**Recommended default stack** (fast to ship, easy to host):

1. **Data**: GitHub **REST** (simpler mental model for 1.5h) or **GraphQL** (fewer round-trips if you’re comfortable). Use a **personal access token** in env for higher rate limits.
2. **Snapshot**: Script writes `data/snapshot.json` with explicit `fetched_at` and `since` — reproducibility and instant dashboard loads (**<10s**).
3. **Compute**: Separate script reads snapshot, outputs `data/leaderboard.json` with per-user pillars, breakdowns, and raw metrics.
4. **UI**: Static SPA that loads precomputed JSON only — **no** client-side GitHub API calls.

**Hosting**: GitHub Pages or Vercel/Netlify. Document the **public URL** in README.

---

## Step-by-step narrative (maps to todo categories)

### Step 1 — Category A: Configuration

- Compute `since` from `window_days` in **UTC**; store on every artifact.
- Bot list and repo coordinates live in **config only**, not scattered literals.

**Validation**: Running with missing `GITHUB_TOKEN` (or chosen env name) exits with a clear error listing required vars.

### Step 2 — Categories B + C: Data collection and normalization

- Implement fetch steps **B2–B5** as separate functions callable independently for debugging.
- **C3** is explicitly researched: document which GitHub response fields exist for your chosen endpoints; if closer is ambiguous, state “closer unknown” in metadata and adjust ownership metrics accordingly (do not silently guess).

**Validation**: B7 summary logs; compare totals to GitHub UI for the same date filter.

### Step 3 — Categories D + E: Scoring and leaderboard

- **D1–D2** mirror [metrics.md](metrics.md); thresholds live in `thresholds.ts` (or equivalent), not duplicated in UI strings.
- **E2** includes `schema_version` so the UI can detect mismatches after refactors.

### Step 4 — Categories F + G: Dashboard and ship

- UI components consume **only** `leaderboard.json` shape — no hidden coupling to snapshot.
- G2–G3 before declaring done.

### Step 5 — Category H: Submission

- ≤300 character approach, timer, agent export instructions per [project.md](project.md).

---

## Task index (todo IDs → category)


| Category                  | IDs   | Theme                                       |
| ------------------------- | ----- | ------------------------------------------- |
| A — Setup & config        | A1–A3 | Tooling, explicit config, artifacts         |
| B — Fetch & snapshot      | B1–B7 | GitHub I/O, snapshot, validation            |
| C — Normalize & aggregate | C1–C4 | Actors, derivations, rollups                |
| D — Scoring               | D1–D4 | Raw metrics, pillars, explainability, tests |
| E — Leaderboard           | E1–E2 | Rank, JSON contract                         |
| F — UI                    | F1–F4 | Scaffold, top 5, drill-down, trust copy     |
| G — Host & QA             | G1–G3 | Deploy, performance, spot-check             |
| H — Submission            | H1–H2 | Approach text, timer, export                |


---

## Metrics system improvements (senior eng lens)

These go beyond the assignment minimum but strengthen **fairness, robustness, and trust**—worth documenting in methodology even if you only implement 1–2 in v1.

### 1. Gaming resistance and keyword fragility

- **Problem**: Keyword-based `critical_`*, `hotfix_`*, `rework_*` is **gameable** and **noisy**.
- **Improvements**: Prefer **GitHub labels** when present; keywords as **fallback**. For rework, consider revert links and labels—not only “fix within 7 days.”

### 2. Normalize for activity level and role

- **Improvements**: Percentile ranks within cohort; minimum activity threshold for “top 5” eligibility; document part-time bias.

### 3. Confidence / sample size

- **Improvements**: Confidence badge from event counts; shrink or disclaim low-N users.

### 4. Lead time and review friction

- **Improvements**: Time to first review; normalize iterations by PR size.

### 5. Ownership via issues

- **Improvements**: Weight PRs that `Closes #n`; use timeline for closer when REST is insufficient.

### 6. Leverage depth

- **Improvements**: Weight substantive comments vs bare approvals.

### 7. Business criticality

- **Improvements**: CODEOWNERS / labels vs path substring heuristics.

### 8. Ethics

- **Improvements**: Frame as exploratory; list non-GitHub work not measured.

---

## Risk checklist (before you ship)

- 90-day window applied consistently; timezone documented (UTC).
- Dashboard loads **<10s** on cold load (test throttled network once).
- Top 5 each have **auditable** numbers (expandable breakdown).
- Hosted URL works in incognito; token **not** in client bundle.
- Bots filtered or explicitly called out.
- No silent assumptions — table above satisfied or documented in UI.

