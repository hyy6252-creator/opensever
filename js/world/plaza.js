// 마을 광장의 뼈대. 계절마다 바뀌는 내용은 아래 import 한 줄로 갈아끼운다
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as season from './winter.js';

export const PLAZA_HALF = 26; // 둥근 광장의 반지름
export const SEAT_HEIGHT = 0.55; // 땅에 앉을 때보다 이만큼 높이 앉는다
export const palette = season.palette;
export const note = season.note; // 주워 읽는 쪽지의 위치

const sphere = (r) => new THREE.SphereGeometry(r, 12, 8);
const cylinder = (top, bottom, height, sides = 12) => new THREE.CylinderGeometry(top, bottom, height, sides);

// 바닥은 조각을 늘어놓는 대신 그림 한 장으로 만든다
function floorTexture() {
  const size = 2048;
  const unit = size / (PLAZA_HALF * 2); // 마을 1칸의 픽셀 수
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  season.paintFloor(canvas.getContext('2d'), (v) => (v + PLAZA_HALF) * unit, unit, PLAZA_HALF);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function buildPlaza({ scene, mesh, box, circles, rects, label }) {
  const seats = []; // 앉을 수 있는 자리
  const seatObjects = []; // 눌러서 앉는 가구
  const movers = []; // 움직이면서 길을 막는 것들의 위치
  const clickables = []; // 눌러서 무언가 여는 것들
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
  const round = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, r);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(PLAZA_HALF, 96),
    new THREE.MeshStandardMaterial({ map: floorTexture() }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.07;
  floor.receiveShadow = true;
  scene.add(floor);

  // 스스로 빛나는 것처럼 보이는 부품 (전구, 화면)
  const lights = new Map();
  const glow = (geometry, color, x, y, z, parent = scene) => {
    if (!lights.has(color)) lights.set(color, new THREE.MeshBasicMaterial({ color }));
    const m = new THREE.Mesh(geometry, lights.get(color));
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

  // group 을 누를 수 있게 한다
  const clickable = (group, data) => {
    const bounds = new THREE.Box3().setFromObject(group);
    const size = bounds.getSize(new THREE.Vector3());
    const hitbox = new THREE.Mesh(box(size.x, size.y, size.z));
    bounds.getCenter(hitbox.position);
    hitbox.visible = false;
    hitbox.userData = data;
    scene.add(hitbox);
    clickables.push(hitbox);
  };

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
  // 가로등
  const lamp = (x, z) => {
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
  };

  const animate = season.build({
    scene, mesh, soft, glow, place, seatable, round, box, cylinder, sphere, circles, rects, movers, label, bench, lamp,
    radius: PLAZA_HALF, clickable,
  });
  return { seats, seatObjects, clickables, movers, animate };
}
