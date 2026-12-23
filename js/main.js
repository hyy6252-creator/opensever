import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { startNet } from './online/net.js';
import { mergeStatic } from './world/optimize.js';
const HOLD = -1.05; // 간식을 든 팔의 각도
import { watchUpdates } from './online/update.js';
import { createMinimap } from './world/minimap.js';
import { findPath } from './world/path.js';
import { buildWardrobe, buildItems, COVERING_HATS } from './avatar/wardrobe.js';
import { createGacha } from './gacha/gacha.js';
import { dress } from './gacha/cosmetics.js';
import { createAurora, byTheFire } from './world/aurora.js';
import { buildPlaza, PLAZA_HALF, SEAT_HEIGHT, palette, notes } from './world/plaza.js';
import { createSecrets } from './world/secrets.js';
import { createQuestBoard } from './world/questboard.js';
import { createDaily } from './world/daily.js';
import { createVault } from './world/vault.js';
import { OPTIONS, NO_TOP, NO_BOTTOM, pack, packExtra, unpack, loadLook } from './avatar/avatar.js';
import { setupAvatarEditor } from './avatar/avatar-editor.js';
import { TORSO, outline, buildClothes, garment, surface } from './avatar/clothes.js';
import { buildFeatures } from './avatar/features.js';

const HALF = 30; // 마을 크기의 절반
const PLAYER_RADIUS = 0.45;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // 고해상도 화면에서 그릴 점의 수를 절반 가까이 줄인다
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa8dcf0);

// 고정 쿼터뷰(아이소메트릭). 화각을 좁게 하고 멀리서 봐서 원근감을 거의 없앤다
const camera = new THREE.PerspectiveCamera(14, innerWidth / innerHeight, 1, 400);
const VIEW_DISTANCE = 95;
const VIEW_TILT = THREE.MathUtils.degToRad(35); // 내려다보는 각도
const VIEW_TURN = Math.PI / 4; // 마을을 대각선으로 본다
camera.position.set(
  VIEW_DISTANCE * Math.cos(VIEW_TILT) * Math.sin(VIEW_TURN),
  1.2 + VIEW_DISTANCE * Math.sin(VIEW_TILT),
  6 + VIEW_DISTANCE * Math.cos(VIEW_TILT) * Math.cos(VIEW_TURN),
);

const controls = new OrbitControls(camera, renderer.domElement);
controls.screenSpacePanning = false; // 땅을 따라 옮긴다
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
controls.enableRotate = false; // 확대·축소만 된다
controls.enableDamping = false; // 손을 뗀 뒤 미끄러지면 누르는 곳이 빗나간다
controls.minDistance = 28;
controls.maxDistance = 270; // 마을 전체가 한눈에 들어오는 거리

// 휠 한 칸에 한 단계씩 확대·축소한다 (두 손가락 벌리기는 OrbitControls 그대로)
const ZOOM_LEVELS = [controls.minDistance, 42, 63, VIEW_DISTANCE, 140, 195, controls.maxDistance];
let zoomGoal = null; // 옮겨 가는 중인 거리
let wheelSum = 0;
addEventListener('wheel', (e) => {
  if (e.target !== renderer.domElement) return;
  e.preventDefault();
  e.stopPropagation(); // OrbitControls 의 연속 줌은 막는다
  wheelSum += e.deltaY * (e.deltaMode === 1 ? 40 : 1); // 터치패드의 잘게 나뉜 값은 모아서 센다
  if (Math.abs(wheelSum) < 50) return;
  const out = wheelSum > 0;
  wheelSum = 0;
  const from = zoomGoal ?? controls.getDistance();
  zoomGoal = (out ? ZOOM_LEVELS.find((d) => d > from + 1) : ZOOM_LEVELS.findLast((d) => d < from - 1)) ?? zoomGoal;
}, { capture: true, passive: false });
controls.addEventListener('start', () => { zoomGoal = null; }); // 손으로 옮기거나 벌리면 손을 따른다

function stepZoom(dt) {
  if (zoomGoal === null) return;
  const offset = camera.position.clone().sub(controls.target);
  let distance = THREE.MathUtils.lerp(offset.length(), zoomGoal, 1 - Math.exp(-16 * dt)); // 빠르게 가서 착 붙는다
  if (Math.abs(distance - zoomGoal) < 0.1) {
    distance = zoomGoal;
    zoomGoal = null;
  }
  camera.position.copy(controls.target).add(offset.setLength(distance));
}

const skyLight = new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.4);
scene.add(skyLight);
const sun = new THREE.DirectionalLight(0xfff2d6, 1.8);
sun.position.set(20, 30, 10);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048); // 휴대폰은 그림자를 가볍게
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 100 });
scene.add(sun);

const materials = new Map();
function material(color) {
  if (!materials.has(color)) {
    materials.set(color, new THREE.MeshStandardMaterial({ color, flatShading: true }));
  }
  return materials.get(color);
}

// 캐릭터는 각이 지지 않게 부드러운 재질을 쓴다. 왕관 안쪽이 보이도록 양면으로 그린다
const softMaterials = new Map();
function softMaterial(color) {
  if (!softMaterials.has(color)) {
    softMaterials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide }));
  }
  return softMaterials.get(color);
}

function mesh(geometry, color, x, y, z, parent = scene) {
  const m = new THREE.Mesh(geometry, material(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// 바닥과 길
const ground = mesh(box(HALF * 2, 1, HALF * 2), palette.ground, 0, -0.5, 0);
ground.castShadow = false;
ground.userData.dynamic = true; // 누른 곳을 찾는 데 쓰므로 합치지 않는다
mesh(box(HALF * 2, 0.04, 4), palette.road, 0, 0.02, 0).castShadow = false;
mesh(box(4, 0.04, HALF * 2), palette.road, 0, 0.03, 0).castShadow = false;

// 충돌 영역: 원(나무, 연못)과 사각형(가구)
const circles = [];
const rects = [];

function tree(x, z, s = 1) {
  mesh(new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 1.4 * s, 6), 0x8a5a3b, x, 0.7 * s, z);
  mesh(new THREE.IcosahedronGeometry(1.2 * s, 0), palette.leaves[0], x, 2.2 * s, z);
  mesh(new THREE.IcosahedronGeometry(0.8 * s, 0), palette.leaves[1], x, 3.2 * s, z);
  if (palette.snow) mesh(new THREE.IcosahedronGeometry(0.6 * s, 0), palette.snow, x, 3.8 * s, z).scale.y = 0.6;
  circles.push({ x, z, r: 0.45 * s });
}

[
  [-24, -24], [-27, -18], [-18, -27], [-28, -27],
  [-24, 24], [-27, 18], [-18, 27], [-28, 27],
  [24, 24], [27, 18], [18, 27], [28, 27],
  [28, -16], [15, -27],
].forEach(([x, z], i) => tree(x, z, 0.85 + (i % 3) * 0.2));

// 연못
const pond = mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.1, 24), palette.pond, 23, 0.05, -23);
pond.castShadow = false;
circles.push({ x: 23, z: -23, r: 5.8 });

