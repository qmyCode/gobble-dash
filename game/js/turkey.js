// turkey.js — the hero: a turkey built from Three.js primitives.
// Body, neck + head, beak, red wattle + snood, a fanned tail of feather
// planes, wings and legs. Animated procedurally: run cycle with bob and
// squash-stretch, jump pose (wings out, legs tucked), slide pose (body
// pitched flat, tail up), and a panic wing-flap when the farmer is close.

const M = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });

export class Turkey {
  constructor() {
    this.group = new THREE.Group();
    this.body = new THREE.Group();      // squash/stretch applies here
    this.group.add(this.body);

    const brown = M(0x8a5a2b);
    const darkBrown = M(0x6e421c);
    const cream = M(0xf3e2c7);

    // Body — a plump sphere, slightly squashed.
    const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.52, 20, 16), brown);
    bodyMesh.scale.set(0.92, 0.88, 1.18);
    bodyMesh.position.y = 0.62;
    this.body.add(bodyMesh);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 14), cream);
    belly.scale.set(0.8, 0.75, 1.0);
    belly.position.set(0, 0.55, 0.14);
    this.body.add(belly);

    // Neck + head.
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.82, 0.48);
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.42, 10), M(0x9db8c9));
    neckMesh.position.y = 0.18;
    neckMesh.rotation.x = 0.25;
    this.neck.add(neckMesh);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), M(0xaecadb));
    head.position.set(0, 0.44, 0.10);
    this.neck.add(head);
    // Eyes.
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), M(0x14100a));
      eye.position.set(0.13 * sx, 0.50, 0.24);
      this.neck.add(eye);
    }
    // Beak.
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 10), M(0xf2a007));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.42, 0.36);
    this.neck.add(beak);
    // Snood (the red dangly bit over the beak) + wattle.
    const snood = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), M(0xd42a20));
    snood.scale.set(0.7, 1.7, 0.7);
    snood.position.set(0.03, 0.34, 0.30);
    this.neck.add(snood);
    const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M(0xd42a20));
    wattle.scale.set(0.9, 1.25, 0.55);
    wattle.position.set(0, 0.16, 0.16);
    this.neck.add(wattle);
    this.body.add(this.neck);

    // Tail fan — feather planes fanned behind, iridescent tips.
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.78, -0.52);
    const featherGeo = new THREE.BoxGeometry(0.17, 0.78, 0.03);
    const tipGeo = new THREE.BoxGeometry(0.17, 0.16, 0.035);
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 1.9;               // fan spread
      const feather = new THREE.Group();
      const shaft = new THREE.Mesh(featherGeo, darkBrown);
      shaft.position.y = 0.36;
      feather.add(shaft);
      const tip = new THREE.Mesh(tipGeo, M(i % 2 ? 0x2e7d6b : 0x8a5a2b));
      tip.position.y = 0.72;
      feather.add(tip);
      feather.rotation.z = a;
      feather.rotation.x = -0.5;
      feather.position.x = Math.sin(a) * 0.10;
      this.tail.add(feather);
    }
    this.body.add(this.tail);

    // Wings.
    this.wingL = new THREE.Group();
    this.wingR = new THREE.Group();
    const wingGeo = new THREE.BoxGeometry(0.08, 0.34, 0.52);
    for (const [wing, sx] of [[this.wingL, -1], [this.wingR, 1]]) {
      const w = new THREE.Mesh(wingGeo, darkBrown);
      w.position.set(0.05 * sx, -0.14, -0.02);
      wing.add(w);
      wing.position.set(0.46 * sx, 0.78, 0.05);
      this.body.add(wing);
    }

    // Legs (pivot at hip so they can swing).
    this.legL = new THREE.Group();
    this.legR = new THREE.Group();
    const legGeo = new THREE.CylinderGeometry(0.035, 0.03, 0.5, 8);
    const footGeo = new THREE.BoxGeometry(0.16, 0.04, 0.26);
    for (const [leg, sx] of [[this.legL, -1], [this.legR, 1]]) {
      const l = new THREE.Mesh(legGeo, M(0xd98a2b));
      l.position.y = -0.25;
      leg.add(l);
      const foot = new THREE.Mesh(footGeo, M(0xd98a2b));
      foot.position.set(0, -0.5, 0.05);
      leg.add(foot);
      leg.position.set(0.2 * sx, 0.34, 0);
      this.group.add(leg);
    }

    this.runPhase = 0;
  }

  // pose: { speed, grounded, jumping, sliding, panic (0..1), dt }
  update(dt, pose) {
    const t = performance.now() / 1000;
    // Reset transforms.
    this.body.position.y = 0;
    this.body.rotation.set(0, 0, 0);
    this.body.scale.set(1, 1, 1);
    this.tail.rotation.x = 0;

    if (pose.sliding) {
      // Flat and low: body pitched forward, tail kicked up, legs forward.
      this.body.rotation.x = 0.9;
      this.body.position.y = -0.18;
      this.body.scale.set(1, 0.82, 1.12);
      this.tail.rotation.x = -0.7;
      this.legL.rotation.x = -1.2; this.legR.rotation.x = -1.0;
      this.wingL.rotation.z = 0.5; this.wingR.rotation.z = -0.5;
      this.neck.rotation.x = -0.5;
      return;
    }

    if (!pose.grounded) {
      // Airborne: wings spread and flapping, legs tucked, slight stretch.
      const flap = Math.sin(t * 26) * 0.55;
      this.wingL.rotation.z = -0.9 - flap;
      this.wingR.rotation.z = 0.9 + flap;
      this.legL.rotation.x = 0.7; this.legR.rotation.x = 0.9;
      this.body.scale.set(0.96, 1.05, 1.0);
      this.neck.rotation.x = -0.15;
      this.tail.rotation.x = 0.25;
      return;
    }

    // Running on the ground.
    const freq = 6 + pose.speed * 0.55;
    this.runPhase += dt * freq;
    const s = Math.sin(this.runPhase);
    const c = Math.cos(this.runPhase);
    this.legL.rotation.x = s * 0.95;
    this.legR.rotation.x = -s * 0.95;
    this.body.position.y = Math.abs(c) * 0.07;
    // Squash & stretch synced to the stride.
    const sq = 1 + s * 0.045;
    this.body.scale.set(2 - sq > 1.05 ? 1.02 : 1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    this.neck.rotation.x = c * 0.10 - 0.05;
    this.neck.rotation.y = s * 0.05;
    this.tail.rotation.x = Math.sin(this.runPhase * 0.5) * 0.06;
    // Wings: tucked while calm, flapping with panic.
    const flapAmp = 0.12 + pose.panic * 0.85;
    const flap = Math.sin(t * (10 + pose.panic * 18)) * flapAmp;
    this.wingL.rotation.z = 0.25 + flap;
    this.wingR.rotation.z = -0.25 - flap;
  }
}
