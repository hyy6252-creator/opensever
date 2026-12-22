// 광장 네 모퉁이: 라운지, 카페, 게임 코너, 간식 가게
import * as THREE from 'three';
import { canvasTexture, haloTexture } from './tree.js';

const TAU = Math.PI * 2;
const ZONE = 11.5; // 구역 중심의 거리

// 구역 바닥 그림
export function paintZones(ctx, px, unit) {
  const area = (x, z, w, d, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(px(x - w / 2), px(z - d / 2), w * unit + 1, d * unit + 1);
  };
  const ring = (x, z, r, width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * unit;
    ctx.beginPath();
    ctx.arc(px(x), px(z), r * unit, 0, TAU);
    ctx.stroke();
  };

  // 라운지: 널마루와 무늬 있는 카펫
  area(-ZONE, -ZONE, 11, 11, '#b98352');
  for (let row = 0; row < 16; row++) {
    const z = -ZONE - 5.5 + row * 0.69;
    for (let i = -1; i < 5; i++) {
      const x = -ZONE - 5.5 + i * 2.75 + (row % 3) * 0.9;
      const left = Math.max(x, -ZONE - 5.5);
      const right = Math.min(x + 2.72, -ZONE + 5.5);
      if (right > left) area((left + right) / 2, z + 0.33, right - left, 0.65, ['#c28c59', '#b07a4a', '#ba8453'][(row + i + 3) % 3]);
    }
  }
  [[7.6, 6.6, '#7c2f36'], [7, 6, '#e9cf9c'], [6.6, 5.6, '#9c3d42'], [4.6, 3.6, '#e9cf9c'], [4.3, 3.3, '#7c2f36']]
    .forEach(([w, d, color]) => area(-ZONE, -ZONE + 0.3, w, d, color));
  ring(-ZONE, -ZONE + 0.3, 1.2, 0.14, '#e9cf9c');

  // 카페: 초록과 크림색 타일
  for (let i = 0; i < 11; i++) {
    for (let j = 0; j < 11; j++) area(ZONE - 5 + i, -ZONE - 5 + j, 1, 1, (i + j) % 2 ? '#f1e6cd' : '#86b394');
  }

  // 게임 코너: 별이 뿌려진 밤하늘 카펫과 네온 테두리
  area(ZONE, ZONE, 11, 11, '#1f1438');
  for (let i = 0; i < 160; i++) {
    const x = ZONE - 5 + ((i * 3.71) % 10);
    const z = ZONE - 5 + ((i * 6.13) % 10);
    area(x, z, 0.09 + (i % 3) * 0.03, 0.09 + (i % 3) * 0.03, ['#ff6fb5', '#4fd1c5', '#ffd54f', '#8f7bff'][i % 4]);
  }
  for (const [w, color] of [[10.6, '#ff4f9a'], [10.1, '#4fd1c5']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.14 * unit;
    ctx.strokeRect(px(ZONE - w / 2), px(ZONE - w / 2), w * unit, w * unit);
  }

  // 간식 가게: 분홍 자갈길
  area(-ZONE, ZONE, 11, 11, '#e9a79c');
  for (let row = 0; row < 18; row++) {
    for (let i = 0; i < 17; i++) {
      ctx.fillStyle = ['#f6c9bd', '#f2bbb0', '#fbd9cc'][(row * 7 + i * 3) % 3];
      ctx.beginPath();
      ctx.arc(px(-ZONE - 5.2 + i * 0.64 + (row % 2) * 0.3), px(ZONE - 5.2 + row * 0.61), 0.28 * unit, 0, TAU);
      ctx.fill();
    }
  }
}

export function buildZones({ scene, mesh, soft, glow, place, seatable, round, box, cylinder, sphere, circles, label }) {
  const animations = [];
  const sprite = (rgb, size, x, y, z, parent = scene) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(rgb), transparent: true, depthWrite: false }));
    s.scale.set(size, size, 1);
    s.position.set(x, y, z);
    parent.add(s);
    return s;
  };
  // 글씨가 적힌 판
  const sign = (text, width, height, background, color, x, y, z, parent = scene) => {
    const map = canvasTexture(Math.round(width * 128), Math.round(height * 128), (ctx) => {
      const { width: w, height: h } = ctx.canvas;
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = color;
      ctx.font = `bold ${Math.round(h * 0.55)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 2, w - 30);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const solid = (x, z, r, color) => circles.push({ x, z, r, color });
  // 화분
  const plant = (x, z) => {
    soft(cylinder(0.38, 0.28, 0.6, 16), 0xc9704a, x, 0.37, z);
    soft(cylinder(0.42, 0.42, 0.1, 16), 0xd98a5f, x, 0.68, z);
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4;
      const leaf = soft(sphere(0.2), i % 2 ? 0x3f9150 : 0x57a862, x + Math.sin(angle) * 0.24, 0.95 + i * 0.07, z + Math.cos(angle) * 0.24);
      leaf.scale.set(0.8, 1.5, 0.45);
      leaf.rotation.set(Math.cos(angle) * 0.6, angle, -Math.sin(angle) * 0.6);
    }
    solid(x, z, 0.4, '#3f9150');
  };

  // ───── 라운지 ─────
  {
    const cx = -ZONE;
    const cz = -ZONE;
    // 뒤쪽 낮은 벽
    for (const [x, z, w, d] of [[cx, cz - 5.6, 11.2, 0.3], [cx - 5.6, cz, 0.3, 11.2]]) {
      soft(box(w, 1.3, d), 0xf3e4cc, x, 0.72, z);
      soft(box(w + 0.1, 0.14, d + 0.12), 0x7a4e2e, x, 1.42, z);
      soft(box(w + 0.04, 0.3, d + 0.04), 0x8a5a3b, x, 0.22, z);
    }
    // 벽난로
    const fz = cz - 5;
    place(cx, fz, 0, 3.4, 1, '#a5503f');
    soft(box(3.2, 2.1, 0.8), 0xa5503f, cx, 1.1, fz - 0.05);
    for (let row = 0; row < 8; row++) {
      for (let i = 0; i < 6; i++) {
        const x = cx - 1.45 + i * 0.56 + (row % 2) * 0.14;
        if (Math.abs(x - cx) < 0.9 && row < 5) continue;
        soft(round(0.5, 0.2, 0.08, 0.02), (row + i) % 3 ? 0xb85c48 : 0x9a4537, x, 0.2 + row * 0.25, fz + 0.37);
      }
    }
    soft(box(1.7, 1.15, 0.1), 0x241611, cx, 0.66, fz + 0.36);
    soft(round(3.6, 0.18, 1.05, 0.05), 0x6e4428, cx, 2.22, fz + 0.05, scene, 0.4);
    soft(box(2, 1.4, 0.55), 0xa5503f, cx, 3, fz - 0.15);
    soft(round(2.3, 0.14, 0.7, 0.04), 0x6e4428, cx, 3.75, fz - 0.15);
    for (const dx of [-0.3, 0, 0.3]) soft(cylinder(0.09, 0.09, 1.1, 8), 0x5b3a24, cx + dx, 0.2, fz + 0.5).rotation.z = Math.PI / 2 + dx;
    const flames = [[-0.35, 0.55, 0xff7a1a], [0, 0.85, 0xff9d24], [0.33, 0.6, 0xff6a14], [-0.12, 0.45, 0xffe066], [0.14, 0.5, 0xffe066]]
      .map(([dx, h, color], i) => {
        const flame = glow(new THREE.ConeGeometry(0.17 - (i > 2 ? 0.06 : 0), h, 8), color, cx + dx, 0.25 + h / 2, fz + (i > 2 ? 0.62 : 0.47));
        return { flame, h };
      });
    const warmth = sprite('255, 150, 60', 3, cx, 0.8, fz + 0.8);
    animations.push((time) => {
      flames.forEach(({ flame, h }, i) => {
        const s = 0.85 + 0.22 * Math.sin(time * 9 + i * 1.9) + 0.1 * Math.sin(time * 17 + i);
        flame.scale.y = s;
        flame.position.y = 0.25 + (h * s) / 2;
      });
      warmth.material.opacity = 0.55 + 0.15 * Math.sin(time * 7);
    });
    // 양말, 액자, 촛대, 리스
    [0xd9363e, 0x2f8f52, 0xd9363e].forEach((color, i) => {
      const x = cx - 0.9 + i * 0.9;
      soft(round(0.24, 0.42, 0.1, 0.05), color, x, 1.82, fz + 0.58);
      soft(round(0.34, 0.18, 0.11, 0.05), color, x + 0.08, 1.6, fz + 0.58);
      soft(box(0.3, 0.1, 0.13), 0xffffff, x, 2.06, fz + 0.58);
    });
    soft(new THREE.TorusGeometry(0.38, 0.13, 10, 24), 0x2f7d46, cx, 3.05, fz + 0.18, scene, 0.9);
    soft(sphere(0.11), 0xd9363e, cx, 2.66, fz + 0.3, scene, 0.3);
    for (const side of [-1.45, 1.45]) {
      soft(cylinder(0.07, 0.07, 0.36), 0xfff6e0, cx + side, 2.5, fz + 0.2);
      glow(sphere(0.07), 0xffd54f, cx + side, 2.76, fz + 0.2).scale.y = 1.7;
      sprite('255, 210, 90', 0.6, cx + side, 2.76, fz + 0.2);
    }
    // 책장
    const shelf = place(cx - 3.8, cz - 5.05, 0, 2.4, 0.7, '#8a5a3b');
    soft(box(2.4, 2.7, 0.14), 0x6e4428, 0, 1.4, -0.28, shelf);
    for (const side of [-1.15, 1.15]) soft(box(0.12, 2.7, 0.62), 0x8a5a3b, side, 1.4, 0, shelf);
    for (let level = 0; level < 4; level++) {
      soft(box(2.4, 0.09, 0.64), 0x8a5a3b, 0, 0.12 + level * 0.85, 0, shelf);
      if (level === 3) break;
      let x = -1;
      for (let i = 0; x < 0.95; i++) {
        const w = 0.11 + ((i + level) % 3) * 0.04;
        const h = 0.45 + ((i * 5 + level) % 4) * 0.07;
        soft(box(w, h, 0.4), [0xd9363e, 0x3d8bd9, 0xf2b632, 0x2e9e8f, 0x8c6bb1, 0xf3e4cc][(i + level * 2) % 6], x + w / 2, 0.17 + level * 0.85 + h / 2, 0, shelf);
        x += w + 0.02;
      }
    }
    // 푹신한 소파와 안락의자
    const sofa = (x, z, turn, width, seats, base, cushion) => {
      const g = place(x, z, turn, width, 1.15, '#2f6f6a');
      soft(round(width, 0.3, 1.1, 0.12), base, 0, 0.33, 0, g, 0.95);
      const each = (width - 0.5) / seats.length;
      seats.forEach((dx) => {
        soft(round(each - 0.04, 0.2, 0.8, 0.09), cushion, dx, 0.54, 0.1, g, 0.95);
        soft(round(each - 0.08, 0.5, 0.22, 0.1), cushion, dx, 0.95, -0.24, g, 0.95).rotation.x = -0.16;
      });
      soft(round(width, 0.95, 0.3, 0.14), base, 0, 0.88, -0.46, g, 0.95).rotation.x = -0.07;
      for (const side of [-1, 1]) {
        soft(round(0.26, 0.5, 1.12, 0.12), base, side * (width / 2 - 0.13), 0.58, 0, g, 0.95);
        soft(cylinder(0.15, 0.15, 1.12, 16), base, side * (width / 2 - 0.13), 0.86, 0, g, 0.95).rotation.x = Math.PI / 2;
        for (const dz of [-0.42, 0.42]) soft(cylinder(0.06, 0.04, 0.2), 0x5b3a24, side * (width / 2 - 0.2), 0.14, dz, g);
      }
      soft(round(0.36, 0.36, 0.14, 0.07), 0xf2b632, -(width / 2 - 0.48), 0.84, -0.06, g, 0.95).rotation.z = 0.3;
      seatable(g, seats, 1.05);
    };
    sofa(cx - 3.9, cz + 0.3, Math.PI / 2, 2.9, [-0.6, 0.6], 0x2f6f6a, 0x3b857f);
    sofa(cx + 3.9, cz + 0.3, -Math.PI / 2, 2.9, [-0.6, 0.6], 0x2f6f6a, 0x3b857f);
    sofa(cx, cz + 4, Math.PI, 1.6, [0], 0xa9433f, 0xc65a50);
    // 탁자: 찻잔, 책, 케이크
    const table = place(cx, cz + 0.3, 0, 2.2, 1.3, '#c98a55');
    soft(round(2.2, 0.12, 1.3, 0.05), 0x8a5433, 0, 0.66, 0, table, 0.3);
    soft(round(1.9, 0.06, 1.05, 0.02), 0x7a4a2c, 0, 0.28, 0, table);
    for (const dx of [-0.95, 0.95]) {
      for (const dz of [-0.5, 0.5]) soft(cylinder(0.07, 0.045, 0.6), 0x5b3a24, dx, 0.33, dz, table);
    }
    for (const [dx, dz, color] of [[0.6, 0.25, 0xffffff], [-0.65, -0.2, 0xe4695e]]) {
      soft(cylinder(0.2, 0.2, 0.03, 20), 0xffffff, dx, 0.74, dz, table, 0.2);
      soft(cylinder(0.11, 0.09, 0.18), color, dx, 0.85, dz, table, 0.25);
      soft(new THREE.TorusGeometry(0.06, 0.018, 6, 12), color, dx + 0.12, 0.85, dz, table, 0.25);
      const steam = sprite('255, 255, 255', 0.3, dx, 1.1, dz, table);
      animations.push((time) => {
        const t = (time * 0.5 + dx) % 1;
        const rise = t < 0 ? t + 1 : t;
        steam.position.y = 1 + rise * 0.55;
        steam.material.opacity = 0.7 * (1 - rise);
      });
    }
    soft(cylinder(0.3, 0.3, 0.18, 24), 0xfff0d8, 0, 0.82, 0, table, 0.6);
    soft(cylinder(0.31, 0.31, 0.05, 24), 0xc9262f, 0, 0.88, 0, table, 0.6);
    soft(sphere(0.08), 0xd9363e, 0, 0.96, 0, table, 0.2);
    // 스탠드 조명과 화분
    for (const x of [cx + 4.6]) {
      soft(cylinder(0.3, 0.34, 0.08, 16), 0x2b2f36, x, 0.11, cz - 4.4, scene, 0.3);
      soft(cylinder(0.04, 0.04, 2.3, 8), 0xf0c04a, x, 1.25, cz - 4.4, scene, 0.3);
      glow(cylinder(0.28, 0.48, 0.55, 16), 0xffe9b8, x, 2.55, cz - 4.4);
      sprite('255, 220, 140', 2.2, x, 2.45, cz - 4.4);
      solid(x, cz - 4.4, 0.35, '#f0c04a');
    }
    plant(cx + 2.4, cz - 4.8);
    plant(cx - 4.8, cz + 4.6);
  }

  // ───── 카페 ─────
  {
    const cx = ZONE;
    const cz = -ZONE;
    const bar = place(cx, cz - 4.4, 0, 5.2, 1.3, '#8a5a3b');
    soft(box(5, 1.1, 1.1), 0x2f5d4a, 0, 0.62, 0, bar);
    for (let i = 0; i < 10; i++) soft(round(0.34, 0.9, 0.06, 0.02), 0x3b7560, -2.25 + i * 0.5, 0.62, 0.57, bar);
    soft(round(5.3, 0.14, 1.35, 0.04), 0xb5773f, 0, 1.24, 0, bar, 0.3);
    // 커피 기계
    soft(round(0.95, 0.7, 0.6, 0.1), 0xd7dbe0, -1.6, 1.66, -0.1, bar, 0.15);
    soft(box(0.8, 0.12, 0.3), 0x2b2f36, -1.6, 1.48, 0.25, bar, 0.3);
    for (const dx of [-1.82, -1.38]) soft(cylinder(0.05, 0.05, 0.14), 0x2b2f36, dx, 1.68, 0.27, bar, 0.3);
    glow(sphere(0.045), 0xff4757, -1.25, 1.88, 0.21, bar);
    // 빵 진열장
    for (let i = 0; i < 4; i++) {
      soft(sphere(0.19), i % 2 ? 0xd99a4e : 0xc47f3a, -0.3 + i * 0.42, 1.43, 0.12, bar).scale.y = 0.6;
      soft(cylinder(0.14, 0.11, 0.18, 16), [0xef7fb0, 0x8a5a3b, 0xfff0d8, 0xf6b93b][i], -0.3 + i * 0.42, 1.42, -0.3, bar);
      soft(sphere(0.13), 0xffffff, -0.3 + i * 0.42, 1.54, -0.3, bar).scale.y = 0.7;
    }
    const glass = new THREE.Mesh(box(1.9, 0.6, 0.95), new THREE.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: 0.22, roughness: 0.05 }));
    glass.position.set(0.33, 1.62, -0.08);
    bar.add(glass);
    soft(cylinder(0.16, 0.2, 0.5, 16), 0xf0c04a, 1.9, 1.55, 0, bar, 0.2);
    // 차양과 간판
    for (const dx of [-2.55, 2.55]) soft(cylinder(0.07, 0.07, 3.1, 10), 0xf4f4f0, dx, 1.62, 0.4, bar, 0.3);
    for (let i = 0; i < 12; i++) {
      const color = i % 2 ? 0xfff3e6 : 0x2f7d5c;
      const x = -2.52 + i * 0.458;
      soft(box(0.46, 0.09, 1.5), color, x, 3.22, -0.05, bar).rotation.x = 0.22;
      soft(cylinder(0.23, 0.23, 0.08, 14), color, x, 3, 0.68, bar).rotation.x = Math.PI / 2;
    }
    sign('몽글 카페', 2.6, 0.62, '#4a2f1d', '#ffe9b8', 0, 3.78, 0.1, bar);
    const menu = place(cx + 4.4, cz - 3.6, Math.PI / 8);
    soft(box(1.1, 1.5, 0.1), 0x8a5a3b, 0, 0.95, 0, menu);
    sign('핫초코 ☕', 0.92, 0.4, '#24332b', '#ffffff', 0, 1.42, 0.06, menu);
    sign('딸기케이크', 0.92, 0.4, '#24332b', '#ffc2d1', 0, 0.96, 0.06, menu);
    sign('마카롱', 0.92, 0.4, '#24332b', '#ffe9b8', 0, 0.5, 0.06, menu);
    solid(cx + 4.4, cz - 3.6, 0.5, '#8a5a3b');
    // 둥근 탁자와 의자
    const chair = (x, z, turn) => {
      const g = place(x, z, turn, 0.75, 0.75, '#b5773f');
      soft(cylinder(0.4, 0.4, 0.1, 24), 0xc65a50, 0, 0.56, 0, g, 0.9);
      soft(cylinder(0.42, 0.42, 0.06, 24), 0x6e4428, 0, 0.5, 0, g, 0.3);
      soft(new THREE.TorusGeometry(0.36, 0.045, 10, 24, Math.PI), 0x6e4428, 0, 0.95, -0.34, g, 0.3);
      for (const dx of [-0.36, -0.12, 0.12, 0.36]) soft(cylinder(0.022, 0.022, 0.45, 8), 0x6e4428, dx, 0.78, -0.34, g, 0.3);
      for (const dx of [-0.26, 0.26]) {
        for (const dz of [-0.26, 0.26]) soft(cylinder(0.04, 0.03, 0.5, 8), 0x6e4428, dx, 0.27, dz, g, 0.3);
      }
      seatable(g, [0], -0.9);
    };
    for (const [x, z, umbrella] of [[cx - 2.4, cz + 0.2, 0xe4695e], [cx + 2.6, cz + 2.8, 0]]) {
      soft(cylinder(0.78, 0.78, 0.07, 32), 0xfff8ee, x, 0.93, z, scene, 0.3);
      soft(cylinder(0.8, 0.74, 0.2, 32), 0xc65a50, x, 0.82, z, scene, 0.9);
      soft(cylinder(0.07, 0.07, 0.8, 10), 0x2b2f36, x, 0.45, z, scene, 0.3);
      soft(cylinder(0.4, 0.46, 0.08, 20), 0x2b2f36, x, 0.11, z, scene, 0.3);
      for (const [dx, dz, color] of [[-0.35, 0.1, 0xffffff], [0.35, -0.1, 0x4a90d9]]) {
        soft(cylinder(0.1, 0.08, 0.18), color, x + dx, 1.06, z + dz, scene, 0.25);
      }
      soft(cylinder(0.2, 0.2, 0.03, 20), 0xffffff, x, 0.99, z + 0.35, scene, 0.2);
      soft(box(0.22, 0.16, 0.2), 0xfff0d8, x, 1.08, z + 0.35);
      soft(sphere(0.06), 0xd9363e, x, 1.2, z + 0.35, scene, 0.2);
      if (umbrella) {
        soft(cylinder(0.05, 0.05, 2.4, 10), 0xf4f4f0, x, 2.1, z, scene, 0.3);
        soft(new THREE.ConeGeometry(1.05, 0.5, 12), umbrella, x, 3.5, z);
        soft(sphere(0.09), 0xfff3e6, x, 3.8, z);
        for (let i = 0; i < 12; i++) {
          const angle = (i / 12) * TAU;
          soft(sphere(0.1), 0xfff3e6, x + Math.sin(angle) * 0.98, 3.25, z + Math.cos(angle) * 0.98);
        }
      }
      solid(x, z, 0.78, '#ffffff');
      chair(x - 1.4, z, Math.PI / 2);
      chair(x + 1.4, z, -Math.PI / 2);
    }
    plant(cx - 4.6, cz - 4.6);
    plant(cx + 4.8, cz - 5);
  }

  // ───── 게임 코너 ─────
  {
    const cx = ZONE;
    const cz = ZONE;
    // 옆모습이 오락기 모양인 몸통
    const profile = new THREE.Shape(
      [[-0.5, 0], [0.45, 0], [0.45, 1], [0.72, 1.15], [0.3, 1.36], [0.2, 2.15], [0.45, 2.3], [0.45, 2.66], [-0.5, 2.66]]
        .map(([d, y]) => new THREE.Vector2(d, y)),
    );
    const slab = (depth) => new THREE.ExtrudeGeometry(profile, { depth, bevelEnabled: false })
      .rotateY(-Math.PI / 2).translate(depth / 2, 0, 0);
    const body = slab(1);
    const sidePanel = slab(0.09);
    const arcade = (x, z, turn, color, trim, title, kind) => {
      const g = place(x, z, turn, 1.25, 1.2, '#7d5fff');
      soft(body, 0x1e1e2f, 0, 0.07, 0, g, 0.5);
      for (const side of [-0.54, 0.54]) soft(sidePanel, color, side, 0.07, 0, g, 0.3);
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 72;
      const ctx = canvas.getContext('2d');
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.66), new THREE.MeshBasicMaterial({ map }));
      screen.position.set(0, 1.83, 0.285);
      screen.rotation.x = -0.126;
      g.add(screen);
      let drawn = -1;
      // 직접 만든 작은 게임 화면: 별 잡기, 장애물 넘기, 벽돌 깨기
      animations.push((time) => {
        const frame = Math.floor(time * 6);
        if (frame === drawn) return;
        drawn = frame;
        const dot = (px, py, w, h, fill) => {
          ctx.fillStyle = fill;
          ctx.fillRect(px, py, w, h);
        };
        dot(0, 0, 96, 72, '#0d1030');
        if (kind === 0) {
          for (let i = 0; i < 14; i++) dot((i * 29) % 96, (i * 17 + frame * 4) % 72, 2, 2, '#ffffff');
          dot(20 + ((frame * 5) % 56), 56, 14, 8, '#4fd1c5');
          dot(46, (frame * 7) % 56, 8, 8, '#ffd54f');
        } else if (kind === 1) {
          dot(0, 58, 96, 14, '#2f8f52');
          dot(18, 58 - 12 - [0, 8, 14, 16, 14, 8][frame % 6], 10, 12, '#ff6fb5');
          dot(96 - ((frame * 9) % 110), 46, 8, 12, '#ffd54f');
        } else {
          for (let i = 0; i < 18; i++) {
            if ((i * 7 + Math.floor(frame / 12)) % 11) dot(4 + (i % 6) * 15, 6 + Math.floor(i / 6) * 8, 13, 6, ['#ff6f61', '#ffd54f', '#4fd1c5'][Math.floor(i / 6)]);
          }
          dot(8 + ((frame * 6) % 80), 28 + Math.abs(((frame * 5) % 64) - 32), 5, 5, '#ffffff');
          dot(2 + ((frame * 6) % 72), 64, 24, 4, '#8f7bff');
        }
        map.needsUpdate = true;
      });
      sign(title, 0.86, 0.3, trim, '#ffffff', 0, 2.55, 0.46, g);
      const deck = new THREE.Group();
      deck.position.set(0, 1.33, 0.52);
      deck.rotation.x = 0.46;
      g.add(deck);
      soft(box(0.96, 0.05, 0.42), color, 0, 0, 0, deck, 0.3);
      soft(cylinder(0.03, 0.03, 0.18, 8), 0xd7dbe0, -0.25, 0.1, 0, deck, 0.2);
      soft(sphere(0.075), 0xff4757, -0.25, 0.2, 0, deck, 0.2);
      [0xffd32a, 0x4fd1c5, 0xffffff].forEach((c, i) => glow(cylinder(0.055, 0.055, 0.04, 12), c, 0.05 + i * 0.15, 0.045, (i % 2) * 0.07, deck));
      soft(box(0.36, 0.4, 0.03), 0x3d3d52, 0, 0.55, 0.53, g, 0.3);
      glow(box(0.1, 0.03, 0.02), 0xffd32a, 0, 0.62, 0.55, g);
    };
    arcade(cx - 2.2, cz - 4.6, 0, 0xe4574c, '#c9262f', '별 사냥', 0);
    arcade(cx - 0.2, cz - 4.6, 0, 0x2e9e8f, '#1f7d70', '몽글 점프', 1);
    arcade(cx + 1.8, cz - 4.6, 0, 0x8f5bd9, '#6b3fb0', '벽돌 톡톡', 2);
    arcade(cx - 4.6, cz - 1.4, Math.PI / 2, 0x4a69bd, '#2f4f9e', '우주 산책', 0);
    arcade(cx - 4.6, cz + 0.8, Math.PI / 2, 0xef5da8, '#c73d86', '사탕 팡팡', 2);
    // 오락기 앞 동그란 의자
    const stool = (x, z, turn, color) => {
      const g = place(x, z, turn, 0.6, 0.6, '#ff4f9a');
      soft(cylinder(0.34, 0.34, 0.14, 24), color, 0, 0.55, 0, g, 0.6);
      soft(cylinder(0.06, 0.06, 0.45, 10), 0xd7dbe0, 0, 0.27, 0, g, 0.2);
      soft(cylinder(0.28, 0.32, 0.06, 24), 0xd7dbe0, 0, 0.1, 0, g, 0.2);
      seatable(g, [0], -0.9);
    };
    [0xe4574c, 0x2e9e8f, 0x8f5bd9].forEach((color, i) => stool(cx - 2.2 + i * 2, cz - 3.1, Math.PI, color));
    stool(cx - 3.1, cz - 1.4, -Math.PI / 2, 0x4a69bd);
    stool(cx - 3.1, cz + 0.8, -Math.PI / 2, 0xef5da8);
    // 네온 간판
    for (const dx of [-3.4, 2.9]) soft(cylinder(0.07, 0.07, 3.8, 10), 0x2b2f36, cx + dx, 1.95, cz - 5.3, scene, 0.3);
    const neon = sign('★ GAME ZONE ★', 6.3, 0.85, '#1f1438', '#ff8cc6', cx - 0.25, 3.7, cz - 5.25);
    animations.push((time) => neon.material.color.setScalar(0.8 + 0.2 * Math.sin(time * 4)));
    // 인형 뽑기
    const claw = place(cx + 4.3, cz - 3.8, 0, 1.7, 1.5, '#ff4f9a');
    soft(round(1.7, 1, 1.5, 0.08), 0xff6fb5, 0, 0.57, 0, claw, 0.3);
    soft(round(1.8, 0.35, 1.6, 0.08), 0xff6fb5, 0, 2.75, 0, claw, 0.3);
    for (const dx of [-0.8, 0.8]) {
      for (const dz of [-0.7, 0.7]) soft(box(0.08, 1.55, 0.08), 0xffffff, dx, 1.82, dz, claw, 0.2);
    }
    for (let i = 0; i < 16; i++) {
      const x = -0.55 + (i % 4) * 0.36 + (i % 3) * 0.04;
      const z = -0.42 + Math.floor(i / 4) * 0.27;
      const color = [0xffd54f, 0x8fd3ff, 0xc9a0ff, 0xffffff, 0xff9a8a][i % 5];
      soft(sphere(0.19), color, x, 1.24 + (i % 2) * 0.1, z, claw, 0.95);
      for (const ear of [-0.12, 0.12]) soft(sphere(0.07), color, x + ear, 1.42 + (i % 2) * 0.1, z, claw, 0.95);
    }
    const hand = new THREE.Group();
    claw.add(hand);
    soft(cylinder(0.025, 0.025, 0.5, 8), 0xd7dbe0, 0, 2.35, 0, hand, 0.2);
    for (const a of [0, 1, 2]) {
      const finger = soft(box(0.04, 0.3, 0.04), 0xd7dbe0, Math.sin(a * 2.1) * 0.12, 1.99, Math.cos(a * 2.1) * 0.12, hand, 0.2);
      finger.rotation.set(-Math.cos(a * 2.1) * 0.5, 0, Math.sin(a * 2.1) * 0.5);
    }
    animations.push((time) => hand.position.set(Math.sin(time * 0.8) * 0.45, Math.min(0, Math.sin(time * 0.53)) * 0.25, Math.sin(time * 0.61) * 0.35));
    sign('인형 뽑기', 1.4, 0.3, '#ffffff', '#c73d86', 0, 2.75, 0.82, claw);
    glow(box(0.5, 0.12, 0.05), 0xffd32a, 0, 0.75, 0.77, claw);
    // 에어 하키
    const hockey = place(cx + 2.4, cz + 1.4, 0, 1.7, 2.8, '#4fd1c5');
    soft(round(1.7, 0.35, 2.8, 0.12), 0x2f4f9e, 0, 0.82, 0, hockey, 0.3);
    glow(box(1.45, 0.02, 2.55), 0xdff6ff, 0, 1, 0, hockey);
    glow(box(1.45, 0.025, 0.04), 0xff4f9a, 0, 1.005, 0, hockey);
    for (const dx of [-0.6, 0.6]) {
      for (const dz of [-1.1, 1.1]) soft(cylinder(0.09, 0.06, 0.65, 10), 0x1e1e2f, dx, 0.37, dz, hockey, 0.3);
    }
    const puck = glow(cylinder(0.12, 0.12, 0.05, 16), 0x1e1e2f, 0, 1.04, 0, hockey);
    const mallets = [-1.05, 1.05].map((dz, i) => {
      const m = new THREE.Group();
      m.position.z = dz;
      hockey.add(m);
      soft(cylinder(0.17, 0.17, 0.1, 16), i ? 0xff4757 : 0xffd32a, 0, 1.07, 0, m, 0.3);
      soft(cylinder(0.07, 0.08, 0.14, 12), i ? 0xff4757 : 0xffd32a, 0, 1.17, 0, m, 0.3);
      return m;
    });
    animations.push((time) => {
      puck.position.set(Math.sin(time * 2.9) * 0.55, 1.04, Math.sin(time * 1.9) * 0.95);
      mallets.forEach((m, i) => { m.position.x = Math.sin(time * 2.9 - 0.3 + i * 0.6) * 0.45; });
    });
    // 발판 게임
    const pads = [];
    for (let i = 0; i < 9; i++) {
      pads.push(glow(box(0.7, 0.05, 0.7), 0xffffff, cx - 2.8 + (i % 3) * 0.76, 0.11, cz + 2.6 + Math.floor(i / 3) * 0.76));
    }
    const tints = [0xff4f9a, 0x4fd1c5, 0xffd54f, 0x8f7bff];
    animations.push((time) => {
      const beat = Math.floor(time * 2);
      pads.forEach((pad, i) => {
        pad.material.color.setHex(tints[(i + beat) % 4]);
        if ((i * 5 + beat) % 9 > 2) pad.material.color.multiplyScalar(0.4);
      });
    });
  }

  // ───── 간식 가게 ─────
  {
    const cx = -ZONE;
    const cz = ZONE;
    const stall = place(cx - 4.2, cz - 0.6, Math.PI / 2, 4.6, 1.5, '#e4574c');
    soft(box(4.4, 1.1, 1.2), 0xc98a55, 0, 0.62, 0, stall);
    for (let i = 0; i < 11; i++) soft(round(0.3, 0.9, 0.06, 0.02), i % 2 ? 0xfff3e6 : 0xe4574c, -2 + i * 0.4, 0.62, 0.62, stall);
    soft(round(4.7, 0.14, 1.45, 0.04), 0x8a5a3b, 0, 1.24, 0, stall, 0.3);
    for (const dx of [-2.2, 2.2]) soft(cylinder(0.07, 0.07, 3, 10), 0xffffff, dx, 1.6, -0.35, stall, 0.3);
    for (let i = 0; i < 11; i++) {
      const color = i % 2 ? 0xffffff : 0xe4574c;
      const x = -2.2 + i * 0.44;
      soft(box(0.44, 0.1, 1.9), color, x, 3.12, 0, stall).rotation.x = 0.2;
      soft(cylinder(0.22, 0.22, 0.08, 14), color, x, 2.86, 0.93, stall).rotation.x = Math.PI / 2;
    }
    sign('달콤 간식', 2.4, 0.6, '#fff3e6', '#c9262f', 0, 3.72, 0.1, stall);
    // 막대 아이스크림, 컵케이크, 사탕 병
    [0xf6b93b, 0xef7fb0, 0x8a5a3b, 0x9fe0c0].forEach((color, i) => {
      const x = -1.8 + i * 0.42;
      soft(new THREE.ConeGeometry(0.13, 0.36, 12), 0xd99a4e, x, 1.5, 0.15, stall).rotation.x = Math.PI;
      soft(sphere(0.17), color, x, 1.78, 0.15, stall, 0.6);
    });
    [0xff6fb5, 0x8fd3ff, 0xfff0d8].forEach((color, i) => {
      soft(cylinder(0.15, 0.11, 0.2, 14), 0xd99a4e, 0.2 + i * 0.42, 1.42, 0.2, stall);
      soft(sphere(0.16), color, 0.2 + i * 0.42, 1.55, 0.2, stall).scale.y = 0.8;
      soft(sphere(0.05), 0xd9363e, 0.2 + i * 0.42, 1.7, 0.2, stall, 0.2);
    });
    for (const [x, color] of [[1.55, 0xff6f61], [1.95, 0x4fd1c5]]) {
      soft(cylinder(0.17, 0.17, 0.42, 14), color, x, 1.52, -0.1, stall, 0.1);
      soft(cylinder(0.19, 0.19, 0.08, 14), 0xf0c04a, x, 1.77, -0.1, stall, 0.2);
    }
    // 팝콘 수레
    const cart = place(cx + 0.4, cz + 4.4, 0, 1.6, 1, '#c9262f');
    soft(round(1.6, 0.75, 1, 0.06), 0xc9262f, 0, 0.85, 0, cart, 0.3);
    for (const dx of [-0.65, 0.65]) {
      for (const dz of [-0.4, 0.4]) soft(box(0.07, 1, 0.07), 0xf0c04a, dx, 1.72, dz, cart, 0.2);
    }
    for (let i = 0; i < 60; i++) {
      soft(new THREE.IcosahedronGeometry(0.1, 0), i % 4 ? 0xfff2b8 : 0xffffff, -0.55 + ((i * 0.37) % 1.1), 1.28 + (i % 5) * 0.07, -0.3 + ((i * 0.23) % 0.6), cart);
    }
    soft(round(1.75, 0.22, 1.15, 0.06), 0xc9262f, 0, 2.3, 0, cart, 0.3);
    sign('팝콘', 0.9, 0.3, '#fff3e6', '#c9262f', 0, 0.9, 0.52, cart);
    for (const dx of [-0.62, 0.62]) {
      soft(new THREE.TorusGeometry(0.28, 0.06, 8, 24), 0x2b2f36, dx, 0.36, 0.56, cart, 0.4);
      soft(box(0.5, 0.05, 0.05), 0xf0c04a, dx, 0.36, 0.56, cart, 0.2);
      soft(box(0.05, 0.5, 0.05), 0xf0c04a, dx, 0.36, 0.56, cart, 0.2);
    }
    // 솜사탕 기계
    const fluff = place(cx - 3.6, cz + 4.3, 0, 1.4, 1.4, '#ef7fb0');
    soft(cylinder(0.45, 0.35, 0.8, 20), 0x4a90d9, 0, 0.47, 0, fluff, 0.3);
    soft(cylinder(0.72, 0.5, 0.35, 28), 0xd7dbe0, 0, 1.05, 0, fluff, 0.2);
    const puff = new THREE.Group();
    puff.position.y = 1.7;
    fluff.add(puff);
    soft(cylinder(0.025, 0.025, 0.8, 8), 0xffffff, 0, -0.35, 0, puff);
    for (const [x, y, z, r] of [[0, 0.15, 0, 0.38], [0.25, 0.05, 0.1, 0.24], [-0.25, 0.1, -0.05, 0.25], [0.05, 0.42, 0, 0.24]]) {
      soft(new THREE.IcosahedronGeometry(r, 2), 0xffb3d1, x, y, z, puff, 1);
    }
    animations.push((time) => { puff.rotation.y = time * 1.4; });
    // 나무 식탁과 긴 의자
    const tx = cx + 1.4;
    const tz = cz - 0.8;
    const top = place(tx, tz, 0, 1.2, 2.6, '#8a5a3b');
    for (const dx of [-0.4, 0, 0.4]) soft(round(0.36, 0.1, 2.6, 0.03), 0xb5773f, dx, 0.9, 0, top);
    for (const dz of [-1, 1]) {
      for (const dx of [-0.4, 0.4]) soft(round(0.12, 0.85, 0.12), 0x6e4428, dx, 0.45, dz, top);
    }
    for (const [dz, color] of [[-0.6, 0xe4695e], [0.6, 0x4a90d9]]) {
      soft(cylinder(0.11, 0.09, 0.22), color, -0.25, 1.06, dz, top, 0.25);
      soft(cylinder(0.24, 0.24, 0.04, 20), 0xffffff, 0.22, 0.98, dz, top, 0.2);
      soft(sphere(0.14), 0xd99a4e, 0.22, 1.06, dz, top).scale.y = 0.6;
    }
    for (const side of [-1, 1]) {
      const g = place(tx + side * 1.3, tz, side < 0 ? Math.PI / 2 : -Math.PI / 2, 2.6, 0.6, '#8a5a3b');
      soft(round(2.6, 0.12, 0.6, 0.04), 0xb5773f, 0, 0.55, 0, g);
      for (const dx of [-1.1, 1.1]) soft(round(0.14, 0.5, 0.45), 0x6e4428, dx, 0.26, 0, g);
      seatable(g, [-0.65, 0.65], -0.85);
    }
    // 눈사람: 목도리, 단추, 나뭇가지 팔
    const sx = cx + 4.2;
    const sz = cz - 3.8;
    const man = place(sx, sz, Math.PI / 4);
    for (const [r, y] of [[0.66, 0.66], [0.48, 1.55], [0.34, 2.25]]) soft(sphere(r), 0xffffff, 0, y, 0, man, 0.95);
    soft(new THREE.ConeGeometry(0.08, 0.38, 10), 0xff8c2e, 0, 2.23, 0.46, man).rotation.x = Math.PI / 2;
    for (const dx of [-0.12, 0.12]) soft(sphere(0.045), 0x1c120c, dx, 2.35, 0.3, man, 0.2);
    for (const y of [1.4, 1.62]) soft(sphere(0.055), 0x2b2f36, 0, y, 0.47, man, 0.3);
    soft(new THREE.TorusGeometry(0.3, 0.09, 10, 24), 0xc9262f, 0, 1.98, 0, man, 0.9).rotation.x = Math.PI / 2;
    soft(round(0.18, 0.55, 0.1, 0.04), 0xc9262f, 0.18, 1.72, 0.4, man, 0.9).rotation.z = 0.15;
    soft(cylinder(0.36, 0.36, 0.05, 24), 0x2b2f36, 0, 2.53, 0, man, 0.5);
    soft(cylinder(0.23, 0.25, 0.38, 24), 0x2b2f36, 0, 2.73, 0, man, 0.5);
    soft(cylinder(0.252, 0.256, 0.09, 24), 0xc9262f, 0, 2.6, 0, man, 0.5);
    for (const side of [-1, 1]) {
      soft(cylinder(0.035, 0.045, 0.8, 8), 0x6e4428, side * 0.75, 1.75, 0, man).rotation.z = -side * 1.1;
      soft(cylinder(0.025, 0.03, 0.28, 8), 0x6e4428, side * 1.02, 2, 0, man).rotation.z = -side * 0.25;
    }
    solid(sx, sz, 0.66, '#ffffff');
    plant(cx - 4.6, cz - 4.6);
  }

  for (const [text, x, z] of [['라운지', -ZONE, -ZONE], ['카페', ZONE, -ZONE], ['게임 코너', ZONE, ZONE], ['간식 가게', -ZONE, ZONE]]) {
    label(text, x, 4.6, z);
  }

  return (time) => animations.forEach((step) => step(time));
}
