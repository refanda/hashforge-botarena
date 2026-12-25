// bots.js — 16 deterministic reference bots, incl. a true exact-EV advisor bot
// and a bot written through the public code-bot API (defineCodeBot).
"use strict";
function exactBidTable(state) {
  // Enumerate EVERY legal bid. Rival model: uniform over its legal bids plus
  // a pass mass; seat priority breaks ties. EV prices capacity at a shadow
  // rate that rises as capacity per remaining order shrinks.
  const r = legalBidRange(state.order, state.capacityLeft);
  if (!r) return [];
  const rival = legalBidRange(state.order, state.rivalCapacityLeft);
  const passMass = 0.18;
  const shadow = state.capacityLeft / Math.max(1, state.ordersLeft) < 0.8 ? 2.4
    : state.capacityLeft / Math.max(1, state.ordersLeft) < 1.4 ? 1.5 : 0.8;
  const rows = [];
  for (let bid = r.lo; bid <= r.hi; bid++) {
    let pWin = passMass;
    if (rival) {
      const n = rival.hi - rival.lo + 1;
      let wins = 0;
      for (let rb = rival.lo; rb <= rival.hi; rb++) {
        if (bid < rb || (bid === rb && state.seat === 0)) wins++;
      }
      pWin += (1 - passMass) * wins / n;
    } else pWin = 1;
    const profit = bid - r.cost;
    rows.push({ bid, profit, pWin, ev: pWin * (profit - shadow * state.order.size) });
  }
  return rows;
}
function exactAdvisorBid(state) {
  const table = exactBidTable(state);
  if (!table.length) return null;
  let best = table[0];
  for (const row of table) if (row.ev > best.ev) best = row;
  return best.ev > 0 ? best.bid : null;
}
function paramBot(name, archetype, margin, jitter, passBelow) {
  return {
    name, archetype, isCodeBot: false,
    decide(state) {
      const r = legalBidRange(state.order, state.capacityLeft);
      if (!r) return null;
      const room = r.hi - r.cost;
      if (room < passBelow) return null;
      const scarce = state.capacityLeft / Math.max(1, state.ordersLeft);
      let m = Math.round(margin * (0.65 + 0.35 * state.order.size)) + (scarce < 0.7 ? 3 : scarce < 1.2 ? 1 : 0);
      if (jitter) {
        const h = Math.sin(state.seed * 127.1 + state.orderIndex * 311.7 + name.length * 74.7 + state.leg * 17.3) * 43758.5453;
        m += Math.floor((h - Math.floor(h)) * (jitter * 2 + 1)) - jitter;
      }
      if (state.ordersLeft <= 3 && state.scoreDiff < 0) m = Math.max(1, m - 2); // late comeback
      return Math.min(r.hi, Math.max(r.lo, r.cost + m));
    },
  };
}
function taktikBot(version) {
  // Version pair for the compare screen: v2 prices scarcity + late comeback.
  if (version === 1) return paramBot("TAKTIK-V1", "fixed margin", 3, 1, 2);
  return {
    name: "TAKTIK-V2", archetype: "scarcity-aware", isCodeBot: false,
    decide(state) {
      const r = legalBidRange(state.order, state.capacityLeft);
      if (!r) return null;
      const scarce = state.capacityLeft / Math.max(1, state.ordersLeft);
      let m = Math.round((scarce < 0.7 ? 3.4 : scarce < 1.2 ? 2.4 : 1.7) * state.order.size) + 1;
      if (state.order.size >= 4) m += 1;
      if (state.ordersLeft <= 4 && state.scoreDiff < 0) m = 1;
      if (state.scoreDiff > 25) m += 2;
      return Math.min(r.hi, Math.max(r.lo, r.cost + m));
    },
  };
}
function allBots() {
  return [
    { name: "EXACT-ADVISOR", archetype: "exact EV table", isCodeBot: false, decide: exactAdvisorBid },
    taktikBot(2),
    defineCodeBot("CODEBOT-88", (state) => {
      if (state.capacityLeft < state.order.size || state.order.ceiling <= state.cost) return null;
      const scarce = state.capacityLeft / Math.max(1, state.ordersLeft);
      const margin = Math.round((scarce < 0.8 ? 3.2 : scarce < 1.4 ? 2.3 : 1.6) * state.order.size) + 1;
      return Math.min(state.order.ceiling, state.cost + margin);
    }, "written via code API"),
    paramBot("ANCHOR", "patient margin", 4, 0, 3),
    paramBot("SPRINT", "thin margin", 1.2, 1, 1),
    paramBot("MARGE", "margin hunter", 2.6, 1, 2),
    paramBot("LEDGER", "steady book", 3.2, 0, 2),
    paramBot("SNIPER", "late orders", 2, 2, 4),
    paramBot("BANKER", "capacity saver", 4.6, 0, 4),
    paramBot("MIRROR", "seat-aware", 3, 0, 1),
    paramBot("HOARDER", "big orders only", 3.4, 1, 5),
    paramBot("GUARDIAN", "defensive", 4, 1, 3),
    paramBot("ZUFALL-FIX", "seeded jitter", 3, 3, 1),
    paramBot("COMEBACK", "late surge", 2, 1, 2),
    paramBot("VAULT", "ceiling rider", 5.2, 0, 6),
    paramBot("PIVOT", "adaptive", 3, 2, 2),
  ];
}
if (typeof module !== "undefined") module.exports = { exactBidTable, exactAdvisorBid, paramBot, taktikBot, allBots };
