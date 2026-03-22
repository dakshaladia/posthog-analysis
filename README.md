# PostHog engineer impact analysis

Analyze [PostHog/posthog](https://github.com/PostHog/posthog) GitHub activity (≥90 days) and surface an explainable view of high-impact contributors. See [project.md](project.md) for the assignment brief and [metrics.md](metrics.md) for the impact model.

## Setup

1. **Node.js** 20 or newer.
2. Copy environment template and add your token:

   ```bash
   cp .env.example .env
   ```

   Set `GITHUB_TOKEN` to a [personal access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) with `public_repo` (read access is enough for public repos). Do not commit `.env`.

3. Install dependencies:

   ```bash
   npm install
   ```

4. Verify configuration (token is redacted in output):

   ```bash
   npm run config:print
   ```

## Scripts

| Command | Description |
|--------|-------------|
| `npm run typecheck` | TypeScript check |
| `npm run config:print` | Load `.env` and print resolved config + artifact paths |
| `npm run fetch:snapshot` | Call GitHub REST API and write `data/snapshot.json` (see metadata for query semantics). Large repos: set `ENRICHMENT_MAX_PRS` (e.g. `50`) for faster iteration. |
| `npm run build:rollup` | Read `data/snapshot.json` and write `data/rollup.json` (per-login aggregates for scoring). Requires a prior snapshot. |
| `npm run verify:golden` | Run D4 golden checks on synthetic contributor buckets (scoring regression guard). |
| `npm run build:leaderboard` | Read `data/rollup.json`, rank contributors (E1 tie-breaks), write `data/leaderboard.json` (top 5 + ranks 6–10). |
| `npm run spotcheck:data` | **G3:** Print PR/issue fields from `data/snapshot.json` for manual comparison with GitHub (`pr` / `issue` subcommands; see Category G). |

Typical pipeline: `fetch:snapshot` → `build:rollup` → `build:leaderboard`.

### Dashboard (Category F)

| Command | Description |
|--------|-------------|
| `npm run web:sync` | Copy `data/leaderboard.json` → `web/public/leaderboard.json` (needed for dev/build). |
| `npm run web:dev` | Sync + Vite dev server (single-page UI, loads `./leaderboard.json`). |
| `npm run web:build` | Sync + production bundle to `dist-web/` (relative `base` for static hosts). |
| `npm run web:preview` | Preview the production build locally. |

Deploy **`dist-web/`** to GitHub Pages, Netlify, or Vercel (static root). No secrets in the client bundle.

### Category G — Host & QA

**G1 — Production build & deploy**

- **Local production bundle:** `npm run build:deploy-web` (runs `web:sync`, Vite build, and `perf:check`).
- **GitHub Pages:** Workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) builds on push to `main`. In the repo → **Settings → Pages**, set source to **GitHub Actions**. The workflow sets `VITE_BASE` to `/` for `<user>.github.io` repos and `/<repo>/` for project sites—adjust if your Pages URL differs.
- **Vercel:** Root [`vercel.json`](vercel.json) uses `build:deploy-web` and `dist-web`.
- **Netlify:** [`netlify.toml`](netlify.toml) publishes `dist-web` after the same build command.
- **Verify:** After the first successful deploy, open the public URL in a **private/incognito** window (no cached auth) and confirm the dashboard loads from `leaderboard.json` only.

**G2 — Cold load (under ~10s)**

- Automated **soft** checks: `npm run perf:check` (after build) warns if JS/CSS payload or `leaderboard.json` is unusually large.
- **Throttled network (do once):** Chrome DevTools → **Network** → throttling **Slow 3G**, enable **Disable cache**, hard-reload the deployed URL. Target **interactive in under about 10 seconds**; if not, shrink data (`ENRICHMENT_MAX_PRS`, shorter window) or split assets.

**G3 — Data spot-check vs GitHub**

- With a fresh `data/snapshot.json`, compare 2–3 PRs and/or issues against the live repo:

  ```bash
  npm run spotcheck:data -- pr 51301 51200
  npm run spotcheck:data -- issue 28440
  ```

  Legacy: `npm run spotcheck:data -- 51301` still treats arguments as PR numbers.

### `403` / “API rate limit exceeded”

