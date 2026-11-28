// obstacles.js — obstacle + pickup models and a pooled, pattern-based spawner.
// Kinds: 'jump' (hay bale, fence, crate stack), 'slide' (low branch, kitchen
// table, knife rack), 'block' (oven — full lane, must change lane), 'pickup'
// (corn +25, pumpkin +15, golden corn +100). Patterns never block all three
// lanes and never demand jump+slide in the same lane at the same distance.

import { LANE_X, stageIndexAt } from './world.js';

const M = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function buildHay() {
  const g = new THREE.Group();
  const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 14), M(0xd9a441));
  bale.rotation.z = Math.PI / 2;
  bale.position.y = 0.62;
  g.add(bale);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.12, 14), M(0xa8742a));
  band.rotation.z = Math.PI / 2;
  band.position.y = 0.62;
  g.add(band);
  return g;
}
function buildFence() {
  const g = new THREE.Group();
  const wood = M(0x8a5a30);
  for (const x of [-0.85, 0, 0.85]) g.add(box(0.14, 1.05, 0.14, wood, x, 0.52, 0));
  g.add(box(2.1, 0.16, 0.1, wood, 0, 0.88, 0));
  g.add(box(2.1, 0.16, 0.1, wood, 0, 0.45, 0));
  return g;
}
function buildCrate() {
  const g = new THREE.Group();
  g.add(box(1.7, 0.95, 1.1, M(0x8a5a30), 0, 0.48, 0));
  g.add(box(1.74, 0.12, 1.14, M(0x5f3d1e), 0, 0.95, 0));
  g.add(box(0.12, 0.99, 1.14, M(0x5f3d1e), -0.6, 0.48, 0));
  g.add(box(0.12, 0.99, 1.14, M(0x5f3d1e), 0.6, 0.48, 0));
  return g;
}
function buildBranch() {
  const g = new THREE.Group();
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 2.2, 10), M(0x5f4126));
  log.rotation.z = Math.PI / 2;
  log.position.y = 1.32;
  g.add(log);
  const leafMat = M(0xd2691e);
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 7), i % 2 ? leafMat : M(0xb03a24));
    s.position.set(-0.9 + i * 0.45, 1.62 + (i % 2) * 0.18, (i % 3 - 1) * 0.2);
    g.add(s);
  }
  for (const x of [-1.05, 1.05]) g.add(box(0.12, 1.32, 0.12, M(0x5f4126), x, 0.66, 0));
  return g;
}
function buildTable() {
  const g = new THREE.Group();
  g.add(box(2.2, 0.14, 1.5, M(0xf0e6d2), 0, 1.18, 0));
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) g.add(box(0.12, 1.12, 0.12, M(0x7a4a2c), x, 0.56, z));
  // A roast on a platter — the horror!
  const roast = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), M(0xa85f28));
  roast.position.set(0.3, 1.42, 0); roast.scale.y = 0.8;
  g.add(roast);
  g.add(box(0.9, 0.05, 0.6, M(0xd9dee6), 0.3, 1.28, 0));
  return g;
}
function buildOven() {
  const g = new THREE.Group();
  g.add(box(2.1, 2.0, 1.2, M(0x3c4149), 0, 1.0, 0));
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.25, 0.08),
    new THREE.MeshLambertMaterial({ color: 0xff7a26, emissive: 0xd64e00 }));
  door.position.set(0, 0.95, 0.62);
  g.add(door);
  g.add(box(1.7, 0.1, 0.1, M(0xb9c0c9), 0, 1.68, 0.64));
  for (let i = 0; i < 4; i++) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), M(0xb9c0c9));
    knob.rotation.x = Math.PI / 2;
    knob.position.set(-0.6 + i * 0.4, 1.86, 0.62);
    g.add(knob);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 8),
    new THREE.MeshLambertMaterial({ color: 0xffb03a, emissive: 0xe07b00 }));
  flame.position.set(0, 2.25, 0);
  flame.name = 'flame';
  g.add(flame);
  return g;
}
function buildKnifeRack() {
  const g = new THREE.Group();
  const board = box(2.2, 0.95, 0.14, M(0x7a4a2c), 0, 1.35, 0);
  g.add(board);
  for (const x of [-1.08, 1.08]) g.add(box(0.12, 1.85, 0.12, M(0x5f3d1e), x, 0.93, 0));
  const bladeMat = new THREE.MeshLambertMaterial({ color: 0xd9dee6, emissive: 0x444a55 });
  for (let i = 0; i < 4; i++) {
    const knife = new THREE.Group();
    knife.add(box(0.06, 0.22, 0.05, M(0x2b2b2b), 0, 0.1, 0.1));
    const blade = box(0.03, 0.5, 0.11, bladeMat, 0, -0.24, 0.1);
    knife.add(blade);
    knife.position.set(-0.75 + i * 0.5, 1.62, 0);
    g.add(knife);
  }
  return g;
}
function buildCorn(golden = false) {
  const g = new THREE.Group();
  const cob = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 4, 10),
    golden ? new THREE.MeshLambertMaterial({ color: 0xffd23e, emissive: 0xa86e00 }) : M(0xf2b13a));
  cob.rotation.z = 0.6;
  g.add(cob);
  const husk = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 8), M(0x5d8f3e));
  husk.position.set(-0.16, -0.22, 0);
  husk.rotation.z = 2.6;
  g.add(husk);
  return g;
}
function buildPumpkin() {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 9), M(0xe07b24));
  p.scale.y = 0.78;
  g.add(p);
  g.add(box(0.09, 0.16, 0.09, M(0x4a7028), 0, 0.26, 0));
  return g;
}

