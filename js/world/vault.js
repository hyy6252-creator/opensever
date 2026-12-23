// 멈춘 시계의 비밀번호: 멈춘 시계 네 개 → 눈이 벗겨진 자리에서 비비기 → 번호판 → 지하 보물방
// 번호는 매주 월요일 0시에 바뀐다
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, haloTexture } from './tree.js';

const TAU = Math.PI * 2;
// 앞의 넷은 멈춘 시계이고 적은 순서가 번호의 순서: 시계 방향으로 모닥불, 스케이트장, 눈놀이터, 장터
const CLOCKS = [
  { x: -9.5, z: -13.5, broken: true },
  { x: 9.5, z: -13.5, broken: true },
  { x: 9.5, z: 13.5, broken: true },
  { x: -10, z: 16, broken: true },
  { x: -8.8, z: -5 },
  { x: 19, z: 4.5 },
];
const TREE = { x: -24, z: -24 }; // 광장 밖의 나무 (main.js)
const DIG = { x: TREE.x + 1.25, z: TREE.z + 1.25 }; // 그 밑의 눈이 벗겨진 자리
const RUB = 8; // 비벼야 하는 시간(초)
const RANK_REWARD = [15, 10, 5]; // 평생 처음 들어간 순서대로
const REVISIT = 2; // 그다음 주부터
const TRIES = 10; // 하루에 문을 밀어 볼 수 있는 횟수
const CAVE = 11; // 지하 동굴 반지름
const POOL = { x: -6.2, z: 2.6, r: 2.6 }; // 지하수 웅덩이
const LANDING = 5.6; // 떨어지는 자리 (x, z 같은 값)

export const weekKey = () => { // 이번 주 월요일 날짜
  const day = new Date();
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day.toLocaleDateString('sv');
};
function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}
export const weekCode = (week = weekKey()) => [0, 2, 1, 3].map((i) => (hash(`${week}/clock${i}`) % 9) + 1);

