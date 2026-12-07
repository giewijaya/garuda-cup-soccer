// Garuda Cup — configuration and constants.
// All sizes are in logical canvas pixels; the canvas is fixed at 1280x720.
export const VIEW = { width: 1280, height: 720 };

// The pitch sits below the scoreboard strip and above the hint strip.
export const PITCH = { x: 70, y: 108, width: 1140, height: 524 };
export const GOAL = { mouth: 150, depth: 26 };
export const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

export const MATCH_SECONDS = 120;
export const STEP = 1 / 60;

export const PLAYER_R = 13;
export const BALL_R = 7;

export const WALK_SPEED = 218;
export const SPRINT_SPEED = 308;
export const AI_SPEED = 198;
export const GK_SPEED = 245;
export const DIVE_SPEED = 395;

export const TACKLE_RANGE = 22;
export const TACKLE_COOLDOWN = 0.8;
export const STEAL_SHIELD = 0.5;
export const TRAP_RANGE = 24;
export const SHOOT_RANGE = 330;
export const GOAL_CELEBRATION = 2.6;

// Teams: home attacks the right-hand goal, away attacks the left-hand goal.
export const TEAMS = [
  {
    name: 'Garuda Merah',
    short: 'GARUDA',
    color: '#d7263d',
    dark: '#8d1526',
    trim: '#ffd166',
    attack: 1,
  },
  {
    name: 'Biru Samudra',
    short: 'BIRU',
    color: '#2563eb',
    dark: '#16367f',
    trim: '#7dd3fc',
    attack: -1,
  },
];

// Formation spots as fractions of the pitch, from the home team's point of view
// (home attacks right). Away spots are mirrored horizontally.
export const FORMATION = [
  { role: 'GK', num: 1, fx: 0.045, fy: 0.5 },
  { role: 'DF', num: 4, fx: 0.21, fy: 0.5 },
  { role: 'MF', num: 6, fx: 0.37, fy: 0.27 },
  { role: 'MF', num: 8, fx: 0.37, fy: 0.73 },
  { role: 'FW', num: 9, fx: 0.485, fy: 0.5 },
];

export function formationSpot(team, index) {
  const spot = FORMATION[index];
  const fx = team === 0 ? spot.fx : 1 - spot.fx;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + spot.fy * PITCH.height,
  };
}

export function goalMouth(team) {
  // The goal the given team attacks: home (0) attacks right, away (1) attacks left.
  const x = team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y0: CENTRE.y - GOAL.mouth / 2, y1: CENTRE.y + GOAL.mouth / 2 };
}

export function ownGoalLine(team) {
  const x = team === 0 ? PITCH.x : PITCH.x + PITCH.width;
  return { x, y0: CENTRE.y - GOAL.mouth / 2, y1: CENTRE.y + GOAL.mouth / 2 };
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatElapsed(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
