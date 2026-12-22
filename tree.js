// 광장 가운데의 크리스마스트리와 그 둘레 장식
import * as THREE from 'three';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// 가운데가 밝고 밖으로 옅어지는 빛무리
export const haloTexture = (color) => canvasTexture(64, 64, (ctx) => {
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, `rgba(${color}, 0.95)`);
  gradient.addColorStop(0.35, `rgba(${color}, 0.45)`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
});

// 네 갈래 반짝임
const sparkleTexture = () => canvasTexture(64, 64, (ctx) => {
  ctx.fillStyle = '#fffbe0';
  ctx.beginPath();
  ctx.moveTo(32, 0);
  for (const [x, y] of [[64, 32], [32, 64], [0, 32], [32, 0]]) ctx.quadraticCurveTo(32, 32, x, y);
  ctx.fill();
});

export function buildTree({ scene, mesh, soft, glow, place, round, box, cylinder, sphere, circles }) {
  const halo = (material, size, x, y, z) => {
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(size, size, 1);
    sprite.position.set(x, y, z);
    scene.add(sprite);
    return sprite;
  };

  // 나무: 원뿔 위에 잎 다발을 촘촘히 꽂아 들쭉날쭉한 전나무로 만든다
  soft(cylinder(0.45, 0.65, 1.1, 14), 0x6e4428, 0, 0.55, 0);
  const tiers = [[2.9, 1.7, 1.7], [2.52, 1.6, 2.6], [2.12, 1.55, 3.5], [1.7, 1.5, 4.4], [1.26, 1.4, 5.3], [0.82, 1.3, 6.15]];
  const needles = [[], [], []]; // 짙은 잎, 밝은 잎, 눈 덮인 끝
  const tuft = new THREE.Object3D();
  tiers.forEach(([r, h, y], tier) => {
    mesh(new THREE.ConeGeometry(r * 0.93, h, 18), tier % 2 ? 0x2a7d49 : 0x1f6b3d, 0, y, 0);
    for (const [at, size] of [[0, 1], [0.3, 0.85], [0.6, 0.7]]) {
      const radius = r * (1 - at);
      const count = Math.round(radius * 17);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * TAU + tier + at * 7;
        const out = new THREE.Vector3(Math.sin(angle), -0.45, Math.cos(angle)).normalize();
        tuft.position.set(Math.sin(angle) * radius * 0.93, y - h / 2 + h * at + 0.08, Math.cos(angle) * radius * 0.93);
        tuft.quaternion.setFromUnitVectors(UP, out);
        tuft.scale.setScalar(size * (0.85 + ((i * 7) % 5) * 0.08));
        tuft.updateMatrix();
        const kind = at === 0 && (i + tier) % 5 === 0 ? 2 : (i + tier) % 2;
        needles[kind].push(tuft.matrix.clone());
      }
    }
  });
  const needle = new THREE.ConeGeometry(0.15, 0.52, 5);
  [0x2b8a50, 0x379d5c, 0xe8f4ee].forEach((color, kind) => {
    const leaves = new THREE.InstancedMesh(needle, new THREE.MeshStandardMaterial({ color, flatShading: true }), needles[kind].length);
    needles[kind].forEach((matrix, i) => leaves.setMatrixAt(i, matrix));
    leaves.castShadow = true;
    leaves.receiveShadow = true;
    scene.add(leaves);
  });

  // 방울 장식과 금색 줄, 번갈아 깜빡이는 전구
  const lamps = [[0xffd84d, '255, 216, 77'], [0xff6b6b, '255, 107, 107'], [0x7fd4ff, '127, 212, 255']].map(([color, rgb]) => ({
    color: new THREE.Color(color),
    bulb: new THREE.MeshBasicMaterial({ color }),
    halo: new THREE.SpriteMaterial({ map: haloTexture(rgb), transparent: true, depthWrite: false }),
  }));
  const bulb = sphere(0.075);
  tiers.forEach(([r, h, y], tier) => {
    const count = 13 - tier * 2;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + tier;
      const radius = r * 0.9 + 0.1;
      const color = [0xd9363e, 0xf2b632, 0x3d8bd9, 0xe8e8ef][(i + tier) % 4];
      const bx = Math.sin(angle) * radius;
      const bz = Math.cos(angle) * radius;
      soft(sphere(0.16), color, bx, y - h * 0.26, bz, scene, 0.15);
      soft(cylinder(0.05, 0.05, 0.08, 8), 0xe8b84a, bx, y - h * 0.26 + 0.18, bz, scene, 0.3);
    }
    const lights = Math.round(r * 6);
    for (let i = 0; i < lights; i++) {
      const angle = (i / lights) * TAU + tier * 1.7;
      const radius = r * 0.7 + 0.18;
      const lamp = lamps[(i + tier) % 3];
      const lx = Math.sin(angle) * radius;
      const lz = Math.cos(angle) * radius;
      const ly = y - h * 0.08 + Math.sin(i * 2.1) * 0.12;
      const m = new THREE.Mesh(bulb, lamp.bulb);
      m.position.set(lx, ly, lz);
      scene.add(m);
      halo(lamp.halo, 0.55, lx, ly, lz);
    }
    if (tier % 2 === 0) {
      soft(new THREE.TorusGeometry(r * 0.78, 0.055, 6, 48), 0xf0c04a, 0, y - h * 0.17, 0, scene, 0.25).rotation.x = Math.PI / 2 + 0.09;
    }
  });

  // 꼭대기의 다섯 갈래 별
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * TAU + Math.PI / 2;
    const radius = i % 2 ? 0.32 : 0.75;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  const starGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 2,
  });
  starGeometry.center();
  const star = new THREE.Mesh(starGeometry, [
    new THREE.MeshBasicMaterial({ color: 0xffe34d }),
    new THREE.MeshBasicMaterial({ color: 0xf0a81e }),
  ]);
  star.position.set(0, 7.35, 0);
  star.userData.dynamic = true;
  star.rotation.y = Math.PI / 4; // 카메라를 바라본다
  scene.add(star);
  const starHalo = halo(new THREE.SpriteMaterial({
    map: haloTexture('255, 232, 120'), transparent: true, depthWrite: false,
  }), 3, 0, 7.35, 0);

  const sparkle = sparkleTexture();
  const sparkles = [[0, 8.4, 0], [-0.9, 7.6, 0.6], [1, 7.2, -0.7], [1.9, 4.6, 0.8], [0.4, 3.4, 2.3], [2.6, 2.4, 0.2], [-0.8, 5.4, 1.3], [-2.2, 2.6, 1.6]]
    .map(([x, y, z]) => halo(new THREE.SpriteMaterial({ map: sparkle, transparent: true, depthWrite: false }), 0.6, x, y, z));

  // 선물 상자
  const gifts = [0xe4574c, 0x6c5ce7, 0x2e9e8f, 0xf6b93b, 0x4a90d9, 0xef7fb0];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * TAU + 0.2;
    const size = 0.5 + (i % 3) * 0.17;
    const gift = place(Math.sin(angle) * 2.85, Math.cos(angle) * 2.85, angle);
    const ribbon = i % 2 ? 0xfff3c4 : 0xd9363e;
    soft(round(size, size, size), gifts[i % gifts.length], 0, size / 2 + 0.07, 0, gift, 0.5);
    soft(box(size + 0.03, size + 0.03, 0.1), ribbon, 0, size / 2 + 0.07, 0, gift, 0.3);
    soft(box(0.1, size + 0.035, size + 0.035), ribbon, 0, size / 2 + 0.07, 0, gift, 0.3);
    for (const side of [-1, 1]) {
      soft(new THREE.TorusGeometry(0.11, 0.035, 8, 14), ribbon, side * 0.1, size + 0.14, 0, gift, 0.3).rotation.y = side * 0.5;
    }
  }

  // 막대사탕 지팡이 울타리: 빨강·하양 빗줄무늬
  const stripes = canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#e02f3a';
    ctx.lineWidth = 15;
    for (let x = -64; x <= 128; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 64, 64);
      ctx.stroke();
    }
  });
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
  stripes.repeat.set(4, 1);
  const hook = new THREE.CatmullRomCurve3(
    [[0, 0], [0, 0.45], [0, 0.85], [0.06, 1.08], [0.22, 1.16], [0.38, 1.08], [0.43, 0.9]]
      .map(([x, y]) => new THREE.Vector3(x, y, 0)),
  );
  const cane = new THREE.TubeGeometry(hook, 40, 0.085, 10);
  const candy = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.25 });
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * TAU;
    const m = new THREE.Mesh(cane, candy);
    m.position.set(Math.sin(angle) * 3.75, 0.07, Math.cos(angle) * 3.75);
    m.rotation.y = angle; // 고리가 울타리를 따라 휜다
    m.castShadow = true;
    scene.add(m);
  }

  // 동글동글한 막대사탕
  for (const [x, z, color] of [[2.9, 2.9, 0xef5da8], [-1.7, -3.95, 0x4fd1c5], [-3.95, -1.7, 0xf6b93b]]) {
    soft(cylinder(0.05, 0.05, 1.3, 8), 0xffffff, x, 0.7, z);
    const lolly = place(x, z, Math.PI / 4);
    soft(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 28), color, 0, 1.55, 0, lolly, 0.2).rotation.x = Math.PI / 2;
    for (const radius of [0.12, 0.27]) {
      soft(new THREE.TorusGeometry(radius, 0.035, 8, 28), 0xffffff, 0, 1.55, 0.08, lolly, 0.2);
    }
    circles.push({ x, z, r: 0.25, color: '#ef5da8' });
  }

  // 진저브레드 인형
  for (const [x, z] of [[1.75, 4.05], [4.05, 1.75]]) {
    const man = place(x, z, Math.PI / 4);
    soft(sphere(0.24), 0xb8753a, 0, 0.98, 0, man);
    soft(round(0.36, 0.44, 0.18, 0.09), 0xb8753a, 0, 0.6, 0, man);
    for (const side of [-1, 1]) {
      soft(round(0.34, 0.14, 0.15, 0.07), 0xb8753a, side * 0.28, 0.68, 0, man).rotation.z = side * 0.35;
      soft(round(0.15, 0.36, 0.16, 0.07), 0xb8753a, side * 0.13, 0.27, 0, man).rotation.z = side * 0.2;
      soft(sphere(0.035), 0x3a2415, side * 0.08, 1.03, 0.22, man);
    }
    soft(new THREE.TorusGeometry(0.09, 0.018, 6, 16, Math.PI), 0xffffff, 0, 0.95, 0.23, man).rotation.z = Math.PI;
    for (const y of [0.52, 0.68]) soft(sphere(0.045), 0xe02f3a, 0, y, 0.11, man);
    circles.push({ x, z, r: 0.3, color: '#b8753a' });
  }

  // 루돌프: 빨간 코가 빛난다
  const nose = new THREE.SpriteMaterial({ map: haloTexture('255, 60, 50'), transparent: true, depthWrite: false });
  const reindeer = (x, z, turn) => {
    const g = place(x, z, turn);
    const fur = 0x9a6235;
    const dark = 0x5b3a22;
    const limb = (radius, length, color, px, py, pz) => soft(new THREE.CapsuleGeometry(radius, length, 5, 12), color, px, py, pz, g);
    limb(0.34, 0.6, fur, 0, 0.92, -0.05).rotation.x = Math.PI / 2;
    soft(sphere(0.24), 0xf1dfc6, 0, 0.88, 0.34, g);
    for (const sx of [-0.21, 0.21]) {
      for (const sz of [-0.4, 0.34]) {
        limb(0.08, 0.5, fur, sx, 0.45, sz);
        soft(cylinder(0.09, 0.1, 0.14, 10), dark, sx, 0.14, sz, g, 0.4);
      }
    }
    limb(0.16, 0.4, fur, 0, 1.3, 0.45).rotation.x = 0.55;
    soft(sphere(0.29), fur, 0, 1.65, 0.62, g);
    limb(0.15, 0.14, 0xd9b48c, 0, 1.56, 0.86).rotation.x = Math.PI / 2;
    soft(sphere(0.11), 0xe8242c, 0, 1.61, 1.08, g, 0.15);
    for (const side of [-1, 1]) {
      soft(sphere(0.05), 0x1c120c, side * 0.15, 1.74, 0.86, g, 0.1);
      soft(sphere(0.017), 0xffffff, side * 0.14, 1.76, 0.905, g);
      limb(0.07, 0.16, fur, side * 0.31, 1.82, 0.52).rotation.z = -side * 1.1;
      limb(0.04, 0.48, dark, side * 0.2, 2.12, 0.52).rotation.z = -side * 0.4;
      limb(0.03, 0.22, dark, side * 0.37, 2.2, 0.52).rotation.z = -side * 1.25;
      limb(0.03, 0.2, dark, side * 0.18, 2.3, 0.52).rotation.z = side * 0.55;
    }
    soft(sphere(0.12), 0xf1dfc6, 0, 1.08, -0.68, g);
    soft(new THREE.TorusGeometry(0.19, 0.045, 8, 24), 0xc9262f, 0, 1.33, 0.47, g).rotation.x = Math.PI / 2 + 0.55;
    soft(sphere(0.09), 0xf0c04a, 0, 1.14, 0.66, g, 0.2);
    g.updateMatrixWorld();
    const tip = g.localToWorld(new THREE.Vector3(0, 1.61, 1.14));
    halo(nose, 0.6, tip.x, tip.y, tip.z);
    circles.push({ x, z, r: 0.6, color: '#9a6235' });
    return g;
  };
  reindeer(-1.9, 4.75, Math.PI / 2 - 0.3);
  reindeer(4.75, -1.9, 0.2);

  // 선물을 실은 썰매
  const sled = place(-3.9, 4.75, Math.PI / 2);
  soft(round(0.95, 0.14, 1.4), 0x8f1f28, 0, 0.42, 0, sled, 0.35);
  for (const side of [-0.47, 0.47]) {
    soft(round(0.1, 0.45, 1.4), 0xc9262f, side, 0.68, 0, sled, 0.35);
    soft(round(0.07, 0.07, 1.6, 0.03), 0xf0c04a, side, 0.11, 0.05, sled, 0.25);
    soft(new THREE.TorusGeometry(0.19, 0.035, 8, 16, Math.PI), 0xf0c04a, side, 0.3, 0.85, sled, 0.25).rotation.set(0, -Math.PI / 2, -Math.PI / 2);
    for (const dz of [-0.45, 0.45]) soft(cylinder(0.035, 0.035, 0.28, 8), 0xf0c04a, side, 0.25, dz, sled, 0.25);
  }
  soft(round(1.04, 0.75, 0.12), 0xc9262f, 0, 0.82, -0.68, sled, 0.35);
  soft(sphere(0.38), 0xa4713f, -0.05, 0.82, -0.3, sled, 0.95);
  for (const [dx, dz, size, color] of [[0.18, 0.22, 0.4, 0x2e9e8f], [-0.22, 0.44, 0.3, 0x6c5ce7]]) {
    soft(round(size, size, size), color, dx, 0.49 + size / 2, dz, sled, 0.5);
    soft(box(size + 0.02, size + 0.02, 0.07), 0xfff3c4, dx, 0.49 + size / 2, dz, sled, 0.3);
  }
  circles.push({ x: -3.9, z: 4.75, r: 0.75, color: '#c9262f' });

  circles.push({ x: 0, z: 0, r: 3.9, color: '#237a45' });

  // 반짝임: 전구는 색마다 번갈아 밝아지고 별은 맥박처럼 빛난다
  return (time) => {
    lamps.forEach((lamp, i) => {
      const power = 0.5 + 0.5 * Math.sin(time * 3.2 + (i * TAU) / 3);
      lamp.bulb.color.copy(lamp.color).multiplyScalar(0.45 + 0.55 * power);
      lamp.halo.opacity = power * power;
    });
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
    star.scale.setScalar(1 + pulse * 0.12);
    starHalo.scale.setScalar(2.5 + pulse * 1.3);
    sparkles.forEach((sprite, i) => {
      const flash = Math.max(0, Math.sin(time * 2.1 + i * 2.4)) ** 4;
      sprite.scale.setScalar(0.15 + flash * 0.6);
      sprite.material.opacity = flash;
    });
    nose.opacity = 0.6 + 0.4 * pulse;
  };
}
