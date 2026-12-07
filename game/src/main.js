// Garuda Cup — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The
// game moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the random sequence. ?shot=start|attack|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { CENTRE, STEP, goalMouth } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds of holding Space to reach a full-power shot. */
const CHARGE_TIME = 0.9;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  let scene;
  try {
    scene = stageShot(name, world);
  } catch (err) {
    window.__shotError = String(err && err.message ? err.message : err);
    return;
  }
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { charge: 0, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let charge = 0;
  let pendingShoot = null;
  let pendingPass = false;
  let pendingClick = null;

  world.reset();
  world.state.phase = 'title';

  // Probe handle for the live play-test: clock, control and ball, read-only.
  window.__game = {
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
  };

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    charge = 0;
    pendingShoot = null;
    pendingPass = false;
    pendingClick = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.ensure();
    audio.whistle('short');
    announce('Playing. Garuda Merah kicks off.');
  }

  function playEvents(events) {
    for (const event of events) {
      if (event === 'kick') audio.kick(0.7);
      else if (event === 'pass') audio.kick(0.35);
      else if (event === 'trap' || event === 'tackle') audio.thud();
      else if (event === 'catch' || event === 'save') audio.save();
      else if (event === 'goal-home' || event === 'goal-away') {
        audio.cheer();
        audio.jingle();
        announce(
          event === 'goal-home'
            ? `GOOOL! Garuda Merah scores. ${world.state.scoreHome} - ${world.state.scoreAway}.`
            : `Goal for Biru Samudra. ${world.state.scoreHome} - ${world.state.scoreAway}.`,
        );
      } else if (event === 'fulltime') {
        audio.whistle('long');
        announce(`Full time. ${world.state.scoreHome} - ${world.state.scoreAway}.`);
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions.mute) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions.restart && screen !== SCREEN_TITLE) {
      startMatch();
      return;
    }
    if (screen === SCREEN_TITLE) {
      if (actions.confirm || actions.shootDown || actions.click) {
        input.clearHeld();
        startMatch();
      }
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions.confirm || actions.shootDown || actions.click) {
        input.clearHeld();
        startMatch();
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions.pause || actions.confirm) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY.
    if (actions.pause) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions.pass) pendingPass = true;
    if (actions.click) pendingClick = actions.click;
    if (actions.shootDown) charge = 0;
    if (actions.shootUp) {
      // Release Space to shoot: the longer the hold, the harder the shot.
      const power = Math.max(0.3, Math.min(1, charge));
      const dir = input.direction();
      const mouth = goalMouth(0);
      pendingShoot = {
        power,
        tx: mouth.x,
        ty: CENTRE.y + dir.my * 55,
      };
      charge = 0;
    }
  }

  function stepWorld() {
    const dir = input.direction();
    // Charging only counts while the home side has the ball.
    const hasBall = world.state.ball.owner === world.state.controlled;
    if (input.isShootHeld() && hasBall && screen === SCREEN_PLAY) {
      charge = Math.min(1, charge + STEP / CHARGE_TIME);
    } else if (!input.isShootHeld()) {
      charge = 0;
    }
    const stepInput = {
      mx: dir.mx,
      my: dir.my,
      sprint: input.isSprintHeld(),
      charge,
      shoot: pendingShoot,
      pass: pendingPass,
      clickShoot: pendingClick,
    };
    pendingShoot = null;
    pendingPass = false;
    pendingClick = null;
    const events = world.step(STEP, stepInput);
    playEvents(events);
    if (world.state.phase === 'fulltime' && screen === SCREEN_PLAY) {
      screen = SCREEN_OVER;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        stepWorld();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { charge, muted: audio.isMuted() });
  }

  // Leaving the tab pauses a running game rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Garuda Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
