# Garuda Cup — Nusantara Strikers Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/giewijaya/garuda-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/giewijaya/garuda-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Entered in [make.fun's "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600) — $100 in USDC. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

An original 5-a-side top-down soccer game, written in vanilla JavaScript +
Canvas with no libraries and no network requests. Open `game/index.html`
(or run `node serve.ts` and visit http://localhost:8080) and play.

## The match

**Garuda Merah** (red, you) versus **Biru Samudra** (blue). Five players a
side — goalkeeper, defender, two midfielders, forward — on a striped pitch
with two goals. Two-minute matches, counted down on the scoreboard. Score,
and the crowd erupts: a "GOOOL!" banner, confetti and a goal jingle, then a
kickoff. At full time the result screen shows WIN / DRAW / LOSE, the final
score and every scorer.

## Controls

| Action | Keys |
| --- | --- |
| Move (auto-switches to the teammate nearest the ball) | WASD / arrow keys |
| Shoot — hold to charge, release to strike | Space or J |
| Pass to the nearest teammate in your facing direction | K or X |
| Sprint | Shift or L |
| Shoot toward a spot | Mouse click |
| Pause / resume | P |
| Mute / unmute | M |
| Restart the match | R |
| Kick off from the title or result screen | Enter or click |

## How it plays

- The player you control is ringed in gold and marked YOU. When your side
  has the ball you dribble it at your feet; when you don't, control jumps to
  the teammate nearest the ball.
- The AI holds formation spots that shift with the ball, presses your ball
  carrier with the nearest player, tackles on contact, shoots when in range,
  and its goalkeeper tracks the ball and dives at close shots.
- Ball physics: friction, bounces off the pitch walls, and a goal the moment
  the ball crosses the line between the posts.

## Sound

All sound is synthesised with WebAudio — boot kick, whistle, crowd cheer,
goal jingle, trap thud. Nothing is downloaded. M toggles mute.

## Determinism

A mulberry32 seeded RNG and a fixed 1/60 s timestep make every match
replayable: `?seed=N` fixes the random sequence, and
`?shot=start|attack|goal|end&seed=1` stages the four screenshot scenes.

## Tests

`node tests/soccer.test.mjs` runs the Node smoke suite: fresh-world state,
ball containment over a full simulated match, a match reaching 00:00, sane
goal tallies, all four staged shots, tackle / pass / goal detection, and
seed determinism.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — pitch, teams, speeds, clock
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/world.js` — pure match simulation (players, ball, AI, goals)
- `game/src/render.js` — canvas drawing and all four screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot, fixed-timestep loop, shot mode
- `screenshots/` — the four staged screenshots (first by name is the cover)
- `shots.json` — the screenshot scenes and their URLs
- `main.ts` / `serve.ts` / `vendor/` — make.fun kit starter files

---

<sub>Entered on [make.fun](https://make.fun/?ref=giewijaya&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
