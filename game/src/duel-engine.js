// duel-engine.js — deterministic sealed-bid duel referee (HASHFORGE ARENA)
// Rules: 30 orders, size 1-5, ceiling 8-28, capacity 24/bot/leg, cost 3/unit,
// integer bid > cost and <= ceiling with capacity to fill, or pass.
// Lowest valid bid wins; ties go to fixed seat priority (seat 0), shown in UI.
// Winner spends capacity, profit = bid - cost. Same sequence twice, seats swapped.
"use strict";
function xorshift32(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
function ordersFromSeed(seed) {
  const rnd = xorshift32(seed * 2654435761 >>> 0);
  const orders = [];
  for (let i = 0; i < 30; i++) {
    orders.push({ index: i, size: 1 + Math.floor(rnd() * 5), ceiling: 8 + Math.floor(rnd() * 21) });
  }
  return orders;
}
function legalBidRange(order, capacityLeft) {
  const cost = 3 * order.size;
  if (capacityLeft < order.size || order.ceiling <= cost) return null;
  return { cost, lo: cost + 1, hi: order.ceiling };
}
function isValidBid(bid, order, capacityLeft) {
  const r = legalBidRange(order, capacityLeft);
  return r !== null && Number.isInteger(bid) && bid >= r.lo && bid <= r.hi;
}
function refereeOrder(order, bidA, bidB, capA, capB) {
  const cost = 3 * order.size;
  const validA = isValidBid(bidA, order, capA);
  const validB = isValidBid(bidB, order, capB);
  let winner = -1, tie = false;
  if (validA && validB) {
    if (bidA < bidB) winner = 0;
    else if (bidB < bidA) winner = 1;
    else { winner = 0; tie = true; } // fixed seat priority: seat 0 wins ties
  } else if (validA) winner = 0;
  else if (validB) winner = 1;
  const profit = winner === -1 ? 0 : (winner === 0 ? bidA : bidB) - cost;
  return { winner, tie, validA, validB, cost, profit };
}
function hashDuelLog(log) {
  // FNV-1a 48-bit over the canonical log text: same seed => same hash, always.
  const text = JSON.stringify(log);
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    h1 ^= text.charCodeAt(i); h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= text.charCodeAt(i) + i; h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return (h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).slice(0, 12);
}
function runLeg(botSeat0, botSeat1, orders, seed, leg) {
  let cap = [24, 24], score = [0, 0];
  const rows = [];
  for (const order of orders) {
    const mkState = (seat) => ({
      seed, leg, orderIndex: order.index, ordersLeft: 30 - order.index,
      order: { size: order.size, ceiling: order.ceiling }, cost: 3 * order.size,
      capacityLeft: cap[seat], rivalCapacityLeft: cap[1 - seat],
      scoreDiff: score[seat] - score[1 - seat], seat,
    });
    const bidA = botSeat0.decide(mkState(0));
    const bidB = botSeat1.decide(mkState(1));
    const r = refereeOrder(order, bidA, bidB, cap[0], cap[1]);
    if (r.winner !== -1) { cap[r.winner] -= order.size; score[r.winner] += r.profit; }
    rows.push({
      i: order.index, size: order.size, ceiling: order.ceiling, cost: r.cost,
      bidA: bidA === undefined ? null : bidA, bidB: bidB === undefined ? null : bidB,
      winner: r.winner, tie: r.tie, profit: r.profit,
      capA: cap[0], capB: cap[1], scoreA: score[0], scoreB: score[1],
    });
  }
  return { rows, score, capLeft: cap };
}
function runDuel(botA, botB, seed) {
  const orders = ordersFromSeed(seed);
  const leg1 = runLeg(botA, botB, orders, seed, 1);
  const leg2 = runLeg(botB, botA, orders, seed, 2); // seats swapped, same sequence
  const totalA = leg1.score[0] + leg2.score[1];
  const totalB = leg1.score[1] + leg2.score[0];
  const log = { seed, a: botA.name, b: botB.name, leg1: leg1.rows, leg2: leg2.rows, totalA, totalB };
  log.hash = hashDuelLog({ seed, a: log.a, b: log.b, leg1: leg1.rows, leg2: leg2.rows, totalA, totalB });
  log.winner = totalA > totalB ? 0 : totalB > totalA ? 1 : -1;
  return log;
}
if (typeof module !== "undefined") module.exports = { xorshift32, ordersFromSeed, legalBidRange, isValidBid, refereeOrder, hashDuelLog, runLeg, runDuel };
