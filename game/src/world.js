// Garuda Cup — pure match simulation. No DOM, no audio, no Math.random:
// every random draw comes from the seeded rng passed to createWorld, so the
// same seed and the same inputs always replay the same match.
import {
  AI_SPEED,
  BALL_R,
  CENTRE,
  DIVE_SPEED,
  FORMATION,
  GK_SPEED,
  GOAL,
  GOAL_CELEBRATION,
  MATCH_SECONDS,
  PITCH,
  PLAYER_R,
  SHOOT_RANGE,
  SPRINT_SPEED,
  STEAL_SHIELD,
  TACKLE_COOLDOWN,
  TACKLE_RANGE,
  TRAP_RANGE,
  WALK_SPEED,
  formationSpot,
  goalMouth,
  ownGoalLine,
} from './config.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const state = {
    phase: 'title', // title | play | goal | fulltime
    phaseT: 0,
    timeLeft: MATCH_SECONDS,
    scoreHome: 0,
    scoreAway: 0,
    scorers: [], // { team, num, at } — at = elapsed seconds when the goal went in
    players: [],
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, owner: -1, passTo: -1, lastTouch: -1, noTrap: -1, noTrapT: 0 },
    controlled: 4,
    charge: 0,
    ownerT: 0,
    goalTeam: -1,
    particles: [], // confetti { x, y, vx, vy, rot, vr, color, life }
  };

  function makePlayer(team, index) {
    const spot = formationSpot(team, index);
    return {
      team,
      index,
      role: FORMATION[index].role,
      num: FORMATION[index].num,
      x: spot.x,
      y: spot.y,
      hx: spot.x,
      hy: spot.y,
      vx: 0,
      vy: 0,
      fx: team === 0 ? 1 : -1,
      fy: 0,
      tackleCd: 0,
      shieldT: 0,
      diveT: 0,
    };
  }

  function kickoff(teamWithBall) {
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let index = 0; index < 5; index += 1) state.players.push(makePlayer(team, index));
    }
    state.ball.x = CENTRE.x;
    state.ball.y = CENTRE.y;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.passTo = -1;
    // The forward of the team kicking off takes the ball at the centre spot.
    state.ball.owner = teamWithBall === 0 ? 4 : 9;
    state.ball.lastTouch = state.ball.owner;
    state.ball.noTrap = -1;
    state.ball.noTrapT = 0;
    // A kickoff taker cannot be tackled off the ball at once: the other
    // forward stands a step away and would steal it on the first touch.
    state.players[state.ball.owner].shieldT = 1.2;
    state.ownerT = 0;
    state.goalTeam = -1;
    state.phase = 'play';
    state.phaseT = 0;
    state.controlled = 4;
    updateControlled();
  }

  function reset() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.scorers = [];
    state.timeLeft = MATCH_SECONDS;
    state.particles = [];
    state.charge = 0;
    kickoff(0);
  }

  function updateControlled() {
    const ball = state.ball;
    if (ball.owner >= 0 && state.players[ball.owner].team === 0) {
      state.controlled = ball.owner;
      return;
    }
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < 5; i += 1) {
      const p = state.players[i];
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    state.controlled = best;
  }

  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) {
      p.vx *= 0.75;
      p.vy *= 0.75;
      return;
    }
    p.vx = (dx / d) * speed;
    p.vy = (dy / d) * speed;
    p.fx = dx / d;
    p.fy = dy / d;
  }

  function stopPlayer(p) {
    p.vx *= 0.75;
    p.vy *= 0.75;
  }

  function integratePlayers(dt) {
    for (const p of state.players) {
      p.x = clamp(p.x + p.vx * dt, PITCH.x + PLAYER_R, PITCH.x + PITCH.width - PLAYER_R);
      p.y = clamp(p.y + p.vy * dt, PITCH.y + PLAYER_R, PITCH.y + PITCH.height - PLAYER_R);
    }
    // Gentle separation so players never stack on one spot.
    for (let i = 0; i < state.players.length; i += 1) {
      for (let j = i + 1; j < state.players.length; j += 1) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER_R * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function spawnConfetti(x, y, count) {
    const colors = ['#ffd166', '#ef476f', '#06d6a0', '#ffffff', '#ff9f1c', '#4cc9f0'];
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x: x + (random() - 0.5) * 220,
        y: y + (random() - 0.5) * 90,
        vx: (random() - 0.5) * 260,
        vy: -60 - random() * 220,
        rot: random() * Math.PI * 2,
        vr: (random() - 0.5) * 12,
        color: colors[Math.floor(random() * colors.length)],
        life: 1.6 + random() * 0.9,
      });
    }
  }

  function updateParticles(dt) {
    for (const pt of state.particles) {
      pt.vy += 420 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vr * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0 && pt.y < PITCH.y + PITCH.height + 40);
  }

  function shootBall(power, tx, ty) {
    const ball = state.ball;
    const owner = state.players[ball.owner];
    if (!owner) return false;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    // A harder shot is a straighter shot; a soft shot sprays wider.
    const err = (random() - 0.5) * (0.24 - 0.16 * power);
    const ang = Math.atan2(dy, dx) + err;
    const speed = 430 + 430 * power;
    ball.vx = Math.cos(ang) * speed;
    ball.vy = Math.sin(ang) * speed;
    ball.lastTouch = ball.owner;
    ball.noTrap = ball.lastTouch;
    ball.noTrapT = 0.35;
    ball.owner = -1;
    ball.passTo = -1;
    state.ownerT = 0;
    return true;
  }

  function passBall() {
    const ball = state.ball;
    const owner = state.players[ball.owner];
    if (!owner) return false;
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < 5; i += 1) {
      if (i === owner.index) continue;
      const mate = state.players[i];
      const dx = mate.x - owner.x;
      const dy = mate.y - owner.y;
      const d = Math.hypot(dx, dy) || 1;
      // Prefer a mate in the direction the carrier is facing, and nearer ones.
      const align = (dx / d) * owner.fx + (dy / d) * owner.fy;
      const score = align * 2 - d / 500;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    if (best < 0) return false;
    const mate = state.players[best];
    const lead = 0.18;
    const tx = mate.x + mate.vx * lead;
    const ty = mate.y + mate.vy * lead;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * 440;
    ball.vy = (dy / d) * 440;
    ball.lastTouch = ball.owner;
    ball.noTrap = ball.lastTouch;
    ball.noTrapT = 0.35;
    ball.owner = -1;
    ball.passTo = best;
    state.ownerT = 0;
    return true;
  }

  function registerGoal(team) {
    if (team === 0) state.scoreHome += 1;
    else state.scoreAway += 1;
    const scorer = state.ball.lastTouch >= 0 ? state.players[state.ball.lastTouch] : null;
    state.scorers.push({
      team,
      num: scorer ? scorer.num : 9,
      at: MATCH_SECONDS - state.timeLeft,
    });
    state.goalTeam = team;
    state.phase = 'goal';
    state.phaseT = GOAL_CELEBRATION;
    const mouth = goalMouth(team);
    spawnConfetti(mouth.x, CENTRE.y, 110);
    state.ball.vx *= 0.15;
    state.ball.vy *= 0.15;
    state.ball.owner = -1;
    state.ball.passTo = -1;
  }

  function aiCarrier(p, dt, events) {
    const mouth = goalMouth(p.team);
    const goalDist = dist(p.x, p.y, mouth.x, CENTRE.y);
    const pressed = nearestOpponent(p, 36) !== -1;
    if (goalDist < SHOOT_RANGE) {
      // Shoot when in range: more likely the closer and the clearer the lane.
      const chance = pressed ? 0.03 : 0.016;
      if (random() < chance) {
        const aimY = CENTRE.y + (random() - 0.5) * (GOAL.mouth - 24);
        if (shootBall(0.55 + random() * 0.4, mouth.x, aimY)) events.push('kick');
        return;
      }
    }
    if (pressed && random() < 0.02) {
      if (passBall()) {
        events.push('pass');
        events.push('kick');
      }
      return;
    }
    // Dribble at the goal, drifting toward the open side of the pitch.
    const side = p.y < CENTRE.y ? 1 : -1;
    const tx = mouth.x - (p.team === 0 ? 1 : -1) * 40;
    const ty = clamp(CENTRE.y + side * 60, PITCH.y + 60, PITCH.y + PITCH.height - 60);
    movePlayer(p, tx, ty, AI_SPEED * 0.94, dt);
  }

  function nearestOpponent(p, maxD) {
    let best = -1;
    let bestD = maxD;
    for (const q of state.players) {
      if (q.team === p.team) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < bestD) {
        bestD = d;
        best = q.team * 5 + q.index;
      }
    }
    return best;
  }

  function aiPlayer(p, dt, events) {
    const ball = state.ball;
    if (p.role === 'GK') {
      const line = ownGoalLine(p.team);
      const gx = line.x + (p.team === 0 ? 30 : -30);
      // Dive at a fast ball heading for this goal when it gets close.
      const ballComing =
        ball.owner === -1 &&
        Math.abs(ball.vx) > 260 &&
        ((p.team === 0 && ball.vx < 0) || (p.team === 1 && ball.vx > 0)) &&
        dist(ball.x, ball.y, line.x, ball.y) < 280;
      if (ballComing || p.diveT > 0) {
        if (p.diveT <= 0) p.diveT = 0.38;
        movePlayer(p, ball.x, ball.y, DIVE_SPEED, dt);
        return;
      }
      const gy = clamp(ball.y, CENTRE.y - GOAL.mouth / 2 - 10, CENTRE.y + GOAL.mouth / 2 + 10);
      movePlayer(p, gx, gy, GK_SPEED, dt);
      return;
    }
    if (ball.owner >= 0 && state.players[ball.owner] === p) {
      aiCarrier(p, dt, events);
      return;
    }
    const myTeamHasBall = ball.owner >= 0 && state.players[ball.owner].team === p.team;
    if (myTeamHasBall) {
      // Support run: push up toward the attack, spread off the ball.
      const attack = p.team === 0 ? 1 : -1;
      const tx = clamp(p.hx + attack * 130 + (ball.x - CENTRE.x) * 0.25, PITCH.x + 40, PITCH.x + PITCH.width - 40);
      const ty = clamp(p.hy + (ball.y - CENTRE.y) * 0.3, PITCH.y + 40, PITCH.y + PITCH.height - 40);
      movePlayer(p, tx, ty, AI_SPEED, dt);
      return;
    }
    // Defending: the nearest outfield player presses the carrier; the rest
    // drop goal-side between the ball and their own goal.
    let nearest = -1;
    let nearestD = Infinity;
    for (const q of state.players) {
      if (q.team !== p.team || q.role === 'GK') continue;
      const d = dist(q.x, q.y, ball.x, ball.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = q;
      }
    }
    if (nearest === p) {
      movePlayer(p, ball.x, ball.y, AI_SPEED * 1.07, dt);
    } else {
      const tx = clamp(p.hx + (ball.x - CENTRE.x) * 0.3, PITCH.x + 40, PITCH.x + PITCH.width - 40);
      const ty = clamp((p.hy + ball.y) / 2 + (ball.y - CENTRE.y) * 0.2, PITCH.y + 40, PITCH.y + PITCH.height - 40);
      movePlayer(p, tx, ty, AI_SPEED, dt);
    }
  }

  function step(dt, input) {
    const events = [];
    if (state.phase === 'goal') {
      state.phaseT -= dt;
      updateParticles(dt);
      if (state.phaseT <= 0) {
        // The team that conceded kicks off again.
        kickoff(state.goalTeam === 0 ? 1 : 0);
      }
      return events;
    }
    if (state.phase === 'fulltime' || state.phase === 'title') {
      updateParticles(dt);
      return events;
    }

    // Clock.
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = 'fulltime';
      state.phaseT = 0;
      events.push('fulltime');
      events.push('whistle');
      updateParticles(dt);
      return events;
    }

    for (const p of state.players) {
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.shieldT = Math.max(0, p.shieldT - dt);
      p.diveT = Math.max(0, p.diveT - dt);
    }
    if (state.ball.noTrapT > 0) state.ball.noTrapT -= dt;
    if (state.ball.owner >= 0) state.ownerT += dt;
    state.charge = input.charge || 0;

    const ball = state.ball;
    const controlled = state.players[state.controlled];

    // --- Controlled player (home team) ---
    if (controlled) {
      const mx = input.mx || 0;
      const my = input.my || 0;
      const len = Math.hypot(mx, my);
      if (len > 0.01) {
        const speed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
        controlled.vx = (mx / len) * speed;
        controlled.vy = (my / len) * speed;
        controlled.fx = mx / len;
        controlled.fy = my / len;
      } else {
        stopPlayer(controlled);
      }
    }

    // --- Everyone else plays its AI ---
    for (const p of state.players) {
      if (p === controlled) continue;
      aiPlayer(p, dt, events);
    }

    // Goalkeeper with the ball distributes quickly (unless the user holds him).
    if (ball.owner >= 0) {
      const owner = state.players[ball.owner];
      if (owner.role === 'GK' && owner !== controlled && state.ownerT > 0.9) {
        if (passBall()) events.push('pass');
      }
    }

    // --- Shooting / passing from the controlled player ---
    if (ball.owner === state.controlled) {
      if (input.clickShoot) {
        const d = dist(ball.x, ball.y, input.clickShoot.x, input.clickShoot.y);
        const power = clamp(0.5 + d / 700, 0.5, 1);
        if (shootBall(power, input.clickShoot.x, input.clickShoot.y)) events.push('kick');
      } else if (input.shoot) {
        if (shootBall(input.shoot.power, input.shoot.tx, input.shoot.ty)) events.push('kick');
      } else if (input.pass) {
        if (passBall()) {
          events.push('pass');
          events.push('kick');
        }
      }
    } else if (input.pass && ball.owner >= 0 && state.players[ball.owner].team === 0) {
      // A pass key while a teammate has it is a first-time layoff: ignore.
    }

    integratePlayers(dt);

    // --- Ball ---
    if (ball.owner >= 0) {
      const owner = state.players[ball.owner];
      ball.x = owner.x + owner.fx * (PLAYER_R + BALL_R + 3);
      ball.y = owner.y + owner.fy * (PLAYER_R + BALL_R + 3);
      ball.vx = owner.vx;
      ball.vy = owner.vy;
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const damp = Math.exp(-1.15 * dt);
      ball.vx *= damp;
      ball.vy *= damp;
      if (Math.hypot(ball.vx, ball.vy) < 7) {
        ball.vx = 0;
        ball.vy = 0;
      }
      // Top / bottom walls always bounce.
      if (ball.y < PITCH.y + BALL_R) {
        ball.y = PITCH.y + BALL_R;
        ball.vy = Math.abs(ball.vy) * 0.55;
      } else if (ball.y > PITCH.y + PITCH.height - BALL_R) {
        ball.y = PITCH.y + PITCH.height - BALL_R;
        ball.vy = -Math.abs(ball.vy) * 0.55;
      }
      // Left / right: a goal when the ball crosses the line inside the posts.
      const mouthY0 = CENTRE.y - GOAL.mouth / 2;
      const mouthY1 = CENTRE.y + GOAL.mouth / 2;
      if (ball.x < PITCH.x - 2) {
        if (ball.y > mouthY0 && ball.y < mouthY1) {
          ball.x = PITCH.x - 10;
          registerGoal(1);
          events.push('goal-away');
          updateParticles(dt);
          return events;
        }
        ball.x = PITCH.x - 2;
        ball.vx = Math.abs(ball.vx) * 0.55;
      } else if (ball.x > PITCH.x + PITCH.width + 2) {
        if (ball.y > mouthY0 && ball.y < mouthY1) {
          ball.x = PITCH.x + PITCH.width + 10;
          registerGoal(0);
          events.push('goal-home');
          updateParticles(dt);
          return events;
        }
        ball.x = PITCH.x + PITCH.width + 2;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }

      // Trapping: a nearby player takes a loose ball; a goalkeeper parries
      // a fast one instead of catching it clean.
      const speed = Math.hypot(ball.vx, ball.vy);
      let best = -1;
      let bestD = TRAP_RANGE;
      for (const p of state.players) {
        // The player who just passed or shot cannot trap his own ball back
        // while it is still leaving his feet.
        if (ball.noTrapT > 0 && p.team * 5 + p.index === ball.noTrap) continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) {
          bestD = d;
          best = p.team * 5 + p.index;
        }
      }
      if (best >= 0) {
        const p = state.players[best];
        if (speed >= 780 && p.role === 'GK') {
          ball.vx = -ball.vx * 0.35 + (random() - 0.5) * 160;
          ball.vy = -ball.vy * 0.35 + (random() - 0.5) * 160;
          ball.x = p.x + (p.team === 0 ? 1 : -1) * (PLAYER_R + BALL_R + 4);
          ball.noTrap = best;
          ball.noTrapT = 0.3;
          events.push('save');
        } else if (speed < 780) {
          ball.lastTouch = best;
          ball.owner = best;
          ball.passTo = -1;
          ball.vx = 0;
          ball.vy = 0;
          state.ownerT = 0;
          state.players[best].shieldT = STEAL_SHIELD;
          events.push(p.role === 'GK' ? 'catch' : 'trap');
        }
      }
    }

    // --- Tackles: a defender touching the carrier wins the ball ---
    if (ball.owner >= 0) {
      const owner = state.players[ball.owner];
      if (owner.shieldT <= 0) {
        for (const p of state.players) {
          if (p.team === owner.team || p.tackleCd > 0) continue;
          if (dist(p.x, p.y, ball.x, ball.y) < TACKLE_RANGE) {
            ball.lastTouch = p.team * 5 + p.index;
            ball.owner = p.team * 5 + p.index;
            ball.passTo = -1;
            state.ownerT = 0;
            p.tackleCd = TACKLE_COOLDOWN;
            p.shieldT = STEAL_SHIELD;
            events.push('tackle');
            break;
          }
        }
      }
    }

    updateControlled();
    updateParticles(dt);
    return events;
  }

  return { state, reset, kickoff, step, shootBall, passBall, spawnConfetti, updateControlled };
}
