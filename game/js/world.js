// world.js — the track and everything around it.
// 11 recycled 20 m segments carry the ground + scenery; the stage theme is
// chosen per segment from its run-distance (farmyard → porch → kitchen) and
// the sky/fog palette lerps smoothly between stages. Includes falling
// autumn leaves, foot dust, and the Freedom Gate at 1,000 m.

export const STAGES = [
  { name: 'The Farmyard', sub: 'Mind the fences!', from: 0 },
  { name: 'The Farmhouse Porch', sub: 'Watch for crates!', from: 350 },
  { name: 'The Kitchen', sub: 'Ovens! Knives! RUN!', from: 700 },
];
export const GATE_DIST = 1000;
export const LANE_X = [-2.3, 0, 2.3];

const SEG_LEN = 20;
const SEG_COUNT = 11;

const M = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(draw, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const checkerTex = canvasTexture((g, s) => {
  g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#3a3f4a';
  g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
});
checkerTex.repeat.set(3, 8);
const plankTex = canvasTexture((g, s) => {
  g.fillStyle = '#9a6a42'; g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(70,40,15,0.55)';
  for (let i = 0; i < 4; i++) g.fillRect(0, i * s / 4, s, 3);
  g.fillStyle = 'rgba(255,220,170,0.10)';
  for (let i = 0; i < 26; i++) g.fillRect(Math.random() * s, Math.random() * s, 14, 2);
});
plankTex.repeat.set(2, 6);
const dirtTex = canvasTexture((g, s) => {
  g.fillStyle = '#9a7b4f'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(80,55,25,0.25)' : 'rgba(210,180,130,0.22)';
    g.fillRect(Math.random() * s, Math.random() * s, 3, 3);
  }
});
dirtTex.repeat.set(2, 6);

const PALETTES = [
  { sky: new THREE.Color(0x8fc1e9), fog: new THREE.Color(0xa9c8e2), side: 0x77a047 },
  { sky: new THREE.Color(0xf0b478), fog: new THREE.Color(0xeac49c), side: 0x9a6a42 },
  { sky: new THREE.Color(0x4c3a28), fog: new THREE.Color(0x5f4a33), side: 0x6e5a44 },
];

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

// ---- scenery builders (shared materials, fresh groups per segment) ----
const MAT = {
  barnRed: M(0xa33327), barnRoof: M(0x6e4a2f), wood: M(0x8a5a30), woodDark: M(0x5f3d1e),
  cornGreen: M(0x5d8f3e), cornGold: M(0xe8b13a), leafOrange: M(0xd2691e), leafRed: M(0xb03a24),
  leafYellow: M(0xe0a52e), trunk: M(0x5f4126), hay: M(0xd9a441), pumpkin: M(0xe07b24),
  stone: M(0x9a958c), metal: M(0xb9c0c9), cream: M(0xf0e6d2), counter: M(0x7a4a2c),
};

