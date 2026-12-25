// app.js — HASHFORGE ARENA screens driven by the real duel engine:
// live duel (giant bots + exact-EV advisor strip), replay proof with autopsy
// and fork, 16-bot league + playoff, version compare + code-bot developer page.
"use strict";
const BOTS = allBots();
const byName = (n) => BOTS.find((b) => b.name === n);
const params = new URLSearchParams(location.search);
const state = {
  screen: params.get("shot") || "arena",
  seed: Number(params.get("seed") || 88189),
  a: "TAKTIK-V2", b: "EXACT-ADVISOR", order: -1, playing: false,
};
function robotSvg(body, accent, eye) {
  return `<svg viewBox="0 0 330 330" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="165" cy="312" rx="118" ry="16" fill="rgba(0,0,0,.45)"/>
  <path d="M70 300 L96 196 L234 196 L260 300 L214 300 L196 238 L134 238 L116 300 Z" fill="${body}"/>
  <rect x="58" y="104" width="214" height="112" rx="26" fill="${body}"/>
  <rect x="58" y="104" width="214" height="30" rx="15" fill="${accent}"/>
  <path d="M58 150 L8 238 L44 258 L84 196 Z" fill="${body}"/>
  <path d="M272 150 L322 218 L292 244 L246 196 Z" fill="${body}"/>
  <circle cx="34" cy="252" r="24" fill="${accent}"/><circle cx="300" cy="232" r="24" fill="${accent}"/>
  <rect x="96" y="34" width="138" height="86" rx="20" fill="${body}"/>
  <rect x="150" y="6" width="10" height="34" fill="${accent}"/><circle cx="155" cy="10" r="11" fill="${eye}"/>
  <rect x="112" y="58" width="106" height="34" rx="17" fill="#0b1026"/>
  <circle cx="140" cy="75" r="11" fill="${eye}"/><circle cx="190" cy="75" r="11" fill="${eye}"/>
  <rect x="128" y="104" width="74" height="10" rx="5" fill="${accent}"/>
  <circle cx="165" cy="168" r="27" fill="#0b1026"/><circle cx="165" cy="168" r="17" fill="${eye}"/>
  <rect x="84" y="146" width="34" height="52" rx="8" fill="${accent}" opacity=".75"/>
  <rect x="212" y="146" width="34" height="52" rx="8" fill="${accent}" opacity=".75"/></svg>`;
}
function header() {
  const tabs = [["arena", "Live duel"], ["replay", "Replay proof"], ["league", "Leaderboard"],
    ["versions", "Version compare"], ["developer", "Developer: code your bot"]];
  return `<header><div class="logo">HASH<b>FORGE</b> ARENA</div><nav>` +
    tabs.map(([k, label]) => `<button data-screen="${k}" class="${state.screen === k ? "on" : ""}">${label}</button>`).join("") +
    `</nav></header>`;
}
function duel() { return runDuel(byName(state.a), byName(state.b), state.seed); }
function pinnedOrder(log) {
  if (state.order >= 0) return state.order;
  const i = log.leg1.findIndex((r) => r.bidA !== null && r.bidB !== null && Math.abs(r.bidA - r.bidB) === 1);
  return i === -1 ? 15 : i;
}
function arenaScreen() {
  const log = duel(), i = pinnedOrder(log), r = log.leg1[i];
  const table = exactBidTable({ order: { size: r.size, ceiling: r.ceiling }, cost: r.cost,
    capacityLeft: r.capA + (r.winner === 0 ? r.size : 0), rivalCapacityLeft: r.capB + (r.winner === 1 ? r.size : 0),
    ordersLeft: 30 - i, seat: 1 });
  const best = table.reduce((m, x) => (x.ev > m.ev ? x : m), table[0] || { bid: "-", ev: 0, pWin: 0 });
  const aut = autopsyRegret(r);
  const fork = forkBidCounterfactual(byName(state.a), byName(state.b), state.seed, 1, i, Math.max(r.cost + 1, (r.bidA || r.cost + 2) - 1));
  const card = (side, bot, bid, cap, score, won) => `
    <div class="bidcard ${side}">${won ? '<div class="win">WINS ORDER</div>' : ""}
      <div class="name">${bot.name}</div><div class="arch">${bot.archetype}${bot.isCodeBot ? " · code API" : ""}</div>
      <div class="bid">${bid === null ? "PASS" : "BID " + bid}</div>
      <div class="capbar"><i style="width:${cap / 24 * 100}%"></i></div>
      <div class="cap">capacity left ${cap}/24</div><div class="score">score ${score}</div></div>`;
  return header() + `
  <h1>LIVE DUEL <span class="dim">order ${i + 1}/30 · leg 1 of 2 · seats swap for leg 2</span></h1>
  <div class="banner">seed ${state.seed} · log hash <span class="hash">${log.hash}</span> · 16 bots · 240-duel league</div>
  <div class="arena"><div class="floor"></div>
    <div class="robot left">${robotSvg("#0e6e66", "#2fd4c4", "#7ef0c9")}</div>
    <div class="robot right">${robotSvg("#8a3c10", "#ff8a3a", "#ffd23a")}</div>
    ${card("left", byName(state.a), r.bidA, r.capA, r.scoreA, r.winner === 0)}
    <div class="vs">VS</div>
    ${card("right", byName(state.b), r.bidB, r.capB, r.scoreB, r.winner === 1)}
  </div>
  <div class="orderbar">ORDER: ${r.size} units · ceiling ${r.ceiling} · cost ${r.cost} · valid bid ${r.cost + 1}-${r.ceiling} · lowest valid bid wins</div>
  <div class="strip">
    <div class="panel"><h3>EXACT-EV ADVISOR (every legal bid priced)</h3>
      <p>best bid <span class="big">${best.bid}</span> EV ${best.ev.toFixed(2)} · P(win) ${(best.pWin * 100).toFixed(0)}% — EXACT-ADVISOR bot bids this table</p></div>
    <div class="panel"><h3>MARGIN AUTOPSY</h3><p>${aut.note}${aut.regret ? " · regret <span class='big'>" + aut.regret + "</span>" : ""}</p></div>
    <div class="panel"><h3>FORK THIS BID</h3><p>re-bid order ${i + 1} one lower → leg swing <span class="big">${fork.swing >= 0 ? "+" : ""}${fork.swing}</span> (cascade re-refereed)</p></div>
  </div>
  <div class="controls"><button id="play">▶ play</button><button id="prev">◀ step</button>
    <button id="next">step ▶</button><label>seed <input id="seed" size="7" value="${state.seed}"></label>
    <button id="run">run duel</button>
    <select id="botA">${BOTS.map((b) => `<option ${b.name === state.a ? "selected" : ""}>${b.name}</option>`).join("")}</select>
    <select id="botB">${BOTS.map((b) => `<option ${b.name === state.b ? "selected" : ""}>${b.name}</option>`).join("")}</select>
  </div>
  <div class="rules">ties → fixed seat priority (seat 0) · winner profit = bid − cost · duel total ${state.a} ${log.totalA} — ${log.totalB} ${state.b} · same seed re-runs to the same hash</div>`;
}
function replayScreen() {
  const log = duel(), i = pinnedOrder(log), r = log.leg1[i];
  const rerun = duel();
  const aut = autopsyRegret(r);
  const fork = forkBidCounterfactual(byName(state.a), byName(state.b), state.seed, 1, i, Math.max(r.cost + 1, (r.bidA || r.cost + 2) - 1));
  return header() + `
  <h1>REPLAY — why order ${i + 1} was won</h1>
  <div class="banner">seed ${state.seed} · hash <span class="hash">${log.hash}</span></div>
  <div class="timeline">${log.leg1.map((x, k) =>
    `<i class="${x.winner === 0 ? "a" : x.winner === 1 ? "b" : ""} ${k === i ? "pin" : ""}">${k + 1}</i>`).join("")}</div>
  <div class="why">${explainOrderWinLoss(r, state.a, state.b)}<br>
    <span style="font-size:24px;color:#cfc8ff">capacity after: ${r.capA}/24 vs ${r.capB}/24 · score ${r.scoreA} — ${r.scoreB} · autopsy: ${aut.note}</span></div>
  <div class="badge">RE-RUN = SAME HASH ✓ DETERMINISTIC<br>
    <span style="font-size:23px">run 1 ${log.hash} · run 2 ${rerun.hash} · JSON export/import re-verifies the hash</span></div>
  <div class="strip">
    <div class="panel"><h3>FORK COUNTERFACTUAL</h3><p>change this one bid → leg score ${fork.baseScore.join("-")} becomes ${fork.forkScore.join("-")}, swing <span class="big">${fork.swing >= 0 ? "+" : ""}${fork.swing}</span></p></div>
    <div class="panel"><h3>SEAT-SWAP LEG</h3><p>same 30 orders, seats swapped: leg 2 ${log.leg2[29].scoreA} — ${log.leg2[29].scoreB} · total ${log.totalA} — ${log.totalB}</p></div>
    <div class="panel"><h3>STEP THE REPLAY</h3><p><button id="prev">◀ order</button> <button id="next">order ▶</button> every order explains itself</p></div>
  </div>`;
}
function leagueScreen() {
  const { standings, duels } = roundRobinLeague(BOTS, 42000);
  const playoff = topEightPlayoff(BOTS, standings, 42000);
  const row = (s, k) => `<div class="lrow ${k < 3 ? "top" : ""}"><div class="rank">${k + 1}</div>
    <div class="nm">${s.name}<small>${s.archetype}</small></div>
    <div>${s.w}W ${s.d}D ${s.l}L</div><div>avg ${s.avg.toFixed(1)}</div><div>Elo ${s.elo}</div>
    <div class="pts">${s.pts} pts</div></div>`;
  return header() + `
  <h1>LEADERBOARD <span class="dim">all 16 bots · ${duels} duels · round-robin ×2 seeds, seats swapped</span></h1>
  <div class="league">${standings.map(row).join("")}</div>
  <div class="playoff"><b>TOP-8 PLAYOFF</b> · ` +
    playoff.rounds.map((round) => round.map((m) => `${m.a} ${m.scoreA}-${m.scoreB} ${m.b}`).join(" · ")).join(" &nbsp;→&nbsp; ") +
    `<br>🏆 champion <b>${playoff.champion}</b> — CODEBOT-88 is written through the public code API, EXACT-ADVISOR bids the exact EV table</div>`;
}
function versionsScreen() {
  const opps = [byName("SPRINT"), byName("MARGE"), byName("LEDGER")];
  const cmp = compareBotVersions(taktikBot(1), taktikBot(2), opps, [31337, 31338, 31339, 31340, 31341]);
  return header() + `
  <h1>VERSION COMPARE <span class="dim">TAKTIK v1 → v2 · same 3 opponents · same 5 seeds</span></h1>
  <div class="vsrow">${cmp.rows.map((r) => `<div class="vcard"><h2>vs ${r.opponent}</h2>
    <div class="num">${r.v1} → ${r.v2}</div><p style="font-size:21px;font-weight:700">Δ ${r.delta >= 0 ? "+" : ""}${r.delta} · ${r.flipped} orders flipped</p></div>`).join("")}</div>
  <div class="delta">TOTAL v1 ${cmp.total1} → v2 ${cmp.total2} (${cmp.delta >= 0 ? "+" : ""}${cmp.delta}) · ${cmp.flipped}/${cmp.orders} orders flipped winner</div>
  <code class="dev">Developer: write a bot as code — defineCodeBot("MY-BOT", (state) => bidOrNull)
${EXAMPLE_CODE_BOT_SOURCE}
Illegal bids (non-integer / ≤cost / >ceiling / no capacity) are rejected to pass and counted.
Export/import: duel log JSON carries seed + hash; import re-computes and verifies it.</code>`;
}
function developerScreen() {
  return header() + `
  <h1>DEVELOPER <span class="dim">code your own bot, duel it instantly</span></h1>
  <textarea id="code">defineCodeBot("MY-BOT", ${EXAMPLE_CODE_BOT_SOURCE})</textarea>
  <div class="controls"><button id="validate">validate probes</button><button id="duelcode">duel vs EXACT-ADVISOR</button>
  <button id="export">export last duel JSON</button><span id="devout"></span></div>
  <code class="dev">state = { order:{size,ceiling}, cost, capacityLeft, rivalCapacityLeft,
          scoreDiff, orderIndex, ordersLeft, seat, seed, leg }
Return an integer bid with cost &lt; bid ≤ ceiling and capacity ≥ size, or null to pass.
validateCodeBotSource() smoke-tests 3 probe states; exportDuelLogJson() /
importDuelLogJson() round-trip the full log and re-verify its hash.</code>`;
}
function render() {
  const screens = { arena: arenaScreen, replay: replayScreen, league: leagueScreen, versions: versionsScreen, developer: developerScreen };
  document.getElementById("app").innerHTML = (screens[state.screen] || arenaScreen)();
  document.querySelectorAll("[data-screen]").forEach((b) => b.onclick = () => { state.screen = b.dataset.screen; render(); });
  const step = (d) => { const log = duel(); state.order = Math.min(29, Math.max(0, pinnedOrder(log) + d)); render(); };
  const prev = document.getElementById("prev"), next = document.getElementById("next");
  if (prev) prev.onclick = () => step(-1);
  if (next) next.onclick = () => step(1);
  const play = document.getElementById("play");
  if (play) play.onclick = () => {
    state.playing = !state.playing; play.textContent = state.playing ? "⏸ pause" : "▶ play";
    const tick = () => { if (!state.playing) return; step(1); if (state.order < 29) setTimeout(tick, 650); else state.playing = false; };
    if (state.playing) { if (state.order >= 29) state.order = 0; setTimeout(tick, 650); }
  };
  const run = document.getElementById("run");
  if (run) run.onclick = () => {
    state.seed = Number(document.getElementById("seed").value) || 88000;
    state.a = document.getElementById("botA").value; state.b = document.getElementById("botB").value;
    state.order = -1; render();
  };
  const val = document.getElementById("validate"), out = document.getElementById("devout");
  if (val) val.onclick = () => {
    try {
      const src = document.getElementById("code").value.replace(/^defineCodeBot\("[^"]+",\s*/, "").replace(/\)\s*$/, "");
      const r = validateCodeBotSource(src);
      out.textContent = r.ok ? "probes " + JSON.stringify(r.probes) + " · " + r.note : r.error;
    } catch (e) { out.textContent = "error: " + e.message; }
  };
  const dc = document.getElementById("duelcode");
  if (dc) dc.onclick = () => {
    try {
      const src = document.getElementById("code").value.replace(/^defineCodeBot\("[^"]+",\s*/, "").replace(/\)\s*$/, "");
      const mine = defineCodeBot("MY-BOT", new Function("return (" + src + ")")());
      const log = runDuel(mine, byName("EXACT-ADVISOR"), state.seed);
      out.textContent = "MY-BOT " + log.totalA + " — " + log.totalB + " EXACT-ADVISOR · hash " + log.hash + " · rejected " + mine.rejectedBids;
    } catch (e) { out.textContent = "error: " + e.message; }
  };
  const ex = document.getElementById("export");
  if (ex) ex.onclick = () => {
    const text = exportDuelLogJson(duel());
    const back = importDuelLogJson(text);
    out.textContent = "exported " + text.length + "B · import hash " + (back.hashOk ? "✓ verified" : "✗ MISMATCH");
  };
}
render();
