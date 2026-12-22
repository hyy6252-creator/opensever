// 머리 모양과 모자. 배열 순서는 avatar.js 의 OPTIONS.hair, OPTIONS.hat 과 같다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 정수리를 덮는 모자: 앞머리, 똥머리처럼 위로 솟은 부분을 숨긴다
export const COVERING_HATS = new Set([0, 1, 2, 4, 9]);

const ball = (r) => new THREE.SphereGeometry(r, 16, 12);
const cap = (r, portion) => new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * portion);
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

function shade(geometry, brightness) {
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    colors.fill(brightness(position.getX(i), position.getY(i), position.getZ(i)), i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// 정수리 아래에 둥근 윤기 띠가 돌고, 끝으로 갈수록 살짝 짙어진다
const gloss = (x, y, z) => {
  const around = Math.atan2(x, z);
  const ring = Math.exp(-(((y - 0.24 - 0.012 * Math.sin(around * 17)) / 0.045) ** 2));
  return 0.94 + 0.05 * Math.sin(around * 29 + y * 4) + 0.5 * ring + clamp(y, -0.6, 0) * 0.3;
};

// 머리를 감싸 흘러내리는 매끈한 한 장. 각도 0 은 얼굴 쪽이다
// hem(각도): 그 방향에서 머리카락이 끝나는 높이
function drape({ hem, flare = 0, tuck = 0.1, volume = () => 1 }) {
  const columns = 112;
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
      r *= 1 + 0.014 * Math.sin(around * 23) * t; // 결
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
const cut = ({ bangs, side, back, face = 0.95, tips = 0.02 }) => (around) => {
  const turn = Math.abs(around);
  const length = lerp(side, back, smoothstep(turn, 1.4, 2.4)) - tips * Math.abs(Math.sin(around * 9));
  return lerp(bangs(around), length, smoothstep(turn, face, face + 0.3));
};
// 긴 머리는 귀를 덮도록 귀 둘레만 살짝 부풀린다
const overEars = (around, y) => 1 + 0.09 * Math.exp(-(((Math.abs(around) - 1.57) / 0.45) ** 2) - ((y + 0.02) / 0.17) ** 2);
const parted = (around) => 0.29 - 0.18 * Math.min(1, Math.abs(around)) ** 1.6; // 가운데 가르마
const swept = (around) => 0.2 + 0.1 * clamp(around, -1, 1) - 0.025 * Math.abs(Math.sin(around * 7)); // 옆으로 넘긴 앞머리
const straight = (around) => 0.15 + 0.03 * Math.abs(around) - 0.018 * Math.abs(Math.sin(around * 11)); // 일자 앞머리

// 묶거나 뻗친 머리 한 갈래: 가운데가 부풀고 끝이 뾰족해진다
function strand(points, thick, belly = 0.5) {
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
  return shade(geometry, (x, y) => 0.98 + 0.25 * Math.exp(-(((y - 0.05) / 0.07) ** 2)));
}

const smooth = (geometry) => shade(geometry, () => 1);
const tie = (x, y, z, radius, rx, ry = 0) => smooth(new THREE.TorusGeometry(radius, 0.032, 10, 28).rotateX(rx).rotateY(ry).translate(x, y, z));
const mirrored = (make) => [-1, 1].flatMap(make);

let cache = null; // 모든 캐릭터가 같은 모양을 함께 쓴다
function hairShapes() {
  if (cache) return cache;

  const tied = (bangs) => drape({ hem: cut({ bangs, side: -0.04, back: -0.22, tips: 0 }), tuck: 0.03 });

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
export function buildWardrobe(body, part) {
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

  const hats = Array.from({ length: 10 }, group);
  const [coneHat, ballCap, brim, , beanie, crown, ribbon, headphones, catEars, topHat] = hats;
  const wear = (parent, geometry, x, y, z) => part('hatColor', geometry, x, y, z, parent);

  wear(coneHat, cone(0.27, 0.45), 0, 2.37, 0);

  wear(ballCap, cap(0.44, 0.32), 0, 1.89, 0);
  wear(ballCap, new THREE.BoxGeometry(0.34, 0.05, 0.26), 0, 2.11, 0.42);

  wear(brim, cylinder(0.62, 0.62, 0.05), 0, 2.13, 0);
  wear(brim, cylinder(0.3, 0.37, 0.28), 0, 2.27, 0);

  wear(beanie, cap(0.45, 0.4), 0, 1.89, 0);
  wear(beanie, new THREE.TorusGeometry(0.42, 0.055, 8, 24), 0, 2.03, 0).rotation.x = Math.PI / 2;
  wear(beanie, ball(0.11), 0, 2.38, 0);

  wear(crown, cylinder(0.27, 0.23, 0.14, true), 0, 2.29, 0);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    wear(crown, cone(0.07, 0.16, 8), Math.sin(angle) * 0.25, 2.43, Math.cos(angle) * 0.25);
  }

  for (const s of SIDES) {
    wear(ribbon, cone(0.12, 0.22), 0.22 + s * 0.11, 2.24, 0.14).rotation.z = s * Math.PI / 2;
  }
  wear(ribbon, ball(0.06), 0.22, 2.24, 0.14);

  wear(headphones, new THREE.TorusGeometry(0.52, 0.04, 8, 24, Math.PI), 0, 1.86, -0.02);
  for (const s of SIDES) {
    wear(headphones, cylinder(0.15, 0.15, 0.12), s * 0.52, 1.83, -0.02).rotation.z = Math.PI / 2;
  }

  for (const s of SIDES) {
    wear(catEars, cone(0.15, 0.27, 4), s * 0.25, 2.27, 0).rotation.z = -s * 0.35;
  }

  wear(topHat, cylinder(0.47, 0.47, 0.05), 0, 2.15, 0);
  wear(topHat, cylinder(0.29, 0.27, 0.46), 0, 2.4, 0);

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