// 꽃 (충돌 없음)
for (let i = 0; i < (palette.flowers ? 140 : 0); i++) {
  const x = ((i * 37.7) % (HALF * 2 - 4)) - HALF + 2;
  const z = ((i * 91.3) % (HALF * 2 - 4)) - HALF + 2;
  if (Math.abs(x) < 3 || Math.abs(z) < 3 || Math.hypot(x, z) < PLAZA_HALF + 1) continue;
  mesh(new THREE.OctahedronGeometry(0.14), [0xffffff, 0xffd54f, 0xff8fab][i % 3], x, 0.14, z);
}

// 캐릭터
const JUMP_TIME = 0.6; // 초
const JUMP_HEIGHT = 1.4;
const SIT_DROP = 0.58;

// 머리카락은 꼭짓점 색으로 윤기를 낸다
const hairMaterials = new Map();
function hairMaterial(color) {
  if (!hairMaterials.has(color)) {
    hairMaterials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide, vertexColors: true }));
  }
  return hairMaterials.get(color);
}

function makeCharacter(look, parent = scene) {
  const root = new THREE.Group();
  root.userData.dynamic = true;
  parent.add(root);
  // 점프는 figure 만 띄워서 이름표와 카메라는 흔들리지 않게 한다
  const figure = new THREE.Group();
  root.add(figure);
  const body = new THREE.Group();
  figure.add(body);

  const parts = { shirt: [], inner: [], pants: [], skin: [], hatColor: [], hairColor: [], shoeColor: [] };
  const part = (kind, geometry, x, y, z, parent) => {
    const m = mesh(geometry, 0xffffff, x, y, z, parent);
    parts[kind].push(m);
    return m;
  };
  const pivot = (x, y, parent) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    parent.add(g);
    return g;
  };

  // 3등신 정도: 다리 0.75, 몸통 0.65, 머리 0.8
  const ball = (r) => new THREE.SphereGeometry(r, 16, 12);
  const limb = (r, length) => new THREE.CapsuleGeometry(r, length, 4, 10);
  // 고정색 부품 (눈, 볼, 입, 신발, 앞머리)
  const dot = (r, color, x, y, z, sx, sy, sz, parent = body) => {
    const m = mesh(ball(r), color, x, y, z, parent);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // 몸통과 골반
  const male = [];
  const female = [];
  const tube = (top, bottom, height) => new THREE.CylinderGeometry(top, bottom, height, 20);

  // 몸과 치마·바지는 옆선 하나를 돌려 만들어 이음매 없이 매끄럽게 한다
  const lathe = (points) => new THREE.LatheGeometry(points, 40, Math.PI); // 이음선은 등 뒤에
  const turned = (profile) => lathe(outline(profile));
  const conditions = []; // 고른 옷에 따라 보이는 부품
  const only = (object, test) => {
    conditions.push({ object, test });
    return object;
  };
  // 하의가 '없음'이면 내복 반바지를 입는다
  const fit = (gender, bottoms, m) => only(m, (look) => look.gender === gender && bottoms.includes(look.bottom === NO_BOTTOM ? 2 : look.bottom));

  const torsos = TORSO.map(({ profile, depth }, gender) => {
    const torso = part('shirt', turned(profile), 0, 0, 0, body);
    torso.scale.z = depth;
    only(torso, (look) => look.gender === gender);
    return torso;
  });
  const belt = part('pants', tube(0.224, 0.226, 0.055), 0, 0.925, 0, body);
  belt.scale.z = 0.8;
  male.push(belt);

  fit(0, [0, 2], part('pants', turned([[0, 0.66], [0.14, 0.67], [0.21, 0.73], [0.226, 0.81], [0.223, 0.89], [0.22, 0.94]]), 0, 0, 0, body)).scale.z = 0.74;
  fit(1, [0, 2], part('pants', turned([[0, 0.66], [0.13, 0.67], [0.198, 0.73], [0.207, 0.81], [0.188, 0.89], [0.168, 0.95]]), 0, 0, 0, body)).scale.z = 0.78;
  fit(2, [0, 2], part('pants', turned([[0, 0.66], [0.135, 0.67], [0.204, 0.73], [0.217, 0.81], [0.206, 0.89], [0.194, 0.945]]), 0, 0, 0, body)).scale.z = 0.76;
  // 아래로 갈수록 퍼지며 잔주름이 지는 치마 (첫 점들은 밑을 막는 안감)
  const skirtShape = (profile) => {
    const flare = turned(profile);
    const spot = flare.attributes.position;
    for (let i = 0; i < spot.count; i++) {
      const x = spot.getX(i), y = spot.getY(i), z = spot.getZ(i);
      const fold = 1 + 0.055 * Math.sin(Math.atan2(x, z) * 10) * THREE.MathUtils.clamp((0.9 - y) / 0.3, 0, 1);
      spot.setXYZ(i, x * fold, y, z * fold);
    }
    flare.computeVertexNormals();
    return flare;
  };
  const skirts = [
    [1, skirtShape([[0, 0.66], [0.37, 0.53], [0.395, 0.55], [0.335, 0.66], [0.265, 0.77], [0.205, 0.87], [0.168, 0.955]])],
    [3, skirtShape([[0, 0.45], [0.34, 0.24], [0.36, 0.27], [0.31, 0.45], [0.25, 0.68], [0.2, 0.85], [0.168, 0.955]])],
  ];
  for (const [bottom, shape] of skirts) {
    fit(1, [bottom], part('pants', shape, 0, 0, 0, body)).scale.z = 0.88;
    fit(0, [bottom], part('pants', shape, 0, 0, 0, body)).scale.set(1.14, 1, 0.92); // 남자 치마는 같은 모양을 조금 넓게
    fit(2, [bottom], part('pants', shape, 0, 0, 0, body)).scale.set(1.08, 1, 0.9);
  }
  female.push(part('pants', tube(0.166, 0.175, 0.055), 0, 0.945, 0, body)); // 허리선
  female[female.length - 1].scale.z = 0.84;
  const neck = part('skin', new THREE.CylinderGeometry(0.1, 0.1, 0.14, 12), 0, 1.45, 0, body);

  // 머리와 얼굴 (목 위는 head 에 모아 따로 돌린다)
  const head = new THREE.Group();
  body.add(head);
  part('skin', ball(0.4), 0, 1.84, 0, head).scale.set(1, 0.95, 0.95);
  for (const side of [-1, 1]) {
    part('skin', ball(0.08), side * 0.39, 1.82, 0, head);
    female.push(dot(0.06, 0xff9a9a, side * 0.24, 1.72, 0.31, 1.2, 0.7, 0.4, head));
    const brow = mesh(box(0.14, 0.035, 0.03), 0x3a2a1e, side * 0.14, 1.95, 0.37, head);
    brow.rotation.z = -side * 0.08;
    male.push(brow);
  }
  // 속눈썹
  for (const side of [-1, 1]) {
    const lash = mesh(box(0.08, 0.022, 0.02), 0x2b2b33, side * 0.19, 1.89, 0.37, head);
    lash.rotation.z = side * 0.6;
    female.push(lash);
  }

  const slimmed = []; // 여자일 때 가늘어지는 팔·목·신발
  const slim = (m, width, height = m.scale.y, depth = width) => {
    slimmed.push({ m, man: m.scale.clone(), woman: new THREE.Vector3(width, height, depth) });
  };
  slim(neck, 0.78);
  const arms = [-1, 1].map((side) => {
    const shoulder = pivot(side * 0.29, 1.3, body);
    shoulder.rotation.z = side * 0.18;
    slim(part('shirt', limb(0.085, 0.16), 0, -0.12, 0, shoulder), 0.74);
    slim(part('skin', limb(0.07, 0.2), 0, -0.36, 0, shoulder), 0.78);
    slim(part('skin', ball(0.095), 0, -0.53, 0, shoulder), 0.8, 0.9);
    female.push(part('shirt', ball(0.088), 0, -0.05, 0, shoulder)); // 봉긋한 어깨 소매
    male.push(part('shirt', ball(0.092), 0, -0.045, 0, shoulder)); // 둥근 어깨
    only(part('shirt', ball(0.084), 0, -0.045, 0, shoulder), (look) => look.gender === 2);
    return shoulder;
  });
  const legs = [-0.14, 0.14].map((x) => {
    const hip = pivot(x, 0.75, figure);
    fit(0, [0], part('pants', turned([[0, -0.63], [0.094, -0.61], [0.098, -0.45], [0.1, -0.3], [0.113, -0.1], [0.11, 0.02], [0, 0.09]]), 0, 0, 0, hip)).scale.z = 1.2;
    fit(0, [1, 2, 3], part('skin', turned([[0, -0.66], [0.064, -0.62], [0.086, -0.46], [0.076, -0.33], [0.098, -0.15], [0.102, 0], [0, 0.07]]), 0, 0, 0, hip));
    // 허벅지에서 발목으로 가늘어지는 다리
    fit(1, [0], part('pants', turned([[0, -0.63], [0.075, -0.61], [0.082, -0.45], [0.088, -0.3], [0.102, -0.1], [0.099, 0.02], [0, 0.09]]), 0, 0, 0, hip)).scale.z = 1.2;
    fit(1, [1, 2, 3], part('skin', turned([[0, -0.66], [0.05, -0.62], [0.074, -0.46], [0.062, -0.33], [0.086, -0.15], [0.095, 0], [0, 0.07]]), 0, 0, 0, hip));
    fit(2, [0], part('pants', turned([[0, -0.63], [0.085, -0.61], [0.09, -0.45], [0.094, -0.3], [0.108, -0.1], [0.105, 0.02], [0, 0.09]]), 0, 0, 0, hip)).scale.z = 1.2;
    fit(2, [1, 2, 3], part('skin', turned([[0, -0.66], [0.057, -0.62], [0.08, -0.46], [0.069, -0.33], [0.092, -0.15], [0.099, 0], [0, 0.07]]), 0, 0, 0, hip));
    fit(2, [2], part('pants', turned([[0, -0.28], [0.107, -0.27], [0.116, -0.1], [0.109, 0.02], [0, 0.09]]), 0, 0, 0, hip)).scale.z = 1.2;
    // 반바지는 허벅지만 덮는다
    fit(0, [2], part('pants', turned([[0, -0.29], [0.114, -0.28], [0.12, -0.1], [0.114, 0.02], [0, 0.09]]), 0, 0, 0, hip)).scale.z = 1.2;
    fit(1, [2], part('pants', turned([[0, -0.27], [0.1, -0.26], [0.112, -0.1], [0.103, 0.02], [0, 0.09]]), 0, 0, 0, hip)).scale.z = 1.2;
    // 내복 반바지 끝단 (남성·여성·공통 굵기)
    [0.123, 0.115, 0.119].forEach((radius, gender) => {
      const edge = mesh(new THREE.CylinderGeometry(radius, radius, 0.035, 18), 0xe0d3b4, 0, -0.26, 0, hip);
      edge.scale.z = 1.2;
      only(edge, (look) => look.gender === gender && look.bottom === NO_BOTTOM);
    });
    return hip;
  });

  const tailor = buildClothes({
    body, arms, torsos, part, only, slim,
    mesh: (geometry, color, x, y, z, parent) => mesh(geometry, color, x, y, z, parent),
  });
  const plain = (geometry, color, x, y, z, parent) => mesh(geometry, color, x, y, z, parent);
  const paint = (color, geometry, x, y, z, parent) => mesh(geometry, color, x, y, z, parent);
  const { eyes, fronts } = buildFeatures({ head, body, legs, part, only, slim, mesh: plain });
  const { hair, hats } = buildWardrobe(head, part, paint);
  // 오른손에 드는 것. 팔을 앞으로 올려도 간식은 똑바로 서 있게 반대로 기울인다
  const hand = pivot(0, -0.53, arms[1]);
  hand.rotation.x = -HOLD;
  hand.position.x = 0.05; // 얼굴에 가리지 않게 살짝 바깥으로
  const items = buildItems(hand, (color, geometry, x, y, z, parent) => mesh(geometry, color, x, y, z, parent));

  const character = { root, figure, body, head, arms, legs, parts, hats, hair, male, female, conditions, tailor, slimmed, fronts, hand, items, holding: false, walk: 0, air: 0, sitting: false, eyes, phase: Math.random() * 10 };
  for (const eye of eyes) eye.userData.open = eye.scale.y;
  root.traverse((m) => {
    if (m.isMesh) m.material = softMaterial(m.material.color.getHex());
  });
  applyLook(character, look);
  return character;
}

