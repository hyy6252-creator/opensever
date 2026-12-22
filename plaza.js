// 마을 가운데의 겨울 축제 광장
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PLAZA_HALF = 13;
export const SEAT_HEIGHT = 0.55; // 땅에 앉을 때보다 이만큼 높이 앉는다

const sphere = (r) => new THREE.SphereGeometry(r, 12, 8);
const cylinder = (top, bottom, height, sides = 12) => new THREE.CylinderGeometry(top, bottom, height, sides);

// 타일 바닥은 조각을 늘어놓는 대신 그림 한 장으로 만든다
function floorTexture() {
  const size = 1024;
  const unit = size / (PLAZA_HALF * 2); // 마을 1칸의 픽셀 수
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const px = (v) => (v + PLAZA_HALF) * unit;
  const area = (x, z, w, d, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(px(x - w / 2), px(z - d / 2), w * unit, d * unit);
  };
  const ring = (x, z, r, width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * unit;
    ctx.beginPath();
    ctx.arc(px(x), px(z), r * unit, 0, Math.PI * 2);
    ctx.stroke();
  };

  for (let x = -PLAZA_HALF; x < PLAZA_HALF; x++) {
    for (let z = -PLAZA_HALF; z < PLAZA_HALF; z++) {
      ctx.fillStyle = (x + z) % 2 ? '#ecd5b3' : '#f3e0c2';
      ctx.fillRect(px(x), px(z), unit + 1, unit + 1);
    }
  }
  ring(0, 0, 5.2, 0.35, '#d0603f');
  ring(0, 0, 5.9, 0.12, '#d0603f');
  // 라운지(나무 바닥), 카페(초록), 게임 코너(보라), 간식 가게(분홍)
  area(-8.5, -8.5, 7.6, 7.6, '#c99a66');
  for (let z = -12; z <= -5; z += 0.7) area(-8.5, z, 7.6, 0.05, '#ad8052');
  ring(-8.5, -8.5, 2.9, 0.4, '#7fa08a');
  area(8.5, -8.5, 7.6, 7.6, '#9fc3a4');
  ring(8.5, -8.5, 3, 0.25, '#f3e0c2');
  area(8.5, 8.5, 8, 8, '#3a2457');
  for (const [w, color] of [[7.2, '#ff6f61'], [6.6, '#3a2457'], [5.8, '#4fd1c5'], [5.3, '#2b1a44']]) {
    area(8.5, 8.5, w, w, color);
  }
  area(-8.5, 8.5, 7.6, 7.6, '#f2b8ac');
  ring(-8.5, 8.5, 2.8, 0.3, '#fff3e6');
  ctx.strokeStyle = '#b5754a';
  ctx.lineWidth = 0.5 * unit;
  ctx.strokeRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function buildPlaza({ scene, mesh, box, circles, rects, label }) {
  const seats = []; // 앉을 수 있는 자리
  const seatObjects = []; // 눌러서 앉는 가구
  // 모서리가 둥글고 매끈한 부품
  const finishes = new Map();
  const soft = (geometry, color, x, y, z, parent = scene, roughness = 0.75) => {
    const key = `${color}/${roughness}`;
    if (!finishes.has(key)) finishes.set(key, new THREE.MeshStandardMaterial({ color, roughness }));
    const m = new THREE.Mesh(geometry, finishes.get(key));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const round = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, r);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(PLAZA_HALF * 2, PLAZA_HALF * 2),
    new THREE.MeshStandardMaterial({ map: floorTexture() }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.07;
  floor.receiveShadow = true;
  scene.add(floor);

  // 스스로 빛나는 것처럼 보이는 부품 (전구, 화면)
  const glow = (geometry, color, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  // 위치와 방향(90도 단위)을 가진 묶음. 지정하면 충돌 영역도 만든다
  const place = (x, z, turn, width, depth, color) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    scene.add(g);
    if (width) {
      const sideways = Math.abs(Math.sin(turn)) > 0.5;
      rects.push({
        x, z, color, hw: (sideways ? depth : width) / 2, hd: (sideways ? width : depth) / 2,
      });
    }
    return g;
  };

  // group 안의 dx 위치들에 앉을 수 있다
  const seatable = (group, offsets, reach) => {
    const heading = group.rotation.y;
    const spots = offsets.map((dx) => {
      const x = group.position.x + Math.cos(heading) * dx;
      const z = group.position.z - Math.sin(heading) * dx;
      return { x, z, heading, front: { x: x + Math.sin(heading) * reach, z: z + Math.cos(heading) * reach } };
    });
    seats.push(...spots);
    group.userData.spots = spots;
    // 살 사이 틈을 눌러도 앉도록 가구를 감싸는 보이지 않는 상자
    const bounds = new THREE.Box3().setFromObject(group);
    const size = bounds.getSize(new THREE.Vector3());
    const hitbox = new THREE.Mesh(box(size.x, size.y, size.z));
    bounds.getCenter(hitbox.position);
    hitbox.visible = false;
    scene.add(hitbox);
    group.attach(hitbox);
    seatObjects.push(group);
  };

  // 가운데 큰 트리
  soft(cylinder(0.45, 0.65, 1.1, 14), 0x6e4428, 0, 0.55, 0);
  const tiers = [[3, 1.7, 1.7], [2.62, 1.6, 2.6], [2.22, 1.55, 3.5], [1.8, 1.5, 4.4], [1.36, 1.4, 5.3], [0.9, 1.3, 6.15]];
  tiers.forEach(([r, h, y], tier) => {
    mesh(new THREE.ConeGeometry(r, h, 18), tier % 2 ? 0x2f8f52 : 0x237a45, 0, y, 0).rotation.y = tier * 0.4;
    const count = 14 - tier * 2;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + tier;
      const radius = r * 0.8;
      const color = [0xd9363e, 0xf2b632, 0x3d8bd9, 0xe8e8ef][(i + tier) % 4];
      soft(sphere(0.14), color, Math.sin(angle) * radius, y - h * 0.28, Math.cos(angle) * radius, scene, 0.2);
      if (i % 2 === 0) {
        glow(sphere(0.05), 0xfff2b0, Math.sin(angle + 0.3) * r * 0.62, y - h * 0.1, Math.cos(angle + 0.3) * r * 0.62);
      }
    }
    if (tier % 2 === 0) {
      soft(new THREE.TorusGeometry(r * 0.7, 0.05, 6, 40), 0xe8b84a, 0, y - h * 0.2, 0, scene, 0.3).rotation.x = Math.PI / 2 + 0.08;
    }
  });
  glow(new THREE.OctahedronGeometry(0.5), 0xffe066, 0, 7.15, 0);
  // 선물과 지팡이 사탕 울타리
  const gifts = [0xe4574c, 0x6c5ce7, 0x2e9e8f, 0xf6b93b, 0x4a90d9, 0xef7fb0];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + 0.2;
    const size = 0.55 + (i % 3) * 0.18;
    const gift = place(Math.sin(angle) * 2.9, Math.cos(angle) * 2.9, angle);
    soft(round(size, size, size), gifts[i % gifts.length], 0, size / 2 + 0.07, 0, gift);
    soft(box(size + 0.03, size + 0.03, 0.1), 0xfff3c4, 0, size / 2 + 0.07, 0, gift, 0.3);
    soft(box(0.1, size + 0.035, size + 0.035), 0xfff3c4, 0, size / 2 + 0.07, 0, gift, 0.3);
    for (const side of [-1, 1]) {
      soft(new THREE.TorusGeometry(0.1, 0.035, 8, 14), 0xfff3c4, side * 0.09, size + 0.14, 0, gift, 0.3).rotation.y = side * 0.5;
    }
  }
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const x = Math.sin(angle) * 3.8;
    const z = Math.cos(angle) * 3.8;
    mesh(cylinder(0.08, 0.08, 0.8, 8), i % 2 ? 0xd9443f : 0xffffff, x, 0.47, z);
    glow(sphere(0.1), 0xffe6a3, x, 0.95, z);
  }
  circles.push({ x: 0, z: 0, r: 3.9, color: '#237a45' });

  // 벤치
  const bench = (x, z, turn) => {
    const g = place(x, z, turn, 2.4, 0.9, '#8a5a3b');
    for (const dz of [-0.26, 0, 0.26]) soft(round(2.3, 0.09, 0.22, 0.03), 0xb5773f, 0, 0.58, dz, g);
    [0.86, 1.12].forEach((y, i) => {
      soft(round(2.3, 0.2, 0.08, 0.03), 0xb5773f, 0, y, -0.4 - i * 0.05, g).rotation.x = -0.18;
    });
    for (const side of [-1.14, 1.14]) {
      soft(round(0.1, 0.56, 0.1), 0x2b2f36, side, 0.28, 0.34, g, 0.4);
      soft(round(0.1, 1.28, 0.1), 0x2b2f36, side, 0.64, -0.42, g, 0.4).rotation.x = -0.12;
      soft(round(0.1, 0.08, 0.8), 0x2b2f36, side, 0.52, -0.02, g, 0.4);
      soft(round(0.1, 0.26, 0.08), 0x2b2f36, side, 0.72, 0.3, g, 0.4);
      soft(round(0.16, 0.08, 0.82), 0x8a5a3b, side, 0.88, -0.02, g);
    }
    seatable(g, [-0.55, 0.55], 1);
  };
  bench(0, -7.5, 0);
  bench(-7.5, 0, Math.PI / 2);
  bench(7.5, 0, -Math.PI / 2);

  // 가로등
  for (const [x, z] of [[-4.6, -12], [4.6, -12], [-12, 4.6], [12, -4.6], [4.6, 12], [-4.6, 12]]) {
    const iron = 0x2b2f36;
    soft(cylinder(0.24, 0.3, 0.22), iron, x, 0.18, z, scene, 0.4);
    soft(cylinder(0.075, 0.11, 2.7), iron, x, 1.6, z, scene, 0.4);
    soft(cylinder(0.16, 0.16, 0.08), iron, x, 2.95, z, scene, 0.4);
    glow(cylinder(0.24, 0.17, 0.46, 8), 0xffe3a0, x, 3.22, z);
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      soft(box(0.04, 0.5, 0.04), iron, x + Math.sin(angle) * 0.23, 3.22, z + Math.cos(angle) * 0.23, scene, 0.4);
    }
    soft(new THREE.ConeGeometry(0.4, 0.28, 8), iron, x, 3.6, z, scene, 0.4);
    soft(sphere(0.07), iron, x, 3.8, z, scene, 0.4);
    circles.push({ x, z, r: 0.2, color: '#2f3542' });
  }

  // 화단
  const planter = (x, z, turn) => {
    const g = place(x, z, turn, 2.6, 0.9, '#4fa35a');
    soft(round(2.6, 0.48, 0.9), 0xa9623c, 0, 0.24, 0, g);
    soft(round(2.72, 0.1, 1.02, 0.03), 0xc07a4e, 0, 0.5, 0, g);
    soft(box(2.45, 0.05, 0.75), 0x4a2f1d, 0, 0.55, 0, g);
    for (let i = 0; i < 16; i++) {
      const dx = -1.05 + (i % 8) * 0.3;
      const dz = i < 8 ? -0.17 : 0.17;
      mesh(new THREE.IcosahedronGeometry(0.22 + (i % 3) * 0.04, 1), i % 2 ? 0x66bb6a : 0x3f9150, dx, 0.7 + (i % 3) * 0.05, dz, g);
      if (i % 3 === 0) glow(sphere(0.07), i % 2 ? 0xffffff : 0xff6b81, dx, 0.98, dz + 0.08, g);
    }
  };
  for (const side of [-1, 1]) {
    planter(side * 8.5, -12.4, 0);
    planter(-12.4, side * 8.5, Math.PI / 2);
    planter(12.4, side * 8.5, Math.PI / 2);
  }

  // 라운지: 낮은 탁자와 소파
  const sofa = (x, z, turn) => {
    const g = place(x, z, turn, 1.6, 1, '#2f6f6a');
    soft(round(1.6, 0.28, 1, 0.1), 0x2f6f6a, 0, 0.32, 0, g, 0.95);
    soft(round(1.18, 0.2, 0.74, 0.09), 0x3b857f, 0, 0.53, 0.08, g, 0.95);
    soft(round(1.6, 0.82, 0.3, 0.13), 0x2f6f6a, 0, 0.82, -0.38, g, 0.95).rotation.x = -0.08;
    soft(round(1.14, 0.46, 0.16, 0.08), 0x3b857f, 0, 0.9, -0.2, g, 0.95).rotation.x = -0.14;
    for (const side of [-0.7, 0.7]) soft(round(0.22, 0.52, 1.02, 0.1), 0x275e5a, side, 0.56, 0, g, 0.95);
    for (const dx of [-0.65, 0.65]) {
      for (const dz of [-0.36, 0.36]) soft(cylinder(0.05, 0.035, 0.2), 0x5b3a24, dx, 0.14, dz, g);
    }
    soft(round(0.34, 0.34, 0.14, 0.07), 0xf2b632, -0.38, 0.8, -0.1, g, 0.95).rotation.z = 0.25;
    seatable(g, [0], 1);
  };
  const table = place(-8.5, -8.5, 0, 1.7, 1.2, '#c98a55');
  soft(round(1.7, 0.1, 1.2, 0.04), 0xb5773f, 0, 0.68, 0, table, 0.45);
  for (const dx of [-0.7, 0.7]) {
    for (const dz of [-0.45, 0.45]) soft(cylinder(0.06, 0.04, 0.6), 0x5b3a24, dx, 0.35, dz, table);
  }
  for (const [dx, dz, color] of [[0.4, 0.2, 0xffffff], [-0.45, -0.15, 0xe4695e]]) {
    soft(cylinder(0.11, 0.09, 0.2), color, dx, 0.83, dz, table, 0.3);
    soft(new THREE.TorusGeometry(0.06, 0.018, 6, 12), color, dx + 0.12, 0.83, dz, table, 0.3);
  }
  soft(box(0.42, 0.07, 0.3), 0x3d8bd9, -0.05, 0.77, 0.15, table).rotation.y = 0.4;
  sofa(-10.6, -8.5, Math.PI / 2);
  sofa(-6.4, -8.5, -Math.PI / 2);
  sofa(-8.5, -10.6, 0);

  // 카페: 파라솔 탁자와 의자
  const chair = (x, z, turn, color) => {
    const g = place(x, z, turn, 0.75, 0.75, color);
    const paint = color === '#e4695e' ? 0xe4695e : 0x4a90d9;
    soft(round(0.72, 0.1, 0.7, 0.04), paint, 0, 0.56, 0, g, 0.45);
    soft(round(0.72, 0.5, 0.08, 0.04), paint, 0, 1, -0.33, g, 0.45).rotation.x = -0.1;
    for (const dx of [-0.3, 0.3]) {
      soft(cylinder(0.035, 0.035, 0.55), 0xd7dbe0, dx, 0.28, 0.28, g, 0.3);
      soft(cylinder(0.035, 0.035, 1.05), 0xd7dbe0, dx, 0.53, -0.3, g, 0.3);
    }
    seatable(g, [0], 0.85);
  };
  for (const [x, z, color, css] of [[6.8, -10.2, 0xe4695e, '#e4695e'], [10.4, -7.2, 0x4a90d9, '#4a90d9']]) {
    soft(cylinder(0.75, 0.75, 0.09, 24), 0xf4f4f0, x, 0.92, z, scene, 0.35);
    soft(cylinder(0.4, 0.46, 0.08, 20), 0xd7dbe0, x, 0.11, z, scene, 0.3);
    soft(cylinder(0.06, 0.06, 2.7, 10), 0xd7dbe0, x, 1.45, z, scene, 0.3);
    mesh(new THREE.ConeGeometry(1.05, 0.45, 8), color, x, 2.95, z);
    soft(cylinder(1.05, 1.05, 0.1, 8), 0xfff3e6, x, 2.62, z);
    soft(sphere(0.09), 0xfff3e6, x, 3.27, z);
    soft(cylinder(0.1, 0.08, 0.22), 0xffffff, x + 0.25, 1.07, z + 0.2, scene, 0.3);
    circles.push({ x, z, r: 0.75, color: '#ffffff' });
    chair(x - 1.4, z, Math.PI / 2, css);
    chair(x + 1.4, z, -Math.PI / 2, css);
  }

  // 게임 코너: 오락기
  const arcade = (x, z, turn, color) => {
    const g = place(x, z, turn, 1.2, 1, '#7d5fff');
    mesh(box(1.2, 2.2, 0.9), color, 0, 1.1, 0, g);
    mesh(box(1.3, 0.3, 1), 0x1e1e2f, 0, 2.35, 0, g);
    glow(box(0.9, 0.65, 0.05), 0x9ff5ff, 0, 1.6, 0.46, g);
    mesh(box(1.2, 0.14, 0.45), 0x1e1e2f, 0, 1.05, 0.6, g);
    glow(sphere(0.09), 0xff4757, -0.25, 1.2, 0.65, g);
    glow(sphere(0.09), 0xffd32a, 0.25, 1.2, 0.65, g);
  };
  // 화면이 카메라 쪽을 보도록 안쪽 모서리에 둔다
  arcade(7.8, 5.6, 0, 0xe4574c);
  arcade(10.2, 5.6, 0, 0x2e9e8f);
  arcade(5.6, 8.4, Math.PI / 2, 0x4a69bd);
  arcade(5.6, 10.8, Math.PI / 2, 0xef5da8);

  // 간식 가게: 줄무늬 천막과 계산대
  const stall = place(-9.6, 9.4, Math.PI / 2, 3.4, 1.4, '#e4574c');
  mesh(box(3.4, 1.1, 1.2), 0xc98a55, 0, 0.55, 0, stall);
  for (const side of [-1.6, 1.6]) mesh(box(0.14, 2.8, 0.14), 0xffffff, side, 1.4, -0.4, stall);
  for (let i = 0; i < 8; i++) {
    mesh(box(0.45, 0.16, 1.9), i % 2 ? 0xffffff : 0xe4574c, -1.58 + i * 0.45, 2.85, 0, stall)
      .rotation.x = 0.18;
  }
  [0xf6b93b, 0xef7fb0, 0x8a5a3b, 0xffffff].forEach((color, i) => {
    mesh(sphere(0.2), color, -1.1 + i * 0.73, 1.28, 0.2, stall);
  });

  // 눈사람
  for (const [r, y] of [[0.6, 0.6], [0.42, 1.45], [0.28, 2.05]]) mesh(sphere(r), 0xffffff, -5.6, y, 6.4);
  mesh(new THREE.ConeGeometry(0.08, 0.35, 8), 0xff8c2e, -5.6, 2.05, 6.75).rotation.x = Math.PI / 2;
  mesh(cylinder(0.2, 0.22, 0.3), 0x2f3542, -5.6, 2.4, 6.4);
  circles.push({ x: -5.6, z: 6.4, r: 0.6, color: '#ffffff' });

  for (const [text, x, z] of [['라운지', -8.5, -8.5], ['카페', 8.5, -8.5], ['게임 코너', 8.5, 8.5], ['간식 가게', -8.5, 8.5]]) {
    label(text, x, 3.6, z);
  }

  // 쓰레기통과 안내판
  [[0x3d8bd9, -1], [0x4fa35a, 0], [0xf2b632, 1]].forEach(([color, i]) => {
    const x = i * 0.55;
    soft(cylinder(0.22, 0.19, 0.7), color, x, 0.42, -12.4, scene, 0.5);
    soft(cylinder(0.25, 0.25, 0.1), 0x2b2f36, x, 0.82, -12.4, scene, 0.4);
  });
  circles.push({ x: 0, z: -12.4, r: 0.8, color: '#3d8bd9' });
  soft(cylinder(0.07, 0.09, 1.5), 0x5b3a24, -12.3, 0.75, 0);
  soft(round(0.12, 0.8, 1.3), 0xb5773f, -12.3, 1.6, 0);
  soft(box(0.04, 0.62, 1.1), 0xfff3e6, -12.22, 1.6, 0);
  circles.push({ x: -12.3, z: 0, r: 0.3, color: '#b5773f' });

  return { seats, seatObjects };
}
