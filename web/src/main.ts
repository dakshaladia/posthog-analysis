/**
 * Static leaderboard UI: loads `./leaderboard.json`, renders top 5 + runners-up with
 * nested disclosure for pillar breakdown (mirrors scoring rationales from the pipeline).
 */
import type { LeaderboardPayload, PillarResult, RankedContributor } from "./types.js";
import "./styles.css";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function githubAvatar(login: string, size = 96): string {
  return `https://github.com/${encodeURIComponent(login)}.png?size=${size}`;
}

function githubProfile(login: string): string {
  return `https://github.com/${encodeURIComponent(login)}`;
}

function pillarList(pillars: RankedContributor["pillars"]): PillarResult[] {
  return [
    pillars.shipping,
    pillars.ownership,
    pillars.quality,
    pillars.leverage,
    pillars.businessCriticality,
  ];
}

function oneLineSummary(c: RankedContributor): string {
  const list = pillarList(c.pillars);
  const best = list.reduce((a, b) => (a.score >= b.score ? a : b));
  return `Strongest pillar: ${best.displayName} (${best.score.toFixed(0)})`;
}

function formatRaw(raw: Record<string, number | string | boolean | null> | undefined): string {
  if (!raw || Object.keys(raw).length === 0) return "";
  return Object.entries(raw)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
}

function renderPillar(p: PillarResult): string {
  const partsHtml = p.parts
    .map((part) => {
      const w =
        part.weightWithinPillar > 0
          ? `weight in pillar ${(part.weightWithinPillar * 100).toFixed(0)}%`
          : "informational (e.g. penalty line)";
      const rawStr = formatRaw(part.raw);
      return `<div class="part-block">
        <div class="part-name">${escapeHtml(part.name)} — score ${part.score.toFixed(1)}</div>
        <div class="part-meta">${escapeHtml(w)}</div>
        <p class="part-rationale">${escapeHtml(part.rationale)}</p>
        ${rawStr ? `<pre class="raw-kv">${escapeHtml(rawStr)}</pre>` : ""}
      </div>`;
    })
    .join("");

  return `<details class="pillar-acc">
    <summary>
      <span>${escapeHtml(p.displayName)}</span>
      <span class="pillar-score">${p.score.toFixed(1)}</span>
    </summary>
    <div class="pillar-body">
      <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, p.score)}%"></div></div>
      ${partsHtml}
    </div>
  </details>`;
}

function renderCard(c: RankedContributor): string {
  const loginEsc = escapeHtml(c.login);
  const summary = escapeHtml(oneLineSummary(c));
  const pillarsHtml = pillarList(c.pillars).map(renderPillar).join("");

  const rawMetricsHtml = escapeHtml(
    JSON.stringify(c.rawMetrics, null, 2),
  );

  return `<details class="card" data-login="${loginEsc}">
      <summary class="card-main">
        <span class="rank">${c.rank}</span>
        <img class="avatar" src="${githubAvatar(c.login)}" alt="${loginEsc}" width="48" height="48" loading="lazy" />
        <div class="identity">
          <div class="login"><a href="${githubProfile(c.login)}" target="_blank" rel="noopener noreferrer">${loginEsc}</a></div>
          <div class="summary">${summary}</div>
        </div>
        <div class="score-block">
          <div class="label">Impact</div>
          <div class="value">${c.impactScore.toFixed(1)}</div>
        </div>
      </summary>
      <div class="drill">
        <p style="margin:0 0 0.5rem;color:var(--muted);font-size:0.82rem;">Pillar scores (0–100) and how each sub-score was derived.</p>
        ${pillarsHtml}
        <details class="pillar-acc" style="margin-top:0.75rem">
          <summary><span>All raw metrics (JSON)</span></summary>
          <div class="pillar-body">
            <pre class="raw-kv">${rawMetricsHtml}</pre>
          </div>
        </details>
      </div>
  </details>`;
}

function renderRunners(payload: LeaderboardPayload): string {
  if (!payload.ranksSixToTen.length) return "";
  const items = payload.ranksSixToTen
    .map(
      (r) =>
        `<li><span class="imp">#${r.rank} ${escapeHtml(r.login)}</span> — ${r.impactScore.toFixed(1)}</li>`,
    )
    .join("");
  return `<section class="runners" aria-label="Ranks six through ten">
    <h2>Also in the window (ranks 6–10)</h2>
    <ol start="6">${items}</ol>
  </section>`;
}