function buildBarn(rng) {
  const g = new THREE.Group();
  g.add(box(7, 4.4, 6, MAT.barnRed, 0, 2.2, 0));
  const roof = box(8, 0.3, 4.4, MAT.barnRoof, 0, 5.1, -1.6); roof.rotation.x = 0.6; g.add(roof);
  const roof2 = box(8, 0.3, 4.4, MAT.barnRoof, 0, 5.1, 1.6); roof2.rotation.x = -0.6; g.add(roof2);
  g.add(box(2.4, 3, 0.15, MAT.woodDark, 0, 1.5, 3.05));
  g.add(box(1.8, 1.4, 0.15, MAT.cream, 0, 3.4, 3.05));
  return g;
}
function buildTree(rng) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.6, 8), MAT.trunk);
  trunk.position.y = 1.3; g.add(trunk);
  const cols = [MAT.leafOrange, MAT.leafRed, MAT.leafYellow];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.1 + rng() * 0.7, 10, 8), cols[i % 3]);
    s.position.set((rng() - 0.5) * 1.6, 3 + rng() * 1.1, (rng() - 0.5) * 1.6);
    g.add(s);
  }
  return g;
}
function buildCornRow(rng) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const stalk = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.4, 6), MAT.cornGreen);
    stem.position.y = 1.2; stalk.add(stem);
    const cob = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.3, 3, 8), MAT.cornGold);
    cob.position.set(0.16, 1.5, 0); cob.rotation.z = 0.5; stalk.add(cob);
    const leaf = box(0.06, 1.1, 0.3, MAT.cornGreen, -0.2, 1.7, 0); leaf.rotation.z = 0.7; stalk.add(leaf);
    stalk.position.set((rng() - 0.5) * 0.7, 0, i * 1.1 - 2.2);
    g.add(stalk);
  }
  return g;
}
function buildHaystack(rng) {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.4, 10), MAT.hay);
  cone.position.y = 1.2; g.add(cone);
  return g;
}
function buildPumpkins(rng) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.34 + rng() * 0.2, 10, 8), MAT.pumpkin);
    p.scale.y = 0.75;
    p.position.set((rng() - 0.5) * 1.6, 0.26, (rng() - 0.5) * 1.6);
    g.add(p);
  }
  return g;
}
function buildCrateStack(rng) {
  const g = new THREE.Group();
  const n = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) g.add(box(1.05, 1.05, 1.05, i % 2 ? MAT.wood : MAT.woodDark, (rng() - 0.5) * 0.3, 0.53 + i * 1.02, (rng() - 0.5) * 0.3));
  return g;
}
function buildBarrel(rng) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.15, 12), MAT.wood);
  b.position.y = 0.58; g.add(b);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.1, 12), MAT.metal);
  band.position.y = 0.85; g.add(band);
  return g;
}
function buildCabinet(rng) {
  const g = new THREE.Group();
  g.add(box(3.4, 1.5, 0.8, MAT.counter, 0, 3.4, 0));
  g.add(box(1.5, 1.1, 0.1, MAT.cream, -0.8, 3.4, 0.42));
  g.add(box(1.5, 1.1, 0.1, MAT.cream, 0.8, 3.4, 0.42));
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 14), MAT.metal);
  pan.position.set(1.2, 2.4, 0.3); g.add(pan);
  return g;
}
function buildFridge(rng) {
  const g = new THREE.Group();
  g.add(box(1.7, 3.4, 1.1, M(0xdfe5ea), 0, 1.7, 0));
  g.add(box(0.08, 0.7, 0.08, MAT.metal, 0.6, 2.1, 0.6));
  return g;
}

const FARM_PROPS = [buildBarn, buildTree, buildCornRow, buildHaystack, buildPumpkins];
const PORCH_PROPS = [buildCrateStack, buildBarrel, buildTree, buildPumpkins];
const KITCHEN_PROPS = [buildCabinet, buildFridge, buildCrateStack];

