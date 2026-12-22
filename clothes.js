// 윗옷: 몸통 옆선과, 종류마다 다른 깃·단추·지퍼·소매
import * as THREE from 'three';

// 옆선은 아래에서 위로 [반지름, 높이], depth 는 앞뒤로 눌린 정도. 0 남, 1 여
export const TORSO = [
  { depth: 0.74, profile: [[0.205, 0.9], [0.214, 0.95], [0.222, 1.02], [0.254, 1.14], [0.284, 1.24], [0.276, 1.32], [0.215, 1.38], [0.11, 1.42], [0, 1.43]] },
  { depth: 0.82, profile: [[0.15, 0.88], [0.166, 0.94], [0.157, 1.0], [0.175, 1.09], [0.208, 1.19], [0.212, 1.27], [0.175, 1.35], [0.095, 1.4], [0, 1.41]] },
];
// OPTIONS.top 순서. 품(몸통 두께 배율)과 긴소매 여부
const FIT = [1, 1.07, 1.08, 1.01, 1.02, 1.05, 1.09];
const LONG = [false, true, true, true, true, true, true];
const [, SWEAT, HOODIE, SHIRT, BLOUSE, CARDIGAN, WINDBREAKER] = FIT.keys();
const WHITE = 0xf7f3ea;
const DARK = 0x4a3b32;

export const outline = (profile) => new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)))
  .getPoints(32).map((p) => p.set(Math.max(0, p.x), p.y));

