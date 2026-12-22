// 얼굴(눈·입), 신발, 안경, 목 장식
import * as THREE from 'three';

const INK = 0x2b2b33;
const LIP = 0xb5524f;
const WHITE = 0xffffff;
const RED = 0xd1495b;
const CREAM = 0xf7f3ea;
const GOLD = 0xe0b84c;

const ball = (r) => new THREE.SphereGeometry(r, 16, 12);
const arc = (r, tube, angle = Math.PI) => new THREE.TorusGeometry(r, tube, 8, 20, angle);
const block = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function buildFeatures({ head, body, legs, part, only, slim, mesh }) {
  const eyes = []; // 깜빡이는 부품
  const group = (parent, key, i) => {
    const g = new THREE.Group();
    parent.add(g);
    only(g, (look) => look[key] === i);
    return g;
  };
  const put = (parent, geometry, color, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = mesh(geometry, color, x, y, z, parent);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // 눈: 동그란, 웃는, 반짝, 졸린
  for (let style = 0; style < 4; style++) {
    const g = group(head, 'eyes', style);
    for (const side of [-1, 1]) {
      const x = side * 0.14;
      const eye = [];
      if (style === 0) eye.push(put(g, ball(0.055), INK, x, 1.83, 0.36, 1, 1.35, 0.6), put(g, ball(0.02), WHITE, x + 0.02, 1.87, 0.394, 1, 1, 0.5));
      if (style === 1) eye.push(put(g, arc(0.05, 0.015), INK, x, 1.815, 0.375));
      if (style === 2) {
        eye.push(put(g, ball(0.068), INK, x, 1.83, 0.355, 1, 1.25, 0.6), put(g, ball(0.027), WHITE, x + 0.022, 1.87, 0.394, 1, 1, 0.5));
        eye.push(put(g, ball(0.012), WHITE, x - 0.025, 1.795, 0.394, 1, 1, 0.5));
      }
      if (style === 3) eye.push(put(g, ball(0.052), INK, x, 1.815, 0.36, 1, 0.7, 0.6), put(g, block(0.13, 0.022, 0.02), INK, x, 1.852, 0.382));
      eyes.push(...eye);
    }
  }

  // 입: 작은 입, 미소, 활짝, 고양이
  put(group(head, 'mouth', 0), ball(0.04), LIP, 0, 1.69, 0.36, 1.4, 0.6, 0.5);
  put(group(head, 'mouth', 1), arc(0.065, 0.013), LIP, 0, 1.715, 0.368).rotation.z = Math.PI;
  const open = group(head, 'mouth', 2);
  put(open, new THREE.CircleGeometry(0.072, 20, Math.PI, Math.PI), 0x6e2a2a, 0, 1.718, 0.384);
  put(open, ball(0.033), 0xf08a8a, 0, 1.668, 0.37, 1.25, 0.65, 0.45);
  const cat = group(head, 'mouth', 3);
  for (const side of [-1, 1]) put(cat, arc(0.033, 0.01), LIP, side * 0.033, 1.705, 0.372).rotation.z = Math.PI;

  // 안경: 동그란, 네모, 선글라스
  for (let style = 1; style <= 3; style++) {
    const g = group(head, 'glasses', style);
    const frame = style === 1 ? 0x8a5a3b : INK;
    for (const side of [-1, 1]) {
      const x = side * 0.14;
      if (style === 1) put(g, arc(0.088, 0.011, Math.PI * 2), frame, x, 1.83, 0.425);
      if (style === 2) {
        for (const up of [-1, 1]) {
          put(g, block(0.19, 0.018, 0.015), frame, x, 1.83 + up * 0.066, 0.425);
          put(g, block(0.018, 0.14, 0.015), frame, x + up * 0.086, 1.83, 0.425);
        }
      }
      if (style === 3) put(g, ball(0.095), 0x1f2430, x, 1.828, 0.418, 1.05, 0.75, 0.18);
      // 안경다리: 렌즈 옆에서 관자놀이를 지나 귀까지
      put(g, block(0.016, 0.016, 0.285), frame, side * 0.316, 1.84, 0.31).rotation.y = -side * 0.677;
      put(g, block(0.016, 0.016, 0.21), frame, side * 0.405, 1.84, 0.1);
    }
    put(g, block(0.07, 0.016, 0.015), frame, 0, 1.85, 0.43);
  }

  // 목 장식: 앞뒤 위치는 옷 두께에 맞춰 옮긴다
  const scarf = group(body, 'neck', 1);
  put(scarf, arc(0.15, 0.062, Math.PI * 2), RED, 0, 1.415, 0).rotation.x = Math.PI / 2;
  const tail = new THREE.Group();
  scarf.add(tail);
  put(tail, block(0.1, 0.24, 0.035), RED, 0.07, 1.27, 0).rotation.z = 0.08;
  put(tail, block(0.102, 0.03, 0.04), CREAM, 0.06, 1.18, 0).rotation.z = 0.08;
  const bow = group(body, 'neck', 2);
  for (const side of [-1, 1]) put(bow, new THREE.ConeGeometry(0.045, 0.085, 12), RED, side * 0.045, 1.355, 0, 1, 1, 0.5).rotation.z = side * Math.PI / 2;
  put(bow, ball(0.024), RED, 0, 1.355, 0.008);
  const chain = group(body, 'neck', 3);
  put(chain, arc(0.085, 0.009), GOLD, 0, 1.385, 0).rotation.z = Math.PI;
  put(chain, ball(0.028), GOLD, 0, 1.29, 0.008);
  const fronts = [tail, bow, chain];

  // 신발: 단화, 운동화, 부츠, 구두, 맨발
  for (const hip of legs) {
    const foot = new THREE.Group();
    foot.position.set(0, -0.66, 0.05);
    hip.add(foot);
    slim(foot, 0.74, 0.58, 1.08);
    const style = (i) => group(foot, 'shoes', i);
    const bare = part('skin', ball(0.11), 0, -0.01, 0.005, style(4));
    bare.scale.set(0.82, 0.66, 1.35);
    const dyed = (g, geometry, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const m = part('shoeColor', geometry, x, y, z, g);
      m.scale.set(sx, sy, sz);
      return m;
    };
    dyed(style(0), ball(0.13), 0, 0, 0, 0.95, 0.7, 1.4);
    const sneaker = style(1);
    dyed(sneaker, ball(0.135), 0, 0.02, 0, 1, 0.75, 1.4);
    put(sneaker, ball(0.14), CREAM, 0, -0.045, 0, 1.02, 0.36, 1.42);
    for (const z of [0.04, 0.09]) put(sneaker, block(0.1, 0.015, 0.02), CREAM, 0, 0.13 - z * 0.25, z);
    const boot = style(2);
    dyed(boot, ball(0.14), 0, 0, 0.01, 1, 0.75, 1.38);
    dyed(boot, new THREE.CylinderGeometry(0.13, 0.12, 0.24, 16), 0, 0.14, -0.035);
    put(boot, new THREE.CylinderGeometry(0.14, 0.14, 0.045, 16), CREAM, 0, 0.27, -0.035);
    const dress = style(3);
    dyed(dress, ball(0.128), 0, -0.01, 0.015, 0.88, 0.6, 1.45);
    put(dress, block(0.21, 0.02, 0.035), GOLD, 0, 0.068, 0.02);
    put(dress, block(0.13, 0.06, 0.09), INK, 0, -0.065, -0.13);
  }

  return { eyes, fronts };
}