export function stageIndexAt(dist) {
  if (dist >= STAGES[2].from) return 2;
  if (dist >= STAGES[1].from) return 1;
  return 0;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    scene.fog = new THREE.Fog(0xa9c8e2, 30, 150);
    scene.background = new THREE.Color(0x8fc1e9);

    // Lights.
    this.sun = new THREE.DirectionalLight(0xfff1d6, 1.15);
    this.sun.position.set(6, 14, 6);
    scene.add(this.sun);
    scene.add(new THREE.AmbientLight(0xffe8c8, 0.55));
    this.hemi = new THREE.HemisphereLight(0xbfd9ff, 0x8a6a44, 0.35);
    scene.add(this.hemi);

    // Segments.
    this.segments = [];
    for (let i = 0; i < SEG_COUNT; i++) {
      const group = new THREE.Group();
      const trackMat = new THREE.MeshLambertMaterial({ map: dirtTex });
      const track = new THREE.Mesh(new THREE.PlaneGeometry(7.6, SEG_LEN), trackMat);
      track.rotation.x = -Math.PI / 2;
      group.add(track);
      const sideMat = new THREE.MeshLambertMaterial({ color: 0x77a047 });
      const sideGeo = new THREE.PlaneGeometry(46, SEG_LEN);
      for (const sx of [-1, 1]) {
        const side = new THREE.Mesh(sideGeo, sideMat);
        side.rotation.x = -Math.PI / 2;
        side.position.set(sx * (3.8 + 23), 0, 0);
        group.add(side);
      }
      const decor = new THREE.Group();
      group.add(decor);
      scene.add(group);
      this.segments.push({ group, decor, trackMat, sideMat, startDist: i * SEG_LEN, stage: -1 });
    }

    // Freedom Gate.
    this.gate = this.buildGate();
    scene.add(this.gate);

    // Falling leaves (Points).
    const leafCount = 240;
    this.leafPos = new Float32Array(leafCount * 3);
    this.leafVel = new Float32Array(leafCount * 2);
    for (let i = 0; i < leafCount; i++) {
      this.leafPos[i * 3] = (Math.random() - 0.5) * 44;
      this.leafPos[i * 3 + 1] = Math.random() * 12;
      this.leafPos[i * 3 + 2] = -Math.random() * 120 + 10;
      this.leafVel[i * 2] = 0.5 + Math.random();
      this.leafVel[i * 2 + 1] = Math.random() * Math.PI * 2;
    }
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.BufferAttribute(this.leafPos, 3));
    this.leaves = new THREE.Points(leafGeo, new THREE.PointsMaterial({
      color: 0xe07b24, size: 0.28, transparent: true, opacity: 0.85, sizeAttenuation: true,
    }));
    scene.add(this.leaves);

    // Foot dust (Points).
    const dustCount = 90;
    this.dustPos = new Float32Array(dustCount * 3);
    this.dustLife = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) { this.dustPos[i * 3 + 1] = -10; }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    this.dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0xd8c39a, size: 0.3, transparent: true, opacity: 0.5, sizeAttenuation: true,
    }));
    scene.add(this.dust);
    this.dustIdx = 0;

    this.reset(0);
  }

  buildGate() {
    const g = new THREE.Group();
    const post = M(0x2e7d1e), banner = M(0xf2f7e8);
    for (const sx of [-1, 1]) {
      g.add(box(0.5, 5.6, 0.5, post, sx * 4.4, 2.8, 0));
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), M(0xffc93c));
      ball.position.set(sx * 4.4, 5.9, 0);
      g.add(ball);
    }
    g.add(box(9.6, 1.15, 0.4, banner, 0, 5.2, 0));
    g.add(box(9.6, 0.28, 0.42, M(0xd42a20), 0, 4.55, 0));
    // Bunting triangles.
    for (let i = 0; i < 7; i++) {
      const tri = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 4),
        M([0xd42a20, 0xf2a007, 0x2e7d6b][i % 3]));
      tri.rotation.x = Math.PI;
      tri.position.set(-3.6 + i * 1.2, 4.2, 0);
      g.add(tri);
    }
    return g;
  }

  // Fill a segment's decor for the stage at its start distance.
  decorate(seg) {
    const stage = stageIndexAt(seg.startDist);
    seg.stage = stage;
    while (seg.decor.children.length) seg.decor.remove(seg.decor.children[0]);
    const rng = mulberry32(Math.floor(seg.startDist) * 7919 + 13);
    const decor = seg.decor;

    if (stage === 0) {
      seg.trackMat.map = dirtTex; seg.trackMat.color.setHex(0xffffff);
      seg.sideMat.color.setHex(PALETTES[0].side);
      // Fence rails along both edges.
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 4; i++) decor.add(box(0.14, 0.95, 0.14, MAT.wood, sx * 4.1, 0.48, -7.5 + i * 5));
        const rail = box(0.08, 0.12, SEG_LEN, MAT.wood, sx * 4.1, 0.78, 0); decor.add(rail);
        const rail2 = box(0.08, 0.12, SEG_LEN, MAT.wood, sx * 4.1, 0.4, 0); decor.add(rail2);
      }
    } else if (stage === 1) {
      seg.trackMat.map = plankTex; seg.trackMat.color.setHex(0xffffff);
      seg.sideMat.color.setHex(PALETTES[1].side);
      // Porch posts + roof edge + railing.
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) decor.add(box(0.24, 4.4, 0.24, MAT.woodDark, sx * 5.4, 2.2, -6.6 + i * 6.6));
        decor.add(box(0.3, 0.35, SEG_LEN, MAT.woodDark, sx * 5.4, 4.5, 0));
        for (let i = 0; i < 5; i++) decor.add(box(0.1, 0.8, 0.1, MAT.wood, sx * 4.15, 0.4, -8 + i * 4));
        decor.add(box(0.07, 0.1, SEG_LEN, MAT.wood, sx * 4.15, 0.82, 0));
      }
    } else {
      seg.trackMat.map = checkerTex; seg.trackMat.color.setHex(0xffffff);
      seg.sideMat.color.setHex(PALETTES[2].side);
      // Kitchen: counters along both sides + ceiling so it feels indoors.
      for (const sx of [-1, 1]) {
        decor.add(box(1.6, 1.05, SEG_LEN, MAT.counter, sx * 4.9, 0.53, 0));
        decor.add(box(1.8, 0.1, SEG_LEN, MAT.cream, sx * 4.9, 1.1, 0));
        decor.add(box(2.2, 5.4, 0.4, M(0x8a6f52), sx * 6.4, 2.7, 0));
      }
      decor.add(box(15, 0.3, SEG_LEN, M(0x54432c), 0, 5.6, 0));
    }
    seg.trackMat.needsUpdate = true;

    // Random props set back from the track.
    const props = [FARM_PROPS, PORCH_PROPS, KITCHEN_PROPS][stage];
    const n = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const builder = props[Math.floor(rng() * props.length)];
      const prop = builder(rng);
      const sx = rng() > 0.5 ? 1 : -1;
      prop.position.set(sx * (7.5 + rng() * 7), 0, (rng() - 0.5) * (SEG_LEN - 4));
      prop.rotation.y = rng() * Math.PI * 2;
      if (stage === 2) { prop.position.x = sx * 6.2; prop.position.y = 0; prop.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2; }
      decor.add(prop);
    }
  }

  reset(dist) {
    for (let i = 0; i < SEG_COUNT; i++) {
      const seg = this.segments[i];
      // Start one segment behind the player so the ground also covers the
      // strip under and behind the camera (z up to +SEG_LEN).
      seg.startDist = dist - SEG_LEN + i * SEG_LEN;
      this.decorate(seg);
    }
    this.update(0, 0, dist);
  }

  spawnDust(x, z) {
    const i = this.dustIdx;
    this.dustIdx = (this.dustIdx + 1) % 90;
    this.dustPos[i * 3] = x + (Math.random() - 0.5) * 0.5;
    this.dustPos[i * 3 + 1] = 0.15;
    this.dustPos[i * 3 + 2] = z + 0.3;
    this.dustLife[i] = 0.55;
  }

  // dist = current run distance; turkeyX for dust emission is handled by caller.
  update(dt, speed, dist) {
    for (const seg of this.segments) {
      while (seg.startDist + SEG_LEN < dist - 15) {
        seg.startDist += SEG_LEN * SEG_COUNT;
        this.decorate(seg);
      }
      seg.group.position.z = dist - seg.startDist - SEG_LEN / 2;
    }

    // Gate.
    this.gate.position.z = dist - GATE_DIST;
    this.gate.visible = dist > GATE_DIST - 190;

    // Sky/fog palette: lerp within 40 m before each boundary.
    const blend = (from, to, start) => {
      const t = THREE.MathUtils.clamp((dist - (start - 40)) / 40, 0, 1);
      return { sky: PALETTES[from].sky.clone().lerp(PALETTES[to].sky, t), fog: PALETTES[from].fog.clone().lerp(PALETTES[to].fog, t) };
    };
    let pal;
    if (dist < STAGES[1].from) pal = blend(0, 1, STAGES[1].from);
    else if (dist < STAGES[2].from) pal = blend(1, 2, STAGES[2].from);
    else pal = { sky: PALETTES[2].sky, fog: PALETTES[2].fog };
    this.scene.background.copy(pal.sky);
    this.scene.fog.color.copy(pal.fog);
    const indoor = stageIndexAt(dist) === 2 ? 0.75 : 1.0;
    this.sun.intensity = 1.15 * indoor;

    // Leaves fall + drift toward the camera.
    if (dt > 0) {
      const p = this.leafPos;
      for (let i = 0; i < p.length / 3; i++) {
        this.leafVel[i * 2 + 1] += dt * 2;
        p[i * 3] += Math.sin(this.leafVel[i * 2 + 1]) * dt * 0.8;
        p[i * 3 + 1] -= this.leafVel[i * 2] * dt;
        p[i * 3 + 2] += speed * dt;
        if (p[i * 3 + 1] < 0) p[i * 3 + 1] = 10 + Math.random() * 3;
        if (p[i * 3 + 2] > 12) { p[i * 3 + 2] = -115 - Math.random() * 10; p[i * 3] = (Math.random() - 0.5) * 44; }
      }
      this.leaves.geometry.attributes.position.needsUpdate = true;

      // Dust puffs rise, expand, fade.
      const dp = this.dustPos;
      for (let i = 0; i < 90; i++) {
        if (this.dustLife[i] > 0) {
          this.dustLife[i] -= dt;
          dp[i * 3 + 1] += dt * 0.7;
          dp[i * 3 + 2] += speed * dt * 0.9;
          if (this.dustLife[i] <= 0) dp[i * 3 + 1] = -10;
        }
      }
      this.dust.geometry.attributes.position.needsUpdate = true;
    }
  }
}