const WEAR_UNIT = 2 ** 32; // extra 의 아바타 항목 8개(4비트씩) 위

const IVORY = 0xf6efdc; // 내복 색
function applyLook(character, look) {
  for (const [kind, meshes] of Object.entries(character.parts)) {
    const finish = kind === 'hairColor' ? hairMaterial : softMaterial;
    // 아우터를 입으면 겉은 아우터 색, 열린 틈(inner)은 윗옷 색
    const key = kind === 'inner' ? 'shirt' : kind === 'shirt' && look.outer ? 'outerColor' : kind;
    const bare = (kind === 'pants' && look.bottom === NO_BOTTOM)
      || (look.top === NO_TOP && (kind === 'inner' || (kind === 'shirt' && !look.outer)));
    for (const m of meshes) m.material = finish(bare ? IVORY : OPTIONS[key].values[look[key]]);
  }
  character.hats.forEach((hat, i) => { hat.visible = i === look.hat; });
  character.hair.forEach(({ base, top }, i) => {
    base.visible = i === look.hair;
    // 모자를 눌러쓰면 머리카락도 살짝 눌린다
    for (const piece of base.children) piece.scale.setScalar(COVERING_HATS.has(look.hat) ? 0.97 : 1);
    top.visible = i === look.hair && !COVERING_HATS.has(look.hat);
  });
  for (const m of character.male) m.visible = look.gender === 0;
  for (const m of character.female) m.visible = look.gender === 1;
  for (const { object, test } of character.conditions) object.visible = test(look);
  character.tailor(look);
  for (const front of character.fronts) front.position.z = surface(look, 1.3) + 0.018; // 목 장식은 옷 위로
  character.items.forEach((item, i) => { item.visible = i === look.item; });
  character.holding = look.item > 0;
  character.arms[1].rotation.x = character.holding ? HOLD : 0;
  // 체형(남성·여성·공통)에 따른 어깨와 다리 간격, 팔·목·신발 굵기
  const shoulderX = [0.305, 0.228, 0.266][look.gender];
  const hipX = [0.118, 0.108, 0.113][look.gender];
  const narrow = [0, 1, 0.5][look.gender];
  for (const part of character.slimmed) part.m.scale.lerpVectors(part.man, part.woman, narrow);
  // 체격은 앞뒤·좌우 두께만 바꾼다. 머리와 손에 든 것은 그대로 둔다
  const width = [1, 0.87, 1.18][look.build];
  character.body.scale.set(width, 1, width);
  character.head.scale.set(1 / width, 1, 1 / width);
  character.hand.scale.set(1 / width, 1, 1 / width);
  character.arms.forEach((arm, i) => { arm.position.x = (i ? 1 : -1) * shoulderX; });
  character.legs.forEach((leg, i) => {
    leg.position.x = (i ? 1 : -1) * hipX * width;
    leg.scale.set(width, 1, width);
  });
}