GitHub limits **REST** (requests/hour) and **GraphQL** (points/hour) separately; bursty traffic can also hit **secondary / abuse** limits. The client **waits until reset** and retries when it sees rate-limit responses.

**Mitigations:**

1. **`ENRICHMENT_MAX_PRS`** — Cap how many PRs get reviews/files (biggest lever for huge repos).
2. **`GITHUB_GRAPHQL_PAUSE_MS`** — Pause after each successful GraphQL response (default **200** ms). Set to **`0`** to disable.
3. **`GITHUB_GRAPHQL_COOLDOWN_THRESHOLD`** / **`GITHUB_GRAPHQL_COOLDOWN_MS`** — When GraphQL `rateLimit.remaining` drops below the threshold (default **100**), sleep an extra **2500** ms. Set threshold to **`0`** to disable.
4. **Resume** — If a run stops mid-way, re-run after the window in the error message; the fetch is not yet resumable from disk, so prefer smaller `ENRICHMENT_MAX_PRS` first.

**Security:** Never commit a real `GITHUB_TOKEN`. If a token was ever pasted into a tracked file, **revoke it** in GitHub settings and create a new one.

## Layout (in progress)

- `src/config/` — environment-driven GitHub and window settings (`loadGitHubConfig`).
- `src/constants/artifacts.ts` — snapshot / leaderboard paths and schema version integers.
- `src/github/` — REST client (`GitHubClient`: User-Agent, API version, rate-limit capture, 429/403 retry).
- `src/fetch/` — window calculation, **GraphQL** merged-PR search + batched `nodes(ids:)` enrichment, REST issues list, `assembleSnapshot`.
- `src/github/client.ts` — REST `getJson` and **GraphQL** `postGraphql` (shared auth, rate-limit handling).
- `src/snapshot/` — snapshot types, `writeSnapshot`, `validateSnapshot`.
- `src/normalize/` — **Category C**: actors/bots (`actor.ts`), keywords (`keywords.ts`), PR derivations + rework (`derive-pr.ts`), issue closer policy (`issue-closer.ts`), `buildContributorRollup` (`rollup.ts`).
- `src/scoring/` — **Category D**: `thresholds.ts` (metrics.md), `raw.ts` (D1), `pillars.ts` (D2/D3 explainability), `aggregate.ts`, golden fixtures + `verify:golden`.
- `src/leaderboard/` — **Category E**: `rank.ts` (tie-breaks), `build.ts`, `validate-leaderboard.ts`, `write-leaderboard.ts`.
- `scripts/build-leaderboard.ts` — CLI for `build:leaderboard`.
- `web/` — Vite SPA: top 5 + ranks 6–10, expandable audit trail (pillars → parts → raw), methodology + trust footer (`metrics.md` weights, cohort note, UTC window).
- `scripts/fetch-snapshot.ts` — CLI entry for `fetch:snapshot`.
- `scripts/build-rollup.ts` — CLI entry for `build:rollup`.
- `data/` — generated `snapshot.json`, `rollup.json`, `leaderboard.json` (gitignored when present).

## Submission — Category H ([project.md](project.md))

| Artifact | Location / command |
|----------|---------------------|
| **H1** — Short approach (≤300 characters) | `submission/approach.txt` — non-comment body is counted; validate with `npm run submission:validate` |
| **H2** — Timer duration | `submission/timer.txt` — start/stop per [project.md](project.md); set `elapsed:` to the exact value you report (e.g. `1h 27m`) |
| **H2** — Cursor agent session export | `npm run submission:export` copies `*.jsonl` into `submission/agent-sessions/` and writes `MANIFEST.txt` |

**H2 — How to export Cursor agent sessions**

1. Finish your work in Cursor so transcripts exist under `~/.cursor/projects/<project-slug>/agent-transcripts/` (file names like `<uuid>.jsonl`).
2. From this repo root, run `npm run submission:export`. If nothing is found, set `CURSOR_AGENT_TRANSCRIPTS_DIR` to the folder that contains your `.jsonl` files and run again.
3. Submit the contents of `submission/agent-sessions/` (and `MANIFEST.txt`) per the assignment instructions.

Check before you submit:

```bash
npm run submission:validate
# Optional: fail CI if timer not filled
npm run submission:validate -- --strict
```
