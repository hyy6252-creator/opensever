// 머리 모양과 모자. 배열 순서는 avatar.js 의 OPTIONS.hair, OPTIONS.hat 과 같다.
import * as THREE from 'three';

// 정수리를 덮는 모자: 앞머리, 똥머리처럼 위로 솟은 부분을 숨긴다
export const COVERING_HATS = new Set([0, 1, 2, 4, 9]);

const ball = (r) => new THREE.SphereGeometry(r, 16, 12);
const cap = (r, portion) => new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * portion);
const capsule = (r, length) => new THREE.CapsuleGeometry(r, length, 4, 10);
const cone = (r, height, sides = 16) => new THREE.ConeGeometry(r, height, sides);
const cylinder = (top, bottom, height, open = false) =>
  new THREE.CylinderGeometry(top, bottom, height, 20, 1, open);
const SIDES = [-1, 1];

// part(색 종류, 모양, x, y, z, 부모) 로 색이 바뀌는 부품을 만든다
export function buildWardrobe(body, part) {
  const group = () => {
    const g = new THREE.Group();
    body.add(g);
    return g;
  };

  const hair = Array.from({ length: 8 }, () => ({ base: group(), top: group() }));
  const add = (parent, geometry, position, scale = [1, 1, 1], rotation = [0, 0, 0]) => {
    const m = part('hairColor', geometry, ...position, parent);
    m.scale.set(...scale);
    m.rotation.set(...rotation);
    return m;
  };
  // 공통: 두피, 뒷머리, 앞머리
  hair.forEach(({ base, top }) => {
    add(base, cap(0.42, 0.4), [0, 1.85, -0.02], [1, 1, 1], [-0.35, 0, 0]);
    add(base, ball(0.36), [0, 1.84, -0.09], [1.12, 0.98, 0.85]);
    for (const side of [-1, 0, 1]) {
      add(top, ball(0.14), [side * 0.18, 2.12 - Math.abs(side) * 0.05, 0.25], [1.1, 0.65, 0.8]);
    }
  });

  const [, long, bob, pony, twin, bun, spiky, curly] = hair;
  add(long.base, ball(0.36), [0, 1.62, -0.17], [1.2, 1.35, 0.72]);
  for (const s of SIDES) add(long.base, capsule(0.09, 0.34), [s * 0.37, 1.6, -0.04]);

  add(bob.base, ball(0.4), [0, 1.78, -0.1], [1.16, 1, 0.85]);
  for (const s of SIDES) add(bob.base, ball(0.16), [s * 0.36, 1.68, 0.02], [0.8, 1.35, 1]);

  add(pony.base, ball(0.11), [0, 2.04, -0.42]);
  add(pony.base, capsule(0.13, 0.4), [0, 1.76, -0.54], [1, 1, 1], [0.4, 0, 0]);

  for (const s of SIDES) {
    add(twin.base, ball(0.1), [s * 0.42, 1.98, -0.12]);
    add(twin.base, capsule(0.11, 0.36), [s * 0.55, 1.68, -0.12], [1, 1, 1], [0, 0, s * 0.35]);
  }

  add(bun.top, ball(0.2), [0, 2.32, -0.1]);

  for (const [x, y, z] of [[0, 2.3, 0.05], [-0.22, 2.23, 0.08], [0.22, 2.23, 0.08],
    [-0.15, 2.23, -0.2], [0.15, 2.23, -0.2], [0, 2.14, -0.34]]) {
    add(spiky.top, cone(0.13, 0.3, 8), [x, y, z], [1, 1, 1], [z * 1.6, 0, -x * 1.8]);
  }

  for (const [x, y, z] of [[-0.4, 1.95, 0], [0.4, 1.95, 0], [-0.36, 1.72, -0.18], [0.36, 1.72, -0.18],
    [-0.28, 2.02, -0.32], [0.28, 2.02, -0.32], [0, 1.9, -0.42], [-0.16, 1.68, -0.38], [0.16, 1.68, -0.38]]) {
    add(curly.base, ball(0.17), [x, y, z]);
  }
  for (const [x, y, z] of [[0, 2.27, 0.02], [-0.26, 2.19, 0.05], [0.26, 2.19, 0.05], [0, 2.2, -0.24]]) {
    add(curly.top, ball(0.18), [x, y, z]);
  }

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

  wear(headphones, new THREE.TorusGeometry(0.46, 0.04, 8, 24, Math.PI), 0, 1.86, -0.02);
  for (const s of SIDES) {
    wear(headphones, cylinder(0.15, 0.15, 0.12), s * 0.45, 1.83, -0.02).rotation.z = Math.PI / 2;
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
