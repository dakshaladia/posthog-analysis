# Technical stack and tradeoffs

This project is a **small TypeScript monolith**: Node CLIs produce versioned JSON artifacts; a **Vite** SPA reads one JSON file for a leader-facing dashboard. There is **no server-side rendering** and **no database** — simplicity and deployability over full-stack complexity.

---

## Stack

| Layer | Choice | Role |
|--------|--------|------|
| Runtime | **Node.js ≥ 20** | Scripts and GitHub I/O |
| Language | **TypeScript 5** | Types for snapshot/rollup/leaderboard contracts |
| Execution | **tsx** | Run `.ts` without a separate build step for CLIs |
| Config | **dotenv** | Load `.env` for local runs (token never shipped to static UI) |
| HTTP client | **fetch** (built-in) | REST and GraphQL via `src/github/client.ts` |
| UI | **Vite 6** + vanilla TS | Single page, no React/Vue — fast build, tiny surface |
| Hosting | **Static files** (`dist-web/`) | GitHub Pages / Vercel / Netlify — see repo configs |

**Dependencies** are intentionally minimal (see `package.json`): no ORM, no charting library (scores rendered as HTML/CSS).

---

## Architecture tradeoffs

### GitHub GraphQL + REST instead of REST-only

- **GraphQL** powers merged-PR search in the date window and batched `nodes(ids:)` enrichment (reviews, comments, files with pagination).
- **REST** loads issues because the assignment needs issue participation signals without writing a second GraphQL schema slice for every edge case.
- **Tradeoff:** Two auth/rate-limit pools to reason about; the client implements **shared backoff** and optional post-response throttling to reduce secondary limits. **Benefit:** Fewer round-trips for large PR lists and controlled batch enrichment.

### Optional enrichment cap (`ENRICHMENT_MAX_PRS`)

- Full file + review data is expensive in points and time for huge repos.
- **Tradeoff:** Capping enrichment **biases** leverage and quality toward recently merged work (see [metrics.md](metrics.md)). **Benefit:** Predictable runtimes and fewer rate-limit failures within a short assignment window.

### Static dashboard + checked-in / synced JSON

- The UI fetches `./leaderboard.json` at runtime (after `web:sync`).
- **Tradeoff:** No live GitHub data in the browser; leaders see a **point-in-time** cohort. **Benefit:** No secrets in frontend, trivial hosting, easy audit/replay of exact numbers, meets “under ~10s load” by keeping payloads small.

### Heuristic classification vs GitHub labels

- Critical/hotfix/rework/important-path signals use **keywords and path substrings** (`src/normalize/keywords.ts`, `derive-pr.ts`).
- **Tradeoff:** Interpretable and repo-agnostic but **imprecise** compared to P0/P1 labels or service catalogs. **Benefit:** Works on public data without org-specific label conventions.

### Issues `since=` semantics

- REST issues use `updated_at >= since`, not “created in window.”
- **Tradeoff:** Metrics can include **stale issues touched recently**, inflating activity for triage. **Benefit:** Matches GitHub API behavior without N+1 per-issue fetches.

### No persistence layer / no incremental fetch

- Each `fetch:snapshot` is a full run for the configured window (not a delta store).
- **Tradeoff:** Re-fetching repeats work; cannot resume mid-run from disk yet. **Benefit:** Simpler correctness — one JSON is the source of truth for that run.

### TypeScript everywhere, no shared package split

- `src/` is imported directly from `scripts/` with Node resolution.
- **Tradeoff:** Less isolation than a workspace package. **Benefit:** Faster iteration for a small codebase; `npm run typecheck` still validates the whole graph.

---

## Security and operational notes

- **`GITHUB_TOKEN`** is required only for CLI scripts; the production **static site must not** embed tokens.
- Prefer **fine-grained** or **classic PAT** with least privilege for public repo read.
- If a token is ever committed, **revoke** it in GitHub settings.

---

## Related docs

- [README.md](README.md) — how to run locally  
- [metrics.md](metrics.md) — scoring definitions, window, biases  
