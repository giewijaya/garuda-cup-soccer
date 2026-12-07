// The screenshot scenes behind ?shot=start|attack|goal|end. Each one sets an
// exact deterministic scene on a fresh world — score, clock, positions and
// celebration state are fixed literals, and the confetti draws from the
// world's seeded rng — so the same seed always gives the same frame.
import { CENTRE, PITCH } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Place one player at an exact spot, facing the given direction.
function place(world, team, index, x, y, fx = 0, fy = 0) {
  const p = world.state.players[team * 5 + index];
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.fx = fx;
  p.fy = fy;
  p.tackleCd = 0;
  p.shieldT = 0;
  p.diveT = 0;
}

function placeBall(world, x, y, owner = -1) {
  const ball = world.state.ball;
  ball.x = x;
  ball.y = y;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = owner;
  ball.passTo = -1;
  ball.lastTouch = owner;
}

/**
 * Set `world` to the named scene (start, attack, goal or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'attack') {
    world.reset();
    state.phase = 'play';
    state.timeLeft = 90;
    state.scoreHome = 0;
    state.scoreAway = 0;
    // Home forward 9 dribbling at the away box, two defenders closing in.
    place(world, 0, 4, 1005, 352, 1, 0);
    place(world, 0, 3, 872, 292, 1, -0.3);
    place(world, 0, 2, 858, 448, 1, 0.3);
    place(world, 0, 1, 742, 372, 1, 0);
    place(world, 0, 0, 132, 370, 1, 0);
    place(world, 1, 0, 1152, 372, -1, 0);
    place(world, 1, 1, 1062, 296, -1, 0.4);
    place(world, 1, 2, 1038, 424, -1, -0.4);
    place(world, 1, 3, 928, 330, -1, 0.3);
    place(world, 1, 4, 706, 296, -1, 0);
    placeBall(world, 1030, 352, 4);
    state.controlled = 4;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    world.reset();
    state.phase = 'goal';
    state.phaseT = 1.3;
    state.timeLeft = 72;
    state.scoreHome = 1;
    state.scoreAway = 0;
    state.goalTeam = 0;
    state.scorers = [{ team: 0, num: 9, at: 48 }];
    // Scorer celebrating by the goal; the ball is in the net.
    place(world, 0, 4, 1178, 338, -1, 0.2);
    place(world, 0, 3, 900, 300, 1, -0.2);
    place(world, 0, 2, 880, 440, 1, 0.2);
    place(world, 0, 1, 760, 370, 1, 0);
    place(world, 0, 0, 140, 370, 1, 0);
    place(world, 1, 0, 1140, 424, -1, -0.5);
    place(world, 1, 1, 1060, 300, -1, 0.4);
    place(world, 1, 2, 980, 430, -1, -0.3);
    place(world, 1, 3, 820, 330, -1, 0.2);
    place(world, 1, 4, 700, 300, -1, 0);
    placeBall(world, PITCH.x + PITCH.width + 12, CENTRE.y - 2, -1);
    state.ball.lastTouch = 4;
    world.spawnConfetti(PITCH.x + PITCH.width - 10, CENTRE.y, 110);
    state.controlled = 4;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    world.reset();
    state.phase = 'fulltime';
    state.phaseT = 0;
    state.timeLeft = 0;
    state.scoreHome = 2;
    state.scoreAway = 1;
    state.scorers = [
      { team: 0, num: 9, at: 35 },
      { team: 1, num: 9, at: 74 },
      { team: 0, num: 6, at: 101 },
    ];
    place(world, 0, 4, 700, 300, -1, 0.2);
    place(world, 0, 3, 820, 330, -1, -0.2);
    place(world, 0, 2, 640, 420, 0, 1);
    place(world, 0, 1, 420, 370, 1, 0);
    place(world, 0, 0, 130, 360, 1, 0);
    place(world, 1, 0, 1150, 370, -1, 0);
    place(world, 1, 1, 900, 300, -1, 0.3);
    place(world, 1, 2, 760, 430, -1, -0.3);
    place(world, 1, 3, 980, 340, -1, 0.2);
    place(world, 1, 4, 520, 300, 1, 0);
    placeBall(world, CENTRE.x, CENTRE.y, -1);
    state.controlled = 4;
    return { screen: SCREEN_OVER };
  }
  // start (and any unknown name): title screen over the kickoff formation.
  world.reset();
  state.phase = 'title';
  state.timeLeft = 120;
  state.scoreHome = 0;
  state.scoreAway = 0;
  return { screen: SCREEN_TITLE };
}
