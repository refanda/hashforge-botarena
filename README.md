# HASHFORGE ARENA — BotArena

[![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/competitions/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/refanda/hashforge-botarena/rank.svg)](https://make.fun/competitions/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/refanda/hashforge-botarena/reward.svg)](https://make.fun/competitions/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

16 bots · 240-duel league · exact-EV advisor bot · code your own bot ·
every bid autopsied, forkable, and sealed by a replay hash.

Entry for make.fun bounty
`u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b`
(Build BotArena: a replayable duel arena for autonomous bots).

## Rules implemented exactly

30 orders (size 1–5, ceiling 8–28), capacity 24 per bot per leg, cost
3/unit. Integer bid above cost and at or below the ceiling with capacity
to fill, or pass. Lowest valid bid wins; ties go to fixed seat priority
(seat 0), shown on screen. Winner spends capacity, profit = bid − cost.
The same order sequence is played twice with seats swapped. An order with
no valid bid goes to nobody.

## Screens

- **Live duel** — giant bots, sealed bids revealed, capacity bars, seed +
  log hash, exact-EV advisor table, margin autopsy, fork counterfactual.
- **Replay proof** — step any of the 30 orders, why-won/why-lost, re-run
  produces the identical hash, JSON export/import re-verifies it.
- **Leaderboard** — all 16 bots, 240-duel round-robin, W/D/L, points,
  average score, Elo, top-8 playoff bracket.
- **Version compare** — TAKTIK v1 → v2 against the same 3 opponents on
  the same 5 seeds, delta and flipped-order count.
- **Developer** — write a bot as a JavaScript function, validate it on
  probe states, duel it against EXACT-ADVISOR immediately.

## Bot interface

```js
defineCodeBot("MY-BOT", (state) => {
  // state: {order:{size,ceiling}, cost, capacityLeft, rivalCapacityLeft,
  //         scoreDiff, orderIndex, ordersLeft, seat, seed, leg}
  if (state.capacityLeft < state.order.size) return null; // pass
  return Math.min(state.order.ceiling, state.cost + 3);   // integer bid
});
```

Illegal returns (non-integer, ≤ cost, > ceiling, insufficient capacity)
are rejected to a pass and counted. `CODEBOT-88` in the league is written
through this same API; `EXACT-ADVISOR` bids the exact expected-value table
over every legal bid.

## Run

Open `game/index.html` via any static server (`node serve.ts`, then
http://localhost:8080). No network, no build step, no external assets.
Tests: `node test/engine.test.mjs`.

MIT licensed. Original work; no third-party libraries.