// 공중에 있으면 다시 점프하지 않는다
function startJump(character) {
  if (character.air > 0) return false;
  character.air = JUMP_TIME;
  return true;
}

// 가만히 있을 때의 숨쉬기, 몸의 흔들림, 눈 깜빡임. 사람마다 박자가 다르다
function breathe(character, still, armRest = 0) {
  const time = performance.now() / 1000 + character.phase;
  const amount = still ? 1 : 0;
  const breath = Math.sin(time * 2.2) * amount;
  // 몸을 부풀리면 풍선처럼 보여서, 크기는 두고 위아래로만 살짝 움직인다
  if (still) character.body.position.y = (breath + 1) * 0.009;
  // 고개를 좌우로 천천히 돌려 잠깐 머물고, 몸과 팔이 그 움직임을 따라간다
  const gaze = THREE.MathUtils.clamp(Math.sin(time * 0.6) * 1.6, -1, 1) * amount;
  character.head.rotation.y = gaze * 0.2;
  character.body.rotation.set(0, gaze * 0.05, Math.sin(time * 0.9) * 0.01 * amount);
  character.arms.forEach((arm, i) => {
    const side = i ? 1 : -1;
    arm.rotation.z = side * (0.18 + breath * 0.028);
    if (still) arm.rotation.x = armRest + side * gaze * 0.06 + breath * 0.025;
  });
  if (character.holding && !(character.air > 0)) character.arms[1].rotation.x = HOLD + breath * 0.025;
  const blinking = time % 3.7 < 0.13;
  for (const eye of character.eyes) eye.scale.y = eye.userData.open * (blinking ? 0.1 : 1);
}

function animate(character, moving, dt, speed) {
  character.walk = moving ? character.walk + dt * speed * 2.2 : 0;
  character.air = Math.max(0, character.air - dt);
  const jumping = character.air > 0;
  const swing = Math.sin(character.walk) * 0.6;
  character.legs[0].rotation.x = jumping ? -0.5 : swing;
  character.legs[1].rotation.x = jumping ? 0.3 : -swing;
  character.arms[0].rotation.x = jumping ? -2.6 : -swing;
  character.arms[1].rotation.x = jumping ? -2.6 : swing;
  character.body.position.y = jumping ? 0 : Math.abs(Math.sin(character.walk)) * 0.08;
  const t = 1 - character.air / JUMP_TIME;
  character.figure.position.y = jumping ? 4 * JUMP_HEIGHT * t * (1 - t) : 0;
  const sitting = character.sitting && !moving && !jumping;
  if (sitting) {
    // 엉덩이를 땅에 내리고 다리를 앞으로 뻗는다
    const { x, z } = character.root.position;
    const onSeat = seats.some((seat) => Math.hypot(x - seat.x, z - seat.z) < 0.3);
    character.figure.position.y = (onSeat ? SEAT_HEIGHT : 0) - SIT_DROP;
    character.body.position.y = 0;
    for (const leg of character.legs) leg.rotation.x = onSeat ? -1.3 : -Math.PI / 2;
    for (const arm of character.arms) arm.rotation.x = -0.45;
  }
  breathe(character, !moving && !jumping, sitting ? -0.45 : 0);
  const labelY = LABEL_Y + (character.headRoom ?? 0) + (sitting ? character.figure.position.y : 0); // 머리 위 장식이 있으면 이름을 더 올린다
  if (character.tag) character.tag.position.y = labelY;
  if (character.bubble) character.bubble.position.y = labelY;
}

const myLook = loadLook();
let jumpCount = 0;
const me = makeCharacter(myLook);
const player = me.root;
player.position.set(0, 0, 6);
let account = null; // 로그인하면 아바타를 계정에도 저장한다
// 계정 저장이 안 돼도(규칙 게시 전 등) 이 브라우저에 저장한 모습으로 계속 논다
const saveToAccount = () => account?.save(pack(myLook, 0), packExtra(myLook)).catch((e) => console.warn('아바타 계정 저장 실패', e));

async function connectAccount(store) {
  try {
    const saved = await store.load();
    account = store;
    if (saved === null) return saveToAccount(); // 처음이면 지금 모습을 올려 둔다
    const { color, extra } = typeof saved === 'number' ? { color: saved, extra: packExtra(myLook) } : saved;
    Object.assign(myLook, unpack(color, extra).look);
    localStorage.setItem('look', JSON.stringify(myLook));
    redress();
  } catch (e) {
    console.warn('아바타 계정 불러오기 실패', e);
  }
}


function jump() {
  if (paused || !startJump(me)) return;
  setSitting(false);
  jumpCount += 1;
}
let seat = null; // 내가 앉아 있는 가구 자리
let pendingSeat = null; // 걸어가서 앉으려는 자리

function teleport(x, z) {
  player.position.set(x, 0, z);
}

