// main.js — boot, state machine, game loop, physics, collisions, chase AI.
// States: title → countdown → playing ⇄ paused → caught / escaped.
// The world scrolls toward the player: run distance drives segment,
// obstacle and gate placement (see world.js / obstacles.js).

import { World, STAGES, GATE_DIST, LANE_X, stageIndexAt } from './world.js';
import { Turkey } from './turkey.js';
import { Farmer } from './farmer.js';
import { Obstacles } from './obstacles.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { sfx, startMusic, stopMusic, setMuted, isMuted, unlockAudio } from './audio.js';

const GRAVITY = 30;
const JUMP_V = 11.6;
const SLIDE_TIME = 0.62;
const START_SPEED = 14;
const MAX_SPEED = 30;

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 260);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const world = new World(scene);
const turkey = new Turkey();
scene.add(turkey.group);
const farmer = new Farmer();
scene.add(farmer.group);
const obstacles = new Obstacles(scene);
const ui = new UI();

// ---------- run state ----------
let state = 'title';
let dist = 0;
let speed = 0;
let scoreBonus = 0;
let cornCount = 0;
let lane = 1;
let turkeyX = 0;
let turkeyY = 0;
let vy = 0;
let grounded = true;
let slideT = 0;
let gap = 0.85;            // 1 = farmer far behind, 0 = caught
let stumbles = 0;
let stumbleT = 0;
let shake = 0;
let hitstop = 0;
let cdT = 0;
let endT = 0;
let endShown = false;
let dustT = 0;
let stepT = 0;
let curStage = 0;
let best = 0;
try { best = Number(localStorage.getItem('gobbleDashBest') || 0) || 0; } catch (e) { /* private mode */ }

const score = () => Math.floor(dist) + scoreBonus;
const speedTarget = () => Math.min(MAX_SPEED, START_SPEED + dist * 0.016);

function resetRun() {
  dist = 0; speed = START_SPEED; scoreBonus = 0; cornCount = 0;
  lane = 1; turkeyX = 0; turkeyY = 0; vy = 0; grounded = true;
  slideT = 0; gap = 0.85; stumbles = 0; stumbleT = 0; shake = 0; hitstop = 0;
  endT = 0; endShown = false; curStage = 0;
  turkey.group.position.set(0, 0, 0);
  world.reset(0);
  obstacles.reset();
  ui.lastHud = { score: -1, dist: -1, corn: -1 };
}

function startFlow() {
  unlockAudio();
  resetRun();
  ui.hideOverlays();
  ui.showHUD();
  ui.showBanner(STAGES[0]);
  state = 'countdown';
  cdT = 0;
  ui.showCountdown(3);
  startMusic();
}

function doCaught() {
  state = 'caught';
  endT = 0; endShown = false;
  stopMusic();
  sfx.caught();
  shake = 0.7;
}

function doEscaped() {
  state = 'escaped';
  endT = 0; endShown = false;
  scoreBonus += 500;
  stopMusic();
  sfx.gate();
  sfx.fanfare();
  if (score() > best) { best = score(); try { localStorage.setItem('gobbleDashBest', String(best)); } catch (e) {} }
}

function stumble(item) {
  obstacles.release(item);
  stumbles++;
  gap = Math.max(0, gap - 0.38);
  stumbleT = 0.75;
  shake = Math.min(1, shake + 0.55);
  hitstop = 0.06;
  sfx.thud();
  sfx.gobble();
  if (gap <= 0.02) doCaught();
}

// ---------- input ----------
const handlers = {
  left() { if (state === 'playing' && lane > 0) { lane--; } },
  right() { if (state === 'playing' && lane < 2) { lane++; } },
  jump() {
    if (state === 'playing' && grounded) {
      vy = JUMP_V; grounded = false; slideT = 0; sfx.jump();
    }
  },
  slide() {
    if (state === 'playing') {
      if (!grounded) { vy = Math.min(vy, -16); }       // slam down
      else if (slideT <= 0) { slideT = SLIDE_TIME; sfx.slide(); }
    }
  },
  pause() {
    if (state === 'playing') { state = 'paused'; ui.showPause(); stopMusic(); }
    else if (state === 'paused') { state = 'playing'; ui.hidePause(); startMusic(); }
  },
  mute() { setMuted(!isMuted()); },
  confirm() {
    if (state === 'title' || state === 'caught' || state === 'escaped') {
      if (endShown || state === 'title') startFlow();
    } else if (state === 'paused') handlers.pause();
  },
};
new Input(canvas, handlers);

document.getElementById('btn-start').addEventListener('click', startFlow);
document.getElementById('btn-retry').addEventListener('click', startFlow);
document.getElementById('btn-again').addEventListener('click', startFlow);
document.getElementById('btn-resume').addEventListener('click', () => handlers.pause());
document.getElementById('btn-restart-pause').addEventListener('click', startFlow);

