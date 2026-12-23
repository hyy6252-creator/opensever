// 머리 모양과 모자. 배열 순서는 avatar.js 의 OPTIONS.hair, OPTIONS.hat 과 같다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 정수리를 덮는 모자: 앞머리, 똥머리처럼 위로 솟은 부분을 숨긴다
export const COVERING_HATS = new Set([0, 1, 2, 4, 9]);

const ball = (r) => new THREE.SphereGeometry(r, 16, 12);
const capsule = (r, length) => new THREE.CapsuleGeometry(r, length, 4, 10);
const cone = (r, height, sides = 16) => new THREE.ConeGeometry(r, height, sides);
const cylinder = (top, bottom, height, open = false) =>
  new THREE.CylinderGeometry(top, bottom, height, 20, 1, open);
const SIDES = [-1, 1];

// ───── 머리카락 ─────
// 모양은 모두 머리 중심(HEAD_Y)을 원점으로 만든다. 윤기와 결은 꼭짓점 색(밝기)으로 그린다
export const HEAD_Y = 1.84;
const RADIUS = 0.445;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

export function shade(geometry, brightness) {
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    colors.fill(brightness(position.getX(i), position.getY(i), position.getZ(i)), i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// 정수리 아래에 둥근 윤기 띠가 돌고, 끝으로 갈수록 살짝 짙어진다
export const gloss = (x, y, z) => {
  const around = Math.atan2(x, z);
  const zig = 0.035 * Math.abs(Math.sin(around * 11)) + 0.012 * Math.sin(around * 29);
  const ring = Math.exp(-(((y - 0.225 - zig) / 0.034) ** 2)) * (0.55 + 0.45 * Math.sin(around * 19) ** 2)
    + 0.4 * Math.exp(-(((y - 0.31 - zig * 0.6) / 0.016) ** 2)) * Math.max(0, Math.sin(around * 7 + 1));
  const streak = 0.075 * Math.sin(around * 37 + Math.sin(y * 7)) + 0.055 * Math.sin(around * 13 - y * 5);
  return 0.92 + streak + 0.62 * ring + clamp(y, -0.6, 0) * 0.34;
};

// 머리를 감싸 흘러내리는 매끈한 한 장. 각도 0 은 얼굴 쪽이다
// hem(각도): 그 방향에서 머리카락이 끝나는 높이
export function drape({ hem, flare = 0, tuck = 0.1, volume = () => 1 }) {
  const columns = 160;
  const rows = 36;
  const positions = [];
  const index = [];
  for (let i = 0; i <= columns; i++) {
    const around = (i / columns) * Math.PI * 2 - Math.PI;
    const bottom = hem(around);
    // 정수리에서 끝까지의 길이를 따라 고르게 나눈다
    const over = Math.acos(clamp(bottom / RADIUS, 0, 1)) * RADIUS;
    const hang = Math.max(0, -bottom);
    for (let j = 0; j <= rows; j++) {
      const walked = (j / rows) * (over + hang);
      let y;
      let r;
      if (walked <= over) {
        const down = walked / RADIUS;
        y = Math.cos(down) * RADIUS;
        r = Math.sin(down) * RADIUS;
      } else {
        const t = (walked - over) / hang;
        y = -(walked - over);
        r = RADIUS * (1 + flare * t * t);
      }
      const t = j / rows;
      const puff = volume(around, y, t);
      r *= (1 - tuck * smoothstep(t, 0.78, 1)) * puff;
      if (y > 0) y *= puff;
      r *= 1 + 0.012 * Math.sin(around * 37) * t; // 결
      // 끝으로 갈수록 다발이 갈라져 보이고, 정수리는 봉긋하다
      r *= 1 + 0.02 * (Math.abs(Math.sin(around * 9 + y * 2.4)) - 0.55) * smoothstep(t, 0.25, 0.85);
      if (y > 0) y *= 1 + 0.035 * smoothstep(y, 0.2, 0.44);
      positions.push(Math.sin(around) * r, y * 0.975, Math.cos(around) * r * 0.97);
    }
  }
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const at = i * (rows + 1) + j;
      const next = at + rows + 1;
      index.push(at, at + 1, next, next, at + 1, next + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return shade(geometry, gloss);
}

// 얼굴 쪽은 앞머리 높이, 옆과 뒤는 기장을 따르는 끝선
export const cut = ({ bangs, side, back, face = 0.95, tips = 0.02, locks = 0.024 }) => (around) => {
  const turn = Math.abs(around);
  const length = lerp(side, back, smoothstep(turn, 1.4, 2.4)) - tips * Math.abs(Math.sin(around * 9));
  const point = (1 - Math.abs(Math.sin(around * 7.5 + 0.5))) ** 2.2; // 뾰족한 가닥 끝
  const fringe = bangs(around) - locks * point + locks * 0.3;
  return lerp(fringe, length, smoothstep(turn, face, face + 0.3));
};
// 긴 머리는 귀를 덮도록 귀 둘레만 살짝 부풀린다
export const overEars = (around, y) => 1 + 0.09 * Math.exp(-(((Math.abs(around) - 1.57) / 0.45) ** 2) - ((y + 0.02) / 0.17) ** 2);
export const parted = (around) => 0.29 - 0.18 * Math.min(1, Math.abs(around)) ** 1.6; // 가운데 가르마
export const swept = (around) => 0.2 + 0.1 * clamp(around, -1, 1) - 0.025 * Math.abs(Math.sin(around * 7)); // 옆으로 넘긴 앞머리
export const straight = (around) => 0.15 + 0.03 * Math.abs(around) - 0.018 * Math.abs(Math.sin(around * 11)); // 일자 앞머리

// 묶거나 뻗친 머리 한 갈래: 가운데가 부풀고 끝이 뾰족해진다
export function strand(points, thick, belly = 0.5) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const rings = 24;
  const sides = 16;
  const geometry = new THREE.TubeGeometry(curve, rings, 1, sides);
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const center = curve.getPointAt(t);
    const radius = thick * (t < belly ? lerp(0.6, 1, Math.sin((t / belly) * Math.PI / 2)) : Math.cos(((t - belly) / (1 - belly)) * Math.PI / 2) ** 0.7) + 0.004;
    for (let j = 0; j <= sides; j++) {
      const at = i * (sides + 1) + j;
      v.fromBufferAttribute(position, at).sub(center).multiplyScalar(radius * (1 + 0.04 * Math.sin(j * 2.4))).add(center);
      position.setXYZ(at, v.x, v.y, v.z);
    }
  }
  geometry.computeVertexNormals();
  shade(geometry, (x, y) => 0.96 + 0.3 * Math.exp(-(((y - 0.05) / 0.06) ** 2)));
  const color = geometry.attributes.color;
  for (let i = 0; i < color.count; i++) {
    const k = 1 + 0.11 * Math.sin((i % (sides + 1)) * 2.4); // 길이를 따라 흐르는 밝고 어두운 가닥
    color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k);
  }
  return geometry;
}

