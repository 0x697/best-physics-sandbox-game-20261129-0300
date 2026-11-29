// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, the renderer paints what is there. The game moves between title, play, paused
// and help screens. Tools live in the toolbar; the loop turns pointer gestures into
// builder calls and physics events into score, sound and floating debris.
//
// ?seed=N fixes the demo's randomness. ?shot=tower|bridge|vehicle|blast (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createPhysics, stepPhysics, countParts } from './physics.js';
import { createBuilder } from './builder.js';
import { createGoals, updateGoals } from './goals.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_HELP, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, toolbarHit } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const LINK_TOOLS = { wood: ['beam', 'wood'], steel: ['beam', 'steel'], rope: ['rope', 'rope'], spring: ['spring', 'spring'] };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createPhysics();
const builder = createBuilder(world);
const renderer = createRenderer(canvas);
const audio = createAudio();
const goals = createGoals();
const random = createRandom(seed);

let screen = SCREEN_TITLE;
let tool = 'wood';
let score = 0;
let best = readBest();
let pausedSim = false;
let fx = [];
let toast = null;
let toastUntil = 0;
let dragStart = null;
let grabbed = null;
let wasDown = false;
let wasRightDown = false;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function showToast(message, seconds = 2.5) {
  toast = message;
  toastUntil = performance.now() / 1000 + seconds;
}

function addFx(kind, x, y, count, spread = 90) {
  for (let i = 0; i < count; i += 1) {
    const a = random() * Math.PI * 2;
    const v = 40 + random() * spread;
    fx.push({
      kind, x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: 0.5 + random() * 0.5, maxLife: 1,
    });
  }
  if (fx.length > 400) fx.splice(0, fx.length - 400);
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'break') {
      score += 1;
      audio.crack();
      addFx('debris', e.x, e.y, 4, 60);
    } else if (e.type === 'thud') {
      audio.thud(e.hard);
      if (e.hard) addFx('debris', e.x, e.y, 2, 40);
    } else if (e.type === 'explosion') {
      audio.explosion();
      addFx('spark', e.x, e.y, 26, 260);
      addFx('smoke', e.x, e.y, 12, 70);
    } else if (e.type === 'exhaust') {
      fx.push({
        kind: 'spark', x: e.x + Math.cos(e.dir) * -14, y: e.y + Math.sin(e.dir) * -14,
        vx: Math.cos(e.dir) * -60, vy: Math.sin(e.dir) * -60 + 60,
        life: 0.3, maxLife: 0.3,
      });
    } else if (e.type === 'splash') {
      audio.splash();
      addFx('splash', e.x, 700, 8, 60);
    }
  }
}

function stepWorld(dt, drive) {
  const events = stepPhysics(world, dt, drive, grabbed ? grabbed.id : null);
  handleEvents(events);
  const completed = updateGoals(goals, world, dt);
  for (const id of completed) {
    score += 50;
    audio.goal();
    showToast(`GOAL COMPLETE: ${id.toUpperCase()}  +50`, 3);
    announce(`Goal complete: ${id}. Score ${score}.`);
  }
  // Floating debris falls and fades.
  for (const f of fx) {
    f.life -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 300 * dt;
  }
  fx = fx.filter((f) => f.life > 0);
  if (score > best) {
    best = score;
    saveBest(best);
  }
}

function useToolAt(x, y) {
  audio.unlock();
  if (LINK_TOOLS[tool]) return; // links act on drag release, not on press
  if (tool === 'move') {
    const p = builder.nearestParticle(x, y, 30);
    if (p && !p.fixed) grabbed = p;
    return;
  }
  if (tool === 'ball') { builder.placeBall(x, y); score += 10; audio.pop(); }
  else if (tool === 'crate') { builder.placeCrate(x, y); score += 10; audio.pop(); }
  else if (tool === 'wheel') { builder.placeWheel(x, y); score += 10; audio.pop(); }
  else if (tool === 'balloon') { builder.placeBalloon(x, y); score += 10; audio.pop(); }
  else if (tool === 'thruster') { builder.placeThruster(x, y); score += 10; audio.pop(); }
  else if (tool === 'anchor') { builder.placeAnchor(x, y); audio.click(); }
  else if (tool === 'bomb') {
    if (!builder.detonateAt(x, y)) { builder.placeBomb(x, y); score += 10; audio.pop(); }
  } else if (tool === 'erase') {
    if (builder.eraseAt(x, y)) audio.click();
  }
}