export function buildClothes({ body, arms, torsos, mesh, part, only, slim }) {
  TORSO.forEach(({ profile, depth }, gender) => {
    const points = outline(profile);
    const radius = (y) => {
      const i = points.findIndex((p) => p.y >= y);
      if (i <= 0) return points[i === 0 ? 0 : points.length - 1].x;
      const a = points[i - 1], b = points[i];
      return a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y || 1));
    };

    FIT.forEach((fit, top) => {
      const group = new THREE.Group();
      body.add(group);
      only(group, (look) => look.gender === gender && look.top === top);
      // 몸통 앞면에서 살짝 떠 있는 위치
      const front = (x, y, lift = 0.006) => {
        const r = radius(y) * fit;
        return Math.sqrt(Math.max(0, r * r - x * x)) * depth + lift;
      };
      // 앞면을 따라 붙는 띠: 높이마다 가운데(x)와 반너비를 정한다
      const ribbon = (y0, y1, half, color, center = () => 0, lift) => {
        const steps = 14, across = 4;
        const vertices = [], index = [];
        for (let j = 0; j <= steps; j++) {
          const y = y0 + ((y1 - y0) * j) / steps;
          for (let i = 0; i <= across; i++) {
            const x = center(y) + half(y) * ((i / across) * 2 - 1);
            vertices.push(x, y, front(x, y, lift));
          }
        }
        for (let j = 0; j < steps; j++) {
          for (let i = 0; i < across; i++) {
            const a = j * (across + 1) + i, b = a + across + 1;
            index.push(a, a + 1, b, a + 1, b + 1, b);
          }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setIndex(index);
        geometry.computeVertexNormals();
        return mesh(geometry, color, 0, 0, 0, group);
      };
      // 몸통을 한 바퀴 두르는 띠
      const band = (y0, y1, color, swell = 1.035) => {
        const ring = [0, 0.33, 0.67, 1].map((t) => new THREE.Vector2(radius(y0 + (y1 - y0) * t) * fit * swell, y0 + (y1 - y0) * t));
        const geometry = new THREE.LatheGeometry(ring, 32, Math.PI);
        const m = color === null ? part('shirt', geometry, 0, 0, 0, group) : mesh(geometry, color, 0, 0, 0, group);
        m.scale.z = depth;
        return m;
      };
      const button = (y, x = 0, color = WHITE) => mesh(new THREE.SphereGeometry(0.013, 8, 6), color, x, y, front(x, y, 0.014), group);
      const neckRing = (ring, tube, y, color) => {
        const geometry = new THREE.TorusGeometry(ring, tube, 8, 24);
        const m = color === null ? part('shirt', geometry, 0, y, 0, group) : mesh(geometry, color, 0, y, 0, group);
        m.rotation.x = Math.PI / 2;
        return m;
      };
      const hem = () => { band(points[0].y + 0.01, points[0].y + 0.09, null, 1.085).scale.z *= 1.09; }; // 벨트가 비치지 않게 넉넉히
      const line = (half, color, y0 = points[0].y + 0.02, y1 = 1.39) => ribbon(y0, y1, () => half, color, undefined, 0.008);

      if (top === SWEAT) {
        hem();
        neckRing(0.108, 0.022, 1.412, WHITE);
        const badge = mesh(new THREE.SphereGeometry(0.045, 16, 10), WHITE, 0.07, 1.22, front(0.07, 1.22, 0), group);
        badge.scale.set(1, 1, 0.25);
      } else if (top === HOODIE) {
        hem();
        neckRing(0.115, 0.032, 1.405, null);
        const hood = part('shirt', new THREE.SphereGeometry(0.15, 20, 14), 0, 1.29, -front(0, 1.29, 0), group);
        hood.scale.set(1.1, 0.75, 0.42);
        for (const side of [-1, 1]) {
          ribbon(1.2, 1.38, () => 0.007, WHITE, () => side * 0.035, 0.014);
          button(1.195, side * 0.035);
        }
        ribbon(0.99, 1.07, (y) => 0.1 - (y - 0.99) * 0.4, DARK, undefined, 0.004); // 앞주머니
      } else if (top === SHIRT) {
        line(0.018, WHITE);
        for (const y of [1.02, 1.11, 1.2, 1.29]) button(y, 0, DARK);
        for (const side of [-1, 1]) {
          const flap = mesh(new THREE.ConeGeometry(0.038, 0.095, 3), WHITE, side * 0.052, 1.37, front(0.052, 1.37, 0.012), group);
          flap.scale.z = 0.25;
          flap.rotation.z = Math.PI + side * 0.55;
        }
      } else if (top === BLOUSE) {
        for (const side of [-1, 1]) {
          const collar = mesh(new THREE.SphereGeometry(0.058, 14, 10), WHITE, side * 0.055, 1.365, front(0.055, 1.365, -0.004), group);
          collar.scale.set(1, 0.7, 0.35);
          collar.rotation.z = side * -0.35;
          const bow = mesh(new THREE.ConeGeometry(0.03, 0.065, 10), DARK, side * 0.037, 1.315, front(0, 1.315, 0.014), group);
          bow.rotation.z = side * Math.PI / 2;
          bow.scale.z = 0.5;
          ribbon(1.22, 1.31, () => 0.008, DARK, (y) => side * (0.012 + (1.31 - y) * 0.25), 0.012);
        }
        button(1.315, 0, DARK);
      } else if (top === CARDIGAN) {
        // 앞이 열려 안의 흰 옷이 보인다
        const opening = (y) => 0.022 + Math.max(0, y - 1.12) * 0.34;
        ribbon(points[0].y + 0.015, 1.39, opening, WHITE);
        for (const side of [-1, 1]) ribbon(points[0].y + 0.015, 1.39, () => 0.012, DARK, (y) => side * (opening(y) + 0.012), 0.01);
        for (const y of [1.0, 1.08]) button(y, 0.052, DARK);
        hem();
      } else if (top === WINDBREAKER) {
        hem();
        neckRing(0.112, 0.042, 1.43, null);
        band(1.14, 1.21, WHITE, 1.02);
        line(0.01, DARK, undefined, 1.4);
        button(1.385, 0, DARK);
      }
    });
  });

  // 긴소매와 소맷부리
  arms.forEach((shoulder) => {
    FIT.forEach((_, top) => {
      if (!LONG[top]) return;
      const puffy = top === BLOUSE;
      const sleeve = part('shirt', new THREE.CylinderGeometry(puffy ? 0.076 : 0.083, puffy ? 0.098 : 0.077, 0.27, 14), 0, -0.325, 0, shoulder);
      const cuffColor = top === SHIRT || top === BLOUSE || top === CARDIGAN ? WHITE : null;
      const ring = new THREE.CylinderGeometry(0.079, 0.079, 0.04, 14);
      const cuff = cuffColor === null ? part('shirt', ring, 0, -0.465, 0, shoulder) : mesh(ring, cuffColor, 0, -0.465, 0, shoulder);
      for (const m of [sleeve, cuff]) {
        only(m, (look) => look.top === top);
        slim(m, 0.8);
      }
    });
  });

  // 품이 넉넉한 옷은 몸통도 조금 두꺼워진다
  return (look) => {
    torsos.forEach((torso, gender) => torso.scale.set(FIT[look.top], 1, TORSO[gender].depth * FIT[look.top]));
  };
}

