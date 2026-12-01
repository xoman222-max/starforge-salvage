# STARFORGE SALVAGE

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/xoman222-max/starforge-salvage/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/xoman222-max/starforge-salvage/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

A neon salvage arcade shooter, built for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000). Pilot a salvage tug through a neon starfield, collect star shards, shoot rogue drones and tumbling asteroids, graze bullets for bonus points, and chain kills into a combo multiplier. Every fifth wave, an elite flagship arrives with a bullet-hell barrage.

## Play

Static files, no build step, no network requests. Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts   # http://localhost:8080
```

## Modes

- **ARCADE** — wave assault, difficulty climbs every wave. 3 lives.
- **BLITZ** — 90 seconds, score as much as you can. 3 lives.
- **SURVIVAL** — one life, endless waves.

Pick a mode on the title screen with Up/Down or by clicking, then press Enter.

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| Mouse move + hold left button | Steer and fire |
| Space / Z (hold) | Fire |
| Shift | Dash — short burst, brief invulnerability |
| P | Pause |
| M | Mute |
| Enter | Start / restart (instant) |
| Esc | Back to title |

## Systems

- **5 enemy types**: drifting asteroids, dashing sentry drones, weaving swarm packs, aimed sniper turrets, and an elite flagship every 5 waves.
- **4 power-ups**: SPREAD (triple shot), SHIELD (absorbs a hit), MAGNET (pulls pickups in), OVERDRIVE (double fire rate).
- **Graze**: enemy bullets that skim the ship pay bonus points without killing.
- **Combo**: kills within 2.5 s chain into a multiplier up to 8x.
- **Feel**: parallax starfield, particle explosions, screen shake, floating score text, synthesised WebAudio sound effects and a chiptune loop (M toggles mute).

## Layout

```
game/
  index.html        page + canvas
  src/
    config.js       tuning constants
    random.js       seeded RNG
    audio.js        synthesised SFX + music
    input.js        keyboard + mouse
    entities.js     player / enemies / bullets / power-ups / particles
    waves.js        wave director + elite flagship
    render.js       drawing, HUD, title / pause / game-over screens
    shots.js        ?shot= screenshot staging (fixed-seed autopilot)
    main.js         main loop, state machine, scoring
```

Screenshot scenes (`?shot=start|play|elite|end&seed=7`) are staged by actually playing the game with a fixed seed and a simple autopilot — real game states, not mock art.

## License

MIT — see [LICENSE](LICENSE).
