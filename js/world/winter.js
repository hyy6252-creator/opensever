// 겨울 시즌: 눈 덮인 둥근 광장. 다른 계절은 같은 모양의 파일을 만들어 plaza.js 에서 갈아끼운다
import * as THREE from 'three';
import { buildTree, canvasTexture, haloTexture } from './tree.js';

const TAU = Math.PI * 2;
const SPOT = 14; // 네 구역 중심의 거리

// 모닥불 옆에 떨어진 쪽지 (숨은 기믹의 단서)
const note = { x: -SPOT + 2.9, z: -SPOT - 2.9 }; // 의자를 누를 때 헷갈리지 않게 떨어진 곳
export const notes = [
  { ...note, text: '하나의 온기로는<br>닿지 않는다.' },
  { x: -SPOT + 3.7, z: SPOT - 1.4, board: true, text: '언 손엔 잔부터,<br>둥근 것으로 속을 데우고,<br>물고기는 맨 나중에.' },
];
// 스케이트 타는 펭귄의 자리. 얼음 하트의 단서를 중얼거린다 (secrets.js)
export const penguinSpots = [];
// 코를 잃어버린 눈사람
export const snowman = { x: SPOT - 2.8, z: SPOT - 1.2, turn: Math.PI / 4, group: null, nose: null };

// 마을 전체에 쓰는 계절 색
export const palette = {
  ground: 0xeef4f9, road: 0xc9b9a6, leaves: [0x3f7d5a, 0x5b9a74], snow: 0xffffff, pond: 0xbfe6f5, flowers: false,
};

export function paintFloor(ctx, px, unit, radius) {
  const disc = (x, z, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px(x), px(z), r * unit, 0, TAU);
    ctx.fill();
  };
  const ring = (x, z, r, width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * unit;
    ctx.beginPath();
    ctx.arc(px(x), px(z), r * unit, 0, TAU);
    ctx.stroke();
  };
  disc(0, 0, radius, '#e3edf5');
  // 눈밭의 얼룩
  for (let i = 0; i < 1400; i++) {
    const angle = i * 2.399;
    const r = radius * Math.sqrt((i + 0.5) / 1400) * 0.97;
    disc(Math.sin(angle) * r, Math.cos(angle) * r, 0.12 + (i % 5) * 0.08, i % 3 ? '#edf4fa' : '#d8e6f1');
  }
  // 눈을 쓸어 낸 돌길: 트리 둘레와 네 구역으로
  const cobble = (x, z, i) => disc(x, z, 0.3, ['#b9a794', '#c7b6a2', '#ab9a89'][i % 3]);
  for (const r of [5.6, 6.2, 6.8]) {
    const count = Math.round(r * 10);
    for (let i = 0; i < count; i++) cobble(Math.sin((i / count) * TAU + r) * r, Math.cos((i / count) * TAU + r) * r, i);
  }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    for (let i = 0; i < 12; i++) {
      for (const side of [-0.55, 0, 0.55]) {
        const d = 4.9 + i * 0.55;
        cobble(sx * (d + side * 0.7), sz * (d - side * 0.7), i + Math.round(side * 3) + 3);
      }
    }
  }
  disc(-SPOT, -SPOT, 4.3, '#c9ab8c'); // 모닥불 자리
  ring(-SPOT, -SPOT, 4.3, 0.35, '#e8ded2');
  disc(SPOT, SPOT, 4.6, '#f6fbff'); // 눈놀이터
  ring(SPOT, SPOT, 4.6, 0.25, '#b9d4ea');
  disc(-SPOT, SPOT, 4.6, '#d9c2a4'); // 장터
  ring(0, 0, radius - 0.3, 0.6, '#ffffff');
}