const smooth = (geometry) => shade(geometry, () => 1);
const tie = (x, y, z, radius, rx, ry = 0) => smooth(new THREE.TorusGeometry(radius, 0.032, 10, 28).rotateX(rx).rotateY(ry).translate(x, y, z));
const mirrored = (make) => [-1, 1].flatMap(make);

let cache = null; // 모든 캐릭터가 같은 모양을 함께 쓴다
function hairShapes() {
  if (cache) return cache;

  const tied = (bangs) => drape({ hem: cut({ bangs, side: -0.04, back: -0.22, tips: 0, locks: 0.018 }), tuck: 0.03 });

  const styles = [
    // 짧은 머리
    { base: [drape({ hem: cut({ bangs: swept, side: 0, back: -0.24, tips: 0.035 }), tuck: 0.05, volume: (a, y) => 1 + 0.03 * smoothstep(y, 0, 0.35) })] },
    // 긴 머리
    { base: [drape({ hem: cut({ bangs: parted, side: -0.56, back: -0.66, face: 0.9, tips: 0.035 }), flare: 0.07, tuck: 0.12, volume: overEars })] },
    // 단발
    { base: [drape({ hem: cut({ bangs: straight, side: -0.27, back: -0.3, face: 0.92, tips: 0.008 }), flare: 0.14, tuck: 0.2, volume: overEars })] },
    // 포니테일
    {
      base: [tied(swept), tie(0, 0.17, -0.45, 0.085, 1.1),
        strand([[0, 0.17, -0.42], [0, 0.22, -0.62], [0.02, -0.08, -0.68], [0.06, -0.52, -0.55]], 0.17, 0.45)],
    },
    // 양갈래
    {
      base: [tied(parted), ...mirrored((s) => [
        tie(s * 0.45, 0.04, -0.09, 0.07, Math.PI / 2, s * 1.2),
        strand([[s * 0.41, 0.06, -0.09], [s * 0.54, 0.01, -0.1], [s * 0.55, -0.32, -0.08], [s * 0.47, -0.68, -0.03]], 0.115, 0.3),
      ])],
    },
    // 똥머리
    {
      base: [tied(parted), ...mirrored((s) => [strand([[s * 0.38, 0.16, 0.19], [s * 0.45, -0.04, 0.17], [s * 0.41, -0.24, 0.17]], 0.035, 0.35)])],
      top: [shade(new THREE.SphereGeometry(0.2, 32, 22).scale(1.05, 0.82, 1).translate(0, 0.36, -0.27), gloss), tie(0, 0.3, -0.23, 0.155, Math.PI / 2 - 0.65)],
    },
    // 뾰족 머리
    {
      base: [drape({
        hem: cut({ bangs: (a) => 0.25 + 0.05 * a - 0.03 * Math.abs(Math.sin(a * 7)), side: -0.02, back: -0.2, tips: 0.07 }),
        tuck: 0.02,
        volume: (a, y) => 1 + smoothstep(y, 0.05, 0.3) * (0.06 + 0.3 * Math.max(0, Math.sin(a * 6 + y * 14)) ** 3 * (1 - smoothstep(y, 0.41, 0.445)) + 0.1 * Math.max(0, Math.cos(a))),
      })],
    },
    // 뽀글 머리
    {
      base: [drape({
        hem: cut({ bangs: (a) => 0.2 - 0.035 * Math.abs(Math.sin(a * 8)), side: -0.26, back: -0.34, tips: 0.05 }),
        flare: 0.12,
        tuck: 0.16,
        volume: (a, y, t) => overEars(a, y) + (0.04 + 0.09 * Math.abs(Math.sin(a * 8 + Math.sin(y * 9)) * Math.sin(y * 17))) * smoothstep(t, 0, 0.2),
      })],
    },
    // 울프컷: 위는 풍성하고 뒷목으로 가늘게 흘러내린다
    {
      base: [drape({
        hem: cut({ bangs: (a) => 0.17 + 0.05 * Math.abs(a) - 0.05 * Math.abs(Math.sin(a * 8)), side: -0.16, back: -0.56, tips: 0.11 }),
        flare: 0.1,
        tuck: 0.06,
        volume: (a, y) => overEars(a, y) + 0.07 * smoothstep(y, 0.05, 0.3),
      })],
    },
    // 웨이브: 물결치는 긴 머리
    {
      base: [drape({
        hem: cut({ bangs: parted, side: -0.56, back: -0.66, face: 0.9, tips: 0.05 }),
        flare: 0.1,
        tuck: 0.14,
        volume: (a, y) => overEars(a, y) + 0.085 * Math.sin(y * 24 + Math.sin(a * 5)) * smoothstep(-y, 0, 0.16),
      })],
    },
    // 히메컷: 일자 앞머리, 볼 옆은 반듯하게 자르고 뒤는 길게
    {
      base: [drape({
        hem: (a) => {
          const turn = Math.abs(a);
          const cheek = lerp(straight(a), -0.2, smoothstep(turn, 0.86, 0.98));
          return lerp(cheek, -0.64, smoothstep(turn, 1.42, 1.56));
        },
        flare: 0.05,
        tuck: 0.05,
        volume: overEars,
      })],
    },
    // 쉼표머리: 앞머리 한 가닥이 쉼표처럼 말려 내려온다
    {
      base: [
        drape({ hem: cut({ bangs: (a) => 0.27 + 0.03 * a, side: 0, back: -0.23, tips: 0.02 }), tuck: 0.05 }),
        strand([[-0.17, 0.39, 0.17], [0.03, 0.37, 0.33], [0.2, 0.27, 0.36], [0.22, 0.15, 0.385], [0.13, 0.11, 0.4]], 0.09, 0.45),
      ],
    },
    // 가르마펌: 가운데를 갈라 굽실하게 넘긴 짧은 머리
    {
      base: [drape({
        hem: cut({ bangs: (a) => 0.27 - 0.19 * Math.exp(-(((Math.abs(a) - 0.62) / 0.34) ** 2)), side: -0.06, back: -0.25, tips: 0.04 }),
        flare: 0.1,
        tuck: 0.12,
        volume: (a, y) => 1 + smoothstep(0.32 - y, 0, 0.2) * (0.05 + 0.04 * Math.sin(y * 28 + a * 4)) + 0.04 * smoothstep(y, 0.2, 0.4),
      })],
    },
    // C컬 단발: 어깨 위에서 끝이 안으로 동그랗게 말린다
    {
      base: [drape({
        hem: cut({ bangs: swept, side: -0.4, back: -0.43, face: 0.92, tips: 0 }),
        flare: 0.3,
        tuck: 0.36,
        volume: overEars,
      })],
    },
  ];

  cache = styles.map(({ base, top }) => ({
    base: mergeGeometries(base),
    top: top ? mergeGeometries(top) : null,
  }));
  return cache;
}

