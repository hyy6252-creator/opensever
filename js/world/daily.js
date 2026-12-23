// 광장 곳곳의 소품: 하나씩 눌러 살펴본다. 날마다 종류별로 어느 것에 코인이 숨을지 달라진다
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from './tree.js';

const TAU = Math.PI * 2;
const materials = new Map();
const mat = (color, roughness = 0.6, extra) => {
  const key = `${color}/${roughness}/${JSON.stringify(extra ?? '')}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, ...extra }));
  return materials.get(key);
};
const part = (g, geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
};
const round = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, r);
const tube = (top, bottom, h, sides = 16) => new THREE.CylinderGeometry(top, bottom, h, sides);
const ball = (r) => new THREE.SphereGeometry(r, 16, 12);
const snow = (g, w, d, y, x = 0, z = 0) => part(g, round(w, 0.09, d, 0.045), mat(0xffffff, 0.95), x, y, z);

// 앞(+z)을 화면 쪽으로 두고 만든다
const MODELS = {
  clock(g, i) {
    const post = mat([0x2f5d50, 0x7a3b46, 0x2f4a73][i], 0.45, { metalness: 0.4 });
    part(g, tube(0.22, 0.28, 0.16), post, 0, 0.08);
    part(g, tube(0.06, 0.08, 1.6), post, 0, 0.9);
    part(g, tube(0.42, 0.42, 0.24, 32), post, 0, 2.05).rotation.x = Math.PI / 2;
    const face = canvasTexture(256, 256, (ctx) => {
      ctx.fillStyle = '#fff8e8';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#3a2c20';
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.lineWidth = i % 3 ? 5 : 11;
        ctx.beginPath();
        ctx.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96);
        ctx.lineTo(128 + Math.sin(a) * 114, 128 - Math.cos(a) * 114);
        ctx.stroke();
      }
      for (const [a, len, width] of [[-1.05, 62, 13], [1.05, 90, 8]]) { // 10시 10분
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(128, 128);
        ctx.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len);
        ctx.stroke();
      }
    });
    part(g, new THREE.CircleGeometry(0.34, 32), new THREE.MeshStandardMaterial({ map: face }), 0, 2.05, 0.125);
    part(g, new THREE.TorusGeometry(0.36, 0.035, 10, 32), mat(0xd9b45a, 0.3, { metalness: 0.7 }), 0, 2.05, 0.125);
    snow(g, 0.52, 0.28, 2.47);
  },
  mailbox(g, i) {
    const red = mat([0xd8333f, 0x2f6fd0, 0x3a9a63][i], 0.4);
    part(g, tube(0.07, 0.09, 0.6), mat(0x4a4f5a), 0, 0.3);
    part(g, round(0.62, 0.55, 0.48, 0.07), red, 0, 0.86);
    part(g, tube(0.24, 0.24, 0.62, 24), red, 0, 1.13).rotation.z = Math.PI / 2;
    part(g, round(0.36, 0.055, 0.03, 0.012), mat(0x3a1216), 0, 0.99, 0.245);
    part(g, round(0.24, 0.16, 0.02, 0.008), mat(0xfff6e8), 0, 0.82, 0.245);
    part(g, ball(0.035), red, 0, 0.82, 0.262);
    snow(g, 0.5, 0.3, 1.37);
  },
  trash(g, i) {
    const body = mat([0x4f8a63, 0x3f7fb5, 0xd99a2b][i], 0.5);
    part(g, tube(0.34, 0.28, 0.72, 20), body, 0, 0.36);
    for (const y of [0.18, 0.54]) part(g, new THREE.TorusGeometry(y > 0.3 ? 0.325 : 0.295, 0.025, 8, 28), mat(0x39684a), 0, y).rotation.x = Math.PI / 2;
    part(g, tube(0.37, 0.37, 0.09, 24), mat(0x39684a), 0, 0.77);
    part(g, ball(0.25), mat(0xffffff, 0.95), 0, 0.82).scale.y = 0.32;
    part(g, ball(0.06), mat(0x39684a), 0, 0.91);
  },
  phone(g) {
    const red = mat(0xc92c3a, 0.4);
    part(g, round(0.95, 0.14, 0.95), red, 0, 0.07);
    for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) part(g, round(0.1, 1.75, 0.1, 0.02), red, x, 1.0, z);
    const glass = mat(0xbfe6ff, 0.15, { transparent: true, opacity: 0.45 });
    part(g, round(0.72, 1.55, 0.03, 0.01), glass, 0, 0.95, 0.4);
    for (const x of [-0.4, 0.4]) part(g, round(0.03, 1.55, 0.72, 0.01), glass, x, 0.95, 0);
    part(g, round(0.72, 1.55, 0.06, 0.02), red, 0, 0.95, -0.4);
    for (const y of [0.55, 1.05]) part(g, round(0.74, 0.05, 0.05, 0.01), red, 0, y, 0.41);
    part(g, round(0.26, 0.34, 0.1), mat(0x2b2f36), 0, 1.1, -0.32);
    part(g, round(1.0, 0.28, 1.0, 0.06), red, 0, 2.0);
    part(g, round(0.5, 0.13, 0.03, 0.01), mat(0xfff6e8, 0.5, { emissive: 0x554a30 }), 0, 2.0, 0.51);
    snow(g, 0.86, 0.86, 2.18);
  },
  vending(g, i) {
    part(g, round(0.95, 1.75, 0.6, 0.08), mat([0x2f6fd0, 0xd8434f, 0x2f9a7a][i], 0.4), 0, 0.88);
    part(g, round(0.62, 0.85, 0.03, 0.02), mat(0xeaf6ff, 0.2, { emissive: 0x33424d }), -0.1, 1.15, 0.305);
    [0xff5f6d, 0xffd23f, 0x5fd08a].forEach((color, row) => {
      for (let i = 0; i < 4; i++) part(g, tube(0.05, 0.05, 0.16, 10), mat(color, 0.35), -0.31 + i * 0.14, 1.43 - row * 0.27, 0.34);
    });
    for (let i = 0; i < 3; i++) part(g, ball(0.035), mat(0xfff6e8), 0.33, 1.35 - i * 0.14, 0.31);
    part(g, round(0.06, 0.12, 0.03, 0.01), mat(0x1d2a44), 0.33, 0.86, 0.31);
    part(g, round(0.6, 0.2, 0.04, 0.02), mat(0x1d2a44), -0.1, 0.4, 0.3);
    snow(g, 0.98, 0.64, 1.79);
  },
  birdhouse(g, i) {
    const wood = mat(0x8a5a3b, 0.85);
    part(g, tube(0.06, 0.08, 1.2, 10), wood, 0, 0.6);
    part(g, round(0.55, 0.48, 0.45), mat([0xe8b878, 0xa9d3e8, 0xf0a8b8][i], 0.8), 0, 1.43);
    for (const s of [-1, 1]) {
      part(g, round(0.48, 0.07, 0.58, 0.025), wood, s * 0.17, 1.79).rotation.z = -s * 0.65;
      part(g, round(0.46, 0.06, 0.56, 0.025), mat(0xffffff, 0.95), s * 0.19, 1.85).rotation.z = -s * 0.65;
    }
    part(g, new THREE.CircleGeometry(0.1, 20), mat(0x3a2414), 0, 1.46, 0.23);
    part(g, tube(0.018, 0.018, 0.16, 8), wood, 0, 1.28, 0.28).rotation.x = Math.PI / 2;
    part(g, ball(0.11), mat(0xff7a59), 0.16, 2.03);
    part(g, ball(0.075), mat(0xff7a59), 0.2, 2.15, 0.03);
    part(g, new THREE.ConeGeometry(0.028, 0.08, 8), mat(0xffc93c), 0.2, 2.14, 0.12).rotation.x = Math.PI / 2;
    for (const x of [0.17, 0.23]) part(g, ball(0.012), mat(0x2b2530), x, 2.17, 0.095);
  },
};

// 자판기가 들어가는 칸: 뒷벽, 옆벽, 눈 쌓인 지붕, 간판. 가운데 자판기 자리에 세운다
function shelter(scene, circles, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = Math.PI / 4;
  scene.add(g);
  const wood = mat(0x8a5a3b, 0.85);
  const dark = mat(0x6e4428, 0.85);
  part(g, round(4.3, 0.1, 1.5, 0.04), mat(0xc9a57c, 0.95), 0, 0.05, 0.05); // 나무 바닥
  part(g, round(4.1, 2.6, 0.14), wood, 0, 1.3, -0.56);
  for (let i = -6; i <= 6; i++) part(g, round(0.03, 2.5, 0.02, 0.008), dark, i * 0.31, 1.3, -0.48); // 널빤지 틈
  for (const s of [-1, 1]) part(g, round(0.16, 2.65, 1.1), dark, s * 2.02, 1.32, -0.08);
  part(g, round(4.5, 0.14, 1.45), mat(0xb0433a), 0, 2.72, -0.05);
  snow(g, 4.6, 1.5, 2.84, 0, -0.07);
  const sign = canvasTexture(512, 96, (ctx) => {
    ctx.fillStyle = '#fff3e6';
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#8f1f28';
    ctx.font = '900 56px "Gowun Batang", Batang, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('따뜻한 음료', 256, 52);
  });
  part(g, new THREE.PlaneGeometry(1.9, 0.36), new THREE.MeshStandardMaterial({ map: sign }), 0, 2.48, 0.69);
  for (const s of [-1, 1]) circles.push({ x: x + s * 1.95 * Math.SQRT1_2, z: z - s * 1.95 * Math.SQRT1_2, r: 0.4, color: '#8a5a3b' });
}

// spots: [x, z, 색]. 자판기만 나란히 두고, 나머지는 어울리는 곳에 흩어 둔다. r 은 막는 반지름. 말은 날마다 섞여서 나온다
const GROUPS = [
  { key: 'vending', r: 0.55, spots: [[-10.33, -18.67, 0], [-9.5, -19.5, 1], [-8.67, -20.33, 2]],
    empty: ['인기 칸은 품절이에요', '따뜻한 캔 칸에 빨간 불이 켜져 있어요', '동전 투입구가 꽁꽁 얼었어요', '버튼을 눌러 봤지만 아무것도 안 나와요', '"준비 중"이라고 적혀 있어요', '밑을 들여다봤는데 눈뿐이에요'],
    coin: ['거스름돈을 발견했어요!', '자판기 밑에서 코인이 반짝!', '반환구에 누가 두고 간 코인이 있어요!'] },
  { key: 'mailbox', r: 0.35, spots: [[-11.7, 2.6, 0], [4.3, 11.7, 0]],
    empty: ['우체통이 텅 비었어요', '남의 편지는 열어 보면 안 돼요', '입구에 눈이 소복해요', '"산타에게"라고 적힌 편지가 있어요', '수거 시간이 지났어요'],
    coin: ['우표 대신 붙은 코인을 발견했어요!', '우체통 아래 눈 속에 코인이!', '"찾은 분 가지세요" 쪽지와 코인이 있어요!'] },
  { key: 'trash', r: 0.38, spots: [[-8.2, 1.9, 0], [8.2, -1.9, 0], [2, -21.5, 0]],
    empty: ['붕어빵 봉지만 있어요', '눈이 가득 차 있어요', '다 마신 핫초코 컵이 있어요', '뚜껑이 얼어서 안 열려요', '아무것도 없어요. 깨끗하네요'],
    coin: ['뚜껑 밑에 붙어 있던 코인을 찾았어요!', '분리수거를 했더니 코인이 나왔어요!', '통 뒤에 굴러간 코인을 발견했어요!'] },
  { key: 'phone', r: 0.6, spots: [[-18, -4, 0]],
    empty: ['수화기 너머는 조용해요', '반환구가 비어 있어요', '유리에 김이 서려 있어요', '누가 그려 둔 눈사람 낙서가 있어요'],
    coin: ['반환구에서 코인을 찾았어요!', '전화번호부 사이에 코인이 끼어 있어요!'] },
  { key: 'birdhouse', r: 0.25, spots: [[6.9, 21.2, 0], [-20.8, -7, 1], [21, -7.4, 2]],
    empty: ['새가 낮잠을 자요', '새가 갸웃거려요', '빈 둥지예요', '모이를 달라고 쳐다봐요', '새가 엉덩이를 돌렸어요'],
    coin: ['새가 반짝이는 코인을 물어다 줬어요!', '둥지 밑에서 코인이 톡 떨어졌어요!'] },
  { key: 'clock', r: 0.3, spots: [[-8.8, -5, 0]],
    empty: ['시계가 조용히 가고 있어요', '바늘에 눈이 앉았어요', '10시 10분에 멈춘 듯 가요', '태엽이 감겨 있어요', '약속한 사람은 아직 안 왔어요'],
    coin: ['시계 받침에 코인이 놓여 있어요!', '시계 뒤에 숨은 코인을 찾았어요!'] },
];
const CHANCE = 0.6; // 묶음마다 그날 코인이 숨어 있을 확률

// 날짜로 정하므로 그날은 누구에게나 같은 자리다
function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}
const roll = (name) => hash(`${new Date().toLocaleDateString('sv')}/${name}`);

export function createDaily({ scene, circles, clickables, collect, toast }) {
  const coin = canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = '#e8a017';
    ctx.beginPath();
    ctx.arc(32, 32, 30, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd54a';
    ctx.beginPath();
    ctx.arc(32, 32, 23, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c4820a';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('C', 32, 34);
  });
  const things = GROUPS.flatMap((group) => group.spots.map(([x, z, tint], i) => {
    const r = group.r * 1.2;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.PI / 4; // 화면에서 앞이 보이게
    g.userData.dynamic = true; // 살펴볼 때 흔들린다
    g.scale.setScalar(1.2);
    MODELS[group.key](g, tint);
    scene.add(g);
    circles.push({ x, z, r, color: '#8a5a3b' });
    const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(Math.min(size.x, 1.2), size.y, Math.min(size.z, 1.2)));
    hitbox.position.set(x, size.y / 2, z);
    hitbox.visible = false;
    // 서서 살펴보는 자리: 소품의 화면 앞쪽
    hitbox.userData = { daily: `${group.key}/${i}`, x: x + (r + 0.6) * Math.SQRT1_2, z: z + (r + 0.6) * Math.SQRT1_2 };
    scene.add(hitbox);
    clickables.push(hitbox);
    return { group, i, id: `${group.key}/${i}`, x, z, g, top: size.y + 0.45, at: -10, popAt: -10 };
  }));
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: coin, transparent: true, depthWrite: false }));
  mark.visible = false;
  scene.add(mark);
  shelter(scene, circles, -9.5, -19.5);
  let now = 0;
  let popped = null;

  return {
    use(id) {
      const thing = things.find((t) => t.id === id);
      const { group, i } = thing;
      thing.at = now;
      const seed = roll(group.key);
      const here = (seed % 1000) / 1000 < CHANCE && (seed >>> 10) % group.spots.length === i;
      if (here && collect(group.key)) {
        popped = thing;
        thing.popAt = now;
        return toast(`${group.coin[(seed >>> 5) % group.coin.length]} · 코인 +1`, 2800);
      }
      toast(group.empty[(seed + i) % group.empty.length], 2200);
    },
    update(time) {
      now = time;
      for (const t of things) {
        const wiggle = Math.max(0, 1 - (time - t.at) / 0.35);
        t.g.rotation.z = Math.sin((time - t.at) * 18) * 0.015 * wiggle; // 톡 건드리면 아주 살짝 움직인다
      }
      const pop = popped ? time - popped.popAt : 1;
      mark.visible = pop < 0.9; // 찾았을 때만 동전이 튀어 오른다
      if (!mark.visible) return;
      mark.position.set(popped.x, popped.top + pop * 1.3, popped.z);
      mark.scale.set(0.42 * (Math.abs(Math.cos(pop * 12)) * 0.8 + 0.2), 0.42, 1);
      mark.material.opacity = 1 - pop / 0.9;
    },
  };
}
