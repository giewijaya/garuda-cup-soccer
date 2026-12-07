// Garuda Cup — canvas renderer. Draws the pitch, teams, ball, scoreboard and
// every screen (title, play, paused, full time) from the world state.
import {
  BALL_R,
  CENTRE,
  GOAL,
  PITCH,
  PLAYER_R,
  TEAMS,
  VIEW,
  formatClock,
  formatElapsed,
  goalMouth,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = '"Segoe UI", system-ui, Arial, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight, align = 'center') {
  ctx.font = `${weight || 700} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function drawPitch() {
    // Surround.
    ctx.fillStyle = '#0a2e18';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Mowing stripes.
    const bands = 12;
    const bw = PITCH.width / bands;
    for (let i = 0; i < bands; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
      ctx.fillRect(PITCH.x + i * bw, PITCH.y, bw + 1, PITCH.height);
    }
    // Goals (nets) sit just outside the pitch at each end.
    for (const team of [0, 1]) {
      const mouth = goalMouth(team);
      const gx = team === 0 ? PITCH.x + PITCH.width : PITCH.x - GOAL.depth;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(gx, mouth.y0, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let x = gx + 6; x < gx + GOAL.depth; x += 7) {
        ctx.beginPath();
        ctx.moveTo(x, mouth.y0);
        ctx.lineTo(x, mouth.y1);
        ctx.stroke();
      }
      for (let y = mouth.y0 + 8; y < mouth.y1; y += 9) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + GOAL.depth, y);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(gx, mouth.y0, GOAL.depth, GOAL.mouth);
      // Posts.
      ctx.fillStyle = '#ffffff';
      for (const py of [mouth.y0, mouth.y1]) {
        ctx.beginPath();
        ctx.arc(team === 0 ? PITCH.x + PITCH.width : PITCH.x, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // White markings.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(CENTRE.x, PITCH.y);
    ctx.lineTo(CENTRE.x, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes.
    for (const team of [0, 1]) {
      const left = team === 0;
      const x0 = left ? PITCH.x : PITCH.x + PITCH.width - 168;
      ctx.strokeRect(x0, CENTRE.y - 132, 168, 264);
      const sx0 = left ? PITCH.x : PITCH.x + PITCH.width - 64;
      ctx.strokeRect(sx0, CENTRE.y - 76, 64, 152);
      const px = left ? PITCH.x + 118 : PITCH.x + PITCH.width - 118;
      ctx.beginPath();
      ctx.arc(px, CENTRE.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs.
    ctx.lineWidth = 2;
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
      [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 13, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawPlayer(p, state, screen) {
    const team = TEAMS[p.team];
    const isControlled = screen === SCREEN_PLAY && state.players[state.controlled] === p;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, PLAYER_R * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fillStyle = team.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = team.dark;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R - 4, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = team.trim;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + p.fx * (PLAYER_R - 2), p.y + p.fy * (PLAYER_R - 2));
    ctx.lineTo(p.x + p.fx * (PLAYER_R + 5), p.y + p.fy * (PLAYER_R + 5));
    ctx.stroke();
    // Shirt number.
    text(ctx, String(p.num), p.x, p.y + 0.5, 12, '#ffffff', 800);
    if (isControlled) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 4, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffd166';
      ctx.stroke();
      // "YOU" pill above the controlled player.
      const label = 'YOU';
      ctx.font = `800 11px ${FONT}`;
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(10,20,14,0.85)';
      rr(ctx, p.x - w / 2, p.y - PLAYER_R - 26, w, 17, 8);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, label, p.x, p.y - PLAYER_R - 17, 11, '#ffd166', 800);
    }
    if (state.phase === 'goal' && state.goalTeam === p.team && state.scorers.length > 0 && !isControlled) {
      const last = state.scorers[state.scorers.length - 1];
      if (last.num === p.num) {
        text(ctx, '★', p.x, p.y - PLAYER_R - 14, 20, '#ffd166', 900);
      }
    }
  }

  function drawBall(state) {
    const b = state.ball;
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 4, BALL_R, BALL_R * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#1a1a1a';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(b.x - 1.5, b.y - 1.5, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1a1a';
    ctx.fill();
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
      ctx.fillStyle = pt.color;
      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const w = 580;
    const x = (VIEW.width - w) / 2;
    ctx.fillStyle = 'rgba(8,20,13,0.88)';
    rr(ctx, x, 10, w, 56, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Home name (red chip) — score — away name (blue chip).
    text(ctx, TEAMS[0].name.toUpperCase(), x + 132, 30, 18, '#ffffff', 800);
    ctx.fillStyle = TEAMS[0].color;
    rr(ctx, x + 8, 20, 12, 20, 4);
    ctx.fill();
    text(ctx, TEAMS[1].name.toUpperCase(), x + w - 132, 30, 18, '#ffffff', 800);
    ctx.fillStyle = TEAMS[1].color;
    rr(ctx, x + w - 20, 20, 12, 20, 4);
    ctx.fill();
    text(ctx, `${state.scoreHome}  -  ${state.scoreAway}`, x + w / 2, 29, 26, '#ffd166', 900);
    text(ctx, formatClock(state.timeLeft), x + w / 2, 54, 15, '#d7e8dc', 700);
    // Title badge, top left.
    text(ctx, '★ GARUDA CUP', 16, 26, 15, '#ffd166', 800, 'left');
    text(ctx, '5-A-SIDE', 16, 46, 12, 'rgba(255,255,255,0.75)', 700, 'left');
  }

  function drawChargeBar(state, ui) {
    if (!ui || !ui.charge || ui.charge <= 0) return;
    const p = state.players[state.controlled];
    if (!p || state.ball.owner !== state.controlled) return;
    const w = 52;
    const h = 8;
    const x = p.x - w / 2;
    const y = p.y - PLAYER_R - 40;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    rr(ctx, x - 1, y - 1, w + 2, h + 2, 4);
    ctx.fill();
    const hue = ui.charge < 0.5 ? '#06d6a0' : ui.charge < 0.8 ? '#ffd166' : '#ef476f';
    ctx.fillStyle = hue;
    rr(ctx, x, y, Math.max(4, w * ui.charge), h, 3);
    ctx.fill();
    text(ctx, 'POWER', p.x, y - 9, 9, '#ffffff', 800);
  }

  function drawGoalBanner(state) {
    if (state.phase !== 'goal') return;
    const team = TEAMS[state.goalTeam];
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 96px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText('GOOOL!', CENTRE.x, 300);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('GOOOL!', CENTRE.x, 300);
    ctx.font = `800 28px ${FONT}`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(`${team.name} scores!`, CENTRE.x, 368);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${team.name} scores!`, CENTRE.x, 368);
    ctx.restore();
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(3,10,6,${alpha})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawTitle(state) {
    dim(0.62);
    ctx.fillStyle = 'rgba(8,26,16,0.94)';
    rr(ctx, 300, 96, 680, 528, 18);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Crest: a small shield in Garuda red over white.
    ctx.save();
    ctx.translate(CENTRE.x, 168);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(30, -20);
    ctx.lineTo(30, 8);
    ctx.quadraticCurveTo(30, 30, 0, 42);
    ctx.quadraticCurveTo(-30, 30, -30, 8);
    ctx.lineTo(-30, -20);
    ctx.closePath();
    ctx.fillStyle = '#d7263d';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'GC', 0, 2, 24, '#ffffff', 900);
    ctx.restore();
    text(ctx, 'GARUDA CUP', CENTRE.x, 268, 62, '#ffd166', 900);
    text(ctx, 'Nusantara Strikers  •  5-a-side football', CENTRE.x, 312, 19, '#ffffff', 700);
    // Team chips.
    ctx.fillStyle = TEAMS[0].color;
    rr(ctx, CENTRE.x - 260, 336, 220, 40, 9);
    ctx.fill();
    text(ctx, 'GARUDA MERAH', CENTRE.x - 150, 357, 17, '#ffffff', 800);
    text(ctx, 'VS', CENTRE.x, 357, 18, '#ffd166', 900);
    ctx.fillStyle = TEAMS[1].color;
    rr(ctx, CENTRE.x + 40, 336, 220, 40, 9);
    ctx.fill();
    text(ctx, 'BIRU SAMUDRA', CENTRE.x + 150, 357, 17, '#ffffff', 800);
    // Controls, two columns.
    const rows = [
      ['Move', 'WASD / Arrow keys'],
      ['Shoot (hold to charge)', 'Space or J'],
      ['Pass', 'K or X'],
      ['Sprint', 'Shift or L'],
      ['Shoot at a spot', 'Mouse click'],
      ['Pause  •  Mute  •  Restart', 'P  •  M  •  R'],
    ];
    let y = 410;
    for (const [label, keys] of rows) {
      text(ctx, label, CENTRE.x - 40, y, 16, 'rgba(255,255,255,0.85)', 600, 'right');
      text(ctx, keys, CENTRE.x + 40, y, 16, '#ffd166', 800, 'left');
      y += 28;
    }
    text(ctx, 'Press ENTER or click to kick off', CENTRE.x, 592, 18, '#ffffff', 800);
  }

  function drawPaused() {
    dim(0.6);
    text(ctx, 'PAUSED', CENTRE.x, 320, 64, '#ffffff', 900);
    text(ctx, 'Press P to resume  •  R to restart', CENTRE.x, 380, 18, '#d7e8dc', 700);
  }

  function drawFullTime(state) {
    dim(0.66);
    ctx.fillStyle = 'rgba(8,26,16,0.95)';
    rr(ctx, 360, 130, 560, 460, 18);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'FULL TIME', CENTRE.x, 176, 30, '#ffd166', 900);
    let result = "IT'S A DRAW";
    let color = '#ffffff';
    if (state.scoreHome > state.scoreAway) {
      result = 'GARUDA MERAH WINS!';
      color = '#ffd166';
    } else if (state.scoreAway > state.scoreHome) {
      result = 'BIRU SAMUDRA WINS';
      color = '#7dd3fc';
    }
    text(ctx, result, CENTRE.x, 232, 40, color, 900);
    text(ctx, `${state.scoreHome}  —  ${state.scoreAway}`, CENTRE.x, 300, 56, '#ffffff', 900);
    text(ctx, 'GOALS', CENTRE.x, 356, 15, 'rgba(255,255,255,0.65)', 800);
    let y = 386;
    if (state.scorers.length === 0) {
      text(ctx, 'No goals — a goalless draw.', CENTRE.x, y, 16, '#d7e8dc', 700);
    }
    for (const s of state.scorers) {
      const team = TEAMS[s.team];
      text(ctx, `${formatElapsed(s.at)}   ${team.name}  #${s.num}`, CENTRE.x, y, 17, '#ffffff', 700);
      y += 26;
    }
    text(ctx, 'Press R to play again', CENTRE.x, 548, 18, '#ffd166', 800);
  }

  function drawHints() {
    text(
      ctx,
      'WASD move  •  Space shoot  •  K pass  •  Shift sprint  •  Click shoot  •  P pause  •  M mute',
      16,
      VIEW.height - 14,
      13,
      'rgba(255,255,255,0.72)',
      600,
      'left',
    );
  }

  function draw(state, screen, ui) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawPitch();
    // Draw players sorted so the lower ones overlap the higher ones.
    const players = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of players) drawPlayer(p, state, screen);
    drawBall(state);
    drawParticles(state);
    drawScoreboard(state);
    if (screen === SCREEN_PLAY) {
      drawChargeBar(state, ui);
      drawGoalBanner(state);
      drawHints();
    }
    if (screen === SCREEN_TITLE) drawTitle(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawFullTime(state);
  }

  return { draw };
}