function renderMethodology(): string {
  return `<details class="methodology">
    <summary>Methodology &amp; pillar weights</summary>
    <div class="inner">
      <p>Impact is a weighted blend of five pillars from <code>metrics.md</code> (repo). This page shows sub-scores and rationales so you can audit the result—not a black box.</p>
      <table>
        <thead><tr><th>Pillar</th><th>Weight</th><th>Focus</th></tr></thead>
        <tbody>
          <tr><td>Shipping</td><td>25%</td><td>Delivery speed &amp; consistency</td></tr>
          <tr><td>Ownership</td><td>20%</td><td>Issues + long-running PRs</td></tr>
          <tr><td>Quality</td><td>20%</td><td>Rework/hotfix/revert + review friction</td></tr>
          <tr><td>Leverage</td><td>20%</td><td>Reviews &amp; cross-team help</td></tr>
          <tr><td>Business criticality</td><td>15%</td><td>Critical keywords + important paths</td></tr>
        </tbody>
      </table>
      <p style="margin-top:0.75rem">Tie-break order for ranking: impact ↓, merged PRs ↓, reviews provided ↓, login A→Z.</p>
    </div>
  </details>`;
}

function renderFooter(payload: LeaderboardPayload): string {
  const since = escapeHtml(payload.since);
  const until = escapeHtml(payload.until);
  const snap = escapeHtml(payload.snapshotFetchedAt);
  const roll = escapeHtml(payload.rollupGeneratedAt);
  const gen = escapeHtml(payload.generatedAt);
  const repo = escapeHtml(payload.repoFullName);
  const tie = escapeHtml(payload.tieBreakDescription);
  const cohort = escapeHtml(payload.cohortNote);
  const total = String(payload.totalContributorsRanked);

  return `<footer class="trust">
    <p><strong>Data window (UTC):</strong> ${since} → ${until}</p>
    <p><strong>Repo:</strong> ${repo} · <strong>Contributors ranked:</strong> ${total}</p>
    <p><strong>Snapshot fetched:</strong> ${snap} · <strong>Rollup generated:</strong> ${roll} · <strong>Leaderboard built:</strong> ${gen}</p>
    <p><strong>Ranking:</strong> ${tie}</p>
    <p><strong>Cohort:</strong> ${cohort}</p>
    <p>Leverage and quality use review data only for PRs that were fully enriched during fetch; see README, metrics.md, technical.md, and snapshot <code>metadata</code>.</p>
  </footer>`;
}

function renderApp(payload: LeaderboardPayload): string {
  const repo = escapeHtml(payload.repoFullName);
  const cards = payload.topContributors.map(renderCard).join("");

  return `
    <header class="page-head">
      <h1>Most impactful engineers</h1>
      <p class="sub">${repo} · top 5 by multi-pillar model (expand a row for audit trail)</p>
    </header>
    <section class="ol-grid" aria-label="Top five contributors">
      ${cards}
    </section>
    ${renderRunners(payload)}
    ${renderMethodology()}
    ${renderFooter(payload)}
  `;
}

async function main(): Promise<void> {
  const app = document.querySelector<HTMLDivElement>("#app");
  if (!app) return;

  try {
    const res = await fetch("./leaderboard.json", { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} loading leaderboard.json`);
    }
    const payload = (await res.json()) as LeaderboardPayload;

    if (!payload.topContributors?.length) {
      app.innerHTML =
        '<p class="error">Leaderboard has no top contributors. Run the pipeline and sync data.</p>';
      return;
    }

    app.innerHTML = renderApp(payload);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    app.innerHTML = `<div class="error">
      <p><strong>Could not load leaderboard.</strong></p>
      <p>${escapeHtml(msg)}</p>
      <p style="margin-top:0.75rem;color:var(--muted)">Run <code>npm run build:leaderboard</code> then <code>npm run web:sync</code>, or place <code>leaderboard.json</code> in <code>web/public/</code>.</p>
    </div>`;
  }
}

main();
