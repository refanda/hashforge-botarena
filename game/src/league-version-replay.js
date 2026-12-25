// league-version-replay.js — 240-duel round-robin + top-8 playoff, version
// comparison on identical seeds, replay explanation, autopsy and fork.
"use strict";
function roundRobinLeague(bots, baseSeed) {
  const table = new Map(bots.map((b) => [b.name, { name: b.name, archetype: b.archetype, w: 0, d: 0, l: 0, pts: 0, scored: 0, duels: 0, elo: 1500 }]));
  let duels = 0;
  for (let i = 0; i < bots.length; i++) for (let j = i + 1; j < bots.length; j++) {
    for (let legSeed = 0; legSeed < 2; legSeed++) {
      const log = runDuel(bots[i], bots[j], baseSeed + i * 1000 + j * 10 + legSeed);
      duels++;
      const A = table.get(bots[i].name), B = table.get(bots[j].name);
      A.duels++; B.duels++; A.scored += log.totalA; B.scored += log.totalB;
      const expA = 1 / (1 + Math.pow(10, (B.elo - A.elo) / 400));
      const sA = log.winner === 0 ? 1 : log.winner === -1 ? 0.5 : 0;
      A.elo += 24 * (sA - expA); B.elo += 24 * ((1 - sA) - (1 - expA));
      if (log.winner === 0) { A.w++; B.l++; A.pts += 3; }
      else if (log.winner === 1) { B.w++; A.l++; B.pts += 3; }
      else { A.d++; B.d++; A.pts++; B.pts++; }
    }
  }
  const standings = [...table.values()].sort((x, y) => y.pts - x.pts || y.scored - x.scored);
  standings.forEach((s) => { s.avg = s.scored / s.duels; s.elo = Math.round(s.elo); });
  return { standings, duels };
}
function topEightPlayoff(bots, standings, baseSeed) {
  const byName = new Map(bots.map((b) => [b.name, b]));
  let alive = standings.slice(0, 8).map((s) => s.name);
  const rounds = [];
  let seed = baseSeed + 777000;
  while (alive.length > 1) {
    const next = [], matches = [];
    for (let i = 0; i < alive.length / 2; i++) {
      const a = alive[i], b = alive[alive.length - 1 - i];
      const log = runDuel(byName.get(a), byName.get(b), seed++);
      const winner = log.winner === 1 ? b : a;
      matches.push({ a, b, scoreA: log.totalA, scoreB: log.totalB, winner });
      next.push(winner);
    }
    rounds.push(matches); alive = next;
  }
  return { rounds, champion: alive[0] };
}
function compareBotVersions(v1, v2, opponents, seeds) {
  const rows = []; let total1 = 0, total2 = 0, flipped = 0, orders = 0;
  for (const opp of opponents) {
    let s1 = 0, s2 = 0, flip = 0;
    for (const seed of seeds) {
      const l1 = runDuel(v1, opp, seed), l2 = runDuel(v2, opp, seed);
      s1 += l1.totalA; s2 += l2.totalA;
      for (const leg of ["leg1", "leg2"]) for (let i = 0; i < 30; i++) {
        orders++;
        if (l1[leg][i].winner !== l2[leg][i].winner) { flip++; flipped++; }
      }
    }
    rows.push({ opponent: opp.name, v1: s1, v2: s2, delta: s2 - s1, flipped: flip });
    total1 += s1; total2 += s2;
  }
  return { rows, total1, total2, delta: total2 - total1, flipped, orders };
}
function explainOrderWinLoss(row, nameA, nameB) {
  if (row.winner === -1) return "No valid bid: nobody takes order " + (row.i + 1) + " (cost " + row.cost + ", ceiling " + row.ceiling + ").";
  const winName = row.winner === 0 ? nameA : nameB;
  const loseName = row.winner === 0 ? nameB : nameA;
  const winBid = row.winner === 0 ? row.bidA : row.bidB;
  const loseBid = row.winner === 0 ? row.bidB : row.bidA;
  if (loseBid === null || loseBid === undefined)
    return winName + " bid " + winBid + ", " + loseName + " passed. Profit " + row.profit + " over cost " + row.cost + ".";
  if (row.tie)
    return "Tie " + winBid + " = " + loseBid + ": fixed seat priority (seat 0) gives it to " + winName + ". Profit " + row.profit + ".";
  return "WHY " + loseName + " LOST: bid " + loseBid + " > winner " + winBid +
    " (margin " + (winBid - loseBid) + "). Lowest valid bid wins; profit " + row.profit + " over cost " + row.cost + ".";
}
function autopsyRegret(row) {
  // Points left on the table vs the cheapest winning bid on this order.
  if (row.winner === -1) return { regret: 0, note: "unclaimed order" };
  const winBid = row.winner === 0 ? row.bidA : row.bidB;
  const loseBid = row.winner === 0 ? row.bidB : row.bidA;
  const highestWin = loseBid === null || loseBid === undefined ? row.ceiling
    : row.winner === 0 ? loseBid : loseBid - 1; // seat 0 ties, seat 1 must undercut
  const regret = Math.max(0, highestWin - winBid);
  return { regret, highestWin, note: regret ? "winner could have bid " + highestWin + " and still won — " + regret + " pt left on the table" : "winner bid the highest price that still wins" };
}
function forkBidCounterfactual(botA, botB, seed, leg, orderIndex, newBid) {
  // Change ONE bid, re-referee that leg with capacity/score cascade.
  const orders = ordersFromSeed(seed);
  const seat0 = leg === 1 ? botA : botB, seat1 = leg === 1 ? botB : botA;
  const base = runLeg(seat0, seat1, orders, seed, leg);
  let cap = [24, 24], score = [0, 0];
  for (const order of orders) {
    const mk = (seat) => ({ seed, leg, orderIndex: order.index, ordersLeft: 30 - order.index,
      order: { size: order.size, ceiling: order.ceiling }, cost: 3 * order.size,
      capacityLeft: cap[seat], rivalCapacityLeft: cap[1 - seat], scoreDiff: score[seat] - score[1 - seat], seat });
    let bidA = seat0.decide(mk(0)), bidB = seat1.decide(mk(1));
    if (order.index === orderIndex) bidA = newBid;
    const r = refereeOrder(order, bidA, bidB, cap[0], cap[1]);
    if (r.winner !== -1) { cap[r.winner] -= order.size; score[r.winner] += r.profit; }
  }
  return { baseScore: base.score, forkScore: score, swing: (score[0] - score[1]) - (base.score[0] - base.score[1]) };
}
if (typeof module !== "undefined") module.exports = { roundRobinLeague, topEightPlayoff, compareBotVersions, explainOrderWinLoss, autopsyRegret, forkBidCounterfactual };