function sitOn(spot) {
  pendingSeat = null;
  target = null;
  teleport(spot.x, spot.z);
  player.rotation.y = spot.heading;
  seat = spot;
  setSitting(true);
}

function setSitting(value) {
  if (!value && seat) {
    teleport(seat.front.x, seat.front.z); // 가구 앞으로 내려온다
    seat = null;
  }
  me.sitting = value;
}
// 편집기를 열 때 누르고 있던 키는 잊는다
document.getElementById('avatar-button').addEventListener('click', () => keys.clear());
const followButton = document.getElementById('follow-button');
followButton.addEventListener('click', () => {
  following = true;
  followButton.blur(); // 스페이스바(점프)가 버튼에 먹히지 않게
});

// 다른 접속자
const remotes = new Map();

// 이름표와 말풍선은 확대해도 화면에서 같은 크기로 보인다
const LABEL_Y = 2.6;
const NAME_HEIGHT = 30; // 화면 픽셀

function labelSprite(canvas, width, height) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map, depthTest: false, sizeAttenuation: false, toneMapped: false, fog: false,
  }));
  sprite.userData = { width, height };
  sprite.position.y = LABEL_Y;
  fitLabel(sprite);
  return sprite;
}

// 원하는 픽셀 크기를 화면 높이에 대한 비율로 바꾼다
function fitLabel(sprite) {
  const unit = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / innerHeight;
  sprite.scale.set(sprite.userData.width * unit, sprite.userData.height * unit, 1);
}

function nameTag(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#333';
  ctx.strokeText(text, 128, 32);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 128, 32);
  return labelSprite(canvas, NAME_HEIGHT * 4, NAME_HEIGHT);
}

function setRemotePlayers(players) {
  for (const [id, remote] of remotes) {
    if (players[id]) continue;
    clearBubble(remote);
    remote.costume?.clear();
    scene.remove(remote.root);
    if (remote.pet) scene.remove(remote.pet.object);
    remote.tag.material.map.dispose();
    remote.tag.material.dispose();
    remotes.delete(id);
  }
  for (const [id, data] of Object.entries(players)) {
    let remote = remotes.get(id);
    const { look, jumps, sitting } = unpack(data.color, data.extra);
    if (!remote) {
      remote = makeCharacter(look);
      remote.jumps = jumps;
      remote.tag = nameTag(data.name);
      remote.root.add(remote.tag);
      remote.root.position.set(data.x, 0, data.z);
      remotes.set(id, remote);
    }
    // 모습이 바뀔 때만 다시 입힌다 (위치는 초당 여러 번 온다)
    // 뽑기 착용 정보: 첫 숫자는 wear, 둘째는 extra 의 남는 윗자리
    const code = [data.wear || 0, Math.floor((data.extra || 0) / WEAR_UNIT)];
    const shape = `${JSON.stringify(look)}/${code}`;
    if (remote.shape !== shape) {
      remote.shape = shape;
      dress({ character: remote, look, code, applyLook, surface });
    }
    remote.sitting = sitting;
    remote.hasPet = data.pet === 1; // 작은 고래를 데리고 다닌다
    remote.name = data.name;
    remote.color = OPTIONS.shirt.values[look.shirt];
    if (remote.jumps !== jumps) {
      remote.jumps = jumps;
      startJump(remote);
    }
    remote.goal = new THREE.Vector3(data.x, 0, data.z);
    remote.heading = data.r;
  }
}

// 말풍선
const BUBBLE_MS = 5000;

// 띄어쓰기에서 줄을 바꾸고(keep-all), 한 단어가 너무 길 때만 글자 단위로 자른다
function wrapText(ctx, text, maxWidth) {
  const fits = (s) => ctx.measureText(s).width <= maxWidth;
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const joined = line ? `${line} ${word}` : word;
    if (fits(joined)) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const ch of word) {
      if (line && !fits(line + ch)) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function bubbleSprite(text) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '600 30px system-ui, sans-serif';
  ctx.font = font;
  const lines = wrapText(ctx, text, 360);
  canvas.width = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + 40;
  canvas.height = lines.length * 40 + 24;
  // 캔버스 크기를 바꾸면 그리기 설정이 초기화된다
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 24);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, canvas.width / 2, 32 + i * 40));
  const sprite = labelSprite(canvas, canvas.width * 0.5, canvas.height * 0.5);
  // 이름표 바로 위에 놓이도록 화면 기준으로 띄운다
  sprite.center.set(0.5, -(NAME_HEIGHT / 2) / sprite.userData.height);
  return sprite;
}

function clearBubble(character) {
  if (!character.bubble) return;
  character.root.remove(character.bubble);
  character.bubble.material.map.dispose();
  character.bubble.material.dispose();
  character.bubble = null;
}

// id 가 null 이면 내 캐릭터
function say(id, text) {
  const character = id === null ? me : remotes.get(id);
  if (!character) return;
  clearBubble(character);
  character.bubble = bubbleSprite(text);
  character.bubbleUntil = performance.now() + BUBBLE_MS;
  character.root.add(character.bubble);
}

function expireBubbles() {
  const now = performance.now();
  for (const character of [me, ...remotes.values()]) {
    if (character.bubble && now > character.bubbleUntil) clearBubble(character);
  }
}

function updateRemotes(dt) {
  for (const remote of remotes.values()) {
    const moving = remote.root.position.distanceTo(remote.goal) > 0.05;
    // 0.15초마다 받는 위치 사이를 부드럽게 따라간다
    remote.root.position.lerp(remote.goal, 1 - Math.exp(-8 * dt));
    remote.root.rotation.y = remote.heading;
    animate(remote, moving, dt, 6.5);
  }
}

// 클릭 지점 표시
const marker = new THREE.Mesh(
  new THREE.RingGeometry(0.35, 0.5, 24),
  new THREE.MeshBasicMaterial({ color: 0xffffff }),
);
marker.rotation.x = -Math.PI / 2;
marker.visible = false;
marker.userData.dynamic = true;
scene.add(marker);

// 입력
const keys = new Set();
let target = null; // 지금 향하는 경유점
let following = true; // 화면을 끌면 꺼지고, 방향키로 움직이거나 '내 위치'를 누르면 다시 따라간다
let path = []; // 그다음 경유점들

