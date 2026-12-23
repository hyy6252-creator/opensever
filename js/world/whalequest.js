// 길 잃은 아기 고래: 동굴의 물 → 연못 → 눈물 보석 → 그림자 → 얼음 속 아기 → 모닥불의 불씨 → 재회
// 설명하는 글은 두지 않는다. 장면을 보고 알아 간다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { haloTexture } from './tree.js';

const POND = { x: 23, z: -23 };
const FIRE = { x: -14, z: -14 };
const BOTTLE = { x: -2.2, z: 3.8 }; // 동굴 웅덩이 곁
const POOL = { x: -6.2, z: 2.6 }; // vault.js 의 지하수 웅덩이
const GEM_SPOTS = [[-7, 7], [-6, -7], [7, -6]];
const TRAIL = [[-12, 0], [0, -12], [12, 0]]; // 그림자가 머무는 곳
const ICE_SPOTS = [[17, 16.5], [16, 17.5], [18, 15], [12, 18]]; // 이글루 앞, 화면에서 잘 보이는 쪽
const EMBER = 30; // 불씨가 살아 있는 시간(초)
const COINS = 20;

export function createWhaleQuest({ scene, vault, me, whale, blocked, running, toast, load, save, reward }) {
  let state = load() ?? { stage: 0 }; // 0 처음, 1 물을 담음, 2 보석이 떨어짐, 3 보석을 주움, 4 얼음을 찾음, 5 끝
  const keep = (next) => { state = { ...state, ...next }; save(state); };
  const free = ([x, z]) => {
    for (const [dx, dz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [2.4, 2.4], [-2.4, -2.4]]) {
      if (!blocked(x + dx, z + dz)) return new THREE.Vector3(x + dx, 0, z + dz);
    }
    return new THREE.Vector3(x, 0, z);
  };
  const solid = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, ...extra });
  const part = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const group = (parent) => {
    const g = new THREE.Group();
    g.userData.dynamic = true;
    parent.add(g);
    return g;
  };
  const glow = (parent, rgb, size, y = 0) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(rgb), transparent: true, depthWrite: false }));
    s.scale.setScalar(size);
    s.position.y = y;
    parent.add(s);
    return s;
  };

  // ───── 물건: 병, 보석, 불씨 ─────
  function makeBottle() {
    const g = new THREE.Group();
    const glass = solid(0xcdefff, { transparent: true, opacity: 0.55, roughness: 0.05 });
    part(g, new THREE.CylinderGeometry(0.17, 0.19, 0.34, 16), glass, 0, 0.17);
    part(g, new THREE.CylinderGeometry(0.07, 0.12, 0.14, 12), glass, 0, 0.41);
    part(g, new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12), solid(0x8a5a3b), 0, 0.52);
    const water = part(g, new THREE.CylinderGeometry(0.14, 0.16, 0.24, 16), solid(0x5fe4ff, { emissive: 0x2fb8d8, emissiveIntensity: 0.9 }), 0, 0.14);
    const light = glow(g, '110, 225, 255', 1.1, 0.2);
    g.userData.fill = (full) => { water.visible = light.visible = full; };
    g.userData.fill(false);
    return g;
  }
  const gemMaterial = solid(0x57b8ff, { emissive: 0x2a78d8, emissiveIntensity: 0.8, roughness: 0.1, flatShading: true });
  function makeGem(size) {
    const g = new THREE.Group();
    part(g, new THREE.OctahedronGeometry(size, 0), gemMaterial).scale.set(0.7, 1.15, 0.7);
    glow(g, '110, 190, 255', size * 7);
    return g;
  }
  function makeEmber() {
    const g = new THREE.Group();
    part(g, new THREE.IcosahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: 0xffa23a }));
    glow(g, '255, 140, 50', 1.3);
    return g;
  }

  const floorBottle = makeBottle();
  floorBottle.position.set(BOTTLE.x, 0.05, BOTTLE.z);
  floorBottle.scale.setScalar(1.3);
  vault.scene.add(floorBottle);

  const held = group(me.root); // 손에 든 것
  held.position.set(0.5, 0.95, 0.3);
  const inHand = { bottle: makeBottle(), gem: makeGem(0.2), ember: makeEmber() };
  for (const item of Object.values(inHand)) {
    item.visible = false;
    held.add(item);
  }
  const hold = (name) => { for (const [key, item] of Object.entries(inHand)) item.visible = key === name; };

  const fallen = group(scene); // 바닥에 떨어진 눈물 보석
  fallen.add(makeGem(0.45));
  fallen.visible = false;
  const gemSpot = () => free(GEM_SPOTS[state.spot ?? 0]);
  let dropping = null; // 떨어지는 중: { from, to, t }

  // ───── 아기 고래의 그림자 ─────
  const shade = group(scene);
  const outline = new THREE.Shape();
  outline.moveTo(0, 1.3);
  outline.bezierCurveTo(0.85, 1.1, 0.7, 0, 0.2, -0.8);
  outline.lineTo(0.75, -1.35);
  outline.lineTo(0, -1.15);
  outline.lineTo(-0.75, -1.35);
  outline.lineTo(-0.2, -0.8);
  outline.bezierCurveTo(-0.7, 0, -0.85, 1.1, 0, 1.3);
  const dark = new THREE.MeshBasicMaterial({ color: 0x1d4f9a, transparent: true, depthWrite: false });
  part(shade, new THREE.ShapeGeometry(outline, 20).rotateX(Math.PI / 2), dark).castShadow = false;
  dark.side = THREE.DoubleSide;
  shade.visible = false;
  let step = 0; // 그림자가 있는 지점
  let glide = null; // 다음 지점으로 미끄러지는 중: { from, to, t }

  // ───── 얼음 속의 아기 고래 ─────
  const iceAt = free(ICE_SPOTS[0]);
  const ice = group(scene);
  ice.position.copy(iceAt);
  const block = part(ice, new RoundedBoxGeometry(2.2, 1.8, 2.2, 3, 0.25), solid(0xbfe9ff, { transparent: true, opacity: 0.45, roughness: 0.05 }), 0, 0.9);
  const sleeper = whale.makeBaby(0.24);
  sleeper.object.position.set(0, 0.85, 0);
  sleeper.object.rotation.y = Math.PI / 4;
  ice.add(sleeper.object);
  ice.visible = false;
  let melting = null; // 녹기 시작한 뒤 흐른 시간
  let ember = 0; // 남은 불씨(초)

  // 다 끝낸 사람을 따라다니는 아기
  const pet = whale.makeBaby(0.2);
  pet.object.visible = false;
  scene.add(pet.object);
  const goal = new THREE.Vector3();
  const last = new THREE.Vector3();

  const near = (x, z, r) => Math.hypot(me.root.position.x - x, me.root.position.z - z) < r;
  let hasBottle = false;
  let reunion = false;

  function drop(from) {
    dropping = { from: from.clone(), to: gemSpot().setY(0.55), t: 0 };
  }

  function pour() {
    keep({ stage: 2, spot: Math.floor(Math.random() * GEM_SPOTS.length) });
    hold(null);
    toast('물이 연못에 번져 간다…', 2600);
    whale.play({ onBurst: drop });
  }

  let paid = false;
  function pay() { // 재회 장면 도중에 나갔다 와도 코인은 받는다
    paid = true;
    if (reward('whale', COINS)) toast(`✨ 작은 고래가 곁에 남았어요 · 코인 +${COINS}`, 4200);
  }
  function finish() {
    reunion = false;
    keep({ stage: 5 });
    pay();
    pet.object.position.copy(me.root.position).y = 6;
  }

  function quest(dt) {
    const { stage } = state;
    if (vault.active) { // 동굴: 병을 줍고 물을 담는다
      floorBottle.visible = stage === 0 && !hasBottle;
      if (!vault.inside || stage !== 0) return;
      if (!hasBottle && near(BOTTLE.x, BOTTLE.z, 0.9)) {
        hasBottle = true;
        hold('bottle');
        inHand.bottle.userData.fill(false);
        toast('빈 병을 주웠어요', 2000);
      } else if (hasBottle && near(POOL.x, POOL.z, 3.3)) {
        hasBottle = false;
        inHand.bottle.userData.fill(true);
        keep({ stage: 1 });
        toast('병 속의 물이 빛나기 시작했어요', 2600);
      }
      return;
    }
    if (stage === 0) return;
    if (stage === 1) {
      hold('bottle');
      inHand.bottle.userData.fill(true);
      if (!whale.active && near(POND.x, POND.z, 7.6)) pour();
    } else if (stage === 2) {
      // 고래를 보지 못하고 나갔다 왔으면 보석은 이미 떨어져 있다
      if (dropping) {
        dropping.t = Math.min(1, dropping.t + dt / 2.4);
        const { from, to, t } = dropping;
        fallen.position.lerpVectors(from, to, t);
        fallen.position.y = from.y + (to.y - from.y) * t * t + Math.sin(t * Math.PI) * 2;
        fallen.visible = true;
        if (t === 1) dropping = null;
      } else if (!whale.active) {
        fallen.position.copy(gemSpot()).y = 0.55;
        fallen.visible = true;
      }
      if (fallen.visible && !dropping && near(fallen.position.x, fallen.position.z, 1.3)) {
        fallen.visible = false;
        step = 0;
        keep({ stage: 3 });
        toast('보석 너머로 무언가 어른거려요', 2600);
      }
    } else if (stage === 3) {
      hold('gem');
      const points = [...TRAIL.map(free), iceAt];
      if (!shade.visible) {
        shade.visible = true;
        shade.position.copy(points[step]).y = 0.1;
      }
      if (glide) {
        glide.t = Math.min(1, glide.t + dt / 2.2);
        const ease = glide.t * glide.t * (3 - 2 * glide.t);
        shade.position.lerpVectors(glide.from, glide.to, ease).y = 0.1;
        shade.rotation.y = Math.atan2(glide.to.x - glide.from.x, glide.to.z - glide.from.z);
        if (glide.t === 1) glide = null;
      } else if (step < points.length - 1 && near(shade.position.x, shade.position.z, 2.6)) {
        glide = { from: shade.position.clone(), to: points[++step], t: 0 };
      } else if (step === points.length - 1 && near(iceAt.x, iceAt.z, 3)) {
        shade.visible = false;
        keep({ stage: 4 });
        toast('얼음 속에 작은 고래가 잠들어 있어요…', 3200);
      }
    } else if (stage === 4) {
      ice.visible = true;
      if (melting !== null) {
        melting += dt;
        const k = Math.min(1, melting / 2.5);
        block.scale.set(1 + k * 0.2, Math.max(0.02, 1 - k), 1 + k * 0.2);
        block.position.y = 0.9 * (1 - k);
        sleeper.object.position.y = 0.85 + Math.max(0, melting - 1.5) * 1.2;
        if (melting > 3.5 && !whale.active) {
          melting = null;
          ice.visible = false;
          reunion = true;
          keep({ stage: 5 });
          whale.play({});
        }
        return;
      }
      if (ember <= 0) {
        hold(null);
        if (near(FIRE.x, FIRE.z, 4.4)) {
          ember = EMBER;
          toast('불씨를 조심스레 떠 왔어요', 2200);
        }
        return;
      }
      hold('ember');
      ember -= dt * (running() ? 4 : 1); // 뛰면 금방 꺼진다
      inHand.ember.scale.setScalar(0.35 + 0.65 * Math.max(0, ember / EMBER));
      if (ember <= 0) toast('불씨가 꺼졌어요…', 2400);
      else if (near(iceAt.x, iceAt.z, 2.4)) {
        ember = 0;
        hold(null);
        melting = 0;
        toast('얼음이 녹기 시작해요', 2600);
      }
    }
  }

  return {
    update(time, dt) {
      quest(dt);
      held.visible = state.stage > 0 || hasBottle;
      if (state.stage === 5 && !reunion) hold(null);
      fallen.rotation.y = time * 1.4;
      dark.opacity = 0.3 + Math.sin(time * 2.6) * 0.12;
      sleeper.tail.rotation.x = Math.sin(time * 1.2) * 0.1;
      if (state.stage !== 5) return;
      pet.object.visible = true;
      pet.tail.rotation.x = Math.sin(time * 5) * 0.35;
      if (reunion) { // 엄마 곁에서 함께 난다
        pet.object.visible = whale.mother.visible;
        pet.object.position.copy(whale.mother.localToWorld(goal.set(4.2, 0.4, -1)));
        pet.object.quaternion.copy(whale.mother.quaternion);
        if (!whale.active) finish();
        return;
      }
      if (!paid) pay();
      if (vault.active) return;
      const { x, z } = me.root.position;
      const r = me.root.rotation.y;
      goal.set(x - Math.sin(r) * 1.6 + Math.cos(r) * 0.9, 2.1 + Math.sin(time * 1.8) * 0.25, z - Math.cos(r) * 1.6 - Math.sin(r) * 0.9);
      last.copy(pet.object.position);
      pet.object.position.lerp(goal, 1 - Math.exp(-2.2 * dt));
      const dx = pet.object.position.x - last.x;
      const dz = pet.object.position.z - last.z;
      pet.object.rotation.set(0, Math.hypot(dx, dz) > 0.004 ? Math.atan2(dx, dz) : pet.object.rotation.y, 0);
    },
  };
}