// ---------- collisions ----------
function checkCrossings(prevDist) {
  obstacles.forEachActive((item) => {
    if (item.resolved) return;
    if (prevDist < item.dist && dist >= item.dist) {
      item.resolved = true;
      const sameLane = item.lane === lane;
      if (item.kind === 'pickup') {
        if (sameLane && Math.abs((turkeyY + 0.62) - item.y) < 1.05) {
          scoreBonus += item.value;
          cornCount++;
          sfx.chime(item.type === 'goldcorn');
          if (item.type === 'goldcorn') ui.flash('⭐ Golden corn! +100');
          else if (item.type === 'pumpkin') ui.flash('🎃 +15');
          obstacles.release(item);
        }
        return;
      }
      if (!sameLane) {
        if (Math.abs(item.lane - lane) === 1) {
          scoreBonus += 10;
          sfx.whoosh();
          ui.flash('Close one! +10');
        }
        return;
      }
      // Same lane as an obstacle: did the turkey clear it?
      if (item.kind === 'jump' && turkeyY >= 0.78) return;          // cleared
      if (item.kind === 'slide' && slideT > 0) return;              // ducked
      if (item.kind === 'jump' || item.kind === 'slide' || item.kind === 'block') stumble(item);
    }
  });
}

// ---------- main loop ----------
const clock = new THREE.Clock();

function frame() {
  const rawDt = Math.min(clock.getDelta(), 0.05);
  let dt = rawDt;
  if (hitstop > 0) { hitstop -= rawDt; dt = rawDt * 0.15; }
  const now = performance.now();

  if (state === 'countdown') {
    cdT += rawDt;
    const n = 3 - Math.floor(cdT / 0.7);
    if (n >= 1) ui.showCountdown(n);
    else { ui.showCountdown(0); state = 'playing'; sfx.gobble(); }
    turkey.update(rawDt, { speed: 4, grounded: true, jumping: false, sliding: false, panic: 0.4 });
    farmer.group.position.set(0, 0, -9.5);
    farmer.update(rawDt, 4, 'run');
  }

  if (state === 'playing') {
    const prevDist = dist;
    speed = speedTarget() * (stumbleT > 0 ? 0.45 : 1);
    if (stumbleT > 0) stumbleT -= dt;
    dist += speed * dt;

    // Lane + vertical physics.
    turkeyX += (LANE_X[lane] - turkeyX) * Math.min(1, dt * 11);
    if (!grounded) {
      vy -= GRAVITY * dt;
      turkeyY += vy * dt;
      if (turkeyY <= 0) { turkeyY = 0; grounded = true; vy = 0; shake = Math.min(1, shake + 0.12); }
    }
    if (slideT > 0) slideT -= dt;

    // Chase: clean running restores the gap (slower in the kitchen);
    // it also bleeds very slowly at top speed so pressure never vanishes.
    const stage = stageIndexAt(dist);
    gap += (stage === 2 ? 0.016 : 0.026) * dt;
    if (speed > 26) gap -= 0.006 * dt;
    gap = Math.min(1, Math.max(0, gap));
    if (gap <= 0.02) doCaught();

    // Stage transitions.
    if (stage !== curStage) {
      curStage = stage;
      ui.showBanner(STAGES[stage]);
      sfx.gobble();
    }

    checkCrossings(prevDist);
    if (state === 'playing' && dist >= GATE_DIST) doEscaped();

    // Poses + footsteps + dust.
    const sliding = slideT > 0;
    turkey.group.position.set(turkeyX, turkeyY, 0);
    turkey.update(dt, {
      speed, grounded, jumping: !grounded, sliding,
      panic: 1 - gap, dt,
    });
    stepT -= dt;
    if (grounded && stepT <= 0) { stepT = 0.16; sfx.step(); }
    dustT -= dt;
    if (grounded && dustT <= 0) { dustT = 0.07; world.spawnDust(turkeyX, 0); }

    // Farmer position from the gap.
    const fz = -(2.1 + gap * 7.5);
    farmer.group.position.x += (turkeyX * 0.85 - farmer.group.position.x) * Math.min(1, dt * 6);
    farmer.group.position.z += (fz - farmer.group.position.z) * Math.min(1, dt * 3.2);
    farmer.update(dt, speed, gap < 0.3 ? 'lunge' : 'run');

    obstacles.update(dt, dist, speed);
    ui.updateHUD({
      score: score(), dist, corn: cornCount,
      stageName: STAGES[curStage].name,
      gap01: gap, danger: gap < 0.32,
    });
  }

  if (state === 'title') {
    // Gentle idle: turkey and farmer strut in place, flanking the title
    // panel so both are visible on the cover shot.
    turkey.group.position.set(-4.9, 0, -0.5);
    turkey.update(rawDt, { speed: 3, grounded: true, jumping: false, sliding: false, panic: 0.15, dt: rawDt });
    farmer.group.position.set(7.0, 0, -4.5);
    farmer.update(rawDt, 3, 'run');
    world.update(rawDt, 0, 0);
  }

  if (state === 'caught' || state === 'escaped') {
    endT += rawDt;
    const caught = state === 'caught';
    if (caught) {
      farmer.group.position.z += (-1.15 - farmer.group.position.z) * Math.min(1, rawDt * 5);
      farmer.group.position.x += (turkeyX - farmer.group.position.x) * Math.min(1, rawDt * 5);
      farmer.update(rawDt, 0, endT > 0.45 ? 'caught' : 'lunge');
      turkey.group.rotation.x = -Math.min(1, endT * 3) * 0.5;
    } else {
      // Victory lap through the gate, decelerating.
      dist += Math.max(0, 10 - endT * 8) * rawDt;
      turkey.update(rawDt, { speed: 8, grounded: true, jumping: false, sliding: false, panic: 0, dt: rawDt });
      farmer.group.position.z = -14;
      world.update(rawDt, Math.max(0, 10 - endT * 8), dist);
    }
    if (endT > 1.15 && !endShown) {
      endShown = true;
      if (score() > best) { best = score(); try { localStorage.setItem('gobbleDashBest', String(best)); } catch (e) {} }
      if (caught) ui.showCaught({ score: score(), dist, corn: cornCount, best });
      else ui.showEscaped({ score: score(), corn: cornCount, best });
    }
  }

  if (state === 'playing' || state === 'countdown') {
    world.update(dt, state === 'playing' ? speed : 0, dist);
  }

  // Camera: follow with lag, widen FOV with speed, shake on impacts.
  shake = Math.max(0, shake - rawDt * 1.8);
  const shX = (Math.random() - 0.5) * shake * 0.35;
  const shY = (Math.random() - 0.5) * shake * 0.3;
  const camTX = state === 'title' ? 0 : turkeyX * 0.55;
  camera.position.x += (camTX - camera.position.x) * Math.min(1, rawDt * 5);
  camera.position.y = 4.6 + turkeyY * 0.22 + shY;
  camera.position.z = 7.6;
  camera.position.x += shX;
  camera.lookAt(camera.position.x * 0.6 + (state === 'title' ? 0 : turkeyX * 0.3), 1.15, -8);
  const targetFov = state === 'playing' ? 62 + ((speed - START_SPEED) / (MAX_SPEED - START_SPEED)) * 10 : 60;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, rawDt * 3);
    camera.updateProjectionMatrix();
  }

  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