// 장애물을 돌아서 (x, z) 까지 걸어간다
function walkTo(x, z) {
  if (me.sitting) setSitting(false);
  path = findPath(player.position, { x, z }, blocked, HALF);
  const goal = path.length ? path[path.length - 1] : { x, z };
  marker.position.set(goal.x, 0.12, goal.z);
  const next = path.shift();
  target = next ? new THREE.Vector3(next.x, 0, next.z) : null;
  marker.visible = target !== null;
}
let paused = false; // 로그인 화면이 떠 있는 동안
addEventListener('keydown', (e) => {
  if (paused || e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) jump();
    return;
  }
  if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey) {
    if (!e.repeat) {
      setSitting(!me.sitting);
      target = null;
    }
    return;
  }
  keys.add(e.code);
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const raycaster = new THREE.Raycaster();
const SEAT_SNAP = 1.3; // 자리에서 이 거리 안을 누르면 그 자리에 앉는다
let pressed = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  // 두 손가락 조작은 클릭으로 치지 않는다
  pressed = e.button === 0 && e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.buttons && pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 6) {
    following = false;
    renderer.domElement.classList.add('dragging');
  }
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  renderer.domElement.addEventListener(type, () => renderer.domElement.classList.remove('dragging'));
}
// 화면의 그 지점에 있는 것: 바닥(hit), 가구(touched), 앉을 수 있는 빈자리(spot)
function pick(e) {
  raycaster.setFromCamera(
    new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1),
    camera,
  );
  const hit = raycaster.intersectObject(ground)[0];
  if (vault.active) return { hit };
  const touched = paused ? undefined : raycaster.intersectObjects(seatObjects)[0];
  // 가구를 눌렀거나 자리 바로 근처를 눌렀으면 앉는다
  let spots = [];
  const point = (touched || hit)?.point;
  if (touched) {
    let furniture = touched.object;
    while (!furniture.userData.spots) furniture = furniture.parent;
    spots = furniture.userData.spots;
  } else if (hit && !paused) {
    spots = seats.filter((seat) => Math.hypot(seat.x - point.x, seat.z - point.z) < SEAT_SNAP);
  }
  // 비어 있는 자리 중 누른 곳에서 가장 가까운 자리
  const [spot] = spots
    .filter((seat) => ![...remotes.values()].some(({ root: { position: p } }) => Math.hypot(p.x - seat.x, p.z - seat.z) < 0.4))
    .sort((a, b) => Math.hypot(a.x - point.x, a.z - point.z) - Math.hypot(b.x - point.x, b.z - point.z));
  return { spot, hit, touched };
}

const gacha = createGacha({ look: myLook, makeCharacter, applyLook, surface, onWear: () => redress() });
// 내 아바타 위에 뽑기 아이템을 입힌다
function redress() {
  dress({ character: me, look: shownLook(), code: gacha.code(), applyLook, surface });
}
const SNACK_MS = 25000;
let snack = null; // 장터에서 받아 잠깐 들고 있는 간식
let snackTimer;
let pendingUse = null; // 가게나 소품까지 걸어가는 중: { x, z, run }
function shownLook() {
  return snack ? { ...myLook, item: snack } : myLook;
}
// 가까우면 바로, 멀면 앞까지 걸어가서 한다
function useAt(x, z, run) {
  pendingSeat = null;
  if (Math.hypot(x - player.position.x, z - player.position.z) < 1.6) return run();
  walkTo(x, z);
  pendingUse = { x, z, run };
}
function eatSnack(item) {
  snack = item;
  clearTimeout(snackTimer);
  snackTimer = setTimeout(() => { snack = null; redress(); }, SNACK_MS);
  redress();
  secrets.eat(item);
}
redress();
setupAvatarEditor({
  look: myLook, makeCharacter, applyLook, breathe, surface, closet: gacha.closet,
  onChange: () => {
    redress();
    saveToAccount();
  },
});
// 화면의 그 지점에 있는 뽑기 기계
function machineAt(e) {
  if (paused || vault.active) return null;
  pick(e);
  return raycaster.intersectObjects(clickables)[0]?.object ?? null;
}

// 앉을 수 있는 곳이나 쪽지에 마우스를 올리면 손가락 모양
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') renderer.domElement.classList.toggle('pointing', !e.buttons && overSomething(e));
});
function overSomething(e) {
  if (machineAt(e)) return true;
  const { spot, hit } = pick(e);
  if (vault.active) return false;
  return Boolean(spot) || Boolean(hit && (noteAt(hit.point) || secrets.nearCarrot(hit.point.x, hit.point.z)));
}

renderer.domElement.addEventListener('pointerup', (e) => {
  // 드래그(시점 회전)는 클릭으로 보지 않는다
  if (!pressed || Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 6) return;
  const machine = machineAt(e);
  pendingUse = null;
  if (machine?.userData.quest) { // 퀘스트 팻말: 바로 펼쳐 본다
    questBoard.open();
    return;
  }
  if (machine?.userData.note) { // 팻말: 앞으로 가서 읽는다
    pendingSeat = null;
    noteClosed = false;
    walkTo(machine.userData.x, machine.userData.z);
    return;
  }
  if (machine?.userData.snack !== undefined) { // 장터 가게: 앞까지 가서 받는다
    const { snack: item, x, z } = machine.userData;
    useAt(x, z, () => eatSnack(item));
    return;
  }
  if (machine?.userData.daily) { // 광장의 소품: 앞까지 가서 살펴본다
    const { daily: key, x, z } = machine.userData;
    useAt(x, z, () => daily.use(key));
    return;
  }
  if (machine?.userData.clock !== undefined) { // 광장의 시계
    const { clock: index, x, z } = machine.userData;
    useAt(x, z, () => vault.readClock(index));
    return;
  }
  if (machine?.userData.dig) { // 눈이 벗겨진 자리
    const { x, z } = machine.userData;
    useAt(x, z, vault.inspect);
    return;
  }
  if (machine) {
    gacha.open(machine.userData.gacha);
    return;
  }
  pendingSeat = null;
  const { spot, hit, touched } = pick(e);
  if (hit && noteAt(hit.point)) noteClosed = false;
  if (spot) {
    if (Math.hypot(spot.x - player.position.x, spot.z - player.position.z) < 3) {
      sitOn(spot);
      return;
    }
    walkTo(spot.front.x, spot.front.z);
    pendingSeat = spot;
    marker.position.set(spot.x, SEAT_HEIGHT + 0.17, spot.z); // 표시는 앉을 자리 위에 찍는다
    return;
  }
  if (!touched && hit) walkTo(hit.point.x, hit.point.z);
});

// 쪽지 가까이 가면 내용을 보여 준다
function noteAt(point) {
  return notes.some((n) => Math.hypot(point.x - n.x, point.z - n.z) < 0.6);
}
const noteCard = document.getElementById('note');
const noteText = document.getElementById('note-text');
let noteClosed = false; // 닫은 뒤에는 자리를 떴다가 다시 오거나 쪽지를 눌러야 다시 뜬다
document.getElementById('note-close').addEventListener('click', (e) => {
  noteClosed = true;
  noteCard.hidden = true;
  e.currentTarget.blur(); // 다음 Enter 가 채팅으로 가게
});

function blocked(x, z) {
  if (vault?.active) return vault.blocked(x, z); // 보물방 안에서는 방의 벽만 따진다
  const limit = HALF - PLAYER_RADIUS;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return true;
  if (circles.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + PLAYER_RADIUS)) return true;
  return rects.some((r) =>
    Math.abs(x - r.x) < r.hw + PLAYER_RADIUS && Math.abs(z - r.z) < r.hd + PLAYER_RADIUS);
}

