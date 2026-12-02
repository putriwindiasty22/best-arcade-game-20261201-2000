# best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/putriwindiasty22/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/putriwindiasty22/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Ember Drift** — a wave-based arena shooter. You pilot a little lantern-ship through a dark field of ember motes: blast them apart, gather the shards they drop, and chain pickups into a combo multiplier (up to x5) before it fades. Drifters chase you, dashers telegraph a lunge, splitters burst into fast minis, and every cleared wave pays a bonus and sends a harder one. Three lives, instant restart, and a best score kept in your browser.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — move with WASD or the arrow keys, aim with the mouse, hold click or Space to fire. P pauses, M mutes the synthesized sound effects.

## How it plays

| Mote | Behaviour | Worth |
| --- | --- | --- |
| Drifter (red, spiked) | Chases your ship | 50 |
| Dasher (orange arrowhead) | Flashes white, then lunges | 100 |
| Splitter (purple hexagon) | Bursts into two fast minis | 80 + 25 each |
| Shard (gold diamond) | Dropped by every kill — chain pickups within 3 s to raise the combo multiplier, up to x5 | 10 × multiplier |

Power-ups drop rarely: **R** rapid fire, **S** spread shot, **H** shield (absorbs one hit). Each wave pays a clear bonus and sends a larger, faster one.

---

<sub>Entered on [make.fun](https://make.fun/?ref=j9d1a2d9&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
