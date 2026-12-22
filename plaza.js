// 마을 가운데의 겨울 축제 광장
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildTree } from './tree.js';
import { buildZones, paintZones } from './zones.js';

export const PLAZA_HALF = 18;
export const SEAT_HEIGHT = 0.55; // 땅에 앉을 때보다 이만큼 높이 앉는다

const sphere = (r) => new THREE.SphereGeometry(r, 12, 8);
const cylinder = (top, bottom, height, sides = 12) => new THREE.CylinderGeometry(top, bottom, height, sides);

// 타일 바닥은 조각을 늘어놓는 대신 그림 한 장으로 만든다
function floorTexture() {
  const size = 2048;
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
  paintZones(ctx, px, unit);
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

  // 가운데 큰 트리와 장식
  const animate = buildTree({ scene, mesh, soft, glow, place, round, box, cylinder, sphere, circles });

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
  bench(0, -8, 0);
  bench(-8, 0, Math.PI / 2);
  bench(8, 0, -Math.PI / 2);

  // 가로등
  for (const [x, z] of [[-4.6, -17], [4.6, -17], [-17, 4.6], [17, -4.6], [4.6, 17], [-4.6, 17]]) {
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
    planter(side * 11.5, 17.4, 0);
    planter(17.4, side * 11.5, Math.PI / 2);
    planter(side * 2.9, 11, Math.PI / 2);
  }

  // 네 구역(라운지, 카페, 게임 코너, 간식 가게)
  const animateZones = buildZones({ scene, mesh, soft, glow, place, seatable, round, box, cylinder, sphere, circles, label });

  // 쓰레기통과 안내판
  [[0x3d8bd9, -1], [0x4fa35a, 0], [0xf2b632, 1]].forEach(([color, i]) => {
    const x = i * 0.55;
    soft(cylinder(0.22, 0.19, 0.7), color, x, 0.42, -17.4, scene, 0.5);
    soft(cylinder(0.25, 0.25, 0.1), 0x2b2f36, x, 0.82, -17.4, scene, 0.4);
  });
  circles.push({ x: 0, z: -17.4, r: 0.8, color: '#3d8bd9' });
  soft(cylinder(0.07, 0.09, 1.5), 0x5b3a24, -17.3, 0.75, 0);
  soft(round(0.12, 0.8, 1.3), 0xb5773f, -17.3, 1.6, 0);
  soft(box(0.04, 0.62, 1.1), 0xfff3e6, -17.22, 1.6, 0);
  circles.push({ x: -17.3, z: 0, r: 0.3, color: '#b5773f' });

  return {
    seats,
    seatObjects,
    animate(time) {
      animate(time);
      animateZones(time);
    },
  };
}
