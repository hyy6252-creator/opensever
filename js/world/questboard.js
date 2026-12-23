// 광장의 퀘스트 팻말: 누구든 한 사람이 찾은 비밀은 모두에게 색이 들어온다. 이름은 적지 않는다(힌트가 되므로)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from './tree.js';

const AT = { x: 3.8, z: 8.9 }; // 트리를 가리지 않게 앞쪽 길 옆
const SIZE = 1.3; // 팻말 크기
const W = 960;
const H = 640;
const QUESTS = [
  { key: 'aurora' },
  { key: 'nose' },
  { key: 'heart' },
  { key: 'recipe' },
  { key: 'vault' },
  { key: 'whale' },
];

// 아이콘은 가운데가 (0, 0), 둘레 140 안에 그린다. c(색) 는 흑백일 때 회색으로 바꿔 준다
function path(ctx, color, draw) {
  ctx.beginPath();
  draw();
  ctx.fillStyle = color;
  ctx.fill();
}
const ICONS = {
  aurora(ctx, c) {
    path(ctx, c('#1f2a5c'), () => ctx.arc(0, 0, 70, 0, 7));
    ctx.lineCap = 'round';
    for (const [color, y, width] of [['#5dffb0', -18, 20], ['#57c8ff', 6, 15], ['#c48bff', 27, 11]]) {
      ctx.strokeStyle = c(color);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(-50, y + 8);
      ctx.bezierCurveTo(-20, y - 30, 14, y + 24, 50, y - 12);
      ctx.stroke();
    }
    for (const [x, y, r] of [[-28, -46, 5], [24, -50, 3], [38, 34, 4], [-34, 46, 3]]) path(ctx, c('#fff6b0'), () => ctx.arc(x, y, r, 0, 7));
  },
  nose(ctx, c) {
    ctx.rotate(0.7);
    for (const [x, turn] of [[-18, -0.6], [0, 0], [18, 0.6]]) path(ctx, c('#4f9a45'), () => ctx.ellipse(x, -48, 10, 24, turn, 0, 7));
    path(ctx, c('#ff8c2e'), () => {
      ctx.moveTo(-32, -28);
      ctx.quadraticCurveTo(0, -48, 32, -28);
      ctx.quadraticCurveTo(18, 30, 0, 66);
      ctx.quadraticCurveTo(-18, 30, -32, -28);
    });
    ctx.strokeStyle = c('#d8641a');
    ctx.lineWidth = 5;
    for (const [x, y] of [[-22, -12], [4, 10], [-12, 30]]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 18, y + 4);
      ctx.stroke();
    }
  },
  heart(ctx, c) {
    path(ctx, c('#ff5f8f'), () => {
      ctx.moveTo(0, 58);
      ctx.bezierCurveTo(-96, -4, -62, -74, 0, -30);
      ctx.bezierCurveTo(62, -74, 96, -4, 0, 58);
    });
    path(ctx, c('#ffd3e2'), () => ctx.ellipse(-32, -24, 16, 9, -0.6, 0, 7));
  },
  recipe(ctx, c) {
    const body = () => {
      ctx.ellipse(-10, 0, 56, 40, 0, 0, 7);
    };
    path(ctx, c('#f0a81e'), () => {
      ctx.moveTo(34, 0);
      ctx.lineTo(70, -34);
      ctx.quadraticCurveTo(58, 0, 70, 34);
    });
    path(ctx, c('#ffc93c'), body);
    path(ctx, c('#e89a14'), () => ctx.ellipse(-4, 8, 18, 11, 0.5, 0, 7));
    path(ctx, c('#5a3410'), () => ctx.arc(-40, -8, 7, 0, 7));
    ctx.strokeStyle = c('#e89a14');
    ctx.lineWidth = 5;
    for (const x of [8, 24]) {
      ctx.beginPath();
      ctx.arc(x - 18, 0, 28, -0.6, 0.6);
      ctx.stroke();
    }
    path(ctx, c('#fff3b0'), () => ctx.ellipse(-22, -22, 17, 7, -0.3, 0, 7));
  },
  vault(ctx, c) { // 열쇠
    ctx.rotate(-0.7);
    ctx.strokeStyle = c('#f3b32b');
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.arc(0, -34, 25, 0, 7);
    ctx.stroke();
    path(ctx, c('#f3b32b'), () => ctx.rect(-9, -12, 18, 74));
    path(ctx, c('#f3b32b'), () => ctx.rect(8, 32, 22, 12));
    path(ctx, c('#f3b32b'), () => ctx.rect(8, 50, 16, 12));
  },
  whale(ctx, c) {
    path(ctx, c('#3f7fe0'), () => {
      ctx.moveTo(-70, 6);
      ctx.bezierCurveTo(-62, -52, 30, -46, 40, 4);
      ctx.quadraticCurveTo(52, 6, 56, -20);
      ctx.lineTo(36, -44);
      ctx.quadraticCurveTo(58, -38, 62, -28);
      ctx.quadraticCurveTo(66, -44, 84, -44);
      ctx.lineTo(68, -18);
      ctx.bezierCurveTo(66, 62, -52, 66, -70, 6);
    });
    path(ctx, c('#cfe2ff'), () => ctx.ellipse(-18, 28, 44, 16, 0, 0, 7));
    path(ctx, c('#101838'), () => ctx.arc(-38, -2, 7, 0, 7));
  },
  soon(ctx) {
    ctx.fillStyle = '#8f877e';
    ctx.font = '900 100px "Gowun Batang", Batang, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 6);
  },
};

