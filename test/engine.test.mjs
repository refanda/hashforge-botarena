// Engine QA: determinism, bid validity across all 240 league pairings,
// code-bot validation, exact-EV table, JSON export/import tamper detection.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const ctx = vm.createContext({ console, module: { exports: {} } });
for (const f of ['duel-engine.js', 'code-bot-api.js', 'bots.js', 'league-version-replay.js']) {
  vm.runInContext(readFileSync(new URL('../game/src/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
}
const { runDuel, ordersFromSeed, isValidBid, defineCodeBot, validateCodeBotSource,
  exportDuelLogJson, importDuelLogJson, exactBidTable, allBots, roundRobinLeague,
  topEightPlayoff, compareBotVersions, taktikBot, forkBidCounterfactual } = ctx;

// determinism + re-run hash
const bots = allBots();
assert.equal(bots.length, 16);
const d1 = runDuel(bots[1], bots[0], 88000);
const d2 = runDuel(bots[1], bots[0], 88000);
assert.equal(d1.hash, d2.hash);
assert.deepEqual(JSON.parse(JSON.stringify(d1)), JSON.parse(JSON.stringify(d2)));
console.log('seed 88000', d1.a, d1.totalA, '-', d1.totalB, d1.b, 'hash', d1.hash);

// orders in brief range, 200 seeds
for (let seed = 1; seed <= 200; seed++) {
  const orders = ordersFromSeed(seed);
  assert.equal(orders.length, 30);
  for (const o of orders) {
    assert.ok(o.size >= 1 && o.size <= 5);
    assert.ok(o.ceiling >= 8 && o.ceiling <= 28);
  }
}

// every bid valid + capacity/score re-derived, all ordered pairings
for (const a of bots) for (const b of bots) {
  if (a === b) continue;
  const log = runDuel(a, b, 12345);
  for (const leg of [log.leg1, log.leg2]) {
    let capA = 24, capB = 24, sA = 0, sB = 0;
    for (const r of leg) {
      if (r.bidA !== null) assert.ok(isValidBid(r.bidA, r, capA + (r.winner === 0 ? r.size : 0)), a.name);
      if (r.bidB !== null) assert.ok(isValidBid(r.bidB, r, capB + (r.winner === 1 ? r.size : 0)), b.name);
      if (r.winner === 0) { capA -= r.size; sA += r.profit; assert.equal(r.profit, r.bidA - r.cost); }
      if (r.winner === 1) { capB -= r.size; sB += r.profit; assert.equal(r.profit, r.bidB - r.cost); }
      assert.equal(r.capA, capA); assert.equal(r.capB, capB);
      assert.equal(r.scoreA, sA); assert.equal(r.scoreB, sB);
    }
  }
}

// code-bot API: illegal bids rejected to pass, validation probes
const cheat = defineCodeBot('CHEAT', () => 999);
const cd = runDuel(cheat, bots[0], 7);
assert.equal(cd.totalA, 0);
assert.ok(cheat.rejectedBids > 0);
const frac = defineCodeBot('FRAC', () => 7.5);
assert.equal(runDuel(frac, bots[0], 7).totalA, 0);
assert.equal(validateCodeBotSource('(s) => s.cost + 2').ok, true);
assert.ok(validateCodeBotSource('() => 999').illegal > 0);

// exact EV table covers every legal bid
const table = exactBidTable({ order: { size: 2, ceiling: 22 }, cost: 6, capacityLeft: 24, rivalCapacityLeft: 24, ordersLeft: 15, seat: 0 });
assert.equal(table.length, 16);
assert.ok(table.every((r) => r.pWin >= 0 && r.pWin <= 1));

// export/import round-trip + tamper detection
const text = exportDuelLogJson(d1);
assert.equal(importDuelLogJson(text).hashOk, true);
const tampered = text.replace('"totalA": ' + d1.totalA, '"totalA": ' + (d1.totalA + 1));
assert.equal(importDuelLogJson(tampered).hashOk, false);

// league 240 duels + playoff + version compare + fork
const league = roundRobinLeague(bots, 42000);
assert.equal(league.duels, 240);
assert.equal(league.standings.length, 16);
console.log('league top:', league.standings.slice(0, 3).map((s) => `${s.name} ${s.pts}pts`).join(', '));
const playoff = topEightPlayoff(bots, league.standings, 42000);
console.log('playoff champion:', playoff.champion);
const cmp = compareBotVersions(taktikBot(1), taktikBot(2),
  [bots.find((b) => b.name === 'SPRINT'), bots.find((b) => b.name === 'MARGE'), bots.find((b) => b.name === 'LEDGER')],
  [31337, 31338, 31339, 31340, 31341]);
console.log('version v1', cmp.total1, '-> v2', cmp.total2, 'flipped', cmp.flipped + '/' + cmp.orders);
const fork = forkBidCounterfactual(bots[1], bots[0], 88000, 1, 15, 8);
console.log('fork swing:', fork.swing);
console.log('ALL TESTS PASS');
