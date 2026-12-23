// 하늘고래: 오른쪽 끝 연못에서 솟아올라 마을을 한 바퀴 돌고 돌아간다
// 지금은 로컬에서 보는 미리보기 (main.js 가 localhost 에서만 불러온다)
import * as THREE from 'three';
import { haloTexture, canvasTexture } from './tree.js';

const TAU = Math.PI * 2;
const POND = new THREE.Vector3(23, 0, -23);
const GLOW = 2.5; // 연못이 빛나는 시간(초)
const FLIGHT = 22; // 날아다니는 시간
const PATH = new THREE.CatmullRomCurve3([
  [23, -7, -23], [22, 6, -20], [18, 10, -6], [10, 11, 10], [-6, 11, 11],
  [-13, 10, -3], [-4, 10, -15], [12, 9, -21], [21, 5, -23], [23, -7, -23],
].map((p) => new THREE.Vector3(...p)));

export function createWhale({ scene, focus, release }) {
  const solid = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra });
  const back = solid(0x5f8fe0, { emissive: 0x1b3f8a, emissiveIntensity: 0.35 });
  const belly = solid(0xdbe8ff, { emissive: 0x6f8fc8, emissiveIntensity: 0.25 });
  const part = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // ───── 몸: 머리가 +z ─────
  const whale = new THREE.Group();
  whale.userData.dynamic = true;
  whale.visible = false;
  scene.add(whale);
  const profile = [[0.02, -3.6], [0.28, -3], [0.55, -2.2], [1.05, -1], [1.45, 0.4], [1.55, 1.6], [1.35, 2.6], [0.85, 3.25], [0.02, 3.55]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const body = (material, start, length) => {
    const m = part(whale, new THREE.LatheGeometry(profile, 28, start, length).rotateX(Math.PI / 2), material);
    m.scale.y = 0.82;
  };
  body(back, Math.PI * 0.5, Math.PI); // 등
  body(belly, -Math.PI * 0.5, Math.PI); // 배
  const eye = solid(0x0d1330, { roughness: 0.2 });
  for (const side of [-1, 1]) {
    part(whale, new THREE.SphereGeometry(0.17, 12, 10), eye, side * 1.3, -0.05, 2.35);
    part(whale, new THREE.SphereGeometry(0.055, 8, 6), solid(0xffffff, { emissive: 0xffffff }), side * 1.45, 0.02, 2.4);
  }
  const fin = (points, depth) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.05, bevelSegments: 2 }).rotateX(Math.PI / 2);
  };
  const flippers = [-1, 1].map((side) => {
    const g = new THREE.Group();
    g.position.set(side * 1.2, -0.55, 1);
    whale.add(g);
    part(g, fin([[0, 0.45], [side * 1.2, 0], [side * 2.1, -1.1], [side * 0.9, -0.75], [0, -0.35]], 0.1), back);
    return g;
  });
  const tail = new THREE.Group();
  tail.position.z = -3.3;
  whale.add(tail);
  part(tail, fin([[0, 0.3], [0.7, -0.1], [1.9, -1.05], [0.75, -0.9], [0, -0.5], [-0.75, -0.9], [-1.9, -1.05], [-0.7, -0.1]], 0.12), back, 0, 0.06);
  part(whale, fin([[0, 0.5], [0.12, -0.3], [-0.12, -0.3]], 0.6), back, 0, 1.55, -1.3);
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture('140, 210, 255'), transparent: true, depthWrite: false, opacity: 0.45 }));
  aura.scale.setScalar(11);
  whale.add(aura);

  // ───── 연못의 빛, 물보라, 따라오는 반짝임 ─────
  const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture('150, 245, 255'), transparent: true, depthWrite: false }));
  light.position.set(POND.x, 1, POND.z);
  light.visible = false;
  scene.add(light);
  const ripples = [0, 1, 2].map(() => {
    const ring = part(scene, new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xc8fbff, transparent: true, depthWrite: false }), POND.x, 0.14, POND.z);
    ring.rotation.x = -Math.PI / 2;
    ring.castShadow = false;
    ring.visible = false;
    ring.userData.dynamic = true;
    return ring;
  });
  const drop = new THREE.SphereGeometry(0.16, 6, 5);
  const water = new THREE.MeshBasicMaterial({ color: 0xbdf4ff });
  const drops = Array.from({ length: 90 }, (_, i) => {
    const m = part(scene, drop, water);
    m.visible = false;
    m.castShadow = false;
    m.userData = { dynamic: true, a: i * 2.4, v: 0.3 + ((i * 0.618) % 1) * 0.7 };
    return m;
  });
  const sparkles = Array.from({ length: 60 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture('190, 240, 255'), transparent: true, depthWrite: false }));
    s.visible = false;
    s.userData = { born: -10 };
    scene.add(s);
    return s;
  });
  const splash = (k) => { // k: 0 → 1
    drops.forEach((m) => {
      m.visible = k > 0 && k < 1;
      if (!m.visible) return;
      const { a, v } = m.userData;
      const far = 1.5 + k * v * 8;
      m.position.set(POND.x + Math.sin(a) * far, k * v * 16 - k * k * 16 * v, POND.z + Math.cos(a) * far);
    });
  };

  // ───── 숨구멍에서 터지는 분수: 물기둥, 섬광, 퍼지는 고리, 색색의 물방울 ─────
  const BURST = 3.6; // 한 번 터지고 잦아드는 시간(초)
  const burst = new THREE.Group();
  burst.visible = false;
  burst.userData.dynamic = true;
  scene.add(burst);
  const see = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const columns = [[1.25, 0.6, 0x35a8f0, 0.4], [0.75, 0.4, 0x8fe4ff, 0.65], [0.32, 0.22, 0xffffff, 0.95]].map(([top, bottom, color, opacity]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, 1, 24, 1, true).translate(0, 0.5, 0), see(color, opacity));
    m.userData = { opacity };
    burst.add(m);
    return m;
  });
  const glowSprite = (rgb) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(rgb), transparent: true, depthWrite: false }));
    burst.add(sprite);
    return sprite;
  };
  const flash = glowSprite('255, 255, 255');
  const froth = new THREE.IcosahedronGeometry(1, 1);
  const foam = Array.from({ length: 16 }, (_, i) => {
    const m = new THREE.Mesh(froth, see(i % 3 ? 0xffffff : 0x8fe4ff, 0.95));
    burst.add(m);
    return m;
  });
  const crown = glowSprite('150, 235, 255');
  const hoops = [0x7fe9ff, 0xffd86b, 0xc79bff].map((color) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 8, 56).rotateX(Math.PI / 2), see(color, 1));
    burst.add(m);
    return m;
  });
  const COUNT = 700;
  const spots = new Float32Array(COUNT * 3);
  const tints = new Float32Array(COUNT * 3);
  const speeds = Array.from({ length: COUNT }, (_, i) => {
    new THREE.Color([0x35b8ff, 0x7ff0ff, 0xffffff, 0x35b8ff, 0xffcf4a, 0xb98bff, 0xff8fc4][i % 7]).toArray(tints, i * 3);
    const a = i * 2.4;
    const spread = 2 + ((i * 0.618) % 1) * 9;
    return { x: Math.sin(a) * spread, y: 13 + ((i * 0.381) % 1) * 8, z: Math.cos(a) * spread, wait: ((i * 0.137) % 1) * 1.2 };
  });
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  cloud.setAttribute('color', new THREE.BufferAttribute(tints, 3));
  const beads = new THREE.Points(cloud, new THREE.PointsMaterial({
    map: canvasTexture(64, 64, (ctx) => { // 또렷한 물방울
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(32, 32, 30, 0, TAU);
      ctx.fill();
    }),
    size: 1.15, vertexColors: true, alphaTest: 0.3, transparent: true, depthWrite: false,
  }));
  beads.frustumCulled = false;
  burst.add(beads);
  const hole = new THREE.Vector3();
  let burstAt = null; // 터진 시각
  let shake = 0;
  const spout = (now) => {
    shake = 0;
    const t = burstAt === null ? BURST : now - burstAt;
    burst.visible = t < BURST;
    if (!burst.visible) return;
    whale.localToWorld(hole.set(0, 1.2, 1.7));
    burst.position.copy(hole);
    shake = Math.max(0, 1 - t / 0.6) * 0.45;
    // 물기둥: 순식간에 솟고, 살짝 넘쳤다가 가늘어지며 사라진다
    const rise = Math.min(1, t / 0.3);
    const height = 8.5 * (1 + 2.7 * (rise - 1) ** 3 + 1.7 * (rise - 1) ** 2);
    const fade = THREE.MathUtils.clamp(1 - (t - 1.5) / 0.9, 0, 1);
    columns.forEach((m, i) => {
      const wave = 1 + Math.sin(now * 22 + i * 2) * 0.09;
      m.visible = fade > 0;
      m.scale.set(wave * (0.4 + fade * 0.6), Math.max(0.01, height * (1 - i * 0.04)), wave * (0.4 + fade * 0.6));
      m.material.opacity = m.userData.opacity * fade;
    });
    flash.scale.setScalar(4 + t * 45);
    flash.material.opacity = Math.max(0, 1 - t / 0.45);
    crown.position.y = height;
    crown.scale.setScalar(5 + Math.sin(now * 14) * 0.6 + rise * 3);
    foam.forEach((m, i) => { // 꼭대기에서 부글거리며 퍼지는 물거품
      const a = i * 2.4 + now * 1.5;
      const far = i ? 0.5 + (i % 5) * 0.42 * rise + t * 0.3 : 0;
      m.position.set(Math.sin(a) * far, height - far * far * 0.22 + Math.sin(now * 11 + i) * 0.25, Math.cos(a) * far);
      m.scale.setScalar(Math.max(0.01, (i ? 0.75 - (i % 5) * 0.09 : 1.3) * fade * rise));
    });
    crown.material.opacity = fade;
    hoops.forEach((m, i) => {
      const k = (t - i * 0.18) / 1.1;
      m.visible = k > 0 && k < 1;
      if (!m.visible) return;
      m.position.y = 0.5 + i * 0.4 + k * 2;
      m.scale.set(1 + k * 9, 1, 1 + k * 9);
      m.material.opacity = 1 - k;
    });
    speeds.forEach((v, i) => {
      const age = t - v.wait;
      // 위로 쏘아 올린 뒤 흩날리며 천천히 떨어진다
      const drag = 1 - Math.exp(-age * 1.6);
      if (age < 0) spots.set([0, -999, 0], i * 3);
      else spots.set([(v.x * drag) / 1.2, (v.y * drag) / 1.2 - age * age * 1.7, (v.z * drag) / 1.2], i * 3);
    });
    cloud.attributes.position.needsUpdate = true;
    beads.material.opacity = Math.min(1, (BURST - t) / 1.2);
  };

  let time = 0;
  let hooks = {};
  let start = null; // 장면을 시작한 시각
  let next = 0; // 다음에 뿌릴 반짝임
  let shed = 0;
  const ahead = new THREE.Vector3();

  return {
    get active() { return start !== null; },
    mother: whale,
    // 같은 모습의 작은 고래
    makeBaby(size) {
      const object = whale.clone();
      object.remove(object.children[whale.children.indexOf(aura)]);
      object.visible = true;
      object.scale.setScalar(size);
      const tailFin = object.children[whale.children.indexOf(tail)];
      const goal = new THREE.Vector3();
      const last = new THREE.Vector3();
      return {
        object,
        tail: tailFin,
        // 주인의 뒤를 살짝 떠서 따라간다
        follow(owner, time, dt) {
          const { x, z } = owner.position;
          const r = owner.rotation.y;
          goal.set(x - Math.sin(r) * 1.6 + Math.cos(r) * 0.9, 2.1 + Math.sin(time * 1.8) * 0.25, z - Math.cos(r) * 1.6 - Math.sin(r) * 0.9);
          last.copy(object.position);
          object.position.lerp(goal, 1 - Math.exp(-2.2 * dt));
          const dx = object.position.x - last.x;
          const dz = object.position.z - last.z;
          object.rotation.set(0, Math.hypot(dx, dz) > 0.004 ? Math.atan2(dx, dz) : object.rotation.y, 0);
          tailFin.rotation.x = Math.sin(time * 5) * 0.35;
        },
      };
    },
    play(next_ = {}) {
      if (start !== null) return;
      start = time;
      hooks = next_;
    },
    update(now, dt) {
      time = now;
      if (start === null) return;
      const t = now - start;
      const k = THREE.MathUtils.clamp((t - GLOW) / FLIGHT, 0, 1);
      const u = k + Math.sin(k * TAU) * 0.08; // 한가운데에서는 천천히 난다
      // 중간쯤에 한 번 힘차게 터뜨린다
      if (k > 0.46 && k < 0.6 && burstAt === null) {
        burstAt = now;
        hooks.onBurst?.(whale.localToWorld(new THREE.Vector3(0, 1.2, 1.7)));
      }

      light.visible = true;
      const bright = t < GLOW ? t / GLOW : Math.max(0, 1 - (t - GLOW) / 3) + Math.max(0, (u - 0.85) / 0.15);
      light.scale.setScalar(6 + Math.min(1, bright) * 13);
      light.material.opacity = Math.min(1, bright);
      ripples.forEach((ring, i) => {
        const k = (t * 0.7 + i / 3) % 1;
        ring.visible = t < GLOW + 2;
        ring.scale.setScalar(0.5 + k * 5.5);
        ring.material.opacity = 1 - k;
      });

      whale.visible = t >= GLOW && u < 1;
      if (whale.visible) {
        PATH.getPointAt(u, whale.position);
        PATH.getPointAt(Math.min(1, u + 0.012), ahead);
        whale.lookAt(ahead);
        whale.rotateZ(Math.sin(now * 0.8) * 0.12);
        whale.rotateX(-0.22 * Math.max(0, 1 - Math.abs(k - 0.5) / 0.16)); // 뿜을 때는 고개를 든다
        whale.updateMatrixWorld();
        tail.rotation.x = Math.sin(now * 3.2) * 0.35;
        flippers.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * Math.sin(now * 2.1) * 0.25; });
        shed += dt;
        if (shed > 0.07 && whale.position.y > 2) {
          shed = 0;
          const s = sparkles[next = (next + 1) % sparkles.length];
          s.userData.born = now;
          s.position.copy(whale.position);
          s.position.x += Math.sin(next * 2.4) * 1.4;
          s.position.z += Math.cos(next * 2.4) * 1.4;
        }
      }
      spout(now);
      sparkles.forEach((s) => {
        const age = (now - s.userData.born) / 2.2;
        s.visible = age < 1;
        if (!s.visible) return;
        s.position.y -= dt * 1.2;
        s.material.opacity = 1 - age;
        s.scale.setScalar(0.9 * (1 - age * 0.6));
      });
      // 솟아오를 때와 다시 들어갈 때 물보라
      const out = (t - GLOW - 0.3) / 1.6;
      const back_ = (t - GLOW - FLIGHT + 1.4) / 1.6;
      splash(back_ > 0 ? back_ : out);

      // 화면은 고래를 따라갔다가 끝나면 캐릭터에게 돌아온다
      if (u < 0.92) focus(t < GLOW + 1 ? POND : whale.position, dt, shake);
      if (t > GLOW + FLIGHT + 1.5) {
        start = null;
        light.visible = false;
        drops.forEach((m) => { m.visible = false; });
        sparkles.forEach((s) => { s.visible = false; });
        burst.visible = false;
        burstAt = null;
        ripples.forEach((r) => { r.visible = false; });
        release();
      }
    },
  };
}