export function build(kit) {
  const { scene, mesh, soft, glow, place, seatable, round, box, cylinder, sphere, circles, movers, label, bench, lamp, radius, clickable } = kit;
  const animations = [buildTree(kit)];
  const sprite = (material, size, x, y, z) => {
    const s = new THREE.Sprite(material);
    s.scale.set(size, size, 1);
    s.position.set(x, y, z);
    scene.add(s);
    return s;
  };
  const halo = (rgb) => new THREE.SpriteMaterial({ map: haloTexture(rgb), transparent: true, depthWrite: false });
  const sign = (text, width, background, color, x, y, z, parent) => {
    const map = canvasTexture(Math.round(width * 128), 72, (ctx) => {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, ctx.canvas.width, 72);
      ctx.fillStyle = color;
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, ctx.canvas.width / 2, 38, ctx.canvas.width - 16);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, 72 / 128), new THREE.MeshBasicMaterial({ map }));
    m.position.set(x, y, z);
    parent.add(m);
  };
  const solid = (x, z, r, color) => circles.push({ x, z, r, color });
  const drift = (x, z, r) => { soft(sphere(r), 0xf7fbff, x, 0, z, scene, 0.95).scale.y = 0.45; };
  // 눈 쌓인 전나무
  const pine = (x, z, s) => {
    soft(cylinder(0.14 * s, 0.2 * s, 0.6 * s), 0x6e4428, x, 0.3 * s, z);
    [[1, 0.9], [0.78, 1.55], [0.54, 2.15]].forEach(([r, y]) => {
      mesh(new THREE.ConeGeometry(r * s, 0.95 * s, 10), 0x2c6e4c, x, y * s, z);
      soft(new THREE.ConeGeometry(r * s * 0.55, 0.42 * s, 10), 0xffffff, x, (y + 0.3) * s, z, scene, 0.95);
    });
    solid(x, z, 0.45 * s, '#2c6e4c');
  };

  bench(0, -8, 0);
  bench(-8, 0, Math.PI / 2);
  bench(8, 0, -Math.PI / 2);
  for (const [x, z] of [[-3.4, -12.5], [3.4, -12.5], [-12.5, 3.4], [12.5, -3.4], [3.4, 12.5], [-3.4, 12.5], [-4, -20], [4, -20], [-20, 4], [20, -4], [4, 20], [-4, 20]]) lamp(x, z);

  // 넓은 광장의 빈 곳: 길 양옆의 나무 무리와 벤치
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    for (const [a, b, s] of [[5.5, 22.5, 1.3], [8, 23, 0.9]]) {
      pine(sx * a, sz * b, s);
      pine(sx * b, sz * a, s);
    }
  }
  bench(0, -21.5, 0);
  bench(-21.5, 0, Math.PI / 2);
  bench(21.5, 0, -Math.PI / 2);

  // ───── 모닥불 쉼터 ─────
  {
    const cx = -SPOT;
    const cz = -SPOT;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * TAU;
      soft(new THREE.DodecahedronGeometry(0.26), 0x8d949c, cx + Math.sin(angle) * 0.8, 0.2, cz + Math.cos(angle) * 0.8);
    }
    for (let i = 0; i < 5; i++) {
      const log = soft(cylinder(0.1, 0.12, 1.1, 8), 0x5b3a24, cx, 0.35, cz);
      log.rotation.set(0.9, (i / 5) * TAU, 0, 'YXZ');
    }
    const flames = [[0, 0, 1.3, 0.34, 0xff7a1a], [0.22, 0.1, 0.9, 0.24, 0xff9d24], [-0.2, -0.06, 1, 0.24, 0xff6a14], [0.05, 0.24, 0.7, 0.18, 0xffe066], [-0.06, -0.2, 0.6, 0.16, 0xffe066]]
      .map(([dx, dz, h, r, color]) => ({ h, flame: glow(new THREE.ConeGeometry(r, h, 8), color, cx + dx, 0.3 + h / 2, cz + dz) }));
    flames.forEach(({ flame }) => { flame.userData.dynamic = true; });
    const warmth = sprite(halo('255, 150, 60'), 4.5, cx, 1, cz);
    const sparks = Array.from({ length: 12 }, () => sprite(halo('255, 200, 80'), 0.18, cx, 1, cz));
    solid(cx, cz, 0.9, '#ff7a1a');
    animations.push((time) => {
      flames.forEach(({ flame, h }, i) => {
        const s = 0.85 + 0.2 * Math.sin(time * 9 + i * 1.9) + 0.1 * Math.sin(time * 17 + i);
        flame.scale.y = s;
        flame.position.y = 0.3 + (h * s) / 2;
      });
      warmth.material.opacity = 0.45 + 0.12 * Math.sin(time * 7);
      sparks.forEach((spark, i) => {
        const t = (time * 0.45 + i / 12) % 1;
        spark.position.set(cx + Math.sin(i * 3.1 + time) * t * 0.6, 0.9 + t * 2.4, cz + Math.cos(i * 2.3 + time) * t * 0.6);
        spark.scale.setScalar(0.2 * (1 - t));
      });
    });
    // 통나무 의자: 불을 보고 앉는다
    for (const [dx, dz, turn] of [[0, -2.6, 0], [0, 2.6, Math.PI], [-2.6, 0, Math.PI / 2], [2.6, 0, -Math.PI / 2]]) {
      const g = place(cx + dx, cz + dz, turn, 2.2, 0.7, '#8a5a3b');
      soft(cylinder(0.32, 0.32, 2.2, 16), 0x7a4e2e, 0, 0.32, 0, g, 0.9).rotation.z = Math.PI / 2;
      for (const end of [-1.11, 1.11]) soft(cylinder(0.24, 0.24, 0.03, 16), 0xd9b48c, end, 0.32, 0, g).rotation.z = Math.PI / 2;
      soft(round(1.9, 0.08, 0.5, 0.04), 0xc9443f, 0, 0.62, 0, g, 0.95);
      seatable(g, [-0.5, 0.5], -0.95);
    }
    // 불에 굽는 마시멜로 꼬치: 통나무 의자 사이에서 불 쪽으로 기울여 꽂았다
    const tilt = Math.atan2(-1.35, 1.2);
    const roasting = [0, 1, 2, 3].map((i) => {
      const g = new THREE.Group();
      g.position.set(cx, 0, cz);
      g.rotation.y = Math.PI / 4 + (i * Math.PI) / 2;
      scene.add(g);
      soft(cylinder(0.035, 0.045, 1.85, 8), 0x8a5a3b, 0, 0.75, 1.15, g).rotation.x = tilt;
      const mallow = new THREE.Group();
      mallow.position.set(0, 1.39, 0.43);
      mallow.rotation.x = tilt;
      mallow.userData.dynamic = true;
      g.add(mallow);
      soft(cylinder(0.18, 0.18, 0.3, 16), 0xffffff, 0, 0, 0, mallow, 0.9);
      return mallow;
    });
    animations.push((time) => roasting.forEach((mallow, i) => { mallow.rotation.y = time * 0.9 + i; })); // 골고루 굽는 중
    // 마시멜로 바구니
    {
      const g = new THREE.Group();
      g.position.set(cx + 2.5, 0, cz + 2.5);
      g.rotation.y = Math.PI / 4;
      scene.add(g);
      soft(cylinder(0.12, 0.18, 0.55, 12), 0x6e4428, 0, 0.28, 0, g);
      soft(cylinder(0.6, 0.6, 0.1, 24), 0xb5773f, 0, 0.6, 0, g);
      soft(cylinder(0.45, 0.34, 0.28, 20), 0xc98a55, 0, 0.79, 0, g);
      for (let i = 0; i < 16; i++) {
        const angle = i * 2.399;
        const r = 0.34 * Math.sqrt(i / 16);
        soft(cylinder(0.11, 0.11, 0.16, 12), 0xffffff, Math.sin(angle) * r, 0.96 + (0.34 - r) * 0.5, Math.cos(angle) * r, g, 0.9)
          .rotation.set(i, 0, i * 2);
      }
      sign('마시멜로', 1.1, '#fff3e6', '#8f1f28', 0, 0.38, 0.62, g);
      solid(cx + 2.5, cz + 2.5, 0.65, '#ffffff');
    }
    // 누가 흘리고 간 쪽지: 반듯하지 않게, 귀퉁이를 접어서
    for (const { x: noteX, z: noteZ, board, text } of notes) {
      if (board) { // 장터는 눈 쌓인 나무 팻말
        const g = new THREE.Group();
        g.position.set(noteX, 0, noteZ);
        g.rotation.y = Math.PI / 4; // 화면에서 바로 읽히게
        scene.add(g);
        for (const side of [-1, 1]) soft(cylinder(0.055, 0.07, 1.15, 10), 0x6e4428, side * 0.6, 0.57, -0.03, g, 0.9);
        soft(round(1.62, 0.86, 0.1, 0.05), 0x8a5a3b, 0, 0.93, 0, g, 0.9);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshStandardMaterial({
          roughness: 0.85,
          map: canvasTexture(512, 256, (ctx) => {
            ctx.fillStyle = '#d9ab74';
            ctx.fillRect(0, 0, 512, 256);
            ctx.strokeStyle = 'rgba(122,78,46,0.35)'; // 나뭇결
            ctx.lineWidth = 3;
            for (let i = 0; i < 9; i++) {
              ctx.beginPath();
              for (let x = 0; x <= 512; x += 16) ctx.lineTo(x, 16 + i * 28 + Math.sin(x * 0.025 + i * 2) * 5);
              ctx.stroke();
            }
            ctx.fillStyle = '#2e1808';
            ctx.font = '900 48px "Gowun Batang", Batang, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            text.split('<br>').forEach((line, i) => ctx.fillText(line, 256, 62 + i * 66, 470));
          }),
        }));
        face.position.set(0, 0.93, 0.056);
        g.add(face);
        const snow = soft(round(1.7, 0.12, 0.18, 0.06), 0xffffff, 0, 1.38, 0, g, 0.95);
        snow.rotation.z = 0.012;
        drift(noteX - 0.45, noteZ + 0.45, 0.16);
        drift(noteX + 0.45, noteZ - 0.45, 0.2);
        for (const side of [-1, 0, 1]) solid(noteX + side * 0.45, noteZ - side * 0.45, 0.22, '#8a5a3b');
        clickable(g, { note: true, x: noteX + 0.75, z: noteZ + 0.75 }); // 누르면 앞으로 가서 읽는다
        continue;
      }
      const paper = new THREE.PlaneGeometry(0.4, 0.52, 4, 4);
      const spot = paper.attributes.position;
      for (let i = 0; i < spot.count; i++) {
        const x = spot.getX(i), y = spot.getY(i);
        spot.setZ(i, Math.max(0, x + y - 0.26) * 0.45 + 0.012 * Math.sin(x * 11 + y * 7));
      }
      paper.computeVertexNormals();
      const m = new THREE.Mesh(paper, new THREE.MeshStandardMaterial({
        side: THREE.DoubleSide, roughness: 0.9,
        map: canvasTexture(128, 160, (ctx) => {
          ctx.fillStyle = '#f7ecd0';
          ctx.fillRect(0, 0, 128, 160);
          ctx.strokeStyle = '#d9c499';
          ctx.lineWidth = 6;
          ctx.strokeRect(3, 3, 122, 154);
          ctx.strokeStyle = '#6b5236';
          ctx.lineWidth = 4;
          [88, 70, 96, 54].forEach((length, i) => {
            ctx.beginPath();
            for (let x = 0; x <= length; x += 6) ctx.lineTo(18 + x, 44 + i * 24 + Math.sin(x * 0.9 + i) * 2.5);
            ctx.stroke();
          });
        }),
      }));
      m.rotation.set(-Math.PI / 2, 0, 0.5);
      m.position.set(noteX, 0.11, noteZ);
      m.receiveShadow = true;
      scene.add(m);
    }
    // 장작더미와 눈 덮인 나무
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4 - row; i++) soft(cylinder(0.2, 0.2, 1, 10), row % 2 ? 0x8a5a3b : 0x6e4428, cx - 4.9 + i * 0.42 + row * 0.21, 0.22 + row * 0.35, cz - 1.8).rotation.x = Math.PI / 2;
    }
    solid(cx - 4.3, cz - 1.8, 0.9, '#8a5a3b');
    pine(cx - 3.8, cz - 3.6, 1.5);
    pine(cx - 1.6, cz - 5, 1.1);
    pine(cx - 5.1, cz + 1.2, 1);
  }

  // ───── 얼음 스케이트장 ─────
  {
    const cx = SPOT;
    const cz = -SPOT;
    const ice = new THREE.Mesh(new THREE.CircleGeometry(4.1, 48), new THREE.MeshStandardMaterial({
      map: canvasTexture(256, 256, (ctx) => {
        ctx.fillStyle = '#a9daf2';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        for (let i = 0; i < 40; i++) {
          ctx.lineWidth = 1 + (i % 3);
          ctx.beginPath();
          ctx.arc(128 + Math.sin(i * 5) * 50, 128 + Math.cos(i * 3) * 50, 20 + (i % 7) * 9, i, i + 1.4);
          ctx.stroke();
        }
      }),
      roughness: 0.12,
    }));
    ice.rotation.x = -Math.PI / 2;
    ice.position.set(cx, 0.09, cz);
    ice.receiveShadow = true;
    scene.add(ice);
    for (let i = 0; i < 40; i++) {
      const angle = (i / 40) * TAU;
      if (i % 10 >= 4 && i % 10 <= 5) continue; // 드나드는 틈
      drift(cx + Math.sin(angle) * 4.3, cz + Math.cos(angle) * 4.3, 0.4);
    }
    // 빙글빙글 타는 펭귄
    const penguins = [0, 1, 2].map((i) => {
      const g = new THREE.Group();
      g.userData.dynamic = true;
      scene.add(g);
      soft(sphere(0.36), 0x27313f, 0, 0.55, 0, g).scale.y = 1.3;
      soft(sphere(0.29), 0xffffff, 0, 0.5, 0.13, g).scale.y = 1.25;
      soft(sphere(0.27), 0x27313f, 0, 1.12, 0, g);
      for (const side of [-1, 1]) {
        soft(sphere(0.07), 0xffffff, side * 0.1, 1.17, 0.21, g);
        soft(sphere(0.035), 0x10151c, side * 0.1, 1.17, 0.28, g);
        soft(sphere(0.2), 0x27313f, side * 0.38, 0.62, 0, g).scale.set(0.3, 1.1, 0.6);
        soft(sphere(0.12), 0xff9d2e, side * 0.15, 0.14, 0.1, g).scale.set(1, 0.4, 1.6);
      }
      soft(new THREE.ConeGeometry(0.09, 0.22, 10), 0xff9d2e, 0, 1.08, 0.33, g).rotation.x = Math.PI / 2;
      soft(new THREE.TorusGeometry(0.24, 0.07, 10, 20), [0xd9363e, 0x3d8bd9, 0xf2b632][i], 0, 0.92, 0, g).rotation.x = Math.PI / 2;
      return g;
    });
    movers.push(...penguins.map((g) => g.position));
    penguinSpots.push(...penguins.map((g) => g.position));
    animations.push(() => penguins.forEach((g, i) => {
      const time = Date.now() / 1000; // 모두의 화면에서 펭귄이 같은 자리에 있도록 시계를 쓴다
      const angle = time * (0.55 + i * 0.07) + i * 2.1;
      const r = 1.3 + i * 0.85;
      g.position.set(cx + Math.sin(angle) * r, 0, cz + Math.cos(angle) * r);
      g.rotation.set(0, angle + Math.PI / 2, Math.sin(time * 5 + i) * 0.12);
    }));
    pine(cx + 4.9, cz - 3.4, 1.3);
    pine(cx + 2.6, cz - 5.4, 0.9);
    bench(cx - 3.9, cz - 4.2, 0);
  }

  // ───── 눈놀이터 ─────
  {
    const cx = SPOT;
    const cz = SPOT;
    // 얼음 벽돌을 둥글게 쌓은 이글루
    const ix = cx + 1.4;
    const iz = cz - 1.6;
    for (let level = 0; level < 6; level++) {
      const tilt = (level / 6) * (Math.PI / 2);
      const r = 2.1 * Math.cos(tilt);
      const count = Math.max(5, Math.round(r * 7));
      for (let i = 0; i < count; i++) {
        const angle = ((i + (level % 2) * 0.5) / count) * TAU;
        if (level < 3 && Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < 0.5) continue; // 입구
        const brick = soft(round((TAU * r) / count - 0.04, 0.5, 0.45, 0.08), (level + i) % 3 ? 0xf4faff : 0xd9ebf8,
          ix + Math.sin(angle) * r, 0.28 + 2.1 * Math.sin(tilt), iz + Math.cos(angle) * r, scene, 0.5);
        brick.rotation.set(-tilt, angle, 0, 'YXZ');
      }
    }
    soft(sphere(0.6), 0xf4faff, ix, 2.3, iz, scene, 0.6).scale.y = 0.4;
    soft(new THREE.CylinderGeometry(0.95, 0.95, 0.9, 16, 1, true, -Math.PI / 2, Math.PI), 0xe8f4fd, ix, 0.1, iz + 2.2).rotation.x = Math.PI / 2;
    soft(new THREE.TorusGeometry(0.95, 0.16, 10, 20, Math.PI), 0xd9ebf8, ix, 0.1, iz + 2.65);
    glow(new THREE.CircleGeometry(0.8, 20, 0, Math.PI), 0xffc86b, ix, 0.1, iz + 1.85);
    sprite(halo('255, 190, 90'), 1.8, ix, 0.6, iz + 2.2);
    solid(ix, iz, 2.3, '#cfe6f7');
    // 눈사람 가족
    const build = (x, z, s, scarf) => {
      const g = place(x, z, Math.PI / 4);
      g.scale.setScalar(s);
      for (const [r, y] of [[0.62, 0.6], [0.45, 1.45], [0.32, 2.1]]) soft(sphere(r), 0xffffff, 0, y, 0, g, 0.95);
      const nose = soft(new THREE.ConeGeometry(0.07, 0.36, 10), 0xff8c2e, 0, 2.08, 0.44, g);
      nose.rotation.x = Math.PI / 2;
      for (const dx of [-0.11, 0.11]) soft(sphere(0.045), 0x1c120c, dx, 2.2, 0.28, g, 0.2);
      for (const y of [1.3, 1.52]) soft(sphere(0.055), 0x2b2f36, 0, y, 0.44, g);
      soft(new THREE.TorusGeometry(0.28, 0.09, 10, 24), scarf, 0, 1.84, 0, g, 0.9).rotation.x = Math.PI / 2;
      soft(cylinder(0.33, 0.33, 0.05, 24), 0x2b2f36, 0, 2.36, 0, g, 0.5);
      soft(cylinder(0.21, 0.23, 0.34, 24), scarf, 0, 2.54, 0, g, 0.6);
      for (const side of [-1, 1]) soft(cylinder(0.03, 0.04, 0.75, 8), 0x6e4428, side * 0.7, 1.65, 0, g).rotation.z = -side * 1.1;
      solid(x, z, 0.62 * s, '#ffffff');
      return { g, nose };
    };
    const first = build(snowman.x, snowman.z, 1.1, 0xd9363e);
    first.g.userData.dynamic = true; // 춤을 추므로 합치지 않는다
    snowman.group = first.g;
    snowman.nose = first.nose;
    build(cx - 1.7, cz - 2.6, 0.8, 0x3d8bd9);
    build(cx - 3.4, cz + 0.2, 0.6, 0xf2b632);
    // 눈뭉치 더미
    for (const [x, z] of [[cx - 2.2, cz + 2.6], [cx + 3.6, cz + 1.4]]) {
      for (const [dx, y, dz] of [[-0.22, 0.2, 0], [0.22, 0.2, 0], [0, 0.2, 0.36], [0, 0.55, 0.12]]) soft(sphere(0.23), 0xffffff, x + dx, y, z + dz, scene, 0.95);
      solid(x, z + 0.1, 0.5, '#e8f4fd');
    }
    // 앉을 수 있는 눈썰매
    for (const [x, z, color] of [[cx - 0.6, cz + 3.4, 0xd9363e], [cx + 1.5, cz + 3.4, 0x3d8bd9]]) {
      const g = place(x, z, 0, 1.1, 1.3, color === 0xd9363e ? '#d9363e' : '#3d8bd9');
      for (let i = 0; i < 4; i++) soft(round(0.2, 0.08, 1.3, 0.03), 0xc98a55, -0.33 + i * 0.22, 0.5, 0, g);
      for (const side of [-0.46, 0.46]) {
        soft(round(0.08, 0.08, 1.5, 0.03), color, side, 0.1, 0.05, g, 0.3);
        soft(new THREE.TorusGeometry(0.18, 0.04, 8, 16, Math.PI), color, side, 0.28, 0.8, g, 0.3).rotation.set(0, -Math.PI / 2, -Math.PI / 2);
        for (const dz of [-0.4, 0.4]) soft(box(0.07, 0.36, 0.07), color, side, 0.3, dz, g, 0.3);
      }
      seatable(g, [0], 1.1);
    }
    pine(cx + 4.8, cz - 3.2, 1.4);
    pine(cx - 4.6, cz + 3.4, 1);
  }

  // ───── 겨울 장터 ─────
  {
    const cx = -SPOT;
    const cz = SPOT;
    const hut = (z, color, title, goods) => {
      const g = place(cx - 3.3, z, Math.PI / 2, 2.6, 1.7, '#8a5a3b');
      soft(box(2.5, 1.1, 1.4), 0x9a6235, 0, 0.55, 0, g);
      for (let i = 0; i < 5; i++) soft(round(0.44, 0.95, 0.06, 0.02), 0xb5773f, -1 + i * 0.5, 0.56, 0.72, g);
      soft(round(2.75, 0.12, 1.7, 0.04), 0x6e4428, 0, 1.16, 0.05, g, 0.4);
      soft(box(2.5, 1.5, 0.12), 0x8a5a3b, 0, 1.9, -0.64, g);
      for (const x of [-1.2, 1.2]) soft(box(0.14, 1.5, 0.14), 0x6e4428, x, 1.9, 0.62, g);
      // 눈 쌓인 뾰족지붕
      for (const side of [-1, 1]) {
        soft(box(1.65, 0.14, 2), color, side * 0.74, 3.02, 0, g, 0.6).rotation.z = -side * 0.5;
        soft(round(1.65, 0.16, 2.06, 0.08), 0xffffff, side * 0.72, 3.16, 0, g, 0.95).rotation.z = -side * 0.5;
      }
      soft(sphere(0.17), 0xffffff, 0, 3.55, 0, g, 0.95);
      for (let i = 0; i < 9; i++) glow(sphere(0.06), i % 2 ? 0xffe066 : 0xff6b6b, -1.2 + i * 0.3, 2.62 - Math.sin((i / 8) * Math.PI) * 0.14, 0.72, g);
      sign(title, 1.7, '#fff3e6', '#8f1f28', 0, 2.28, 0.75, g);
      goods(g);
      return g;
    };
    const stall4 = hut(cz - 3.2, 0xc9443f, '핫초코', (g) => {
      soft(cylinder(0.32, 0.28, 0.45, 20), 0xd7dbe0, -0.6, 1.45, 0.2, g, 0.2);
      for (let i = 0; i < 4; i++) {
        soft(cylinder(0.11, 0.09, 0.2), [0xd9363e, 0x3d8bd9, 0xffffff, 0x2f8f52][i], 0.05 + i * 0.3, 1.33, 0.4, g, 0.3);
        soft(sphere(0.07), 0xfff0d8, 0.05 + i * 0.3, 1.45, 0.4, g);
      }
    });
    clickable(stall4, { snack: 4, x: cx - 1.7, z: cz - 3.2 });
    const stall2 = hut(cz - 0.1, 0x2f6f8f, '붕어빵', (g) => {
      soft(round(1, 0.18, 0.6, 0.04), 0x2b2f36, -0.5, 1.32, 0.2, g, 0.3);
      for (let i = 0; i < 6; i++) {
        const x = 0.15 + (i % 3) * 0.34;
        const z = 0.15 + Math.floor(i / 3) * 0.32;
        soft(sphere(0.14), 0xd9933f, x, 1.3, z, g).scale.set(1.2, 0.5, 0.8);
        soft(new THREE.ConeGeometry(0.09, 0.12, 8), 0xc47f3a, x - 0.19, 1.3, z, g).rotation.z = -Math.PI / 2;
      }
    });
    clickable(stall2, { snack: 2, x: cx - 1.7, z: cz - 0.1 });
    const stall1 = hut(cz + 3, 0x2f7d46, '귤 · 호떡', (g) => {
      for (let i = 0; i < 14; i++) soft(sphere(0.12), 0xff9d24, -0.95 + (i % 5) * 0.21, 1.3 + Math.floor(i / 10) * 0.18, 0.15 + Math.floor((i % 10) / 5) * 0.24, g, 0.6);
      soft(cylinder(0.34, 0.34, 0.1, 20), 0x2b2f36, 0.65, 1.27, 0.25, g, 0.3);
      for (const [x, z] of [[0.52, 0.2], [0.78, 0.3]]) soft(cylinder(0.12, 0.12, 0.05, 16), 0xc47f3a, x, 1.35, z, g);
    });
    clickable(stall1, { snack: 1, x: cx - 1.7, z: cz + 3 });
    // 난로가 있는 식탁
    const tx = cx + 1;
    const tz = cz + 0.2;
    const table = place(tx, tz, 0, 1.2, 2.4, '#8a5a3b');
    for (const dx of [-0.4, 0, 0.4]) soft(round(0.36, 0.1, 2.4, 0.03), 0xb5773f, dx, 0.85, 0, table);
    for (const dz of [-0.95, 0.95]) for (const dx of [-0.4, 0.4]) soft(round(0.12, 0.8, 0.12), 0x6e4428, dx, 0.42, dz, table);
    for (const [dz, color] of [[-0.6, 0xd9363e], [0.55, 0x3d8bd9]]) {
      soft(cylinder(0.11, 0.09, 0.22), color, -0.2, 1.01, dz, table, 0.3);
      soft(sphere(0.12), 0xff9d24, 0.25, 0.98, dz * 0.6, table, 0.6);
    }
    for (const side of [-1, 1]) {
      const g = place(tx + side * 1.3, tz, side < 0 ? Math.PI / 2 : -Math.PI / 2, 2.4, 0.6, '#8a5a3b');
      soft(round(2.4, 0.12, 0.6, 0.04), 0xb5773f, 0, 0.55, 0, g);
      for (const dx of [-1, 1]) soft(round(0.14, 0.5, 0.45), 0x6e4428, dx, 0.26, 0, g);
      seatable(g, [-0.6, 0.6], -0.85);
    }
    // 뽑기 기계 4대: 헤어, 옷, 장식, 이펙트
    [['헤어', 0xe8688a], ['옷', 0x3d8bd9], ['장식', 0x2f8f52], ['이펙트', 0x8d4fd6]].forEach(([title, color], i) => {
      const x = cx - 2 + i * 1.35;
      const z = cz - 5;
      const g = place(x, z, 0);
      soft(round(1, 1, 0.8, 0.12), color, 0, 0.55, 0, g, 0.45);
      soft(round(1.12, 0.14, 0.92, 0.05), 0xfff3e6, 0, 1.1, 0, g, 0.5);
      // 캡슐이 든 둥근 유리통
      for (let k = 0; k < 14; k++) {
        const angle = k * 2.399;
        const r = 0.3 * Math.sqrt((k + 0.5) / 14);
        soft(sphere(0.13), [0xffd54f, 0xff6b6b, 0x8fd3ff, 0xffffff][k % 4], Math.sin(angle) * r, 1.3 + (k % 3) * 0.09, Math.cos(angle) * r, g, 0.35);
      }
      const dome = new THREE.Mesh(sphere(0.48), new THREE.MeshStandardMaterial({ color: 0xdff3ff, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false }));
      dome.position.y = 1.52;
      g.add(dome);
      soft(cylinder(0.18, 0.24, 0.14, 20), color, 0, 2.02, 0, g, 0.45);
      soft(sphere(0.13), 0xffffff, 0, 2.14, 0, g, 0.95);
      soft(cylinder(0.14, 0.14, 0.08, 20), 0xd7dbe0, -0.2, 0.62, 0.42, g, 0.2).rotation.x = Math.PI / 2;
      soft(box(0.24, 0.06, 0.1), 0xd7dbe0, -0.2, 0.62, 0.48, g, 0.2);
      soft(round(0.32, 0.24, 0.06, 0.03), 0x2b2f36, 0.24, 0.42, 0.4, g, 0.6);
      sign(title, 0.85, '#fff3e6', '#4a3b32', 0, 0.9, 0.42, g);
      solid(x, z, 0.6, '#e8688a');
      clickable(g, { gacha: i });
    });
    label('뽑기', cx, 3.2, cz - 5);
    pine(cx - 2.6, cz + 5, 1.1);
    pine(cx + 3.2, cz + 4.4, 1.3);
  }

  // ───── 광장을 두르는 전구 줄 (길이 들어오는 네 곳은 비운다) ─────
  {
    const r = radius - 0.5;
    const lights = [0xffd54f, 0xff6b6b, 0x8fd3ff].map((color) => ({ color: new THREE.Color(color), material: new THREE.MeshBasicMaterial({ color }) }));
    const bulb = sphere(0.1);
    const posts = 36;
    const at = (i) => [Math.sin(((i + 0.5) / posts) * TAU) * r, Math.cos(((i + 0.5) / posts) * TAU) * r];
    for (let i = 0; i < posts; i++) {
      const [x, z] = at(i);
      soft(cylinder(0.07, 0.09, 2.2, 8), 0x6e4428, x, 1.1, z);
      soft(sphere(0.14), 0xffffff, x, 2.24, z, scene, 0.95);
      solid(x, z, 0.15, '#6e4428');
      if (Math.abs(Math.sin(((i + 1) / posts) * TAU * 2)) < 0.3) continue; // 길이 있는 곳
      const [nx, nz] = at(i + 1);
      for (let k = 1; k < 9; k++) {
        const t = k / 9;
        const m = new THREE.Mesh(bulb, lights[(i + k) % 3].material);
        m.position.set(x + (nx - x) * t, 2.15 - Math.sin(t * Math.PI) * 0.5, z + (nz - z) * t);
        scene.add(m);
      }
    }
    animations.push((time) => lights.forEach((light, i) => {
      light.material.color.copy(light.color).multiplyScalar(0.65 + 0.35 * Math.sin(time * 2.5 + i * 2.1));
    }));
  }

  // ───── 내리는 눈 ─────
  {
    const count = 500;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions.set([((i * 37.71) % 60) - 30, (i * 0.617) % 14, ((i * 91.33) % 60) - 30], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const flakes = new THREE.Points(geometry, new THREE.PointsMaterial({
      map: haloTexture('255, 255, 255'), size: 7, sizeAttenuation: false, transparent: true, depthWrite: false,
    }));
    flakes.frustumCulled = false;
    scene.add(flakes);
    animations.push((time) => {
      for (let i = 0; i < count; i++) {
        positions[i * 3 + 1] = 14 - ((time * (0.7 + (i % 5) * 0.12) + i * 0.617) % 14);
        positions[i * 3] = ((i * 37.71) % 60) - 30 + Math.sin(time * 0.8 + i) * 0.6;
      }
      geometry.attributes.position.needsUpdate = true;
    });
  }

  for (const [text, x, z] of [['모닥불 쉼터', -SPOT, -SPOT], ['얼음 스케이트장', SPOT, -SPOT], ['눈놀이터', SPOT, SPOT], ['겨울 장터', -SPOT, SPOT]]) {
    label(text, x, 4.6, z);
  }

  return (time) => animations.forEach((step) => step(time));
}
