// code-bot-api.js — write your own bot as a JavaScript function:
//   defineCodeBot("MY-BOT", (state) => bidOrNull)
// state: {order:{size,ceiling}, cost, capacityLeft, rivalCapacityLeft,
//         scoreDiff, orderIndex, ordersLeft, seat, seed, leg}
// Return an integer bid (cost < bid <= ceiling, capacity must cover size)
// or null to pass. Illegal returns are rejected to a pass and counted.
"use strict";
function defineCodeBot(name, decideFn, archetype) {
  if (typeof decideFn !== "function") throw new Error("defineCodeBot needs a function state -> bid|null");
  const bot = {
    name, archetype: archetype || "code bot", isCodeBot: true, rejectedBids: 0,
    source: decideFn.toString(),
    decide(state) {
      let bid;
      try { bid = decideFn(state); } catch (e) { bot.rejectedBids++; return null; }
      if (bid === null || bid === undefined) return null;
      if (!isValidBid(bid, state.order, state.capacityLeft)) { bot.rejectedBids++; return null; }
      return bid;
    },
  };
  return bot;
}
function validateCodeBotSource(source) {
  // Developer page: compile user code in a function scope, smoke-test it on
  // three probe states, and report illegal bids before it enters a duel.
  const factory = new Function('"use strict"; return (' + source + ");");
  const fn = factory();
  if (typeof fn !== "function") return { ok: false, error: "source is not a function" };
  const probes = [
    { order: { size: 2, ceiling: 22 }, cost: 6, capacityLeft: 24, rivalCapacityLeft: 24, scoreDiff: 0, orderIndex: 0, ordersLeft: 30, seat: 0, seed: 1, leg: 1 },
    { order: { size: 5, ceiling: 14 }, cost: 15, capacityLeft: 24, rivalCapacityLeft: 24, scoreDiff: 0, orderIndex: 1, ordersLeft: 29, seat: 0, seed: 1, leg: 1 },
    { order: { size: 1, ceiling: 8 }, cost: 3, capacityLeft: 1, rivalCapacityLeft: 9, scoreDiff: -20, orderIndex: 29, ordersLeft: 1, seat: 1, seed: 1, leg: 2 },
  ];
  const results = probes.map((p) => { try { return fn(p); } catch (e) { return "throws"; } });
  const illegal = results.filter((b, i) => b !== null && b !== undefined && !isValidBid(b, probes[i].order, probes[i].capacityLeft)).length;
  return { ok: true, probes: results, illegal, note: illegal ? illegal + " illegal probe bid(s) will be rejected to pass" : "all probe bids legal" };
}
function exportDuelLogJson(log) {
  return JSON.stringify({ kind: "hashforge-duel-log", version: 1, log }, null, 1);
}
function importDuelLogJson(text) {
  const data = JSON.parse(text);
  if (data.kind !== "hashforge-duel-log") throw new Error("not a HASHFORGE duel log");
  const log = data.log;
  const recomputed = hashDuelLog({ seed: log.seed, a: log.a, b: log.b, leg1: log.leg1, leg2: log.leg2, totalA: log.totalA, totalB: log.totalB });
  return { log, hashOk: recomputed === log.hash, recomputed };
}
const EXAMPLE_CODE_BOT_SOURCE =
  "(state) => {\n" +
  "  const { order, cost, capacityLeft, ordersLeft } = state;\n" +
  "  if (capacityLeft < order.size || order.ceiling <= cost) return null;\n" +
  "  const scarce = capacityLeft / Math.max(1, ordersLeft);\n" +
  "  const margin = scarce < 0.8 ? 5 : scarce < 1.4 ? 3 : 2;\n" +
  "  return Math.min(order.ceiling, cost + margin);\n" +
  "}";
if (typeof module !== "undefined") module.exports = { defineCodeBot, validateCodeBotSource, exportDuelLogJson, importDuelLogJson, EXAMPLE_CODE_BOT_SOURCE };
