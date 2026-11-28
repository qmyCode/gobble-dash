// farmer.js — the chaser: a farmer built from primitives (denim overalls,
// red plaid shirt, straw hat, carving knife in hand). Procedural run cycle;
// the chase gap itself lives in main.js — this class only poses the model
// (run, lunge for the catch, triumphant grab pose).

const M = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });

export class Farmer {
  constructor() {
    this.group = new THREE.Group();
    const denim = M(0x2e4d8f);
    const skin = M(0xe8b08a);
    const red = M(0xb03024);
    const redDark = M(0x8c2318);

    // Legs (overalls) with boots.
    this.legL = new THREE.Group();
    this.legR = new THREE.Group();
    const legGeo = new THREE.BoxGeometry(0.24, 0.78, 0.28);
    const bootGeo = new THREE.BoxGeometry(0.26, 0.14, 0.44);
    for (const [leg, sx] of [[this.legL, -1], [this.legR, 1]]) {
      const l = new THREE.Mesh(legGeo, denim);
      l.position.y = -0.42;
      leg.add(l);
      const boot = new THREE.Mesh(bootGeo, M(0x4a2c14));
      boot.position.set(0, -0.84, 0.07);
      leg.add(boot);
      leg.position.set(0.21 * sx, 0.92, 0);
      this.group.add(leg);
    }

    // Torso: overalls bib + plaid shirt (two-tone boxes read as plaid at speed).
    const torso = new THREE.Group();
    torso.position.y = 0.92;
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.4), denim);
    hips.position.y = 0.1;
    torso.add(hips);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.62, 0.42), red);
    chest.position.y = 0.55;
    torso.add(chest);
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.05), denim);
    bib.position.set(0, 0.48, 0.22);
    torso.add(bib);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.44), redDark);
    stripe.position.y = 0.62;
    torso.add(stripe);
    this.group.add(torso);
    this.torso = torso;

    // Arms. Right arm carries the carving knife.
    this.armL = new THREE.Group();
    this.armR = new THREE.Group();
    const armGeo = new THREE.BoxGeometry(0.19, 0.66, 0.21);
    for (const [arm, sx] of [[this.armL, -1], [this.armR, 1]]) {
      const a = new THREE.Mesh(armGeo, red);
      a.position.y = -0.3;
      arm.add(a);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skin);
      hand.position.y = -0.66;
      arm.add(hand);
      arm.position.set(0.45 * sx, 1.42, 0);
      this.group.add(arm);
    }
    // Carving knife in the right hand: handle + long blade.
    const knife = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), M(0x5a3a1a));
    knife.add(handle);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.52, 0.13),
      new THREE.MeshLambertMaterial({ color: 0xd9dee6, emissive: 0x555c66 }));
    blade.position.y = 0.36;
    knife.add(blade);
    knife.position.set(0, -0.72, 0.05);
    knife.rotation.x = 0.5;
    this.armR.add(knife);

    // Head + straw hat.
    const headG = new THREE.Group();
    headG.position.y = 1.86;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), skin);
    headG.add(head);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), skin);
    nose.position.set(0, -0.02, 0.24);
    headG.add(nose);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.05, 18), M(0xe3c565));
    brim.position.y = 0.14;
    headG.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.22, 14), M(0xd9b84a));
    crown.position.y = 0.26;
    headG.add(crown);
    this.group.add(headG);
    this.head = headG;

    this.runPhase = 0;
  }

  // mode: 'run' | 'lunge' | 'caught'
  update(dt, speed, mode = 'run') {
    if (mode === 'caught') {
      // Triumphant: arms up, knife waving, little victory bounce.
      const b = Math.abs(Math.sin(performance.now() / 130)) * 0.12;
      this.group.position.y = b;
      this.armL.rotation.x = -2.6; this.armR.rotation.x = -2.9;
      this.legL.rotation.x = 0.15; this.legR.rotation.x = -0.15;
      return;
    }
    this.runPhase += dt * (7 + speed * 0.5);
    const s = Math.sin(this.runPhase);
    this.legL.rotation.x = s * 0.85;
    this.legR.rotation.x = -s * 0.85;
    this.armL.rotation.x = -s * 0.7;
    // Right arm pumps the knife while running; lunges forward on a catch dive.
    this.armR.rotation.x = mode === 'lunge' ? -1.5 + Math.sin(performance.now() / 60) * 0.15 : s * 0.7 - 0.3;
    this.torso.rotation.x = mode === 'lunge' ? 0.45 : 0.14;
    this.group.position.y = Math.abs(Math.cos(this.runPhase)) * 0.06;
    this.head.rotation.x = mode === 'lunge' ? 0.3 : 0.08;
  }
}