// 다른 사람, 펭귄과의 충돌. 이미 겹쳐 있으면 멀어지는 쪽으로는 움직일 수 있다
const solids = () => vault.active ? [] : [...[...remotes.values()].map((remote) => remote.root.position), ...movers];
function bumps(x, z) {
  return solids().some((p) => {
    const next = Math.hypot(x - p.x, z - p.z);
    return next < PLAYER_RADIUS * 2
      && next < Math.hypot(player.position.x - p.x, player.position.z - p.z);
  });
}

// 같은 자리에 접속하거나 상대나 펭귄이 걸어 들어오면 살짝 밀려난다
function separate(dt) {
  for (const p of solids()) {
    let dx = player.position.x - p.x;
    let dz = player.position.z - p.z;
    let distance = Math.hypot(dx, dz);
    if (distance >= PLAYER_RADIUS * 2) continue;
    if (distance < 0.001) {
      const angle = Math.random() * Math.PI * 2;
      [dx, dz, distance] = [Math.cos(angle), Math.sin(angle), 1];
    }
    const push = Math.min(4 * dt, PLAYER_RADIUS * 2);
    const x = player.position.x + (dx / distance) * push;
    const z = player.position.z + (dz / distance) * push;
    if (!blocked(x, z)) player.position.set(x, 0, z);
  }
}

const forward = new THREE.Vector3();
const move = new THREE.Vector3();

function update(dt) {
  const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
    - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
    - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 11 : 6.5;
  let step = speed * dt;

  // 걸어가던 가구 근처에서 멈추면 앉는다
  if (pendingSeat && !target) {
    if (Math.hypot(pendingSeat.x - player.position.x, pendingSeat.z - player.position.z) < 3.5) sitOn(pendingSeat);
    pendingSeat = null;
  }
  if (f || s) pendingSeat = pendingUse = null;
  if (pendingUse && !target) {
    if (Math.hypot(pendingUse.x - player.position.x, pendingUse.z - player.position.z) < 1.8) pendingUse.run();
    pendingUse = null;
  }

  move.set(0, 0, 0);
  if (f || s) {
    target = null;
    camera.getWorldDirection(forward).setY(0).normalize();
    move.set(forward.x * f - forward.z * s, 0, forward.z * f + forward.x * s).normalize();
  } else if (target) {
    move.subVectors(target, player.position).setY(0);
    const distance = move.length();
    if (distance < 0.05) {
      const next = path.shift();
      target = next ? new THREE.Vector3(next.x, 0, next.z) : null;
      move.set(0, 0, 0);
    } else {
      step = Math.min(step, distance);
      move.divideScalar(distance);
    }
  }

  if (move.lengthSq() > 0 && me.sitting) setSitting(false);

  const rub = vault.dig(dt, f || s ? move : null); // 제자리에서 점점 빠르게 비빈다
  if (rub) move.set(0, 0, 0);
  if (document.querySelector('#dial[open]')) keys.clear();

  const before = player.position.clone();
  if (move.lengthSq() > 0) {
    // 축별로 검사해서 벽을 따라 미끄러지게 한다
    const nx = player.position.x + move.x * step;
    if (!blocked(nx, player.position.z) && !bumps(nx, player.position.z)) player.position.x = nx;
    const nz = player.position.z + move.z * step;
    if (!blocked(player.position.x, nz) && !bumps(player.position.x, nz)) player.position.z = nz;
    player.rotation.y = Math.atan2(move.x, move.z);
  }

  if (!seat) separate(dt);

  const delta = player.position.clone().sub(before);
  const moving = delta.lengthSq() > 1e-8;
  if (!moving && move.lengthSq() > 0) target = null; // 막혔으면 멈춘다
  marker.visible = target !== null;

  animate(me, moving || rub > 0, dt, rub || speed);

  if (moving && (f || s)) following = true; // 방향키로 걸을 때는 캐릭터를 놓치지 않게
  followButton.hidden = following;
  if (following) {
    // 걸은 만큼 함께 움직이고, 돌아올 때는 부드럽게 돌아온다
    const back = new THREE.Vector3(player.position.x, 1.2, player.position.z)
      .sub(controls.target).sub(delta).multiplyScalar(1 - Math.exp(-8 * dt)).add(delta);
    camera.position.add(back);
    controls.target.add(back);
  }
  controls.update();
  // 마을 밖까지 끌려 나가지 않게 한다
  const limit = new THREE.Vector3(
    THREE.MathUtils.clamp(controls.target.x, -HALF, HALF) - controls.target.x,
    0,
    THREE.MathUtils.clamp(controls.target.z, -HALF, HALF) - controls.target.z,
  );
  camera.position.add(limit);
  controls.target.add(limit);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  zoneLabels.forEach(fitLabel);
  for (const character of [me, ...remotes.values()]) {
    if (character.tag) fitLabel(character.tag);
    if (character.bubble) fitLabel(character.bubble);
  }
});

controls.target.set(player.position.x, 1.2, player.position.z);
// 구역 이름표
function zoneLabel(text, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(60, 40, 30, 0.75)';
  ctx.strokeText(text, 128, 32);
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(text, 128, 32);
  const sprite = labelSprite(canvas, 112, 28);
  sprite.position.set(x, y, z);
  scene.add(sprite);
  zoneLabels.push(sprite);
}
const zoneLabels = [];
const { seats, seatObjects, clickables, movers, animate: animatePlaza } = buildPlaza({ scene, mesh, box, circles, rects, label: zoneLabel });
const questBoard = createQuestBoard({ scene, circles, clickables, has: (key) => gacha.has(key) });
const daily = createDaily({
  scene, circles, clickables,
  collect: (key) => gacha.daily(key), toast: (text, ms) => gacha.toast(text, ms),
});

// 멈춘 시계와 지하 보물방
let claimVault = null; // 로그인하면 net.js 가 서버의 발견 순서를 이어 준다
const vault = createVault({
  village: scene, circles, clickables, me, toast: (text, ms) => gacha.toast(text, ms),
  visited: () => gacha.vaultWeek(),
  tries: () => gacha.vaultTries(),
  spendTry: () => gacha.vaultTry(),
  async grant(week, first, rankReward, revisit) {
    if (!claimVault) throw new Error('로그인 전');
    const rank = first ? await claimVault() : 0; // 0 이면 다른 브라우저에서 이미 순위 보상을 받았다
    const coins = rank ? rankReward[Math.min(rank, rankReward.length) - 1] : revisit;
    gacha.vaultGrant(week, coins);
    return { rank, coins };
  },
  warp(x, z) { // 순간 이동: 화면도 같이 옮긴다
    if (me.sitting) setSitting(false);
    target = null;
    path = [];
    pendingSeat = pendingUse = null;
    teleport(x, z);
    const shift = new THREE.Vector3(x, 1.2, z).sub(controls.target);
    camera.position.add(shift);
    controls.target.add(shift);
    following = true;
  },
});

