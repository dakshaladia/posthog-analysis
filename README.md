# PostHog engineer impact analysis

Explainable ranking of contributors on [PostHog/posthog](https://github.com/PostHog/posthog) from GitHub activity. Full assignment brief: [project.md](project.md).

## 1. Approach

Impact is modeled as **five interpretable pillars** (shipping, ownership, quality, leverage, business criticality), each scored 0–100 from repo-local signals—not raw LOC or commit counts alone. The pipeline:

1. **Snapshot** — Pull merged PRs in a configurable UTC window (default **90 days**) via GitHub GraphQL search, optionally **enrich** the newest N PRs with reviews, review comments, and file paths (rate-limit tradeoff). Pull issues via REST (`since` = `updated_at` filter).
2. **Rollup** — Aggregate events per human login; exclude known bots; derive per-PR flags (rework, hotfix, important paths, etc.).
3. **Score** — Compute raw metrics, pillar sub-scores with documented formulas, then a **weighted impact score** (see [metrics.md](metrics.md)).
4. **Leaderboard** — Deterministic rank with explicit tie-breaks; export JSON for a **single-page** Vite dashboard with drill-down (pillars → parts → rationale → raw numbers).

The UI and JSON are auditable: every score ties back to inputs and thresholds.

## 2. Metrics overview

| Pillar | Weight | What it approximates |
|--------|--------|------------------------|
| Shipping | 25% | Throughput, lead time, PR size, merge completion (see caveats in [metrics.md](metrics.md)) |
| Ownership | 20% | Issue closure, create→close loop, long-running PRs |
| Quality | 20% | Rework / hotfix / revert signals + review friction (CHANGES_REQUESTED) |
| Leverage | 20% | Reviews, response time, cross-author reviews |
| Business criticality | 15% | Keyword “critical” work + PRs touching heuristic “important” paths |

**Time scope:** All rolled-up counts and medians are over the **same analysis window** recorded in snapshot metadata (`since` / `until`, UTC). **Normalization:** pillar scores are 0–100; the overall score is their weighted sum (also 0–100).

Details, formulas, biases, and data-source limits: **[metrics.md](metrics.md)**.

## 3. Tech stack

**Runtime & language:** Node.js 20+, TypeScript. **CLI:** `tsx`, `dotenv`. **Data:** GitHub REST + GraphQL (`fetch`). **UI:** Vite 6, static SPA loading `leaderboard.json`. **Deploy:** static output (`dist-web/`) — GitHub Actions, Vercel, or Netlify configs included.

Rationale for choices (APIs, static site, heuristics): **[technical.md](technical.md)**.

## 4. Run locally

**Prerequisites:** Node.js 20 or newer, a GitHub personal access token with read access to public repos (`public_repo` or fine-grained equivalent).

1. **Clone** this repository and open a shell at the repo root.

2. **Environment**

   ```bash
   cp .env.example .env
   ```

   Set `GITHUB_TOKEN`. Optional: `GITHUB_OWNER`, `GITHUB_REPO`, `WINDOW_DAYS` (≥90 for the assignment default), `ENRICHMENT_MAX_PRS` to cap expensive GraphQL enrichment on large repos. Do not commit `.env`.

3. **Install**

   ```bash
   npm install
   ```

4. **Check config** (token redacted in output)

   ```bash
   npm run config:print
   ```

5. **Data pipeline** (order matters)

   ```bash
   npm run fetch:snapshot   # → data/snapshot.json
   npm run build:rollup     # → data/rollup.json
   npm run build:leaderboard # → data/leaderboard.json
   ```

   Optional: `npm run verify:golden` (scoring regression checks).

6. **Dashboard**

   ```bash
   npm run web:dev
   ```

   Opens the Vite dev server; `web:sync` copies `data/leaderboard.json` into `web/public/` first. Production bundle: `npm run web:build` or `npm run build:deploy-web` (includes a soft perf check).

7. **Troubleshooting**

   - **Rate limits:** GitHub REST and GraphQL quotas are separate; the client waits and retries. Reduce load with `ENRICHMENT_MAX_PRS`, adjust `GITHUB_GRAPHQL_PAUSE_MS` / cooldown env vars (see `.env.example`).
   - **Data QA:** `npm run spotcheck:data -- pr <n> …` or `issue <n>` against `data/snapshot.json`.

---

### Reference: npm scripts

| Command | Purpose |
|---------|---------|
| `npm run typecheck` | TypeScript check |
| `npm run fetch:snapshot` | Fetch GitHub → `data/snapshot.json` |
| `npm run build:rollup` | Snapshot → `data/rollup.json` |
| `npm run build:leaderboard` | Rollup → `data/leaderboard.json` |
| `npm run web:sync` | Copy leaderboard into `web/public/` |
| `npm run web:dev` / `web:build` / `web:preview` | Dashboard dev, build, preview |
| `npm run submission:validate` / `submission:export` | Assignment artifacts ([project.md](project.md)) |

### Repository layout (high level)

- `src/config/` — env loading  
- `src/github/` — authenticated client, rate limits  
- `src/fetch/` — window, merged PR search + enrichment, issues  
- `src/snapshot/` — types, validate, write  
- `src/normalize/` — bot filter, rollup, PR/issue derivations  
- `src/scoring/` — raw metrics, pillars, weights from `metrics.md`  
- `src/leaderboard/` — rank, payload, validate, write  
- `web/` — Vite SPA  
- `scripts/` — CLI entrypoints  
