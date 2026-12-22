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