// 하늘고래와 아기 고래 이야기
let whale = null;
let whaleQuest = null;
Promise.all([import('./world/whale.js'), import('./world/whalequest.js')]).then(([{ createWhale }, { createWhaleQuest }]) => {
  whale = createWhale({
    scene,
    focus(at, dt, shake = 0) {
      following = false;
      const shift = new THREE.Vector3(at.x, 1.2 + Math.max(0, at.y) * 0.7, at.z)
        .sub(controls.target).multiplyScalar(1 - Math.exp(-2.5 * dt));
      shift.x += (Math.random() - 0.5) * shake;
      shift.y += (Math.random() - 0.5) * shake;
      camera.position.add(shift);
      controls.target.add(shift);
    },
    release: () => { following = true; },
  });
  whaleQuest = createWhaleQuest({
    scene, vault, me, whale, blocked,
    running: () => keys.has('ShiftLeft') || keys.has('ShiftRight'),
    toast: (text, ms) => gacha.toast(text, ms),
    load: () => gacha.whale(),
    save: (state) => gacha.setWhale(state),
    reward: (key, coins) => gacha.reward(key, coins),
  });
});

const drawMinimap = createMinimap({ half: HALF, plaza: PLAZA_HALF, circles, rects });
const clock = new THREE.Clock();
mergeStatic(scene);
const aurora = createAurora({ scene, sky: skyLight, sun });
const secrets = createSecrets({ scene, me, remotes, blocked, reward: gacha.reward, has: gacha.has, toast: gacha.toast });

// 걷거나 화면이 움직일 때는 매 프레임, 가만히 있을 때는 초당 30번만 그려 전력을 아낀다
const IDLE_FRAME_MS = 1000 / 30;
const moving = () => whale?.active || vault.active || renderer.domElement.classList.contains('dragging')
  || target !== null || keys.size > 0 || me.air > 0 || zoomGoal !== null
  || (following && Math.hypot(controls.target.x - player.position.x, controls.target.z - player.position.z) > 0.05)
  || [...remotes.values()].some((r) => r.air > 0 || r.root.position.distanceTo(r.goal) > 0.05);
const FAR_VIEW = VIEW_DISTANCE + 5; // 처음 화면보다 더 축소한 상태
let lastFrame = 0;
let frame = 0;
renderer.setAnimationLoop((now) => {
  if (!moving() && now - lastFrame < IDLE_FRAME_MS - 4) return;
  lastFrame = now;
  const dt = Math.min(clock.getDelta(), 0.05);
  stepZoom(dt);
  update(dt);
  updateRemotes(dt);
  expireBubbles();
  const byNote = notes.find((n) => Math.hypot(player.position.x - n.x, player.position.z - n.z) <= 1.4);
  if (!byNote) noteClosed = false;
  else if (noteText.dataset.text !== byNote.text) {
    noteText.innerHTML = noteText.dataset.text = byNote.text; // 마을에 정해 둔 글만 들어온다
    noteClosed = false;
    noteCard.classList.toggle('board', Boolean(byNote.board));
  }
  noteCard.hidden = !byNote || noteClosed || vault.active;
  vault.update(clock.elapsedTime);
  if (!vault.active) whale?.update(clock.elapsedTime, dt);
  whaleQuest?.update(clock.elapsedTime, dt);
  // 다른 사람의 작은 고래
  if (whale) {
    for (const remote of remotes.values()) {
      if (remote.hasPet && !remote.pet) {
        remote.pet = whale.makeBaby(0.2);
        remote.pet.object.position.copy(remote.root.position).y = 2.1;
        scene.add(remote.pet.object);
      }
      if (!remote.pet) continue;
      remote.pet.object.visible = remote.hasPet;
      remote.pet.follow(remote.root, clock.elapsedTime, dt);
    }
  }
  animatePlaza(clock.elapsedTime);
  // 뽑기 아이템의 움직임은 두 화면에 한 번, 가까운 캐릭터만. 화면을 축소하면 이펙트와 움직임을 끈다
  const far = controls.getDistance() > FAR_VIEW;
  for (const character of [me, ...remotes.values()]) {
    character.costume?.lod(far);
    if (!far && frame % 2 === 0 && character.root.position.distanceToSquared(me.root.position) < 40 ** 2) character.costume?.run(clock.elapsedTime);
  }
  const auroraUp = byTheFire([me, ...remotes.values()]);
  aurora(dt, auroraUp);
  if (auroraUp && !paused && gacha.reward('aurora', 5)) gacha.toast('✨ 오로라를 발견했어요! · 첫 발견 코인 +5', 3200);
  if (!vault.active) secrets.update(clock.elapsedTime);
  questBoard.update();
  daily.update(clock.elapsedTime);
  renderer.render(vault.inside ? vault.scene : scene, camera);
  if (frame++ % 4 === 0) { // 미니맵은 가끔만 그려도 된다
    drawMinimap({
      angle: controls.getAzimuthalAngle(),
      me: { x: player.position.x, z: player.position.z, r: player.rotation.y },
      others: [...remotes.values()].map((remote) => ({
        x: remote.root.position.x, z: remote.root.position.z, name: remote.name, color: remote.color,
      })),
    });
  }
});

watchUpdates();
intro.step(65, '마을에 불을 켜는 중…');

startNet({
  setPaused: (value) => { paused = value; },
  connectAccount,
  setUser: gacha.setUser,
  setQuests: questBoard.setShared,
  connectVault: (claim) => { claimVault = claim; },
  connectQuests: questBoard.connect,
  // 내 머리 위에도 닉네임을 보여준다
  setName: (name) => {
    me.tag = nameTag(name);
    me.root.add(me.tag);
  },
  getState: () => ({
    x: vault.outside?.x ?? player.position.x,
    z: vault.outside?.z ?? player.position.z,
    r: player.rotation.y,
    color: pack(myLook, jumpCount, me.sitting), // 아바타, 점프 횟수, 앉기
    extra: packExtra(shownLook()) + gacha.code()[1] * WEAR_UNIT, // 얼굴, 아우터, 신발, 소품 + 뽑기 표정·수염·피부
    wear: gacha.code()[0], // 뽑기에서 입은 것
    pet: gacha.whale()?.stage === 5 ? 1 : 0, // 작은 고래
  }),
  setRemotePlayers,
  say,
  stopMoving: () => keys.clear(),
  // 로그인 화면이든 마을이든 보여줄 준비가 되면, 한 번 그려 두고 로딩 화면을 걷는다
  ready: () => {
    renderer.render(scene, camera);
    intro.done();
    setTimeout(gacha.warm, 1500); // 뽑기 카드 사진을 한가할 때 미리 찍어 둔다
  },
});