// ---------- screenshot / debug hooks ----------
// ?shot=title|farmyard|kitchen|caught poses the game deterministically for
// the screenshots in shots.json; window.__gobble exposes the same for tests.
function applyShotMode() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return;
  ui.hideOverlays();
  if (shot === 'title') { state = 'title'; ui.showTitle(); return; }
  resetRun();
  ui.showHUD();
  if (shot === 'caught') {
    dist = 296; gap = 0.1;
    scoreBonus = 412; cornCount = 9;
    world.reset(dist);
    obstacles.reset();
    doCaught();
    endT = 1.2;   // skip straight to the end screen on the next frame
    return;
  }
  // Frozen mid-run poses with hand-placed showcase obstacles.
  state = 'shot';
  if (shot === 'farmyard') {
    dist = 128; curStage = 0; gap = 0.8; scoreBonus = 57; cornCount = 2;
  }
  if (shot === 'kitchen') {
    dist = 762; curStage = 2; gap = 0.55; scoreBonus = 37; cornCount = 6;
  }
  world.reset(dist);
  obstacles.reset();
  if (shot === 'farmyard') {
    obstacles.place('corn', 1, dist + 7);
    obstacles.place('corn', 1, dist + 10);
    obstacles.place('hay', 0, dist + 15);
    obstacles.place('fence', 2, dist + 21);
    obstacles.place('branch', 1, dist + 28);
  } else {
    obstacles.place('corn', 1, dist + 8);
    obstacles.place('oven', 0, dist + 16);
    obstacles.place('kniferack', 2, dist + 16);
    obstacles.place('table', 1, dist + 25);
    obstacles.place('oven', 2, dist + 34);
  }
  obstacles.update(0, dist, 0);
  turkey.group.position.set(0, 0, 0);
  turkey.update(0.31, { speed: 18, grounded: true, jumping: false, sliding: false, panic: 1 - gap, dt: 0.31 });
  farmer.group.position.set(0.3, 0, -(2.1 + gap * 7.5));
  farmer.update(0.31, 18, gap < 0.3 ? 'lunge' : 'run');
  ui.updateHUD({
    score: score(), dist, corn: cornCount,
    stageName: STAGES[curStage].name, gap01: gap, danger: gap < 0.32,
  });
}
applyShotMode();

window.__gobble = {
  start: startFlow,
  state: () => state,
  dist: () => dist,
  score: () => score(),
  lane: () => lane,
  gap: () => gap,
  y: () => turkeyY,
  sliding: () => slideT > 0,
  setDist(d) { dist = d; world.reset(d); obstacles.reset(); },
  press: handlers,
};
