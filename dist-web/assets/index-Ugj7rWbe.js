(function(){const s=document.createElement("link").relList;if(s&&s.supports&&s.supports("modulepreload"))return;for(const r of document.querySelectorAll('link[rel="modulepreload"]'))o(r);new MutationObserver(r=>{for(const i of r)if(i.type==="childList")for(const a of i.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&o(a)}).observe(document,{childList:!0,subtree:!0});function t(r){const i={};return r.integrity&&(i.integrity=r.integrity),r.referrerPolicy&&(i.referrerPolicy=r.referrerPolicy),r.crossOrigin==="use-credentials"?i.credentials="include":r.crossOrigin==="anonymous"?i.credentials="omit":i.credentials="same-origin",i}function o(r){if(r.ep)return;r.ep=!0;const i=t(r);fetch(r.href,i)}})();function n(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function u(e,s=96){return`https://github.com/${encodeURIComponent(e)}.png?size=${s}`}function m(e){return`https://github.com/${encodeURIComponent(e)}`}function l(e){return[e.shipping,e.ownership,e.quality,e.leverage,e.businessCriticality]}function g(e){const t=l(e.pillars).reduce((o,r)=>o.score>=r.score?o:r);return`Strongest pillar: ${t.displayName} (${t.score.toFixed(0)})`}function h(e){return!e||Object.keys(e).length===0?"":Object.entries(e).map(([s,t])=>`${s}: ${t}`).join(`
`)}function f(e){const s=e.parts.map(t=>{const o=t.weightWithinPillar>0?`weight in pillar ${(t.weightWithinPillar*100).toFixed(0)}%`:"informational (e.g. penalty line)",r=h(t.raw);return`<div class="part-block">
        <div class="part-name">${n(t.name)} — score ${t.score.toFixed(1)}</div>
        <div class="part-meta">${n(o)}</div>
        <p class="part-rationale">${n(t.rationale)}</p>
        ${r?`<pre class="raw-kv">${n(r)}</pre>`:""}
      </div>`}).join("");return`<details class="pillar-acc">
    <summary>
      <span>${n(e.displayName)}</span>
      <span class="pillar-score">${e.score.toFixed(1)}</span>
    </summary>
    <div class="pillar-body">
      <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100,e.score)}%"></div></div>
      ${s}
    </div>
  </details>`}function v(e){const s=n(e.login),t=n(g(e)),o=l(e.pillars).map(f).join(""),r=n(JSON.stringify(e.rawMetrics,null,2));return`<details class="card" data-login="${s}">
      <summary class="card-main">
        <span class="rank">${e.rank}</span>
        <img class="avatar" src="${u(e.login)}" alt="${s}" width="48" height="48" loading="lazy" />
        <div class="identity">
          <div class="login"><a href="${m(e.login)}" target="_blank" rel="noopener noreferrer">${s}</a></div>
          <div class="summary">${t}</div>
        </div>
        <div class="score-block">
          <div class="label">Impact</div>
          <div class="value">${e.impactScore.toFixed(1)}</div>
        </div>
      </summary>
      <div class="drill">
        <p style="margin:0 0 0.5rem;color:var(--muted);font-size:0.82rem;">Pillar scores (0–100) and how each sub-score was derived.</p>
        ${o}
        <details class="pillar-acc" style="margin-top:0.75rem">
          <summary><span>All raw metrics (JSON)</span></summary>
          <div class="pillar-body">
            <pre class="raw-kv">${r}</pre>
          </div>
        </details>
      </div>
  </details>`}function b(e){return e.ranksSixToTen.length?`<section class="runners" aria-label="Ranks six through ten">
    <h2>Also in the window (ranks 6–10)</h2>
    <ol start="6">${e.ranksSixToTen.map(t=>`<li><span class="imp">#${t.rank} ${n(t.login)}</span> — ${t.impactScore.toFixed(1)}</li>`).join("")}</ol>
  </section>`:""}function $(){return`<details class="methodology">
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
  </details>`}function y(e){const s=n(e.since),t=n(e.until),o=n(e.snapshotFetchedAt),r=n(e.rollupGeneratedAt),i=n(e.generatedAt),a=n(e.repoFullName),c=n(e.tieBreakDescription),d=n(e.cohortNote),p=String(e.totalContributorsRanked);return`<footer class="trust">
    <p><strong>Data window (UTC):</strong> ${s} → ${t}</p>
    <p><strong>Repo:</strong> ${a} · <strong>Contributors ranked:</strong> ${p}</p>
    <p><strong>Snapshot fetched:</strong> ${o} · <strong>Rollup generated:</strong> ${r} · <strong>Leaderboard built:</strong> ${i}</p>
    <p><strong>Ranking:</strong> ${c}</p>
    <p><strong>Cohort:</strong> ${d}</p>
    <p>Leverage and quality use review data only for PRs that were fully enriched during fetch; see README / snapshot settings.</p>
  </footer>`}function w(e){const s=n(e.repoFullName),t=e.topContributors.map(v).join("");return`
    <header class="page-head">
      <h1>Most impactful engineers</h1>
      <p class="sub">${s} · top 5 by multi-pillar model (expand a row for audit trail)</p>
    </header>
    <section class="ol-grid" aria-label="Top five contributors">
      ${t}
    </section>
    ${b(e)}
    ${$()}
    ${y(e)}
  `}async function k(){var s;const e=document.querySelector("#app");if(e)try{const t=await fetch("./leaderboard.json",{cache:"no-store"});if(!t.ok)throw new Error(`HTTP ${t.status} loading leaderboard.json`);const o=await t.json();if(!((s=o.topContributors)!=null&&s.length)){e.innerHTML='<p class="error">Leaderboard has no top contributors. Run the pipeline and sync data.</p>';return}e.innerHTML=w(o)}catch(t){const o=t instanceof Error?t.message:String(t);e.innerHTML=`<div class="error">
      <p><strong>Could not load leaderboard.</strong></p>
      <p>${n(o)}</p>
      <p style="margin-top:0.75rem;color:var(--muted)">Run <code>npm run build:leaderboard</code> then <code>npm run web:sync</code>, or place <code>leaderboard.json</code> in <code>web/public/</code>.</p>
    </div>`}}k();
//# sourceMappingURL=index-Ugj7rWbe.js.map