function runShot(name) {
  builder.buildDemoScene();
  stageShot(name, world, builder);
  // Score the staged scene like a played one: parts placed count, goals may already hold.
  score = countParts(world);
  let painted = 0;
  function paint() {
    renderer.draw(world, {
      screen: SCREEN_PLAY, score, best, goals, tool, preview: null, fx: [],
      time: 2.5, toast: null, wind: world.wind, gravityOn: world.gravityOn, parts: countParts(world),
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  builder.buildDemoScene();
  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    screen = SCREEN_PLAY;
    announce('Playing. Build with the toolbar, drive with A and D.');
  }

  function handleKeys() {
    const pressed = input.takePressed();
    for (const code of pressed) {
      if (code === 'Space') {
        audio.unlock();
        if (screen === SCREEN_TITLE || screen === SCREEN_HELP) startGame();
        else if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
        else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
      } else if (code === 'KeyH') {
        screen = screen === SCREEN_HELP ? SCREEN_PLAY : SCREEN_HELP;
      } else if (code === 'KeyP' && screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (code === 'KeyG' && screen === SCREEN_PLAY) {
        world.gravityOn = !world.gravityOn;
        showToast(world.gravityOn ? 'Gravity ON' : 'ZERO-G — everything floats', 2);
      } else if (code === 'KeyW' && screen === SCREEN_PLAY) {
        world.wind = world.wind === 0 ? 320 : 0;
        showToast(world.wind === 0 ? 'Wind calm' : 'Wind gust →', 2);
      } else if (code === 'KeyB' && screen === SCREEN_PLAY) {
        if (builder.detonateAll() > 0) audio.explosion();
      } else if (code === 'KeyC' && screen === SCREEN_PLAY) {
        builder.clearAll();
        showToast('Cleared — Z undoes', 2);
      } else if (code === 'KeyZ' && screen === SCREEN_PLAY) {
        if (builder.undo()) showToast('Undone', 1.5);
      } else if (code === 'KeyR' && screen === SCREEN_PLAY) {
        builder.buildDemoScene();
        showToast('Demo scene rebuilt', 2);
      } else if (code.startsWith('Digit')) {
        const n = Number(code.slice(5));
        if (n >= 1 && n <= 9) tool = TOOLS[n - 1].id;
        else if (n === 0) tool = TOOLS[9].id;
      } else if (code === 'KeyA' && screen === SCREEN_PLAY && !input.down('KeyA')) {
        // A alone is drive-left; the toolbar anchor shares the key only via click.
      }
    }
    // Letter hotkeys for tools (no repeat: pressed set only). A/D are drive, not tools.
    if (pressed.has('KeyE')) tool = 'erase';
    if (pressed.has('KeyX')) tool = 'bomb';
    if (pressed.has('KeyN')) tool = 'anchor';
  }

  function handlePointer() {
    const m = input.mouse;
    if (screen !== SCREEN_PLAY) {
      wasDown = m.down;
      wasRightDown = m.rightDown;
      return;
    }
    // Toolbar clicks select a tool.
    if (m.down && !wasDown) {
      const hit = toolbarHit(m.x, m.y);
      if (hit >= 0) {
        tool = TOOLS[hit].id;
        audio.click();
        wasDown = true;
        return;
      }
    }
    if (m.rightDown && !wasRightDown) {
      builder.eraseAt(m.x, m.y);
      audio.click();
    }
    if (m.down && !wasDown) {
      if (LINK_TOOLS[tool]) dragStart = { x: m.x, y: m.y };
      else useToolAt(m.x, m.y);
    }
    if (!m.down && wasDown && dragStart) {
      const [type, material] = LINK_TOOLS[tool];
      if (Math.hypot(m.x - dragStart.x, m.y - dragStart.y) >= 14) {
        builder.placeLink(dragStart.x, dragStart.y, m.x, m.y, type, material);
        score += 10;
        audio.click();
      }
      dragStart = null;
    }
    if (!m.down) dragStart = null;
    if (grabbed) {
      if (m.down) {
        grabbed.x = m.x;
        grabbed.y = m.y;
        grabbed.px = m.x;
        grabbed.py = m.y;
      } else {
        grabbed = null;
      }
    }
    wasDown = m.down;
    wasRightDown = m.rightDown;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    handlePointer();
    const drive = screen === SCREEN_PLAY ? input.driveDirection() : 0;
    if (screen === SCREEN_PLAY && !pausedSim) {
      while (accumulator >= STEP) {
        stepWorld(STEP, drive);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_TITLE) {
      // The title backdrop is alive: the demo scene settles under its own physics, but
      // nothing scores and no goal can complete before the player starts.
      while (accumulator >= STEP) {
        stepPhysics(world, STEP, 0, null);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const preview = dragStart && LINK_TOOLS[tool]
      ? { x0: dragStart.x, y0: dragStart.y, x1: input.mouse.x, y1: input.mouse.y }
      : null;
    renderer.draw(world, {
      screen, score, best, goals, tool, preview, fx,
      time: now / 1000,
      toast: toast && performance.now() / 1000 < toastUntil ? toast : null,
      wind: world.wind, gravityOn: world.gravityOn,
      parts: countParts(world), paused: screen === SCREEN_PAUSED,
      grabbed,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Tumbleworks. Press Space or click to start building.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