// part(색 종류, 모양, x, y, z, 부모) 로 색이 바뀌는 부품을 만든다
// 옆선 [반지름, 높이] 을 돌려 만든다 (아래에서 위로 적으면 겉면이 바깥을 본다)
const spin = (profile, start = Math.PI, length = Math.PI * 2, segments = 48) =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments, start, length);
// 둘레를 따라 골(주름)을 낸다
const ribbed = (geometry, count, depth) => {
  const spot = geometry.attributes.position;
  for (let i = 0; i < spot.count; i++) {
    const x = spot.getX(i), z = spot.getZ(i);
    const k = 1 + depth * Math.sin(Math.atan2(x, z) * count);
    spot.setXYZ(i, x * k, spot.getY(i), z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
};
// 털방울: 표면을 오톨도톨하게 한다
const pompom = (r) => {
  const geometry = new THREE.SphereGeometry(r, 24, 18);
  const spot = geometry.attributes.position;
  for (let i = 0; i < spot.count; i++) {
    const x = spot.getX(i), y = spot.getY(i), z = spot.getZ(i);
    const k = 1 + 0.09 * Math.sin((x * 9) / r) * Math.sin((y * 9) / r) * Math.sin((z * 9) / r);
    spot.setXYZ(i, x * k, y * k, z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
};

const CREAM = 0xf7f3ea;
const BAND = 0x4a3b32;

function buildHats(hats, wear, add) {
  const [party, ballCap, brim, , beanie, crown, ribbon, headphones, catEars, topHat] = hats;
  const paint = (parent, color, geometry, x = 0, y = 0, z = 0) => add(color, geometry, x, y, z, parent);
  const flat = (m, sx, sy, sz) => {
    m.scale.set(sx, sy, sz);
    return m;
  };

  // 고깔: 한쪽으로 비스듬히 얹은 파티 모자
  const cone = new THREE.Group();
  cone.position.set(0.1, 0.37, 0);
  cone.rotation.z = -0.24;
  party.add(cone);
  wear(cone, spin([[0.23, 0], [0.16, 0.14], [0.08, 0.31], [0.012, 0.45]]));
  for (const [r, y] of [[0.175, 0.115], [0.105, 0.255]]) {
    paint(cone, CREAM, new THREE.TorusGeometry(r, 0.016, 8, 32), 0, y, 0).rotation.x = Math.PI / 2;
  }
  paint(cone, CREAM, new THREE.TorusGeometry(0.23, 0.028, 8, 32), 0, 0.005, 0).rotation.x = Math.PI / 2;
  paint(cone, CREAM, pompom(0.07), 0, 0.48, 0);

  // 캡: 둥근 모자통과 앞으로 휘어 내려간 챙
  wear(ballCap, spin([[0.466, 0.13], [0.458, 0.24], [0.41, 0.37], [0.29, 0.465], [0.13, 0.51], [0, 0.518]]));
  const visor = spin([[0.44, 0.14], [0.56, 0.122], [0.69, 0.078], [0.695, 0.1], [0.56, 0.152], [0.44, 0.175]], -1.05, 2.1, 24);
  const spot = visor.attributes.position;
  for (let i = 0; i < spot.count; i++) {
    const x = spot.getX(i), z = spot.getZ(i);
    const r = Math.hypot(x, z), around = Math.atan2(x, z);
    const k = (0.44 + (r - 0.44) * Math.sqrt(Math.max(0, Math.cos(around * 1.49)))) / r;
    spot.setXYZ(i, x * k, spot.getY(i), z * k);
  }
  visor.computeVertexNormals();
  wear(ballCap, visor);
  wear(ballCap, new THREE.SphereGeometry(0.038, 12, 8), 0, 0.52, 0);
  flat(paint(ballCap, CREAM, new THREE.SphereGeometry(0.075, 20, 14), 0, 0.33, 0.425), 1, 0.85, 0.22).rotation.x = -0.6;

  // 챙모자: 넓게 휜 챙과 리본 띠
  wear(brim, spin([[0.38, 0.19], [0.55, 0.163], [0.69, 0.182], [0.715, 0.205], [0.69, 0.222], [0.55, 0.205], [0.4, 0.235]]));
  wear(brim, spin([[0.43, 0.2], [0.405, 0.36], [0.35, 0.47], [0.22, 0.515], [0.09, 0.495], [0, 0.485]]));
  paint(brim, CREAM, spin([[0.446, 0.222], [0.434, 0.3]]));
  for (const side of SIDES) {
    flat(paint(brim, CREAM, new THREE.SphereGeometry(0.075, 14, 10), 0.4 + side * 0.012, 0.26 + side * 0.035, 0.17 - side * 0.06), 0.35, 0.55, 1).rotation.x = side * 0.5;
  }

  // 비니: 골지 뜨개와 접어 올린 단, 털방울
  wear(beanie, ribbed(spin([[0.466, 0.15], [0.468, 0.23], [0.43, 0.37], [0.33, 0.48], [0.18, 0.545], [0, 0.565]], Math.PI, Math.PI * 2, 112), 28, 0.016));
  wear(beanie, ribbed(spin([[0.45, 0.085], [0.49, 0.095], [0.505, 0.13], [0.502, 0.21], [0.475, 0.235], [0.455, 0.23]], Math.PI, Math.PI * 2, 112), 36, 0.014));
  paint(beanie, CREAM, pompom(0.125), 0, 0.65, 0);

  // 왕관: 뾰족한 끝마다 구슬, 띠에는 보석
  const points = 5;
  const around = points * 8;
  const vertices = [], index = [];
  for (const [r, flip] of [[0.262, false], [0.246, true]]) {
    const base = vertices.length / 3;
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const tip = 1 - Math.abs(((i / around) * points) % 1 - 0.5) * 2;
      const top = 0.13 + 0.13 * tip ** 1.6;
      vertices.push(Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r * 1.12, top, Math.cos(a) * r * 1.12);
    }
    for (let i = 0; i < around; i++) {
      const v = base + i * 2;
      index.push(...(flip ? [v, v + 1, v + 2, v + 1, v + 3, v + 2] : [v, v + 2, v + 1, v + 1, v + 2, v + 3]));
    }
  }
  const zigzag = new THREE.BufferGeometry();
  zigzag.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  zigzag.setIndex(index);
  zigzag.computeVertexNormals();
  const coronet = new THREE.Group();
  coronet.position.y = 0.37;
  crown.add(coronet);
  wear(coronet, zigzag);
  for (const y of [0.005, 0.075]) wear(coronet, new THREE.TorusGeometry(0.262 + y * 0.12, 0.016, 8, 40), 0, y, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < points; i++) {
    const a = ((i + 0.5) / points) * Math.PI * 2;
    paint(coronet, CREAM, new THREE.SphereGeometry(0.033, 12, 8), Math.sin(a) * 0.293, 0.272, Math.cos(a) * 0.293);
    const b = (i / points) * Math.PI * 2;
    paint(coronet, i % 2 ? 0x34ace0 : 0xef5777, new THREE.SphereGeometry(0.03, 12, 8), Math.sin(b) * 0.272, 0.042, Math.cos(b) * 0.272);
  }

  // 리본: 머리 옆에 단 도톰한 나비 모양
  const bow = new THREE.Group();
  bow.position.set(0.27, 0.34, 0.2);
  bow.rotation.set(-0.45, 0.45, -0.45);
  ribbon.add(bow);
  for (const side of SIDES) {
    const loop = wear(bow, spin([[0.001, 0], [0.045, 0.04], [0.095, 0.13], [0.09, 0.175], [0.04, 0.2], [0.001, 0.195]], 0, Math.PI * 2, 24));
    loop.rotation.z = -side * 1.45;
    loop.scale.set(1, 1, 0.5);
    const tail = wear(bow, new THREE.CylinderGeometry(0.018, 0.05, 0.17, 12), side * 0.055, -0.09, -0.01);
    tail.rotation.z = side * 0.55;
    tail.scale.z = 0.35;
  }
  flat(wear(bow, new THREE.SphereGeometry(0.052, 16, 12), 0, 0, 0.01), 1, 1.1, 0.8);

  // 헤드폰: 폭신한 귀덮개와 정수리 쿠션
  wear(headphones, new THREE.TorusGeometry(0.505, 0.033, 10, 48, Math.PI), 0, 0.02, -0.02);
  paint(headphones, CREAM, new THREE.TorusGeometry(0.5, 0.047, 10, 24, Math.PI * 0.36), 0, 0.02, -0.02).rotation.z = Math.PI * 0.32;
  for (const side of SIDES) {
    const cup = wear(headphones, spin([[0.001, -0.07], [0.12, -0.065], [0.155, -0.035], [0.155, 0.035], [0.12, 0.068], [0.001, 0.078]], 0, Math.PI * 2, 32), side * 0.53, -0.01, -0.02);
    cup.rotation.z = -side * Math.PI / 2;
    paint(headphones, CREAM, new THREE.TorusGeometry(0.105, 0.042, 10, 28), side * 0.46, -0.01, -0.02).rotation.y = Math.PI / 2;
    paint(headphones, CREAM, new THREE.SphereGeometry(0.045, 16, 10), side * 0.605, -0.01, -0.02).scale.set(0.3, 1, 1);
  }

  // 고양이귀: 끝이 둥근 귀와 분홍 속, 가는 머리띠
  wear(catEars, new THREE.TorusGeometry(0.455, 0.022, 8, 48, Math.PI * 0.8), 0, 0.01, 0.02).rotation.z = Math.PI * 0.1;
  for (const side of SIDES) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.25, 0.37, 0.02);
    ear.rotation.z = -side * 0.42;
    catEars.add(ear);
    const shape = [[0.15, 0], [0.133, 0.075], [0.082, 0.175], [0.035, 0.235], [0.001, 0.25]];
    flat(wear(ear, spin(shape, 0, Math.PI * 2, 24)), 1, 1, 0.5);
    flat(paint(ear, 0xffa9b8, spin(shape, 0, Math.PI * 2, 24), 0, 0.022, 0.04), 0.62, 0.68, 0.3);
  }

  // 신사모: 살짝 말린 챙과 잘록한 통
  wear(topHat, spin([[0.38, 0.215], [0.56, 0.2], [0.635, 0.235], [0.625, 0.258], [0.55, 0.232], [0.38, 0.248]]));
  wear(topHat, spin([[0.37, 0.23], [0.335, 0.42], [0.345, 0.56], [0.37, 0.66], [0.345, 0.69], [0.18, 0.7], [0, 0.7]]));
  paint(topHat, BAND, spin([[0.376, 0.248], [0.357, 0.34]]));
  paint(topHat, 0xe0b84c, new THREE.BoxGeometry(0.075, 0.062, 0.02), 0, 0.295, 0.37).rotation.x = -0.18;
}

export function buildWardrobe(body, part, add) {
  const group = () => {
    const g = new THREE.Group();
    body.add(g);
    return g;
  };

  // 한 덩어리로 합쳐 둔 모양을 쓰므로 가닥이 많아도 그리는 횟수는 늘지 않는다
  const hair = hairShapes().map(({ base, top }) => {
    const style = { base: group(), top: group() };
    part('hairColor', base, 0, HEAD_Y, 0, style.base);
    if (top) part('hairColor', top, 0, HEAD_Y, 0, style.top);
    return style;
  });

  // 모자는 머리 중심을 원점으로 만들고, 얼굴이 보이도록 살짝 뒤로 젖혀 쓴다
  const hats = Array.from({ length: 10 }, () => {
    const g = group();
    g.position.y = HEAD_Y;
    return g;
  });
  for (const i of [1, 2, 4, 5, 9]) hats[i].rotation.x = -0.12;
  buildHats(hats, (parent, geometry, x = 0, y = 0, z = 0) => part('hatColor', geometry, x, y, z, parent), add);

  return { hair, hats };
}

// 손에 드는 겨울 간식. 순서는 OPTIONS.item 과 같고 0 은 빈손이다.
// add(색, 모양, x, y, z, 부모) 로 색이 정해진 부품을 만든다
export function buildItems(hand, add) {
  const items = Array.from({ length: 5 }, () => {
    const g = new THREE.Group();
    hand.add(g);
    return g;
  });
  const [, hotteok, fish, mallow, cocoa] = items;
  const paper = 0xfbf3e4;
  const red = 0xc9443f;
  const blob = (parent, color, r, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = add(color, ball(r), x, y, z, parent);
    m.scale.set(sx, sy, sz);
    return m;
  };
  // 위가 벌어진 종이 봉투와 빨간 띠
  const sleeve = (parent, y, width) => {
    add(paper, cylinder(width, width * 0.72, 0.2, true), 0, y, 0, parent).scale.z = 0.55;
    add(red, cylinder(width * 0.9, width * 0.84, 0.05, true), 0, y, 0, parent).scale.z = 0.6;
  };

  // 호떡: 도톰하게 부푼 반죽, 노릇하게 눌린 자국, 흘러나온 꿀과 씨앗
  blob(hotteok, 0xe0a04c, 0.2, 0, 0.23, 0, 1, 1, 0.42);
  add(0xc8802f, new THREE.TorusGeometry(0.17, 0.028, 8, 28), 0, 0.23, 0, hotteok);
  for (const side of [-1, 1]) {
    blob(hotteok, 0xb8691f, 0.12, 0.01, 0.25, side * 0.062, 1.1, 0.9, 0.25);
    blob(hotteok, 0x8a4514, 0.05, -0.04, 0.28, side * 0.085, 1.3, 0.8, 0.25);
    for (const [x, y] of [[0.07, 0.3], [0.1, 0.22], [-0.09, 0.2], [0.02, 0.34], [-0.1, 0.31]]) {
      blob(hotteok, 0xfff0c4, 0.012, x, y, side * 0.088, 1.4, 1, 0.6);
    }
  }
  blob(hotteok, 0x7a3c10, 0.035, 0.11, 0.17, 0.07, 0.8, 1.6, 0.7); // 꿀
  sleeve(hotteok, 0.07, 0.19);

  // 붕어빵: 옆모습 그대로 도톰하게 찍어 내고 비늘과 지느러미를 새긴다
  const outline = new THREE.Shape();
  outline.moveTo(0.24, 0);
  outline.bezierCurveTo(0.23, 0.14, 0.02, 0.17, -0.12, 0.05);
  outline.lineTo(-0.27, 0.13);
  outline.quadraticCurveTo(-0.21, 0, -0.27, -0.13);
  outline.lineTo(-0.12, -0.05);
  outline.bezierCurveTo(0.02, -0.17, 0.23, -0.13, 0.24, 0);
  const loaf = new THREE.ExtrudeGeometry(outline, {
    depth: 0.05, bevelThickness: 0.04, bevelSize: 0.022, bevelSegments: 3, curveSegments: 14,
  });
  loaf.translate(0, 0, -0.025);
  const bun = new THREE.Group();
  bun.position.set(0.02, 0.27, 0);
  bun.rotation.z = 0.35; // 머리를 살짝 들고 봉투에 꽂혀 있다
  fish.add(bun);
  add(0xd8953c, loaf, 0, 0, 0, bun);
  const crust = 0xa8621f;
  const arc = (radius, angle, x, y, z, turn) => {
    add(crust, new THREE.TorusGeometry(radius, 0.009, 6, 14, angle), x, y, z, bun).rotation.z = turn;
  };
  for (const z of [-0.068, 0.068]) {
    arc(0.11, 2.2, 0.02, 0, z, -1.1); // 아가미
    for (const [x, y] of [[0.06, 0.045], [0.06, -0.045], [0.01, 0], [-0.04, 0.035], [-0.04, -0.035]]) {
      arc(0.035, Math.PI, x, y, z, Math.PI / 2);
    }
    for (const dy of [-0.06, 0, 0.06]) {
      add(crust, new THREE.BoxGeometry(0.09, 0.012, 0.008), -0.19, dy, z, bun).rotation.z = -dy * 5; // 꼬리 줄
    }
    blob(bun, 0xfff0c4, 0.03, 0.15, 0.035, z, 1, 1, 0.35);
    blob(bun, 0x4a2a10, 0.017, 0.155, 0.035, z * 1.12, 1, 1, 0.5);
    arc(0.028, 2, 0.2, -0.035, z * 0.9, 2.6); // 입
  }
  sleeve(fish, 0.09, 0.19);

  // 마시멜로 꼬치: 모서리가 둥근 하얀 마시멜로 두 개
  const pillow = new THREE.LatheGeometry(
    [[0, -0.085], [0.07, -0.085], [0.102, -0.07], [0.115, -0.035], [0.115, 0.035], [0.102, 0.07], [0.07, 0.085], [0, 0.085]]
      .map(([x, y]) => new THREE.Vector2(x, y)),
    20,
  );
  add(0x8a5a3b, cylinder(0.02, 0.026, 0.86), 0, 0.2, 0, mallow);
  add(0x8a5a3b, cone(0.02, 0.08, 8), 0, 0.67, 0, mallow);
  add(0xffffff, pillow, 0, 0.29, 0, mallow).rotation.z = 0.08;
  add(0xffffff, pillow, 0, 0.52, 0, mallow).rotation.z = -0.1;

  // 핫초코: 빨간 머그컵에 마시멜로를 띄우고 지팡이 사탕을 꽂았다
  add(red, cylinder(0.15, 0.135, 0.27, true), 0, 0.2, 0, cocoa);
  add(red, cylinder(0.135, 0.135, 0.02), 0, 0.075, 0, cocoa);
  add(paper, cylinder(0.149, 0.145, 0.055, true), 0, 0.19, 0, cocoa);
  add(paper, new THREE.TorusGeometry(0.147, 0.016, 8, 24), 0, 0.335, 0, cocoa).rotation.x = Math.PI / 2;
  add(red, new THREE.TorusGeometry(0.075, 0.024, 8, 18, Math.PI), 0.145, 0.2, 0, cocoa).rotation.z = -Math.PI / 2; // 손잡이
  add(0x5a2f18, cylinder(0.138, 0.138, 0.02), 0, 0.31, 0, cocoa); // 초코
  for (const [x, z, turn] of [[-0.05, 0.04, 0.4], [0.05, 0.05, 1.3], [0, -0.05, 2.2]]) {
    add(0xffffff, cylinder(0.042, 0.042, 0.055), x, 0.345, z, cocoa).rotation.set(0.25, turn, 0.2);
  }
  add(0xffffff, capsule(0.022, 0.24), -0.08, 0.4, -0.02, cocoa).rotation.z = 0.3;
  for (const t of [-0.07, 0, 0.07]) {
    add(red, cylinder(0.025, 0.025, 0.022), -0.08 - t * 0.295, 0.4 + t * 0.955, -0.02, cocoa).rotation.z = 0.3;
  }

  return items;
}