const DEFS = {
  hay:       { kind: 'jump',   build: () => buildHay(),       stages: [0, 1],    pool: 10 },
  fence:     { kind: 'jump',   build: () => buildFence(),     stages: [0, 1],    pool: 10 },
  crate:     { kind: 'jump',   build: () => buildCrate(),     stages: [1, 2],    pool: 8 },
  branch:    { kind: 'slide',  build: () => buildBranch(),    stages: [0, 1],    pool: 8 },
  table:     { kind: 'slide',  build: () => buildTable(),     stages: [1, 2],    pool: 6 },
  kniferack: { kind: 'slide',  build: () => buildKnifeRack(), stages: [2],       pool: 6 },
  oven:      { kind: 'block',  build: () => buildOven(),      stages: [2],       pool: 6 },
  corn:      { kind: 'pickup', build: () => buildCorn(false), stages: [0, 1, 2], pool: 26, value: 25 },
  pumpkin:   { kind: 'pickup', build: () => buildPumpkin(),   stages: [0, 1, 2], pool: 12, value: 15 },
  goldcorn:  { kind: 'pickup', build: () => buildCorn(true),  stages: [0, 1, 2], pool: 4,  value: 100 },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Obstacles {
  constructor(scene, seed = 20261126) {
    this.scene = scene;
    this.seed = seed;
    this.pools = {};
    for (const [type, def] of Object.entries(DEFS)) {
      this.pools[type] = [];
      for (let i = 0; i < def.pool; i++) {
        const group = def.build();
        group.visible = false;
        scene.add(group);
        this.pools[type].push({
          type, kind: def.kind, value: def.value || 0, group,
          active: false, lane: 0, dist: 0, y: 0.55, resolved: false, phase: Math.random() * 6,
        });
      }
    }
    this.reset();
  }

  reset() {
    this.rng = mulberry32(this.seed);
    for (const pool of Object.values(this.pools)) for (const it of pool) { it.active = false; it.group.visible = false; }
    this.nextSpawn = 55;   // first obstacle row ~55 m in — a gentle on-ramp
  }

  obtain(type) {
    for (const it of this.pools[type]) if (!it.active) return it;
    return null;
  }

  place(type, lane, dist, y = 0.55) {
    const it = this.obtain(type);
    if (!it) return null;
    it.active = true; it.resolved = false;
    it.lane = lane; it.dist = dist; it.y = y;
    it.group.visible = true;
    return it;
  }

  release(it) {
    it.active = false;
    it.group.visible = false;
  }

  typesFor(kind, stage) {
    return Object.entries(DEFS)
      .filter(([, d]) => d.kind === kind && d.stages.includes(stage))
      .map(([t]) => t);
  }

  spawnRow(dist) {
    const rng = this.rng;
    const stage = stageIndexAt(dist);
    const lanes = [0, 1, 2];
    const pickLane = () => lanes.splice(Math.floor(rng() * lanes.length), 1)[0];
    const roll = rng();

    if (roll < 0.16) {
      // Pickup line (breather): 4-5 pickups down one lane, maybe a golden corn.
      const lane = pickLane();
      const golden = rng() < 0.22;
      const n = 4 + Math.floor(rng() * 2);
      for (let i = 0; i < n; i++) {
        const type = golden && i === 2 ? 'goldcorn' : (rng() < 0.7 ? 'corn' : 'pumpkin');
        this.place(type, lane, dist + i * 3.2);
      }
      return 12 + n * 3.2;
    }

    if (roll < 0.34) {
      // Jump obstacle with a pickup arc over it.
      const lane = pickLane();
      const jumps = this.typesFor('jump', stage);
      this.place(jumps[Math.floor(rng() * jumps.length)], lane, dist);
      this.place('corn', lane, dist - 3.4, 0.8);
      this.place('corn', lane, dist, 1.65);
      this.place('corn', lane, dist + 3.4, 0.8);
      if (rng() < 0.6) this.place(rng() < 0.7 ? 'corn' : 'pumpkin', pickLane(), dist);
      return 15;
    }

    if (roll < 0.52) {
      // Two lanes blocked with the same verb — always one clean lane.
      const kind = rng() < 0.55 ? 'jump' : 'slide';
      const types = this.typesFor(kind, stage);
      for (let i = 0; i < 2; i++) this.place(types[Math.floor(rng() * types.length)], pickLane(), dist);
      if (rng() < 0.5) this.place('corn', lanes[0], dist);
      return 16;
    }

    if (roll < 0.72 && stage === 2) {
      // Kitchen special: oven blocks one lane, slide or jump beside it.
      this.place('oven', pickLane(), dist);
      const kind = rng() < 0.5 ? 'slide' : 'jump';
      const types = this.typesFor(kind, stage);
      this.place(types[Math.floor(rng() * types.length)], pickLane(), dist);
      return 17;
    }

    // Single obstacle + a pickup tease in another lane.
    const kinds = ['jump', 'slide'];
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const types = this.typesFor(kind, stage);
    this.place(types[Math.floor(rng() * types.length)], pickLane(), dist);
    if (rng() < 0.75) {
      const lane = pickLane();
      this.place(rng() < 0.7 ? 'corn' : 'pumpkin', lane, dist - 2);
      this.place('corn', lane, dist + 2);
    }
    return 14;
  }

  update(dt, dist, speed) {
    // Spawn ahead.
    while (this.nextSpawn < dist + 130 && this.nextSpawn < 985) {
      const used = this.spawnRow(this.nextSpawn);
      const density = Math.min(1, this.nextSpawn / 700);
      const gap = (26 - 12 * density) * (0.85 + this.rng() * 0.4);
      this.nextSpawn += Math.max(used, gap);
    }
    // Position + animate + recycle.
    for (const pool of Object.values(this.pools)) {
      for (const it of pool) {
        if (!it.active) continue;
        const z = dist - it.dist;
        if (z > 14) { this.release(it); continue; }
        it.group.position.set(LANE_X[it.lane], it.kind === 'pickup' ? it.y : 0, z);
        if (it.kind === 'pickup') {
          it.group.rotation.y += dt * 2.6;
          it.group.position.y = it.y + Math.sin(performance.now() / 300 + it.phase) * 0.07;
        }
        if (it.type === 'oven') {
          const flame = it.group.getObjectByName('flame');
          if (flame) { const s = 1 + Math.sin(performance.now() / 90 + it.phase) * 0.25; flame.scale.set(s, s, s); }
        }
      }
    }
  }

  forEachActive(cb) {
    for (const pool of Object.values(this.pools)) for (const it of pool) if (it.active) cb(it);
  }
}