export function createVault({ village, circles, clickables, me, warp, toast, visited, grant, tries, spendTry }) {
  const solid = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
  const part = (g, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const glow = (parent, rgb, size, x, y, z) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(rgb), transparent: true, depthWrite: false }));
    s.scale.setScalar(size);
    s.position.set(x, y, z);
    parent.add(s);
    return s;
  };

  // ───── 시계 ─────
  const post = solid(0x2f5d50, { metalness: 0.4 });
  const gold = solid(0xd9b45a, { metalness: 0.7, roughness: 0.3 });
  const ink = solid(0x3a2c20);
  const face = solid(0xffffff, {
    map: canvasTexture(256, 256, (ctx) => {
      ctx.fillStyle = '#fff8e8';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#3a2c20';
      ctx.font = '900 30px "Gowun Batang", Batang, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let n = 1; n <= 12; n++) {
        const a = (n / 12) * TAU;
        ctx.fillText(String(n), 128 + Math.sin(a) * 100, 129 - Math.cos(a) * 100);
      }
    }),
  });
  const clocks = CLOCKS.map(({ x, z, broken }, index) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.PI / 4; // 화면에서 앞이 보이게
    g.scale.setScalar(1.2);
    g.userData.dynamic = true; // 바늘이 움직인다
    village.add(g);
    part(g, new THREE.CylinderGeometry(0.22, 0.28, 0.16, 16), post, 0, 0.08);
    part(g, new THREE.CylinderGeometry(0.06, 0.08, 1.5, 16), post, 0, 0.85);
    part(g, new THREE.CylinderGeometry(0.52, 0.52, 0.24, 32), post, 0, 2.05).rotation.x = Math.PI / 2;
    part(g, new THREE.CircleGeometry(0.45, 32), face, 0, 2.05, 0.125);
    part(g, new THREE.TorusGeometry(0.47, 0.035, 10, 32), gold, 0, 2.05, 0.125);
    part(g, new RoundedBoxGeometry(0.62, 0.09, 0.3, 2, 0.04), solid(0xffffff), 0, 2.6);
    const hand = (width, length, material, depth) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, 2.05, depth);
      g.add(pivot);
      part(pivot, new THREE.BoxGeometry(width, length, 0.012), material, 0, length / 2 - 0.04);
      return pivot;
    };
    const hands = [hand(0.055, 0.24, ink, 0.14), hand(0.032, 0.36, ink, 0.155), hand(0.012, 0.38, solid(0xd8333f), 0.17)];
    circles.push({ x, z, r: 0.34, color: '#2f5d50' });
    const touch = part(g, new THREE.BoxGeometry(1.1, 2.7, 0.5), solid(0xffffff), 0, 1.35); // 누르는 자리
    touch.visible = false;
    touch.userData = { clock: index, x: x + 0.75, z: z + 0.75 };
    clickables.push(touch);
    return { hands, broken, index };
  });
  const turn = (pivot, part01) => { pivot.rotation.z = -part01 * TAU; };
  function tick() {
    const now = new Date();
    const code = weekCode();
    const seconds = now.getSeconds();
    const minutes = now.getMinutes() + seconds / 60;
    for (const { hands: [hour, minute, second], broken, index } of clocks) {
      if (broken) { // 시침만이 번호를 가리킨 채 멈춰 있다
        turn(hour, code[index] / 12);
        turn(minute, 0);
        turn(second, 0.6);
      } else {
        turn(hour, ((now.getHours() % 12) + minutes / 60) / 12);
        turn(minute, minutes / 60);
        turn(second, seconds / 60);
      }
    }
  }

  // ───── 눈이 벗겨진 자리에서 비비기 ─────
  // 눈이 얇아 흙이 살짝 비치는 정도. 무심코 지나치면 모를 만큼 흐리게
  const soil = canvasTexture(128, 128, (ctx) => {
    for (let i = 0; i < 90; i++) {
      const a = (hash(`a${i}`) % 628) / 100;
      const r = (hash(`r${i}`) % 100) / 100;
      ctx.fillStyle = i % 9 ? `rgba(150, 128, 106, ${0.16 * (1 - r)})` : `rgba(96, 74, 54, ${0.5 * (1 - r * 0.6)})`;
      ctx.beginPath();
      ctx.arc(64 + Math.cos(a) * r * 50, 64 + Math.sin(a) * r * 36, i % 9 ? 7 + (i % 5) * 2 : 1.6, 0, TAU);
      ctx.fill();
    }
  });
  const patch = part(village, new THREE.CircleGeometry(0.62, 32), new THREE.MeshStandardMaterial({ map: soil, transparent: true, roughness: 1 }), DIG.x, 0.03, DIG.z);
  patch.rotation.x = -Math.PI / 2;
  patch.castShadow = false;
  patch.receiveShadow = true;
  patch.userData = { dig: true, x: DIG.x, z: DIG.z };
  clickables.push(patch);

  const spray = Array.from({ length: 14 }, (_, i) => {
    const flake = part(village, new THREE.SphereGeometry(0.06, 6, 5), solid(i % 3 ? 0xffffff : 0x8a6a4c));
    flake.visible = false;
    flake.castShadow = false;
    return flake;
  });
  let rubbed = 0; // 쉬지 않고 비빈 시간
  let pause = 0;
  // 벗겨진 자리에서 나무 쪽으로 계속 밀면 발이 점점 빨라진다. 돌아오는 값은 발 구르는 속도
  function dig(dt, move) {
    const { x, z } = me.root.position;
    const toX = TREE.x - x;
    const toZ = TREE.z - z;
    const pushing = state === 'out' && move && Math.hypot(x - DIG.x, z - DIG.z) < 0.9
      && (move.x * toX + move.z * toZ) / Math.hypot(toX, toZ) > 0.5;
    pause = pushing ? 0 : pause + dt;
    if (pause > 0.25) rubbed = 0; // 손을 떼면 처음부터
    if (pushing) rubbed += dt;
    spray.forEach((flake, i) => {
      flake.visible = Boolean(pushing) && rubbed > 0.6;
      if (!flake.visible) return;
      const k = (rubbed * (1.2 + rubbed * 0.2) + i / spray.length) % 1;
      const a = Math.atan2(-toX, -toZ) + (i / spray.length - 0.5) * 1.8; // 등 뒤로 튄다
      const far = k * (0.3 + rubbed * 0.14);
      flake.position.set(x + Math.sin(a) * far, 0.08 + Math.sin(k * Math.PI) * 0.5, z + Math.cos(a) * far);
    });
    if (!pushing) return 0;
    me.root.rotation.y = Math.atan2(toX, toZ);
    if (rubbed < RUB) return 3 + (rubbed / RUB) ** 2 * 17;
    rubbed = 0;
    for (const flake of spray) flake.visible = false;
    openDial();
    return 0;
  }

  // ───── 돌 자물쇠 ─────
  const dialog = document.getElementById('dial');
  const stone = document.getElementById('dial-stone');
  const message = document.getElementById('dial-message');
  const digits = [0, 0, 0, 0];
  let at = 0; // 키보드로 고른 바퀴
  const wheels = digits.map((_, i) => {
    const wheel = document.createElement('div');
    wheel.className = 'wheel';
    const button = (label, step) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('aria-label', `${i + 1}번째 바퀴 ${step > 0 ? '올리기' : '내리기'}`);
      b.addEventListener('click', () => roll(i, step));
      return b;
    };
    const window_ = document.createElement('div');
    window_.className = 'drum';
    window_.append(document.createElement('i'), document.createElement('b'), document.createElement('i'));
    window_.addEventListener('wheel', (e) => { e.preventDefault(); roll(i, e.deltaY > 0 ? 1 : -1); });
    wheel.append(button('▲', -1), window_, button('▼', 1));
    return { wheel, drum: window_ };
  });
  document.getElementById('dial-wheels').replaceChildren(...wheels.map((w) => w.wheel));
  function show() {
    wheels.forEach(({ wheel, drum }, i) => {
      [...drum.children].forEach((cell, k) => { cell.textContent = (digits[i] + k + 9) % 10; });
      wheel.classList.toggle('picked', i === at);
    });
  }
  function roll(i, step) {
    at = i;
    digits[i] = (digits[i] + step + 10) % 10;
    show();
    wheels[i].drum.animate([{ translate: `0 ${step * 14}px`, filter: 'blur(1px)' }, { translate: '0 0', filter: 'none' }], 140);
    if (left() > 0) message.textContent = '';
  }
  const openButton = document.getElementById('dial-open');
  const left = () => Math.max(0, TRIES - tries());
  function showLeft() {
    document.getElementById('dial-left').textContent = `오늘 남은 기회 ${left()} / ${TRIES}`;
    openButton.disabled = left() === 0;
    if (left() === 0) message.textContent = '손이 얼어붙었다… 내일 다시 오자';
  }
  function unlock() {
    if (left() === 0) return showLeft();
    spendTry();
    showLeft();
    if (digits.join('') === weekCode().join('')) {
      dialog.close();
      return fall();
    }
    if (left() > 0) message.textContent = '돌은 꿈쩍도 하지 않는다…';
    stone.animate([0, -9, 8, -6, 4, 0].map((x) => ({ translate: `${x}px 0` })), 380);
  }
  function openDial() {
    digits.fill(0);
    at = 0;
    message.textContent = '';
    show();
    showLeft();
    dialog.showModal();
  }
  document.getElementById('dial-open').addEventListener('click', unlock);
  document.getElementById('dial-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (e) => {
    if (e.repeat) return e.preventDefault(); // 비비던 방향키를 계속 누르고 있어도 바퀴가 돌지 않게
    if (/^[0-9]$/.test(e.key)) {
      roll(at, Number(e.key) - digits[at]);
      at = (at + 1) % 4;
    } else if (e.key === 'ArrowUp') roll(at, -1);
    else if (e.key === 'ArrowDown') roll(at, 1);
    else if (e.key === 'ArrowLeft') at = (at + 3) % 4;
    else if (e.key === 'ArrowRight') at = (at + 1) % 4;
    else if (e.key === 'Enter') unlock();
    else return;
    e.preventDefault();
    show();
  });

  // ───── 지하 보물방 ─────
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070a14);
  scene.add(new THREE.HemisphereLight(0x8fa9d8, 0x1a1426, 0.85));
  const lantern = (color, power, far, x, y, z) => {
    const light = new THREE.PointLight(color, power, far);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  };
  const center = lantern(0xffc46b, 34, 15, 0, 3.6, 0);
  lantern(0x56e6ff, 30, 14, POOL.x, 2, POOL.z);
  lantern(0x6fd8ff, 34, 16, -7.5, 3.2, -6);
  lantern(0xc08bff, 30, 16, 6.5, 3.2, -8);
  const rnd = (key) => (hash(key) % 1000) / 1000;
  const obstacles = []; // 동굴 안에서 지나갈 수 없는 곳

  // 바닥: 검은 암반 위에 깔린 옛 돌판
  const rock = (color) => solid(color, { roughness: 0.95, flatShading: true });
  part(scene, new THREE.CylinderGeometry(CAVE + 2.4, CAVE + 3.4, 1, 48), rock(0x2b2f42), 0, -0.52);
  const slab = new THREE.CylinderGeometry(1, 1, 0.05, 6);
  const slabs = [rock(0x424860), rock(0x383e55), rock(0x4b5068)];
  for (let i = 0; i < 150; i++) {
    const a = i * 2.4;
    const r = Math.sqrt((i + 0.5) / 150) * (CAVE - 0.4);
    const m = part(scene, slab, slabs[i % 3], Math.sin(a) * r, 0, Math.cos(a) * r);
    m.scale.set(0.55 + rnd(`s${i}`) * 0.3, 1, 0.55 + rnd(`t${i}`) * 0.3);
    m.rotation.y = rnd(`u${i}`) * 3;
  }

  // 암벽: 뒤쪽은 높이 쌓고 화면 앞쪽은 낮게
  const boulder = new THREE.DodecahedronGeometry(1, 0);
  const walls = [rock(0x353a52), rock(0x2a2e44), rock(0x41405a)];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU;
    const front = Math.cos(a - Math.PI / 4);
    const layers = front > 0.25 ? 1 : front > -0.35 ? 2 : 4;
    for (let k = 0; k < layers; k++) {
      const size = 1.25 - k * 0.14 + rnd(`w${i}.${k}`) * 0.55;
      const r = CAVE + 1 + k * 0.45 + rnd(`x${i}.${k}`) * 0.5;
      const m = part(scene, boulder, walls[(i + k) % 3], Math.sin(a) * r, k * 1.45 + (front > 0.25 ? 0 : 0.6), Math.cos(a) * r);
      m.scale.set(size, size * (front > 0.25 ? 0.55 : 1.15), size);
      m.rotation.set(i, k * 2 + i, 0);
    }
  }
  // 바닥에서 솟은 석순
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * 0.75 + (i / 16) * Math.PI * 1.5;
    const r = CAVE - 0.5 - rnd(`m${i}`) * 0.7;
    const h = 0.8 + rnd(`n${i}`) * 1.9;
    part(scene, new THREE.ConeGeometry(0.22 + h * 0.13, h, 6), walls[i % 3], Math.sin(a) * r, h / 2, Math.cos(a) * r);
    obstacles.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, r: 0.5 });
  }

  // 빛나는 수정 무더기
  const gem = new THREE.OctahedronGeometry(1, 0);
  const crystals = [[0x7ee8ff, '110, 220, 255'], [0xc79bff, '185, 135, 255'], [0x8dffc4, '120, 255, 190']]
    .map(([color, rgb]) => ({ rgb, material: solid(color, { emissive: color, emissiveIntensity: 0.65, roughness: 0.2, flatShading: true }) }));
  const halos = [];
  [[-9.4, -2.4, 0], [-7.6, -6.6, 0], [-3.4, -9.6, 2], [2.4, -10, 1], [6.8, -7.4, 1], [9.6, -2.6, 2], [-9, 4.6, 2], [3.4, 9.4, 1]].forEach(([x, z, kind], n) => {
    const { rgb, material } = crystals[kind];
    for (let i = 0; i < 6; i++) {
      const h = i ? 0.35 + rnd(`c${n}.${i}`) * 0.55 : 1.35;
      const off = i ? 0.55 : 0;
      const m = part(scene, gem, material, x + Math.sin(i * 1.3) * off, h * 0.75, z + Math.cos(i * 1.3) * off);
      m.scale.set(h * 0.26, h, h * 0.26);
      m.rotation.set(Math.cos(i * 1.3) * off * 0.7, i, -Math.sin(i * 1.3) * off * 0.7);
    }
    halos.push(glow(scene, rgb, 4.2, x, 1.3, z));
    obstacles.push({ x, z, r: 0.85 });
  });

  // 지하수 웅덩이
  const water = part(scene, new THREE.CircleGeometry(POOL.r, 40), solid(0x1b7f95, { emissive: 0x0f5a78, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.3 }), POOL.x, 0.05, POOL.z);
  water.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    const size = 0.22 + rnd(`p${i}`) * 0.22;
    part(scene, boulder, walls[i % 3], POOL.x + Math.sin(a) * (POOL.r + 0.1), 0.08, POOL.z + Math.cos(a) * (POOL.r + 0.1)).scale.setScalar(size);
  }
  const ripples = [0, 1, 2].map(() => {
    const ring_ = part(scene, new THREE.RingGeometry(0.92, 1, 40), new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, depthWrite: false }), POOL.x, 0.07, POOL.z);
    ring_.rotation.x = -Math.PI / 2;
    return ring_;
  });
  obstacles.push({ x: POOL.x, z: POOL.z, r: POOL.r + 0.1 });

  // 옛 신전의 기둥과 횃불
  const pillar = rock(0x6a6d85);
  const flames = [];
  [[-4.4, -4.4, 2.8, true], [4.4, -4.4, 2.8, true], [6.6, 1.2, 1.3, false], [1.2, -7.2, 1.7, false], [-1.4, 6.8, 0.8, false], [7.4, -3, 2.8, true], [-3, -7, 2.8, true]].forEach(([x, z, h, lit]) => {
    part(scene, new THREE.CylinderGeometry(0.62, 0.7, 0.3, 8), pillar, x, 0.15, z);
    part(scene, new THREE.CylinderGeometry(0.38, 0.44, h, 8), pillar, x, h / 2 + 0.3, z);
    obstacles.push({ x, z, r: 0.7 });
    if (!lit) return part(scene, boulder, pillar, x + 0.9, 0.2, z + 0.5).scale.set(0.45, 0.28, 0.36);
    part(scene, new THREE.CylinderGeometry(0.55, 0.36, 0.26, 8), gold, x, h + 0.42, z);
    const flame = part(scene, new THREE.ConeGeometry(0.26, 0.7, 8), new THREE.MeshBasicMaterial({ color: 0xffa23a }), x, h + 0.9, z);
    flames.push({ flame, halo: glow(scene, '255, 160, 70', 2.8, x, h + 0.95, z) });
  });

  // 상자가 놓인 제단과 바닥의 문양
  part(scene, new THREE.CylinderGeometry(3.1, 3.2, 0.05, 40), rock(0x5b5f7a), 0, 0.02);
  const runes = part(scene, new THREE.CircleGeometry(2.9, 48), new THREE.MeshBasicMaterial({
    map: canvasTexture(512, 512, (ctx) => {
      ctx.strokeStyle = ctx.fillStyle = '#ffd978';
      for (const [r, w] of [[244, 7], [196, 3], [112, 3]]) {
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(256, 256, r, 0, TAU);
        ctx.stroke();
      }
      ctx.font = '900 34px "Gowun Batang", Batang, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.translate(256, 256);
        ctx.rotate((i / 12) * TAU);
        ctx.fillText(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][i], 0, -220);
        ctx.fillRect(-2, -190, 4, i % 3 ? 26 : 74);
        ctx.restore();
      }
    }),
    transparent: true, depthWrite: false,
  }), 0, 0.06);
  runes.rotation.x = -Math.PI / 2;

  // 상자 뒤의 금화 더미
  const coinGeometry = new THREE.CylinderGeometry(0.12, 0.12, 0.035, 14);
  [[-1.7, -0.9, 0.9], [-0.6, -1.9, 1.1], [-2.1, 0.3, 0.5], [0.6, -2.2, 0.6]].forEach(([x, z, size], n) => {
    for (let i = 0; i < 70 * size; i++) {
      const r = rnd(`g${n}.${i}`) * size * 0.75;
      const a = i * 2.4;
      const m = part(scene, coinGeometry, gold, x + Math.sin(a) * r, 0.08 + (size * 0.75 - r) * rnd(`h${n}.${i}`) * 0.8, z + Math.cos(a) * r);
      m.rotation.set(rnd(`i${n}.${i}`) - 0.5, i, rnd(`j${n}.${i}`) - 0.5);
    }
    part(scene, gem, crystals[n % 3].material, x + 0.2, size * 0.55, z + 0.2).scale.set(0.13, 0.19, 0.13);
    obstacles.push({ x, z, r: size * 0.6 });
  });

  // 떨어져 내려온 구멍에서 비치는 빛과 떠다니는 먼지
  const beam = part(scene, new THREE.CylinderGeometry(0.7, 1.7, 11, 24, 1, true), new THREE.MeshBasicMaterial({
    color: 0xbfe0ff, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  }), LANDING, 5.5, LANDING);
  beam.castShadow = false;
  const motes = new Float32Array(240 * 3);
  for (let i = 0; i < 240; i++) {
    const a = i * 2.4;
    const r = Math.sqrt(rnd(`q${i}`)) * CAVE;
    motes.set([Math.sin(a) * r, rnd(`y${i}`) * 5, Math.cos(a) * r], i * 3);
  }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(motes, 3)),
    new THREE.PointsMaterial({ color: 0xcfe8ff, size: 0.07, transparent: true, opacity: 0.7, depthWrite: false }));
  scene.add(dust);

  const chest = new THREE.Group();
  chest.rotation.y = Math.PI / 4;
  scene.add(chest);
  const wood = solid(0x8a5a3b, { roughness: 0.8 });
  part(chest, new RoundedBoxGeometry(1.6, 0.8, 1, 2, 0.08), wood, 0, 0.45);
  const lid = new THREE.Group();
  lid.position.set(0, 0.85, -0.5);
  chest.add(lid);
  part(lid, new THREE.CylinderGeometry(0.5, 0.5, 1.6, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), wood, 0, 0, 0.5);
  for (const x of [-0.55, 0.55]) {
    part(chest, new THREE.BoxGeometry(0.12, 0.83, 1.04), gold, x, 0.45);
    part(lid, new THREE.TorusGeometry(0.51, 0.045, 8, 20, Math.PI).rotateY(Math.PI / 2), gold, x, 0, 0.5);
  }
  part(chest, new RoundedBoxGeometry(0.22, 0.28, 0.08, 2, 0.03), gold, 0, 0.68, 0.51);
  const shine = glow(scene, '255, 214, 90', 3.2, 0, 1.1, 0);
  const coins = Array.from({ length: 30 }, () => {
    const c = part(scene, new THREE.CylinderGeometry(0.14, 0.14, 0.035, 16), gold);
    c.visible = false;
    return c;
  });

  const hud = document.getElementById('vault-hud');
  let state = 'out'; // out: 마을, falling: 떨어지는 중, in: 보물방
  let since = 0;
  let opened = null; // 상자를 연 시각
  let failed = false;
  let now = 0;

  function fall() {
    state = 'falling';
    since = now;
    toast('발밑의 눈이 꺼졌어요!', 1800);
  }
  function arrive() {
    state = 'in';
    since = now;
    opened = null;
    failed = false;
    lid.rotation.x = 0;
    scene.add(me.root);
    warp(LANDING, LANDING);
    me.root.rotation.y = -Math.PI * 0.75;
    hud.hidden = false;
    document.body.classList.add('in-vault');
  }
  function leave() {
    if (state !== 'in') return;
    state = 'out';
    village.add(me.root);
    warp(DIG.x + 1.2, DIG.z + 1.2);
    hud.hidden = true;
    document.body.classList.remove('in-vault');
  }
  document.getElementById('vault-leave').addEventListener('click', (e) => { leave(); e.currentTarget.blur(); });

  async function open() {
    opened = now;
    const week = weekKey();
    const before = visited(); // 지난번에 상자를 연 주
    if (before === week) return toast('이번 주 보물은 이미 챙겼어요', 2600);
    try {
      const { coins: got, rank } = await grant(week, before === null, RANK_REWARD, REVISIT);
      toast(rank ? `✨ ${rank}번째 발견! · 코인 +${got}` : `이번 주 보물 · 코인 +${got}`, 4000);
    } catch (e) {
      console.warn('보물방 기록 실패', e);
      opened = null;
      failed = true; // 상자에서 물러났다가 다시 다가가야 다시 시도한다
      toast('기록하지 못했어요. 로그인과 연결을 확인해 주세요', 3200);
    }
  }

  return {
    scene,
    get active() { return state !== 'out'; },
    get inside() { return state === 'in'; },
    get outside() { return state === 'out' ? null : DIG; }, // 다른 사람에게는 비비던 자리에 보인다
    dig,
    inspect: () => toast('유독 땅이 까져 있다…', 2800),
    readClock: (index) => toast(CLOCKS[index].broken
      ? '고장이 난 듯하다… 시간이 멈춰 있다'
      : '째깍째깍, 시계가 정상적으로 가고 있다', 2800),
    blocked(x, z) {
      return state === 'falling' || Math.hypot(x, z) > CAVE - 0.3 || Math.hypot(x, z) < 1.15
        || obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 0.3);
    },
    update(time) {
      now = time;
      if (state === 'out') {
        tick();
        return;
      }
      if (state === 'falling') {
        me.root.position.y = -((time - since) ** 2) * 4;
        if (time - since > 0.9) arrive();
        return;
      }
      const drop = Math.min(1, (time - since) / 0.8);
      me.root.position.y = 7 * (1 - drop) ** 2;
      const near = Math.hypot(me.root.position.x, me.root.position.z) < 1.9;
      if (!near) failed = false;
      if (opened === null && !failed && drop === 1 && near) open();
      const t = opened === null ? 0 : time - opened;
      lid.rotation.x = -Math.min(1.9, t * 3);
      // 동굴의 움직임: 횃불, 수정, 물결, 먼지
      flames.forEach(({ flame, halo }, i) => {
        const flick = Math.sin(time * 9 + i * 2) * 0.12 + Math.sin(time * 23 + i) * 0.07;
        flame.scale.set(1, 1 + flick, 1);
        halo.material.opacity = 0.75 + flick;
      });
      halos.forEach((halo, i) => { halo.material.opacity = 0.55 + 0.25 * Math.sin(time * 1.3 + i); });
      ripples.forEach((ring_, i) => {
        const k = (time * 0.25 + i / 3) % 1;
        ring_.scale.setScalar(0.2 + k * (POOL.r - 0.4));
        ring_.material.opacity = 0.45 * (1 - k);
      });
      runes.rotation.z = time * 0.08;
      center.intensity = 34 + Math.sin(time * 7) * 3;
      dust.position.y = Math.sin(time * 0.4) * 0.35;
      dust.rotation.y = time * 0.015;
      shine.material.opacity = opened === null ? 0.3 + 0.15 * Math.sin(time * 3) : 1;
      coins.forEach((c, i) => {
        const k = (t - i * 0.03) / 1.2;
        c.visible = opened !== null && k > 0 && k < 1;
        if (!c.visible) return;
        const a = i * 2.4;
        c.position.set(Math.sin(a) * k * 2, 1 + k * 3.4 - k * k * 4.2, Math.cos(a) * k * 2);
        c.rotation.set(k * 9 + i, i, 0);
      });
    },
  };
}