const gray = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const v = Math.round(((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) * 0.45 + 90);
  return `rgb(${v},${v - 4},${v - 8})`;
};

function paint(ctx, has) {
  ctx.fillStyle = '#d9ab74';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(122,78,46,0.3)'; // 나뭇결
  ctx.lineWidth = 4;
  for (let i = 0; i < 13; i++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) ctx.lineTo(x, 24 + i * 50 + Math.sin(x * 0.014 + i * 2) * 8);
    ctx.stroke();
  }
  ctx.fillStyle = '#2e1808';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 62px "Gowun Batang", Batang, serif';
  const open = QUESTS.filter((q) => q.key && has(q.key)).length;
  ctx.fillText(`마을의 비밀  ${open} / ${QUESTS.length}`, W / 2, 62);
  QUESTS.forEach(({ key }, i) => {
    const x = 190 + (i % 3) * 290;
    const y = 222 + Math.floor(i / 3) * 236;
    const on = Boolean(key && has(key));
    path(ctx, on ? '#fff6dd' : '#bfae98', () => ctx.arc(x, y, 90, 0, 7));
    ctx.strokeStyle = on ? '#f3b32b' : '#8d7a63';
    ctx.lineWidth = on ? 10 : 6;
    ctx.setLineDash(key ? [] : [18, 14]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(x, y);
    ICONS[key ?? 'soon'](ctx, on ? (color) => color : gray);
    ctx.restore();
    if (key) return;
    ctx.fillStyle = '#6d5843';
    ctx.font = '900 36px "Gowun Batang", Batang, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('준비중', x, y + 122);
  });
}

export function createQuestBoard({ scene, circles, clickables, has: mine }) {
  let shared = null; // 서버에 적힌 해금 목록. 받기 전에는 null
  let publish = null;
  const sent = new Set();
  const has = (key) => Boolean(shared?.has(key)) || mine(key);
  const g = new THREE.Group();
  g.position.set(AT.x, 0, AT.z);
  g.rotation.y = Math.PI / 4; // 화면에서 바로 읽히게
  g.userData.dynamic = true;
  g.scale.setScalar(SIZE);
  scene.add(g);
  const solid = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
  const part = (geometry, material, x, y, z) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const post = solid(0x6e4428);
  for (const side of [-1, 1]) part(new THREE.CylinderGeometry(0.07, 0.09, 1.9, 10), post, side * 1.06, 0.95, -0.04);
  part(new RoundedBoxGeometry(2.4, 1.62, 0.12, 2, 0.05), solid(0x8a5a3b), 0, 1.28, 0);
  part(new RoundedBoxGeometry(2.55, 0.15, 0.26, 2, 0.07), solid(0xffffff), 0, 2.15, 0);

  const card = document.getElementById('quest');
  const flat = document.getElementById('quest-canvas');
  flat.width = W;
  flat.height = H;
  const map = canvasTexture(W, H, () => {});
  map.anisotropy = 8;
  part(new THREE.PlaneGeometry(2.22, 1.48), new THREE.MeshStandardMaterial({ map, roughness: 0.85 }), 0, 1.28, 0.066);
  let drawn = null;
  const redraw = () => {
    paint(map.image.getContext('2d'), has);
    map.needsUpdate = true;
    paint(flat.getContext('2d'), has);
  };
  document.fonts.ready.then(redraw);

  for (const side of [-2, -1, 0, 1, 2]) circles.push({ x: AT.x + side * 0.52, z: AT.z - side * 0.52, r: 0.26, color: '#8a5a3b' });
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(2.5 * SIZE, 2.3 * SIZE, 0.4));
  hitbox.position.set(AT.x, 1.15 * SIZE, AT.z);
  hitbox.rotation.y = Math.PI / 4;
  hitbox.visible = false;
  hitbox.userData = { quest: true };
  scene.add(hitbox);
  clickables.push(hitbox);

  document.getElementById('quest-close').addEventListener('click', () => card.close());
  card.addEventListener('click', (e) => { if (e.target === card) card.close(); }); // 바깥을 눌러도 닫힌다

  return {
    open: () => card.showModal(),
    // 로그인하면 net.js 가 이어 준다
    setShared: (keys) => { shared = new Set(keys); },
    connect: (fn) => { publish = fn; },
    update() { // 새로 찾은 게 있을 때만 다시 그린다
      if (publish && shared) {
        for (const { key } of QUESTS) {
          if (!key || sent.has(key) || shared.has(key) || !mine(key)) continue;
          sent.add(key);
          publish(key);
        }
      }
      const state = QUESTS.map((q) => (q.key && has(q.key) ? 1 : 0)).join('');
      if (state === drawn) return;
      drawn = state;
      redraw();
    },
  };
}
