// Garuda Cup — Node smoke tests for the pure simulation (world + config +
// random + shots). Run: node tests/soccer.test.mjs
// No DOM is touched: world.js, config.js, random.js and shots.js are DOM-free.
import { createRandom } from '../game/src/random.js';
import { createWorld } from '../game/src/world.js';
import { stageShot } from '../game/src/shots.js';
import {
  BALL_R,
  CENTRE,
  GOAL,
  MATCH_SECONDS,
  PITCH,
  PLAYER_R,
  SHOOT_RANGE,
  STEP,
} from '../game/src/config.js';

let checks = 0;
let failures = 0;

function check(name, ok, detail = '') {
  checks += 1;
  if (ok) console.log(`  PASS ${name}`);
  else {
    failures += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function emptyInput() {
  return { mx: 0, my: 0, sprint: false, charge: 0, shoot: null, pass: false, clickShoot: null };
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// A deterministic bot for the home side: chase the ball, dribble at the
// away goal, shoot in range, pass when pressed.
function makeBot(seed) {
  const rng = createRandom(seed);
  return function botInput(world) {
    const s = world.state;
    const me = s.players[s.controlled];
    const ball = s.ball;
    const input = emptyInput();
    let tx;
    let ty;
    if (ball.owner === s.controlled) {
      const goalX = PITCH.x + PITCH.width;
      const dGoal = dist(me.x, me.y, goalX, CENTRE.y);
      if (dGoal < SHOOT_RANGE && rng() < 0.6) {
        input.shoot = { power: 0.8, tx: goalX, ty: CENTRE.y + (rng() - 0.5) * 100 };
        return input;
      }
      let pressed = false;
      for (const q of s.players) {
        if (q.team !== 0 && dist(q.x, q.y, me.x, me.y) < 30) pressed = true;
      }
      if (pressed && rng() < 0.25) {
        input.pass = true;
        return input;
      }
      tx = goalX;
      ty = CENTRE.y;
      input.sprint = true;
    } else {
      tx = ball.x;
      ty = ball.y;
      if (dist(me.x, me.y, ball.x, ball.y) > 200) input.sprint = true;
    }
    const dx = tx - me.x;
    const dy = ty - me.y;
    const d = Math.hypot(dx, dy) || 1;
    input.mx = dx / d;
    input.my = dy / d;
    return input;
  };
}

function runFullMatch(seed) {
  const world = createWorld(createRandom(seed));
  const bot = makeBot(seed + 1000);
  world.reset();
  let steps = 0;
  let ballEscaped = false;
  let playersEscaped = false;
  let goals = 0;
  while (world.state.phase !== 'fulltime' && steps < 24000) {
    const events = world.step(STEP, bot(world));
    for (const e of events) if (e === 'goal-home' || e === 'goal-away') goals += 1;
    const b = world.state.ball;
    if (
      b.x < PITCH.x - GOAL.depth - 12 || b.x > PITCH.x + PITCH.width + GOAL.depth + 12 ||
      b.y < PITCH.y - 12 || b.y > PITCH.y + PITCH.height + 12
    ) ballEscaped = true;
    for (const p of world.state.players) {
      if (
        p.x < PITCH.x - PLAYER_R - 1 || p.x > PITCH.x + PITCH.width + PLAYER_R + 1 ||
        p.y < PITCH.y - PLAYER_R - 1 || p.y > PITCH.y + PITCH.height + PLAYER_R + 1
      ) playersEscaped = true;
    }
    steps += 1;
  }
  return { world, steps, ballEscaped, playersEscaped, goals };
}

function snapshot(world) {
  const s = world.state;
  const round = (v) => Math.round(v * 1000) / 1000;
  return JSON.stringify({
    scoreHome: s.scoreHome,
    scoreAway: s.scoreAway,
    timeLeft: round(s.timeLeft),
    scorers: s.scorers,
    players: s.players.map((p) => [round(p.x), round(p.y)]),
    ball: [round(s.ball.x), round(s.ball.y), round(s.ball.vx), round(s.ball.vy), s.ball.owner],
  });
}

// --- 1. Fresh world -------------------------------------------------------
console.log('1. fresh world');
{
  const world = createWorld(createRandom(1));
  world.reset();
  const s = world.state;
  check('10 players, 5 per team', s.players.length === 10 && s.players.filter((p) => p.team === 0).length === 5);
  check('score 0-0', s.scoreHome === 0 && s.scoreAway === 0);
  check('clock 120s', s.timeLeft === MATCH_SECONDS);
  check('phase play after reset', s.phase === 'play');
  check('ball at centre', s.ball.x === CENTRE.x && s.ball.y === CENTRE.y);
  check('home forward owns kickoff ball', s.ball.owner === 4);
  check('controlled is the forward', s.controlled === 4);
}

// --- 2. Full simulated match ----------------------------------------------
console.log('2. full simulated match');
let matchA;
{
  matchA = runFullMatch(1);
  const s = matchA.world.state;
  check('match reaches full time', s.phase === 'fulltime', `phase=${s.phase}`);
  check('clock hits 00:00', s.timeLeft === 0);
  check('ball never leaves pitch + nets', !matchA.ballEscaped);
  check('players never leave pitch', !matchA.playersEscaped);
  check('goal tally sane (0..20)', matchA.goals >= 0 && matchA.goals <= 20, `goals=${matchA.goals}`);
  check('scorers match score', s.scorers.length === s.scoreHome + s.scoreAway);
  console.log(`  info: full match took ${matchA.steps} steps, final score ${s.scoreHome}-${s.scoreAway}`);
}

// --- 3. Clock counts down ---------------------------------------------------
console.log('3. clock');
{
  const world = createWorld(createRandom(2));
  world.reset();
  for (let i = 0; i < 60; i += 1) world.step(STEP, emptyInput());
  check('60 steps = ~1s off the clock', world.state.timeLeft > 118.9 && world.state.timeLeft < 119.05, `timeLeft=${world.state.timeLeft}`);
}

// --- 4. Goal detection ------------------------------------------------------
console.log('4. goal detection');
{
  const world = createWorld(createRandom(3));
  world.reset();
  const s = world.state;
  s.ball.owner = -1;
  s.ball.x = PITCH.x + PITCH.width + 1;
  s.ball.y = CENTRE.y;
  s.ball.vx = 300;
  s.ball.vy = 0;
  const events = world.step(STEP, emptyInput());
  check('right-goal goal registers', events.includes('goal-home') && s.scoreHome === 1 && s.phase === 'goal');
  check('scorer recorded', s.scorers.length === 1 && s.scorers[0].team === 0, JSON.stringify(s.scorers));
}
{
  const world = createWorld(createRandom(4));
  world.reset();
  const s = world.state;
  s.ball.owner = -1;
  s.ball.x = PITCH.x - 1;
  s.ball.y = CENTRE.y;
  s.ball.vx = -300;
  s.ball.vy = 0;
  const events = world.step(STEP, emptyInput());
  check('left-goal goal registers', events.includes('goal-away') && s.scoreAway === 1 && s.phase === 'goal');
}
{
  const world = createWorld(createRandom(5));
  world.reset();
  const s = world.state;
  s.ball.owner = -1;
  s.ball.x = PITCH.x + PITCH.width + 1;
  s.ball.y = CENTRE.y + GOAL.mouth; // outside the posts
  s.ball.vx = 300;
  s.ball.vy = 0;
  const events = world.step(STEP, emptyInput());
  check('outside the posts bounces, no goal', !events.includes('goal-home') && s.scoreHome === 0 && s.ball.vx < 0);
}

// --- 5. Kickoff after a goal ------------------------------------------------
console.log('5. kickoff after goal');
{
  const world = createWorld(createRandom(6));
  world.reset();
  const s = world.state;
  s.ball.owner = -1;
  s.ball.x = PITCH.x + PITCH.width + 1;
  s.ball.y = CENTRE.y;
  s.ball.vx = 300;
  world.step(STEP, emptyInput());
  for (let i = 0; i < Math.ceil(2.6 / STEP) + 5; i += 1) world.step(STEP, emptyInput());
  check('celebration ends in play', s.phase === 'play', `phase=${s.phase}`);
  check('conceding team (away) kicks off', s.ball.owner === 9, `owner=${s.ball.owner}`);
  check('score kept', s.scoreHome === 1);
}

// --- 6. Tackle ---------------------------------------------------------------
console.log('6. tackle');
{
  const world = createWorld(createRandom(7));
  world.reset();
  const s = world.state;
  const fw = s.players[4];
  const df = s.players[6]; // away defender
  // A kickoff taker is shielded from tackles; clear it: this tests a tackle
  // in open play, not the kickoff protection.
  fw.shieldT = 0;
  // Ball at the forward's feet; defender steps onto the ball.
  const bx = fw.x + fw.fx * (PLAYER_R + BALL_R + 3);
  const by = fw.y + fw.fy * (PLAYER_R + BALL_R + 3);
  df.x = bx;
  df.y = by;
  df.vx = 0;
  df.vy = 0;
  const events = world.step(STEP, emptyInput());
  check('tackle steals the ball', events.includes('tackle') && s.ball.owner === 6, `owner=${s.ball.owner}`);
}

// --- 7. Pass ------------------------------------------------------------------
console.log('7. pass');
{
  const world = createWorld(createRandom(8));
  world.reset();
  const s = world.state;
  // Open-play setup: the home forward has the ball in space, a midfielder
  // ahead of him, and every opponent far from the passing lane (a kickoff
  // pass would run straight through the opposing forward).
  const fw = s.players[4];
  fw.x = 800;
  fw.y = 370;
  fw.fx = 1;
  fw.fy = 0;
  fw.shieldT = 0;
  s.players[3].x = 950;
  s.players[3].y = 300;
  s.players[2].x = 950;
  s.players[2].y = 440;
  s.players[1].x = 650;
  s.players[1].y = 370;
  s.players[9].x = 500;
  s.players[9].y = 300;
  s.players[8].x = 450;
  s.players[8].y = 420;
  s.players[7].x = 480;
  s.players[7].y = 280;
  s.players[6].x = 300;
  s.players[6].y = 370;
  s.ball.x = fw.x + fw.fx * (PLAYER_R + BALL_R + 3);
  s.ball.y = fw.y + fw.fy * (PLAYER_R + BALL_R + 3);
  const input = emptyInput();
  input.pass = true;
  const events = world.step(STEP, input);
  check('pass leaves the foot', events.includes('pass') && s.ball.owner === -1 && s.ball.passTo >= 0, `passTo=${s.ball.passTo}`);
  const target = s.players[s.ball.passTo];
  const dot = ((target.x - s.ball.x) * s.ball.vx + (target.y - s.ball.y) * s.ball.vy) /
    (Math.hypot(target.x - s.ball.x, target.y - s.ball.y) * Math.hypot(s.ball.vx, s.ball.vy) || 1);
  check('pass travels at the receiver', dot > 0.9, `dot=${dot.toFixed(2)}`);
  let retaken = false;
  for (let i = 0; i < 180; i += 1) {
    world.step(STEP, emptyInput());
    if (s.ball.owner >= 0) {
      retaken = true;
      break;
    }
  }
  check('loose ball is retaken within 3s', retaken);
}

// --- 8. Shoot -----------------------------------------------------------------
console.log('8. shoot');
{
  const world = createWorld(createRandom(9));
  world.reset();
  const s = world.state;
  // Open-play setup: the forward has the ball in space, facing the away
  // goal, with no opponent in the shooting lane.
  const fw = s.players[4];
  fw.x = 900;
  fw.y = 370;
  fw.fx = 1;
  fw.fy = 0;
  fw.shieldT = 0;
  s.players[9].x = 500;
  s.players[9].y = 300;
  s.players[8].x = 450;
  s.players[8].y = 420;
  s.players[7].x = 480;
  s.players[7].y = 280;
  s.players[6].x = 300;
  s.players[6].y = 370;
  s.players[5].x = 1150;
  s.players[5].y = 300;
  s.ball.x = fw.x + fw.fx * (PLAYER_R + BALL_R + 3);
  s.ball.y = fw.y + fw.fy * (PLAYER_R + BALL_R + 3);
  const input = emptyInput();
  input.shoot = { power: 0.8, tx: PITCH.x + PITCH.width, ty: CENTRE.y };
  const events = world.step(STEP, input);
  const speed = Math.hypot(s.ball.vx, s.ball.vy);
  check('shot leaves the foot fast', events.includes('kick') && s.ball.owner === -1 && speed > 400, `speed=${speed.toFixed(0)}`);
}

// --- 9. Staged shots ------------------------------------------------------------
console.log('9. staged shots');
{
  const world = createWorld(createRandom(1));
  const scene = stageShot('start', world);
  const s = world.state;
  check('start: title screen', scene.screen === 'title' && s.phase === 'title');
  check('start: 0-0 at 02:00', s.scoreHome === 0 && s.scoreAway === 0 && s.timeLeft === 120);
  check('start: kickoff formation', s.ball.owner === 4 && s.ball.x === CENTRE.x);
}
{
  const world = createWorld(createRandom(1));
  const scene = stageShot('attack', world);
  const s = world.state;
  check('attack: playing at 01:30, 0-0', scene.screen === 'play' && s.phase === 'play' && s.timeLeft === 90 && s.scoreHome === 0);
  check('attack: forward owns ball near away box', s.ball.owner === 4 && s.ball.x > 950, `ball.x=${s.ball.x}`);
}
{
  const world = createWorld(createRandom(1));
  const scene = stageShot('goal', world);
  const s = world.state;
  check('goal: celebrating 1-0 at 01:12', scene.screen === 'play' && s.phase === 'goal' && s.scoreHome === 1 && s.timeLeft === 72);
  check('goal: ball in the net', s.ball.x > PITCH.x + PITCH.width, `ball.x=${s.ball.x}`);
  check('goal: confetti spawned', s.particles.length >= 100, `particles=${s.particles.length}`);
  check('goal: scorer listed', s.scorers.length === 1 && s.scorers[0].num === 9);
}
{
  const world = createWorld(createRandom(1));
  const scene = stageShot('end', world);
  const s = world.state;
  check('end: full time 2-1 at 00:00', scene.screen === 'over' && s.phase === 'fulltime' && s.scoreHome === 2 && s.scoreAway === 1 && s.timeLeft === 0);
  check('end: three scorers listed', s.scorers.length === 3);
}

// --- 10. Determinism ------------------------------------------------------------
console.log('10. determinism');
{
  const a = runFullMatch(42);
  const b = runFullMatch(42);
  check('same seed -> identical full match', snapshot(a.world) === snapshot(b.world));
  const c = runFullMatch(43);
  check('different seed -> different match', snapshot(a.world) !== snapshot(c.world));
}
{
  const wa = createWorld(createRandom(1));
  const sa = stageShot('goal', wa);
  const wb = createWorld(createRandom(1));
  const sb = stageShot('goal', wb);
  check(
    'same seed -> identical goal scene',
    sa.screen === sb.screen &&
      JSON.stringify(wa.state.particles) === JSON.stringify(wb.state.particles),
  );
}

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) process.exit(1);
