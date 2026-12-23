// 뽑기 아이템의 모양. 기본 아바타 위에 색을 바꾸고 장식을 덧붙인다 (창의 미리보기용, 나중에 착용에도 쓴다)
import * as THREE from 'three';
import { OPTIONS } from '../avatar/avatar.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const materials = new Map();
const mat = (color, more = {}) => {
  const key = `${color}/${JSON.stringify(more)}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide, ...more }));
  return materials.get(key);
};
const glow = (color) => mat(color, { emissive: color, emissiveIntensity: 0.8 });
const mist = (color, opacity) => mat(color, { transparent: true, opacity, depthWrite: false });
const ball = (r) => new THREE.SphereGeometry(r, 16, 12);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ring = (r, tube, arc = TAU) => new THREE.TorusGeometry(r, tube, 8, 40, arc);
const tube = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 24, r, 10);
const shape = (points) => {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(s, 24);
};
const starShape = (r, inner = 0.45, tips = 5) => shape(Array.from({ length: tips * 2 }, (_, i) => {
  const a = (i / (tips * 2)) * TAU;
  const d = i % 2 ? r * inner : r;
  return [Math.sin(a) * d, Math.cos(a) * d];
}));
const heartShape = (r) => shape(Array.from({ length: 30 }, (_, i) => {
  const t = (i / 30) * TAU;
  return [(r / 16) * 16 * Math.sin(t) ** 3, (r / 16) * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
}));
// 더해지는 빛. 어두운 바탕에서 환하게 번진다
const lights = new Map();
const light = (color, opacity = 0.8) => {
  const key = `${color}/${opacity}`;
  if (!lights.has(key)) lights.set(key, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  return lights.get(key);
};
const crystal = () => mat(0xbfeaff, { roughness: 0.08, metalness: 0.3, emissive: 0x2f8fc4, emissiveIntensity: 0.7, transparent: true, opacity: 0.92, flatShading: true });
const textures = new Map();
const drawn = (key, size, paint) => {
  if (!textures.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    paint(canvas.getContext('2d'), size / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    textures.set(key, texture);
  }
  return textures.get(key);
};
const blob = () => drawn('blob', 128, (ctx, c) => {
  const fade = ctx.createRadialGradient(c, c, 0, c, c, c);
  fade.addColorStop(0, 'rgba(255,255,255,0.9)');
  fade.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, c * 2, c * 2);
});
const twinkle = () => drawn('twinkle', 64, (ctx, c) => {
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const r = i % 2 ? c * 0.16 : c;
    ctx.lineTo(c + Math.sin(a) * r, c + Math.cos(a) * r);
  }
  ctx.fill();
});
// 발밑의 마법진
const sigil = () => drawn('sigil', 256, (ctx, c) => {
  ctx.strokeStyle = '#fff';
  const circle = (r, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(c, c, r, 0, TAU); ctx.stroke(); };
  circle(c - 4, 5);
  circle(c - 18, 2);
  circle(c * 0.45, 3);
  for (let k = 0; k < 2; k++) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i / 3) * TAU + (k * Math.PI) / 3;
      ctx.lineTo(c + Math.sin(a) * (c - 20), c + Math.cos(a) * (c - 20));
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    ctx.beginPath();
    ctx.arc(c + Math.sin(a) * (c - 11), c + Math.cos(a) * (c - 11), i % 4 ? 2 : 4.5, 0, TAU);
    ctx.fill();
  }
});

const flake = (r) => {
  const arms = [0, 1, 2].map((i) => box(r * 2, r * 0.22, r * 0.22).rotateZ((i / 3) * Math.PI));
  return arms;
};

// 덧붙이는 도구. 붙인 것은 clear() 로 한 번에 떼어 낸다
function toolbox(character, look, surface) {
  const added = [];
  const swapped = [];
  const ticks = [];
  const put = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, typeof material === 'number' ? mat(material) : material);
    m.position.set(x, y, z);
    parent.add(m);
    added.push(m);
    return m;
  };
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    added.push(g);
    return g;
  };
  const snowflake = (parent, r, material, x, y, z) => {
    const g = group(parent, x, y, z);
    for (const arm of flake(r)) put(g, arm, material);
    return g;
  };
  // 같은 모양이 잔뜩 움직일 때는 한 번에 그린다. place(time, i, one) 이 i 번째의 자리를 정한다
  const swarm = (parent, geometry, material, count, place) => {
    const all = new THREE.InstancedMesh(geometry, material, count);
    all.frustumCulled = false;
    parent.add(all);
    added.push(all);
    const one = new THREE.Object3D();
    ticks.push((time) => {
      for (let i = 0; i < count; i++) {
        place(time, i, one);
        one.updateMatrix();
        all.setMatrixAt(i, one.matrix);
      }
      all.instanceMatrix.needsUpdate = true;
    });
  };
  const paint = (kind, color) => {
    for (const m of character.parts[kind] ?? []) m.material = typeof color === 'number' ? mat(color) : color;
  };
  const locks = [];
  const lock = (geometry, x, y, z) => {
    const m = put(character.head, geometry, OPTIONS.hairColor.values[look.hairColor], x, y, z);
    locks.push(m);
    return m;
  };
  // 머리카락을 위아래로 물들인다. stops 는 아래에서 위로
  const dye = (stops, more = {}) => {
    const material = mat(0xffffff, { vertexColors: true, roughness: 0.55, ...more });
    const colors = stops.map((c) => new THREE.Color(c));
    const { base, top } = character.hair[look.hair];
    const mix = new THREE.Color();
    const pieces = [...base.children, ...top.children];
    let low = Infinity;
    let high = -Infinity;
    for (const { geometry } of pieces) {
      geometry.computeBoundingBox();
      low = Math.min(low, geometry.boundingBox.min.y);
      high = Math.max(high, geometry.boundingBox.max.y);
    }
    for (const piece of pieces) {
      const geometry = piece.geometry.clone();
      const spot = geometry.attributes.position;
      const shade = geometry.attributes.color;
      for (let i = 0; i < spot.count; i++) {
        const t = THREE.MathUtils.clamp((spot.getY(i) - low) / (high - low), 0, 0.999) * (colors.length - 1);
        mix.copy(colors[Math.floor(t)]).lerp(colors[Math.floor(t) + 1] ?? colors.at(-1), t % 1);
        const light = shade.getX(i);
        shade.setXYZ(i, mix.r * light, mix.g * light, mix.b * light);
      }
      swapped.push([piece, piece.geometry, piece.material]);
      piece.geometry = geometry;
      piece.material = material;
    }
    // 덧붙인 머리 뭉치도 같은 높이의 색으로 물들인다
    for (const m of locks) {
      const t = THREE.MathUtils.clamp((m.position.y - 1.84 - low) / (high - low), 0, 0.999) * (colors.length - 1);
      const color = colors[Math.floor(t)].clone().lerp(colors[Math.floor(t) + 1] ?? colors.at(-1), t % 1);
      m.material = mat(color.getHex(), { roughness: 0.55 });
    }
  };
  const sprite = (parent, map, color, size, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(size, size, 1);
    parent.add(s);
    added.push(s);
    return s;
  };
  // 번지는 빛
  const halo = (parent, color, size, x, y, z, opacity = 0.6) => {
    const s = sprite(parent, blob(), color, size, opacity);
    s.position.set(x, y, z);
    ticks.push((time) => { s.material.opacity = opacity * (0.85 + 0.15 * Math.sin(time * 2.6 + size * 7)); });
    return s;
  };
  // 반짝임 여러 개. place(time, i, k) 가 위치를 정하고, k 는 0~1 로 되풀이되는 진행도.
  // 점 묶음 하나라 몇 개든 그리기 한 번이다. 밝기를 줄이면 빛이 사라진 것처럼 보인다
  const sparkles = (parent, count, hues, size, place, still = false) => {
    const geometry = new THREE.BufferGeometry();
    const spot = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const shade = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    geometry.setAttribute('position', spot);
    geometry.setAttribute('color', shade);
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({ map: twinkle(), size: size * 1.2, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    points.frustumCulled = false;
    parent.add(points);
    added.push(points);
    const colors = hues.map((c) => new THREE.Color(c));
    ticks.push((time) => {
      for (let i = 0; i < count; i++) {
        const k = (i / count + time * 0.22) % 1;
        spot.setXYZ(i, ...place(time, i, k));
        const shine = still ? Math.abs(Math.sin(time * 1.8 + i * 1.7)) : Math.sin(k * Math.PI);
        const color = colors[i % colors.length];
        shade.setXYZ(i, color.r * shine, color.g * shine, color.b * shine);
      }
      spot.needsUpdate = shade.needsUpdate = true;
    });
  };
  const circle = (color, radius) => {
    const m = put(character.figure, new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({ map: sigil(), color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }), 0, 0.09, 0);
    m.rotation.x = -Math.PI / 2;
    ticks.push((time) => {
      m.rotation.z = time * 0.08;
      m.material.opacity = 0.75;
    });
  };
  // 머리카락 색이 위아래로 흘러간다
  const flow = (stops, speed) => {
    const colors = stops.map((c) => new THREE.Color(c));
    dye(stops, { emissive: 0x1a1230 });
    const { base: low, top: high } = character.hair[look.hair];
    const count = low.children.length + high.children.length;
    const mix = new THREE.Color();
    let last = -1;
    ticks.push((time) => {
      if (Math.abs(time - last) < 0.09) return; // 색은 초당 10번만 바꾼다
      last = time;
      for (const [piece, original] of swapped.slice(-count)) {
        const spot = piece.geometry.attributes.position;
        const shade = piece.geometry.attributes.color;
        const base = original.attributes.color;
        for (let i = 0; i < spot.count; i++) {
          const t = (((spot.getY(i) * 0.9 + time * speed) % 1) + 1) % 1 * colors.length;
          const from = Math.floor(t) % colors.length;
          mix.copy(colors[from]).lerp(colors[(from + 1) % colors.length], t % 1);
          const bright = base.getX(i) * 1.05;
          shade.setXYZ(i, mix.r * bright, mix.g * bright, mix.b * bright);
        }
        shade.needsUpdate = true;
      }
    });
  };
  const pack = () => {
    const meshes = added.filter((m) => m.isMesh && !m.isInstancedMesh && !m.material.map && !m.children.length);
    const pose = (m) => [...m.position, ...m.quaternion, ...m.scale].join();
    const run = (time) => ticks.forEach((fn) => fn(time));
    run(0.37);
    const first = meshes.map(pose);
    run(2.91);
    const bins = new Map();
    meshes.forEach((m, i) => {
      if (pose(m) !== first[i] || m.scale.x * m.scale.y * m.scale.z < 0) return;
      const key = `${m.parent.uuid}/${m.material.uuid}`;
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(m);
    });
    for (const list of bins.values()) {
      if (list.length < 2) continue;
      const pieces = list.map((m) => {
        m.updateMatrix();
        const piece = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        return piece.applyMatrix4(m.matrix);
      });
      const merged = mergeGeometries(pieces);
      pieces.forEach((piece) => piece.dispose());
      if (!merged) continue;
      const one = put(list[0].parent, merged, list[0].material);
      for (const m of list) {
        m.removeFromParent();
        m.geometry.dispose();
        added.splice(added.indexOf(m), 1);
      }
      one.matrixAutoUpdate = false;
    }
  };
  const clear = () => {
    for (const m of added) {
      m.removeFromParent();
      if (m.isMesh) m.geometry.dispose();
      if (m.isInstancedMesh) m.dispose();
      if (m.isPoints) { m.geometry.dispose(); m.material.dispose(); }
      else if (m.isSprite) m.material.dispose();
      if (m.material?.map && m.isMesh) m.material.dispose();
    }
    for (const [piece, geometry, material] of swapped) {
      piece.geometry.dispose();
      piece.geometry = geometry;
      piece.material = material;
    }
    added.length = swapped.length = ticks.length = locks.length = 0;
  };
  const front = (y) => surface(look, y) + 0.015;
  return {
    bare: look.hat === 3, // 모자를 안 썼는지
    head: character.head, body: character.body, arms: character.arms, legs: character.legs, figure: character.figure,
    put, lock, group, snowflake, swarm, paint, dye, flow, halo, sparkles, circle, front, clear, pack, tick: (fn) => ticks.push(fn), run: (time) => ticks.forEach((fn) => fn(time)),
  };
}

// 몸 둘레를 감싸는 천. 앞은 gap 만큼 열어 둔다
const drape = (top, bottom, height, gap = 0) => new THREE.CylinderGeometry(top, bottom, height, 40, 1, true, gap / 2, TAU - gap);
const antlers = (d) => {
  for (const s of [-1, 1]) {
    d.put(d.head, tube([[s * 0.2, 2.18, 0], [s * 0.3, 2.38, 0], [s * 0.36, 2.56, 0.02]], 0.035), 0x8a5a3b);
    d.put(d.head, tube([[s * 0.28, 2.34, 0], [s * 0.45, 2.4, 0.02], [s * 0.52, 2.5, 0.02]], 0.028), 0x8a5a3b);
  }
};

const HAIR = { turn: 0.7, height: 1.88, distance: 2.9 };
const BODY = { turn: 0.35, height: 1.2, distance: 4.7 };
const HEAD = { turn: 0.4, height: 2, distance: 3.1 };
const BACK = { turn: 2.5, height: 1.25, distance: 4.4 };
const AROUND = { turn: 0.45, height: 1.15, distance: 5.6 };
const noHat = { hat: 3 };

// 이름: { view: 찍는 각도, set: 기본 아바타에서 바꿀 값, add: 덧붙이는 장식 }
export const COSMETICS = {
  // ───── 헤어 ─────
  '반묶음': { view: { ...HAIR, turn: 2.4 }, set: { ...noHat, hair: 1 }, add: (d) => {
    d.lock(ball(0.17), 0, 2.15, -0.36).scale.y = 0.85;
    for (const s of [-1, 1]) d.put(d.head, new THREE.ConeGeometry(0.075, 0.17, 12), 0xef5777, s * 0.1, 2.08, -0.5).rotation.z = s * Math.PI / 2;
    d.put(d.head, ball(0.05), 0xef5777, 0, 2.08, -0.52);
  } },
  '투톤 염색': { view: HAIR, set: {}, add: (d) => d.dye([0xff8fb8, 0xff8fb8, 0x3b2b25, 0x3b2b25]) },
  '곱슬머리': { view: HAIR, set: { ...noHat, hair: 7 }, add: (d) => {
    for (let i = 0; i < 46; i++) {
      const a = i * 2.399;
      const h = 1 - (i / 46) * 0.95;
      const r = Math.sqrt(1 - h * h) * 0.46;
      const z = Math.cos(a) * r;
      if (z > 0.22 && h < 0.62) continue;
      d.lock(ball(0.095), Math.sin(a) * r, 1.86 + h * 0.44, z - 0.02);
    }
  } },
  '땋은 왕관머리': { view: HAIR, set: { ...noHat, hair: 1 }, add: (d) => {
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * TAU;
      d.lock(ball(0.072), Math.sin(a) * 0.37, 2.17 + (i % 2) * 0.03 - Math.cos(a) * 0.04, Math.cos(a) * 0.37).scale.y = 0.8;
    }
    for (const a of [0.6, 1, 1.4]) d.put(d.head, ball(0.045), 0xffffff, Math.sin(a) * 0.42, 2.2, Math.cos(a) * 0.42);
  } },
  '파스텔빛 머리': { view: HAIR, set: {}, add: (d) => d.dye([0x9ff0d8, 0xffb8dc, 0xc9b6ff, 0xffd9ec]) },

  // ───── 옷 ─────
  '눈꽃 니트': { view: BODY, set: { top: 1, outer: 0, shirt: 5, neck: 0 }, add: (d) => {
    d.paint('shirt', 0x3567b8);
    d.snowflake(d.body, 0.1, mat(0xffffff), 0, 1.2, d.front(1.2));
    for (const s of [-1, 1]) d.snowflake(d.body, 0.045, mat(0xffffff), s * 0.12, 1.31, d.front(1.31) - 0.03);
    for (let i = -3; i <= 3; i++) d.put(d.body, ball(0.018), 0xffffff, i * 0.055, 1.02, d.front(1.02) - Math.abs(i) * 0.012);
  } },
  '체크 코트': { view: BODY, set: { outer: 3, outerColor: 1, neck: 0 }, add: (d) => {
    d.paint('shirt', 0xa8323a);
    for (const y of [0.9, 1.08, 1.26]) d.put(d.body, ring(d.front(y) + 0.012, 0.011), 0xf3e2b8, 0, y, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      d.put(d.body, box(0.02, 0.5, 0.012), 0x1f4d3a, Math.sin(a) * 0.262, 1.1, Math.cos(a) * 0.21).rotation.y = a;
    }
  } },
  '털부츠': { view: { turn: 0.7, height: 0.35, distance: 2.6 }, set: { shoes: 2, shoeColor: 2 }, add: (d) => {
    for (const leg of d.legs) {
      const fur = d.put(leg, ring(0.098, 0.05), 0xfff6e6, 0, -0.45, 0);
      fur.rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) d.put(leg, ball(0.045), 0xfff6e6, s * 0.035, -0.52, 0.14);
    }
  } },
  '산타 옷': { view: BODY, set: { outer: 3, outerColor: 1, pants: 4, shoes: 2, shoeColor: 0, hat: 3, neck: 0 }, add: (d) => {
    d.paint('shirt', 0xd12f36);
    const fur = 0xfffaf0;
    d.put(d.body, ring(0.25, 0.045), fur, 0, 0.78, 0).rotation.x = Math.PI / 2;
    d.put(d.body, ring(0.13, 0.04), fur, 0, 1.4, 0).rotation.x = Math.PI / 2;
    d.put(d.body, box(0.055, 0.56, 0.03), fur, 0, 1.08, d.front(1.1));
    d.put(d.body, ring(d.front(0.98), 0.026), 0x231f20, 0, 0.98, 0).rotation.x = Math.PI / 2;
    d.put(d.body, box(0.1, 0.075, 0.03), 0xf2c14e, 0, 0.98, d.front(0.98) + 0.02);
    for (const arm of d.arms) d.put(arm, ring(0.078, 0.032), fur, 0, -0.45, 0).rotation.x = Math.PI / 2;
    d.put(d.head, ring(0.39, 0.065), fur, 0, 2.11, -0.01).rotation.x = Math.PI / 2 - 0.12;
    d.put(d.head, new THREE.ConeGeometry(0.37, 0.42, 28), 0xd12f36, 0, 2.32, -0.02).rotation.x = -0.16;
    d.put(d.head, tube([[0, 2.48, -0.06], [0.14, 2.56, -0.1], [0.33, 2.46, -0.1]], 0.06), 0xd12f36);
    d.put(d.head, ball(0.095), fur, 0.36, 2.42, -0.1);
  } },
  '루돌프 잠옷': { view: BODY, set: { top: 1, outer: 0, bottom: 0, shoes: 4, hat: 3, neck: 0 }, add: (d) => {
    d.paint('shirt', 0x9a6a44);
    d.paint('pants', 0x9a6a44);
    d.put(d.body, ball(0.14), 0xf3ddba, 0, 1.08, d.front(1.08) - 0.09).scale.set(1, 1.35, 0.7);
    d.put(d.head, new THREE.SphereGeometry(0.475, 32, 20, 0, TAU, 0, Math.PI * 0.4), 0x9a6a44, 0, 1.85, -0.03).rotation.x = -0.35;
    antlers(d);
    for (const s of [-1, 1]) d.put(d.head, ball(0.09), 0x9a6a44, s * 0.42, 2.18, -0.04).scale.set(1.3, 0.6, 0.5);
    d.put(d.body, ball(0.07), 0xfff6e6, 0, 0.82, -0.24);
  } },
  '케이프': { view: { ...BODY, turn: 0.8 }, set: { outer: 0, top: 3, shirt: 6, neck: 0 }, add: (d) => {
    d.put(d.body, drape(0.15, 0.46, 0.55, 1.5), 0xb8323f, 0, 1.13, -0.01);
    d.put(d.body, ring(0.15, 0.04), 0xfff6e6, 0, 1.41, 0).rotation.x = Math.PI / 2;
    d.put(d.body, ring(0.455, 0.022), 0xfff6e6, 0, 0.86, -0.01).rotation.x = Math.PI / 2;
    d.put(d.body, ball(0.045), glow(0xf2c14e), 0, 1.36, 0.17);
  } },

  // ───── 장식 ─────
  '귀마개': { view: HEAD, set: noHat, add: (d) => {
    d.put(d.head, ring(0.47, 0.025, Math.PI), 0x8a5a3b, 0, 1.88, -0.02);
    for (const s of [-1, 1]) d.put(d.head, ball(0.15), 0xff9fb8, s * 0.46, 1.83, -0.01).scale.x = 0.65;
  } },
  '털모자': { view: HEAD, set: noHat, add: (d) => {
    d.put(d.head, new THREE.SphereGeometry(0.47, 32, 16, 0, TAU, 0, Math.PI * 0.38), 0x2f8f52, 0, 1.87, -0.02).rotation.x = -0.12;
    d.put(d.head, ring(0.43, 0.065), 0xfff6e6, 0, 2.08, -0.03).rotation.x = Math.PI / 2 - 0.12;
    d.put(d.head, ball(0.13), 0xfff6e6, 0, 2.38, -0.08);
    for (const s of [-1, 1]) {
      d.put(d.head, ball(0.14), 0x2f8f52, s * 0.42, 1.93, -0.03).scale.set(0.45, 1.4, 0.9);
      d.put(d.head, ball(0.065), 0xfff6e6, s * 0.44, 1.64, -0.02);
    }
  } },
  '벙어리장갑': { view: { turn: 0.3, height: 0.95, distance: 2.9 }, set: { item: 0 }, add: (d) => {
    for (const [i, arm] of d.arms.entries()) {
      d.put(arm, ball(0.13), 0xd9363e, 0, -0.56, 0).scale.set(0.9, 1.1, 0.9);
      d.put(arm, ball(0.055), 0xd9363e, i ? -0.1 : 0.1, -0.52, 0.04);
      d.put(arm, ring(0.085, 0.035), 0xfff6e6, 0, -0.45, 0).rotation.x = Math.PI / 2;
    }
  } },
  '루돌프 머리띠': { view: HEAD, set: noHat, add: (d) => {
    d.put(d.head, ring(0.455, 0.025, Math.PI * 0.8), 0xb8323f, 0, 1.86, 0.02).rotation.z = Math.PI * 0.1;
    antlers(d);
    d.put(d.head, ball(0.065), glow(0xff3b3b), 0, 1.78, 0.4);
  } },
  '눈꽃 목도리': { view: { turn: 0.3, height: 1.3, distance: 2.6 }, set: { neck: 0 }, add: (d) => {
    const wool = 0x6fb7ea;
    const loop = d.put(d.body, ring(0.15, 0.065), wool, 0, 1.4, 0);
    loop.rotation.x = Math.PI / 2;
    d.put(d.body, box(0.12, 0.34, 0.045), wool, 0.09, 1.2, d.front(1.2) + 0.02).rotation.z = 0.08;
    d.snowflake(d.body, 0.042, mat(0xffffff), 0.095, 1.14, d.front(1.2) + 0.052);
    for (let i = 0; i < 4; i++) d.put(d.body, box(0.016, 0.06, 0.03), 0xffffff, 0.04 + i * 0.033, 1.0, d.front(1.2) + 0.02);
  } },
  '선물 가방': { view: BACK, set: { item: 0 }, add: (d) => {
    const bag = d.group(d.body, 0, 1.1, -0.34);
    d.put(bag, box(0.4, 0.42, 0.22), 0xd9363e);
    d.put(bag, box(0.08, 0.43, 0.232), 0xffd54f);
    d.put(bag, box(0.41, 0.08, 0.232), 0xffd54f);
    for (const s of [-1, 1]) {
      d.put(bag, ring(0.07, 0.025), 0xffd54f, s * 0.07, 0.27, 0).rotation.z = s * 0.4;
      d.put(d.body, box(0.045, 0.34, 0.02), 0x2f8f52, s * 0.14, 1.22, d.front(1.22));
    }
  } },

  // ───── 이펙트 ─────
  '입김': { view: { turn: 1, height: 1.75, distance: 3 }, set: {}, add: (d) => {
    const puffs = Array.from({ length: 6 }, () => d.put(d.head, ball(0.08), mist(0xffffff, 0.55)));
    d.tick((t) => puffs.forEach((m, i) => {
      const k = (t * 0.45 + i / 6) % 1;
      m.position.set(Math.sin(i * 2) * k * 0.14, 1.68 + k * 0.12 + Math.cos(i * 3) * 0.04, 0.42 + k * 0.6);
      m.scale.setScalar(0.4 + k * 1.3 - Math.max(0, k - 0.7) * 3);
    }));
  } },
  '눈 발자국': { view: { turn: 1.1, height: 0.5, distance: 4.6 }, set: {}, add: (d) => {
    for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1;
      const print = d.put(d.figure, ball(0.09), mat(0x7fa6cf), s * 0.13, 0.085, -0.25 - i * 0.27);
      print.scale.set(0.8 - i * 0.08, 0.06, 1.3 - i * 0.12);
    }
  } },
  '따라다니는 눈송이': { view: AROUND, set: {}, add: (d) => {
    const flakes = Array.from({ length: 6 }, (_, i) => d.snowflake(d.figure, 0.09, glow(i % 2 ? 0x9fdcff : 0xffffff), 0, 0, 0));
    d.tick((t) => flakes.forEach((g, i) => {
      const a = t * 0.8 + (i / 6) * TAU;
      g.position.set(Math.sin(a) * 0.72, 0.6 + ((i * 0.43) % 1.5) + Math.sin(t * 1.7 + i) * 0.08, Math.cos(a) * 0.72);
      g.rotation.z = t + i;
    }));
  } },
  '하트': { view: AROUND, set: {}, add: (d) => {
    const hearts = Array.from({ length: 7 }, (_, i) => d.put(d.figure, heartShape(0.09), glow(i % 2 ? 0xff6f9c : 0xff9fc0)));
    d.tick((t) => hearts.forEach((m, i) => {
      const k = (t * 0.3 + i / 7) % 1;
      m.position.set(Math.sin(i * 2.6) * 0.62, 0.9 + k * 1.6, Math.cos(i * 1.9) * 0.35 + 0.1);
      m.scale.setScalar(Math.sin(k * Math.PI) * 1.2);
    }));
  } },
};

// ───── 에픽·전설: 빛이 번지고 계속 움직인다 ─────
Object.assign(COSMETICS, {
  '오로라빛 머리': { view: { turn: 0.5, height: 1.82, distance: 3.6 }, set: {}, add: (d) => {
    d.flow([0x8a5cff, 0x2fd8ff, 0x3dffa0, 0xeafff6, 0xff8fe0], 0.06);
    d.halo(d.head, 0x46ffc0, 2.1, 0, 1.85, -0.4, 0.5);
  } },
  '은하수빛 머리': { view: { turn: 0.55, height: 1.82, distance: 3.6 }, set: {}, add: (d) => {
    d.flow([0xff7ad9, 0x6a4bff, 0x2433a8, 0x151a55, 0x3b2a86], 0.08);
    d.sparkles(d.head, 26, [0xffffff, 0xffe7a0, 0xbcd0ff], 0.1, (t, i) => {
      const a = 1.1 + ((i * 2.399) % (TAU - 2.2));
      return [Math.sin(a) * 0.5, 1.3 + ((i * 0.381) % 0.95), Math.cos(a) * 0.5];
    }, true);
    if (d.bare) d.put(d.head, ring(0.1, 0.035, Math.PI * 1.25), glow(0xffe28a), 0.34, 2.24, 0.24).rotation.set(0, 0.6, 1.9);
    d.halo(d.head, 0x7b5cff, 2, 0, 1.8, -0.4, 0.55);
  } },
  '눈꽃빛 머리': { view: { turn: 0.5, height: 1.95, distance: 3.4 }, set: {}, add: (d) => {
    d.flow([0xbcd8ff, 0xf4fbff, 0xdcd4ff, 0xffffff], 0.1);
    if (!d.bare) return;
    for (let i = -4; i <= 4; i++) {
      const h = 0.24 - Math.abs(i) * 0.035;
      const spike = d.put(d.head, new THREE.OctahedronGeometry(0.05), crystal(), Math.sin(i * 0.17) * 0.4, 2.2 + h / 2 - Math.abs(i) * 0.012, Math.cos(i * 0.17) * 0.36);
      spike.scale.set(0.7, h * 14, 0.7);
      d.put(d.head, ball(0.025), glow(0xffffff), Math.sin(i * 0.17) * 0.41, 2.19 - Math.abs(i) * 0.012, Math.cos(i * 0.17) * 0.38);
    }
    d.halo(d.head, 0x9fdcff, 0.8, 0, 2.42, 0.3, 0.8);
  } },
  '눈의 여왕 드레스': { view: { turn: 0.35, height: 1.25, distance: 5.6 }, set: { top: 4, outer: 0, bottom: 3, shoes: 3, shoeColor: 1, neck: 0 }, add: (d) => {
    const ice = mat(0x9fdcff, { roughness: 0.2, metalness: 0.2, emissive: 0x1d4a66 });
    d.paint('shirt', ice);
    d.paint('pants', ice);
    d.put(d.body, drape(0.19, 0.5, 0.75), mist(0xbfeaff, 0.55), 0, 0.62, 0);
    d.put(d.body, drape(0.2, 0.7, 0.98, 2.1), mist(0xf2fcff, 0.42), 0, 0.73, -0.02);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      const point = d.put(d.body, new THREE.ConeGeometry(0.06, 0.2 + (i % 2) * 0.09, 4), crystal(), Math.sin(a) * 0.52, 0.22, Math.cos(a) * 0.52);
      point.rotation.x = Math.PI;
    }
    // 목 뒤로 펼쳐지는 얼음 깃
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.27;
      const blade = d.put(d.body, new THREE.OctahedronGeometry(0.06), crystal(), Math.sin(a) * 0.34, 1.42 + Math.cos(a) * 0.3, -0.24);
      blade.scale.set(0.6, 3.4 - Math.abs(i) * 0.3, 0.3);
      blade.rotation.z = -a;
    }
    // 왕관
    for (let i = -2; i <= 2; i++) {
      const spike = d.put(d.head, new THREE.OctahedronGeometry(0.055), crystal(), i * 0.11, 2.36 - Math.abs(i) * 0.035, 0.16);
      spike.scale.set(0.7, 3.2 - Math.abs(i) * 0.7, 0.7);
    }
    d.put(d.head, ball(0.04), glow(0x5fd0ff), 0, 2.26, 0.34);
    d.put(d.body, ring(0.15, 0.028), glow(0xffffff), 0, 1.41, 0).rotation.x = Math.PI / 2;
    d.put(d.body, ring(0.19, 0.024), glow(0xdff4ff), 0, 0.96, 0).rotation.x = Math.PI / 2;
    d.put(d.body, new THREE.OctahedronGeometry(0.065), glow(0x5fd0ff), 0, 1.2, d.front(1.2) + 0.02).scale.z = 0.5;
    d.circle(0x8fe0ff, 1.15);
    d.halo(d.body, 0x7fd4ff, 2.4, 0, 1, -0.4, 0.45);
  } },
  '얼음 기사 옷': { view: { turn: 0.4, height: 1.3, distance: 5.6 }, set: { top: 0, outer: 0, bottom: 0, pants: 7, shoes: 2, shoeColor: 4, hat: 3, neck: 0 }, add: (d) => {
    const steel = mat(0xd6e6f6, { roughness: 0.18, metalness: 0.55, emissive: 0x14283a });
    const navy = mat(0x1f3f78, { roughness: 0.6 });
    d.paint('shirt', steel);
    for (const [i, arm] of d.arms.entries()) {
      const s = i ? 1 : -1;
      d.put(arm, new THREE.SphereGeometry(0.16, 20, 12, 0, TAU, 0, Math.PI / 2), steel, 0, -0.03, 0);
      d.put(arm, ring(0.155, 0.022), glow(0x5fd0ff), 0, -0.03, 0).rotation.x = Math.PI / 2;
      for (const [x, h] of [[0, 0.3], [0.08, 0.2]]) d.put(arm, new THREE.ConeGeometry(0.045, h, 5), crystal(), s * x, 0.1 + h / 2, 0).rotation.z = -s * (0.2 + x * 4);
      d.put(arm, ring(0.085, 0.032), steel, 0, -0.42, 0).rotation.x = Math.PI / 2;
    }
    // 날개 달린 머리띠
    d.put(d.head, ring(0.4, 0.028), steel, 0, 2.08, -0.01).rotation.x = Math.PI / 2 - 0.1;
    d.put(d.head, new THREE.OctahedronGeometry(0.075), glow(0x5fd0ff), 0, 2.14, 0.4).scale.z = 0.5;
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const plume = d.put(d.head, shape([[0, 0], [0.12, 0.09], [0.34 - k * 0.07, 0.22 - k * 0.05], [0.1, -0.02]]), mat(0xeaf6ff, { emissive: 0x3a6f96 }), s * 0.4, 2.08 - k * 0.06, -0.02);
        plume.scale.x = s;
        plume.rotation.y = s * 0.5;
      }
    }
    d.put(d.body, new THREE.OctahedronGeometry(0.085), glow(0x5fd0ff), 0, 1.22, d.front(1.22) + 0.02).scale.z = 0.5;
    d.put(d.body, ring(d.front(0.97), 0.032), navy, 0, 0.97, 0).rotation.x = Math.PI / 2;
    const cape = d.put(d.body, drape(0.18, 0.55, 1.15, 3.1), navy, 0, 0.82, -0.05);
    d.put(d.body, ring(0.55, 0.02, TAU - 3.1), glow(0x8fe0ff), 0, 0.25, -0.05).rotation.set(Math.PI / 2, 0, Math.PI / 2 + 1.55);
    // 곁에 떠 있는 얼음 검
    const sword = d.group(d.figure, -0.72, 1.05, 0.1);
    const blade = d.put(sword, new THREE.OctahedronGeometry(0.1), crystal(), 0, 0.28, 0);
    blade.scale.set(0.8, 5, 0.3);
    d.put(sword, box(0.3, 0.055, 0.08), steel, 0, -0.25, 0);
    d.put(sword, new THREE.CylinderGeometry(0.03, 0.03, 0.18, 10), navy, 0, -0.36, 0);
    d.put(sword, ball(0.05), glow(0x5fd0ff), 0, -0.47, 0);
    d.halo(sword, 0x5fd0ff, 1.1, 0, 0.3, -0.1, 0.7);
    d.tick((t) => {
      sword.position.y = 1.1 + Math.sin(t * 1.8) * 0.09;
      sword.rotation.y = Math.sin(t * 0.8) * 0.5;
      cape.scale.z = 1 + Math.sin(t * 2) * 0.06;
    });
    d.circle(0x5fd0ff, 1.05);
    d.halo(d.body, 0x5fb8ff, 2.2, 0, 1.1, -0.45, 0.45);
  } },
  '밤하늘 로브': { view: { turn: 0.35, height: 1.3, distance: 5.8 }, set: { top: 2, outer: 0, shoes: 3, hat: 3, neck: 0 }, add: (d) => {
    const night = mat(0x1d2257, { roughness: 0.45, metalness: 0.2, emissive: 0x0e1038 });
    const gold = glow(0xf2c14e);
    d.paint('shirt', night);
    d.paint('pants', night);
    d.put(d.body, drape(0.19, 0.6, 1.2, 0.9), night, 0, 0.8, 0);
    d.put(d.body, drape(0.2, 0.68, 1.05, 2.6), mist(0x6a4bd8, 0.4), 0, 0.82, -0.04);
    d.put(d.body, ring(0.6, 0.026), gold, 0, 0.2, 0).rotation.x = Math.PI / 2;
    d.put(d.body, ring(0.55, 0.01), gold, 0, 0.32, 0).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) d.put(d.body, tube([[s * 0.09, 1.4, 0.15], [s * 0.14, 0.9, 0.3], [s * 0.27, 0.22, 0.54]], 0.018), gold);
    d.put(d.body, drape(0.16, 0.36, 0.25), night, 0, 1.3, 0);
    d.put(d.body, ring(0.36, 0.022), gold, 0, 1.18, 0).rotation.x = Math.PI / 2;
    d.put(d.body, starShape(0.09, 0.45, 8), glow(0xffe28a), 0, 1.27, 0.31);
    // 별이 박힌 마법사 모자
    d.put(d.head, new THREE.CylinderGeometry(0.64, 0.64, 0.035, 40), night, 0, 2.14, -0.03).rotation.x = -0.14;
    d.put(d.head, new THREE.ConeGeometry(0.38, 0.6, 32), night, 0, 2.43, -0.08).rotation.x = -0.2;
    d.put(d.head, ring(0.37, 0.03), gold, 0, 2.18, -0.03).rotation.x = Math.PI / 2 - 0.14;
    d.put(d.head, starShape(0.085), glow(0xffffff), 0.04, 2.36, 0.25).rotation.x = -0.45;
    const spots = Array.from({ length: 40 }, (_, i) => i);
    for (const [big, gilded] of [[true, true], [true, false], [false, true], [false, false]]) {
      const list = spots.filter((i) => (i % 5 === 0) === big && (i % 4 === 0) === gilded);
      d.swarm(d.body, starShape(big ? 0.052 : 0.026, 0.4, 5), glow(gilded ? 0xffe28a : 0xffffff), list.length, (t, n, one) => {
        const i = list[n];
        const a = 0.65 + ((i * 2.399) % (TAU - 1.3));
        const h = (i + 0.5) / 40;
        const r = 0.6 - h * 0.4 + 0.014;
        one.position.set(Math.sin(a) * r, 0.22 + h * 1.1, Math.cos(a) * r);
        one.rotation.y = a;
        one.scale.setScalar(0.5 + 0.8 * Math.abs(Math.sin(t * 1.8 + i)));
      });
    }
    // 달 지팡이
    const staff = d.group(d.figure, 0.68, 1.1, 0.15);
    d.put(staff, new THREE.CylinderGeometry(0.022, 0.028, 1.25, 10), gold);
    d.put(staff, ring(0.17, 0.042, Math.PI * 1.3), glow(0xffe28a), 0, 0.78, 0).rotation.z = 1.7;
    d.put(staff, starShape(0.075), glow(0xffffff), 0, 0.78, 0);
    d.halo(staff, 0xffd76a, 1, 0, 0.78, -0.05, 0.8);
    d.tick((t) => { staff.position.y = 1.1 + Math.sin(t * 1.5) * 0.08; });
    d.circle(0x9a8cff, 1.2);
    d.halo(d.body, 0x6a5cff, 2.6, 0, 1.1, -0.5, 0.5);
  } },
  '별빛 왕관': { view: { turn: 0.4, height: 2.12, distance: 3.5 }, set: { hat: 5, hatColor: 3 }, add: (d) => {
    for (let i = -2; i <= 2; i++) {
      const spike = d.put(d.head, new THREE.OctahedronGeometry(0.035), glow([0xfff3b0, 0x8fe0ff, 0xff9fc0][Math.abs(i)]), Math.sin(i * 0.5) * 0.29, 2.56 - Math.abs(i) * 0.05, Math.cos(i * 0.5) * 0.29);
      spike.scale.y = 3 - Math.abs(i) * 0.6;
    }
    d.put(d.head, starShape(0.13), glow(0xfff3b0), 0, 2.82, 0);
    d.halo(d.head, 0xffd76a, 1.4, 0, 2.55, -0.1, 0.75);
    d.sparkles(d.head, 7, [0xfff3b0, 0xffffff], 0.11, (t, i) => [(i - 3) * 0.11, 2.62 + (i % 2) * 0.12, 0.26 - Math.abs(i - 3) * 0.05], true);
  } },
  '여우 꼬리': { view: { turn: 2.55, height: 1.35, distance: 5.6 }, set: noHat, add: (d) => {
    // 끝이 하얀 다섯 갈래 꼬리
    const tails = [-2, -1, 0, 1, 2].map((i) => {
      const tail = d.group(d.body, 0, 0.86, -0.18);
      const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [i * 0.16, -0.05, -0.3], [i * 0.42, 0.28, -0.46], [i * 0.52, 0.78 - Math.abs(i) * 0.13, -0.4]].map((p) => new THREE.Vector3(...p)));
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const at = curve.getPoint(u);
        d.put(tail, ball(0.05 + Math.sin(u * Math.PI * 0.85) * 0.11), u > 0.72 ? 0xfff6e6 : u > 0.55 ? 0xffc27a : 0xf2872e, at.x, at.y, at.z);
      }
      return tail;
    });
    for (const s of [-1, 1]) {
      d.put(d.head, new THREE.ConeGeometry(0.16, 0.33, 4), 0xf2872e, s * 0.27, 2.32, 0).rotation.z = -s * 0.35;
      d.put(d.head, new THREE.ConeGeometry(0.085, 0.19, 4), 0xfff6e6, s * 0.272, 2.3, 0.062).rotation.z = -s * 0.35;
      d.put(d.head, ball(0.028), glow(0xff5a5a), s * 0.3, 1.66, 0.33);
    }
    d.tick((t) => tails.forEach((g, i) => { g.rotation.set(Math.sin(t + i) * 0.03, Math.sin(t * 1.2 + i * 0.6) * 0.06, 0); }));
  } },
  '펭귄 친구': { view: { turn: 0.3, height: 1.05, distance: 4.8 }, set: {}, add: (d) => {
    // 왕관을 쓰고 풍선을 든 꼬마 펭귄
    const pal = d.group(d.figure, 0.66, 0, 0.25);
    d.put(pal, ball(0.24), 0x27313f, 0, 0.33, 0).scale.y = 1.25;
    d.put(pal, ball(0.19), 0xffffff, 0, 0.3, 0.09).scale.y = 1.2;
    d.put(pal, ball(0.21), 0x27313f, 0, 0.74, 0);
    for (const s of [-1, 1]) {
      d.put(pal, ball(0.055), 0xffffff, s * 0.078, 0.78, 0.17);
      d.put(pal, ball(0.034), 0x10151c, s * 0.076, 0.78, 0.21);
      d.put(pal, ball(0.012), glow(0xffffff), s * 0.066, 0.8, 0.245);
      d.put(pal, ball(0.035), 0xff9fb8, s * 0.14, 0.7, 0.15).scale.z = 0.4;
      d.put(pal, ball(0.085), 0xff9d2e, s * 0.1, 0.05, 0.07).scale.set(1, 0.5, 1.5);
    }
    d.put(pal, new THREE.ConeGeometry(0.055, 0.12, 10), 0xff9d2e, 0, 0.71, 0.23).rotation.x = Math.PI / 2;
    d.put(pal, ring(0.17, 0.05), 0xd9363e, 0, 0.58, 0).rotation.x = Math.PI / 2;
    d.put(pal, new THREE.CylinderGeometry(0.085, 0.065, 0.08, 6, 1, true), glow(0xf2c14e), 0, 0.98, 0);
    for (let i = 0; i < 6; i++) d.put(pal, ball(0.018), glow(i % 2 ? 0xff6b6b : 0x8fd3ff), Math.sin((i / 6) * TAU) * 0.085, 1.03, Math.cos((i / 6) * TAU) * 0.085);
    const wing = d.put(pal, ball(0.14), 0x27313f, 0.27, 0.45, 0);
    wing.scale.set(0.3, 1.1, 0.6);
    d.put(pal, ball(0.14), 0x27313f, -0.25, 0.36, 0).scale.set(0.3, 1.1, 0.6);
    const balloon = d.group(pal, 0.34, 0.46, 0);
    d.put(balloon, new THREE.CylinderGeometry(0.006, 0.006, 0.8, 6), 0xffffff, 0.04, 0.4, 0);
    d.put(balloon, heartShape(0.2), mat(0xff6f9c, { emissive: 0x9a2f55 }), 0.08, 0.95, 0);
    d.halo(balloon, 0xff6f9c, 0.75, 0.08, 0.95, -0.05, 0.6);
    d.tick((t) => {
      pal.position.y = Math.abs(Math.sin(t * 2)) * 0.04;
      pal.rotation.z = Math.sin(t * 2) * 0.04;
      wing.rotation.z = 1 + Math.sin(t * 3) * 0.18;
      balloon.rotation.z = Math.sin(t * 1.2) * 0.07;
    });
    d.sparkles(d.figure, 8, [0xff9fc0, 0xffffff], 0.11, (t, i, k) => [0.66 + Math.sin(i * 2.4) * 0.35, 0.2 + k * 0.9, 0.25 + Math.cos(i * 2.4) * 0.3]);
  } },
  '오로라 날개': { view: { turn: 2.85, height: 1.5, distance: 6 }, set: {}, add: (d) => {
    // 깃털 한 장: 뿌리는 가늘고 끝은 둥글다. 길이 1 로 만들고 크기를 바꿔 쓴다
    const outline = new THREE.Shape();
    outline.moveTo(0, 0);
    outline.bezierCurveTo(0.22, 0.12, 0.7, 0.14, 0.95, 0.05);
    outline.quadraticCurveTo(1.04, -0.01, 0.93, -0.06);
    outline.bezierCurveTo(0.65, -0.12, 0.25, -0.08, 0, 0);
    const feather = new THREE.ShapeGeometry(outline, 16);
    const silk = (color) => mat(color, { emissive: color, emissiveIntensity: 0.5, roughness: 0.5 });
    const rows = [
      // 길이 비율, 앞뒤 위치, 끝에서 뿌리까지의 색
      [1, 0, [0x7ff2c8, 0x5fdde0, 0x6cc0ff, 0x8a9cff, 0xab8cff, 0xcf8cf5, 0xf29ae0, 0xffadd2, 0xffc4d8]],
      [0.66, -0.022, [0xbdfbe2, 0xaeeef2, 0xb4ddff, 0xc3ccff, 0xd5c4ff, 0xe8c2fb, 0xf9c8ee, 0xffd2e6, 0xffdfe9]],
      [0.38, -0.044, [0xf2fffa, 0xf0fdff, 0xf3f9ff, 0xf6f6ff, 0xf9f4ff, 0xfdf3ff, 0xfff3fb, 0xfff5f8, 0xfff8f9]],
    ];
    const arm = new THREE.CatmullRomCurve3([[0, 0, 0], [0.24, 0.34, 0], [0.55, 0.56, 0], [0.9, 0.62, 0]].map((p) => new THREE.Vector3(...p)));
    const wings = [-1, 1].map((s) => {
      const wing = d.group(d.body, s * 0.08, 1.16, -0.27);
      const side = d.group(wing);
      side.scale.x = s;
      for (const [size, depth, colors] of rows) {
        for (let i = 0; i < 9; i++) {
          const u = 1 - i / 8; // 0 은 몸 가까이, 1 은 날개 끝
          const at = arm.getPoint(u * 0.96);
          const length = (0.42 + 0.56 * Math.sin(u * Math.PI * 0.62)) * size;
          const m = d.put(side, feather.clone(), silk(colors[i]), at.x, at.y, depth - i * 0.0015);
          m.scale.set(length, length * (size < 0.5 ? 1.5 : 1.15), 1);
          m.rotation.z = -1.5 + u * u * 2.05;
        }
      }
      d.put(side, new THREE.TubeGeometry(arm, 24, 0.028, 8), silk(0xfff2c4), 0, 0, -0.05);
      d.put(side, starShape(0.085, 0.35, 4), glow(0xffffff), 0.9, 0.63, -0.07);
      return wing;
    });
    // 펄럭이지 않고 숨 쉬듯 아주 조금만 움직인다
    d.tick((t) => wings.forEach((wing, i) => { wing.rotation.y = (i ? 1 : -1) * (0.2 + 0.05 * Math.sin(t * 1.4)); }));
    d.sparkles(d.body, 10, [0xffffff, 0xbfffe0, 0xe8d0ff], 0.11, (t, i) => [(i % 2 ? 1 : -1) * (0.5 + (i % 5) * 0.14), 1.05 + ((i * 0.37) % 1), -0.42], true);
    d.halo(d.body, 0x7fe8e0, 2.3, 0, 1.45, -0.2, 0.25);
  } },
  '빛나는 후광': { view: { turn: 0.3, height: 1.9, distance: 4.4 }, set: noHat, add: (d) => {
    const gold = mat(0xffd45c, { emissive: 0xc98a12, emissiveIntensity: 0.75, roughness: 0.3, metalness: 0.35 });
    const pale = glow(0xfff1b8);
    // 머리 뒤의 금빛 장식 바퀴 (돌지 않는다)
    const sun = d.group(d.head, 0, 1.96, -0.5);
    d.put(sun, ring(0.62, 0.028), gold);
    d.put(sun, ring(0.52, 0.01), pale);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const long = i % 2 === 0;
      const reach = long ? 0.34 : 0.19;
      const ray = d.put(sun, shape([[0, 0], [0.042, reach * 0.3], [0, reach], [-0.042, reach * 0.3]]), long ? gold : pale, Math.sin(a) * 0.66, Math.cos(a) * 0.66, 0);
      ray.rotation.z = -a;
      d.put(sun, ball(long ? 0.03 : 0.02), long ? mat(0xffffff, { emissive: 0xfff6e0, emissiveIntensity: 0.6 }) : gold, Math.sin(a) * 0.57, Math.cos(a) * 0.57, 0.01);
    }
    d.put(sun, starShape(0.12, 0.34, 4), pale, 0, 0.62, 0.04);
    d.put(sun, new THREE.OctahedronGeometry(0.045), crystal(), 0, 0.62, 0.07);
    // 머리 위의 가는 고리와 보석
    const halo = d.group(d.head, 0, 2.5, 0);
    halo.rotation.x = -0.14;
    d.put(halo, ring(0.29, 0.026), gold).rotation.x = Math.PI / 2;
    d.put(halo, ring(0.29, 0.07), mist(0xffe9a8, 0.22)).rotation.x = Math.PI / 2;
    d.put(halo, new THREE.OctahedronGeometry(0.05), crystal(), 0, 0.03, 0.29).scale.y = 1.3;
    for (const s of [-1, 1]) d.put(halo, ball(0.025), pale, s * 0.19, 0.015, 0.22);
    d.halo(d.head, 0xffd76a, 2.1, 0, 1.96, -0.58, 0.22);
    d.sparkles(d.head, 8, [0xffffff, 0xfff1b8], 0.12, (t, i) => {
      const a = (i / 8) * TAU + 0.35;
      return [Math.sin(a) * 0.88, 1.96 + Math.cos(a) * 0.88, -0.45];
    }, true);
  } },
  '별가루 발자국': { view: { turn: 1, height: 1, distance: 5.6 }, set: {}, add: (d) => {
    const hues = [0xffe28a, 0xffffff, 0x9fdcff, 0xff9fd8];
    hues.forEach((hue, c) => d.swarm(d.figure, starShape(0.07, 0.35, 4), glow(hue), 10, (t, n, one) => {
      const i = n * 4 + c;
      const k = (i / 40 + t * 0.14) % 1;
      one.position.set(Math.sin(i * 5.1) * 0.3, 0.06 + Math.abs(Math.sin(i * 3.3 + t * 2)) * 0.45 * (1 - k), -0.1 - k * 1.7);
      one.scale.setScalar(1.5 - k);
      one.rotation.y = t * 2 + i;
    }));
    d.sparkles(d.figure, 46, hues, 0.16, (t, i, k) => {
      const a = k * TAU * 2.4 - t * 1.6;
      return [Math.sin(a) * 0.55, 0.1 + k * 2.1, Math.cos(a) * 0.55];
    });
    d.circle(0xffd76a, 0.85);
  } },
  '눈보라': { view: { turn: 0.45, height: 1.2, distance: 5.8 }, set: {}, add: (d) => {
    for (let size = 0; size < 3; size++) {
      d.swarm(d.figure, ball(0.018 + size * 0.009), glow(0xeaf6ff), 30, (t, n, one) => {
        const i = n * 3 + size;
        const k = (i / 90 + t * 0.11) % 1;
        const a = i * 0.7 + t * 3;
        const r = 0.45 + k * 0.55;
        one.position.set(Math.sin(a) * r, k * 2.4, Math.cos(a) * r);
      });
    }
    const winds = [0, 1, 2, 3].map((i) => {
      const wind = d.group(d.figure, 0, 0.35 + i * 0.55, 0);
      d.put(wind, ring(0.55 + i * 0.13, 0.016, Math.PI * 1.1), light(i % 2 ? 0x9fdcff : 0xffffff, 0.75)).rotation.x = Math.PI / 2;
      return wind;
    });
    const shards = Array.from({ length: 8 }, () => d.put(d.figure, new THREE.OctahedronGeometry(0.065), crystal()));
    d.tick((t) => {
      winds.forEach((g, i) => { g.rotation.y = t * (3 - i * 0.3) + i * 1.7; });
      shards.forEach((m, i) => {
        const a = t * 1.8 + (i / 8) * TAU;
        m.position.set(Math.sin(a) * 0.9, 0.4 + ((i * 0.31) % 1.5), Math.cos(a) * 0.9);
        m.rotation.set(t * 2, i, t);
        m.scale.y = 2.2;
      });
    });
    d.circle(0x8fd8ff, 1.15);
    d.halo(d.body, 0x9fdcff, 2.3, 0, 1, -0.45, 0.45);
  } },
  '얼음꽃 걸음': { view: { turn: 0.45, height: 0.85, distance: 5.4 }, set: {}, add: (d) => {
    const blooms = [[0.6, 0.35], [-0.65, 0.15], [0.3, -0.6], [-0.35, -0.85], [0.9, -0.3], [-0.75, 0.7], [0.15, 0.8], [-0.95, -0.35], [0.75, 0.8]].map(([x, z]) => {
      const g = d.group(d.figure, x, 0, z);
      for (const [count, reach, tall, tilt] of [[7, 0.13, 0.34, 1], [5, 0.055, 0.28, 0.4]]) {
        for (let k = 0; k < count; k++) {
          const a = (k / count) * TAU;
          d.put(g, new THREE.ConeGeometry(0.06, tall, 5), crystal(), Math.sin(a) * reach, tall * 0.36, Math.cos(a) * reach).rotation.set(Math.cos(a) * tilt, 0, -Math.sin(a) * tilt);
        }
      }
      d.put(g, new THREE.OctahedronGeometry(0.07), glow(0xffffff), 0, 0.22, 0);
      d.halo(g, 0x5fd0ff, 0.6, 0, 0.2, 0, 0.7);
      return g;
    });
    d.tick((t) => blooms.forEach((g, i) => { g.scale.setScalar(0.45 + 0.8 * Math.sin(((t * 0.3 + i * 0.23) % 1) * Math.PI)); }));
    d.circle(0x8fe0ff, 1.3);
    d.sparkles(d.figure, 26, [0xffffff, 0xbfe8ff, 0x8fd8ff], 0.12, (t, i, k) => [Math.sin(i * 2.4) * (0.4 + (i % 5) * 0.13), k * 1.7, Math.cos(i * 2.4) * (0.4 + (i % 5) * 0.13)]);
    d.halo(d.body, 0x5fd0ff, 2, 0, 0.7, -0.5, 0.35);
  } },
});

// ───── 기본 아이템 더 ─────
const clips = (d, color, spots) => spots.forEach(([x, y, z]) => d.put(d.head, ball(0.045), color, x, y, z));
// 머리 위로 떠오르며 되풀이되는 작은 것들
const floaters = (d, count, make, speed = 0.18) => {
  const all = Array.from({ length: count }, (_, i) => {
    const g = d.group(d.figure);
    make(g, i);
    return g;
  });
  d.tick((t) => all.forEach((g, i) => {
    const k = (i / count + t * speed) % 1;
    const a = i * 2.4;
    g.position.set(Math.sin(a) * 0.65 + Math.sin(t * 2 + i) * 0.08, 0.7 + k * 1.8, Math.cos(a) * 0.5);
    g.scale.setScalar(0.25 + Math.sin(k * Math.PI) * 0.85);
  }));
};

Object.assign(COSMETICS, {
  '하늘 브릿지': { view: HAIR, set: {}, add: (d) => d.dye([0x4a3428, 0x4a3428, 0x5cc8ff]) },
  '머리핀 단발': { view: HAIR, set: { ...noHat, hair: 2 }, add: (d) => {
    for (const [i, color] of [0xffd54f, 0xff6b6b].entries()) d.put(d.head, box(0.15, 0.035, 0.03), color, -0.23, 2.1 - i * 0.075, 0.34).rotation.set(0, -0.55, 0.3);
    d.put(d.head, starShape(0.06), 0xffd54f, 0.26, 2.08, 0.37).rotation.y = 0.55;
  } },
  '리본 포니테일': { view: { ...HAIR, turn: 2.4 }, set: { ...noHat, hair: 3 }, add: (d) => {
    for (const s of [-1, 1]) d.put(d.head, new THREE.ConeGeometry(0.11, 0.24, 14), 0x4f8ff0, s * 0.14, 2.17, -0.44).rotation.z = s * Math.PI / 2;
    d.put(d.head, ball(0.07), 0x4f8ff0, 0, 2.17, -0.46);
  } },
  '방울 양갈래': { view: HAIR, set: { ...noHat, hair: 4 }, add: (d) => clips(d, 0xff8fb8, [[-0.44, 1.98, -0.04], [0.44, 1.98, -0.04], [-0.5, 1.9, -0.02], [0.5, 1.9, -0.02]]) },
  '벚꽃 머리': { view: HAIR, set: {}, add: (d) => {
    d.dye([0xffd1e1, 0xff9fc0, 0x8a5a62]);
    if (!d.bare) return;
    for (const [x, y, z] of [[-0.3, 2.14, 0.28], [-0.4, 2.0, 0.17], [-0.17, 2.24, 0.25]]) {
      for (let i = 0; i < 5; i++) d.put(d.head, ball(0.032), 0xffc2d6, x + Math.sin((i / 5) * TAU) * 0.045, y + Math.cos((i / 5) * TAU) * 0.045, z);
      d.put(d.head, ball(0.025), 0xffe28a, x, y, z + 0.025);
    }
  } },
  '민트빛 머리': { view: HAIR, set: {}, add: (d) => {
    d.dye([0x3b8f86, 0x7ee0cf, 0xd8fff5]);
  } },

  '초록 목티': { view: BODY, set: { top: 1, outer: 0 }, add: (d) => {
    d.paint('shirt', 0x3f7d5a);
    d.put(d.body, ring(0.13, 0.055), 0x35694b, 0, 1.42, 0).rotation.x = Math.PI / 2;
  } },
  '줄무늬 티': { view: BODY, set: { top: 0, outer: 0 }, add: (d) => {
    d.paint('shirt', 0xf6f1e6);
    for (const y of [1.02, 1.14, 1.26]) d.put(d.body, ring(d.front(y), 0.022), 0x2f5f9e, 0, y, 0).rotation.x = Math.PI / 2;
  } },
  '멜빵바지': { view: BODY, set: { top: 0, outer: 0, bottom: 0 }, add: (d) => {
    d.paint('pants', 0x3b6ea8);
    d.paint('shirt', 0xffd7a1);
    d.put(d.body, box(0.26, 0.2, 0.04), 0x3b6ea8, 0, 1.06, d.front(1.06));
    for (const s of [-1, 1]) {
      d.put(d.body, tube([[s * 0.11, 1.14, d.front(1.14)], [s * 0.14, 1.32, d.front(1.32)], [s * 0.15, 1.43, 0.02]], 0.022), 0x3b6ea8);
      d.put(d.body, ball(0.028), 0xf2c14e, s * 0.11, 1.14, d.front(1.14) + 0.02);
    }
  } },
  '노란 우비': { view: BODY, set: { top: 2, outer: 0 }, add: (d) => {
    d.paint('shirt', 0xffcf33);
    d.put(d.body, drape(0.19, 0.42, 0.72), 0xffcf33, 0, 1, 0);
    for (const y of [1.24, 1.08, 0.92]) d.put(d.body, ball(0.03), 0xffffff, 0, y, 0.19 + (1.36 - y) * 0.32 + 0.02);
  } },
  '세일러 옷': { view: BODY, set: { top: 0, outer: 0 }, add: (d) => {
    d.paint('shirt', 0xffffff);
    d.paint('pants', 0x243a6b);
    for (const s of [-1, 1]) d.put(d.body, tube([[s * 0.15, 1.43, 0.06], [s * 0.1, 1.31, d.front(1.31)], [0, 1.2, d.front(1.2) + 0.01]], 0.038), 0x243a6b);
    d.put(d.body, box(0.4, 0.22, 0.04), 0x243a6b, 0, 1.34, -d.front(1.34));
    d.put(d.body, new THREE.ConeGeometry(0.075, 0.17, 4), 0xd9363e, 0, 1.12, d.front(1.12) + 0.03);
  } },
  '곰돌이 잠옷': { view: BODY, set: { top: 2, outer: 0, hat: 3 }, add: (d) => {
    d.paint('shirt', 0xa9764f);
    d.paint('pants', 0xa9764f);
    d.put(d.body, ball(0.15), 0xf3ddbc, 0, 1.11, d.front(1.11) - 0.09).scale.set(1, 1.25, 0.7);
    for (const s of [-1, 1]) {
      d.put(d.head, ball(0.14), 0xa9764f, s * 0.3, 2.22, -0.02);
      d.put(d.head, ball(0.075), 0xf3ddbc, s * 0.3, 2.22, 0.09);
    }
  } },

  '하트 안경': { view: HEAD, set: noHat, add: (d) => {
    for (const s of [-1, 1]) d.put(d.head, heartShape(0.11), 0xff4f81, s * 0.15, 1.87, 0.43);
    d.put(d.head, box(0.09, 0.02, 0.02), 0xff4f81, 0, 1.89, 0.43);
  } },
  '빨간 리본': { view: HEAD, set: noHat, add: (d) => {
    for (const s of [-1, 1]) d.put(d.head, new THREE.ConeGeometry(0.13, 0.26, 14), 0xe0364a, s * 0.14, 2.32, 0.04).rotation.z = s * Math.PI / 2;
    d.put(d.head, ball(0.075), 0xc22a3d, 0, 2.32, 0.05);
  } },
  '고양이 머리띠': { view: HEAD, set: noHat, add: (d) => {
    d.put(d.head, ring(0.4, 0.025, Math.PI), 0x3b3f4a, 0, 1.92, 0);
    for (const s of [-1, 1]) {
      d.put(d.head, new THREE.ConeGeometry(0.13, 0.22, 4), 0x3b3f4a, s * 0.25, 2.34, 0).rotation.z = -s * 0.35;
      d.put(d.head, new THREE.ConeGeometry(0.065, 0.12, 4), 0xff9fb8, s * 0.252, 2.32, 0.06).rotation.z = -s * 0.35;
    }
  } },
  '크로스백': { view: BODY, set: {}, add: (d) => {
    d.put(d.body, tube([[-0.2, 1.4, 0.05], [0.02, 1.18, d.front(1.18)], [0.24, 0.94, 0.17]], 0.02), 0x7a4a2e);
    d.put(d.body, box(0.2, 0.17, 0.11), 0xc98a4b, 0.33, 0.87, 0.1);
    d.put(d.body, box(0.21, 0.07, 0.12), 0xa86d36, 0.33, 0.94, 0.1);
    d.put(d.body, ball(0.022), 0xf2c14e, 0.33, 0.9, 0.17);
  } },
  '꼬마 산타모자': { view: HEAD, set: noHat, add: (d) => {
    const cap = d.group(d.head, 0.2, 2.26, 0.05);
    cap.rotation.z = -0.4;
    d.put(cap, ring(0.13, 0.04), 0xffffff).rotation.x = Math.PI / 2;
    d.put(cap, new THREE.ConeGeometry(0.13, 0.28, 20), 0xd9363e, 0, 0.15, 0);
    d.put(cap, ball(0.055), 0xffffff, 0, 0.31, 0);
  } },
  '곰인형': { view: AROUND, set: {}, add: (d) => {
    const bear = d.group(d.figure, 0.55, 0, 0.2);
    d.put(bear, ball(0.17), 0xb98256, 0, 0.22, 0);
    d.put(bear, ball(0.15), 0xb98256, 0, 0.47, 0);
    d.put(bear, ball(0.065), 0xf3ddbc, 0, 0.43, 0.12);
    d.put(bear, ball(0.025), 0x2b2522, 0, 0.45, 0.185);
    for (const s of [-1, 1]) {
      d.put(bear, ball(0.06), 0xb98256, s * 0.11, 0.6, 0);
      d.put(bear, ball(0.022), 0x2b2522, s * 0.055, 0.51, 0.135);
      d.put(bear, ball(0.07), 0xa9764f, s * 0.17, 0.27, 0.05);
      d.put(bear, ball(0.08), 0xa9764f, s * 0.1, 0.07, 0.08);
    }
    d.put(bear, ring(0.11, 0.025), 0xd9363e, 0, 0.35, 0).rotation.x = Math.PI / 2;
    d.tick((t) => { bear.rotation.z = Math.sin(t * 2.4) * 0.08; });
  } },

  '음표': { view: AROUND, set: {}, add: (d) => floaters(d, 6, (g, i) => {
    const color = glow([0xff6fa5, 0x6fb7ff, 0xffc93c][i % 3]);
    d.put(g, ball(0.06), color).scale.y = 0.75;
    d.put(g, box(0.018, 0.2, 0.018), color, 0.052, 0.1, 0);
    d.put(g, box(0.09, 0.04, 0.018), color, 0.09, 0.18, 0).rotation.z = -0.4;
  }) },
  '비눗방울': { view: AROUND, set: {}, add: (d) => floaters(d, 9, (g, i) => {
    d.put(g, ball(0.07 + (i % 3) * 0.02), mist([0xbfe8ff, 0xffd6ee, 0xd9ffd6][i % 3], 0.5));
    d.put(g, ball(0.016), glow(0xffffff), 0.03, 0.035, 0.07);
  }, 0.13) },
  '반짝반짝': { view: AROUND, set: {}, add: (d) => {
    const stars = Array.from({ length: 10 }, (_, i) => d.put(d.figure, starShape(0.085, 0.32, 4), glow(i % 2 ? 0xffc21f : 0xff86b8), Math.sin(i * 2.4) * 0.6, 0.4 + ((i * 0.37) % 1.9), Math.cos(i * 2.4) * 0.6));
    d.tick((t) => stars.forEach((m, i) => { m.scale.setScalar(0.25 + Math.abs(Math.sin(t * 2 + i * 1.7))); m.rotation.y = i * 2.4; }));
  } },
  '낙엽': { view: AROUND, set: {}, add: (d) => {
    const leaves = Array.from({ length: 10 }, (_, i) => d.put(d.figure, ball(0.07), [0xe8833a, 0xd95a3a, 0xf2b23c][i % 3]));
    d.tick((t) => leaves.forEach((m, i) => {
      const k = (i / 10 + t * 0.13) % 1;
      m.position.set(Math.sin(i * 2.4) * 0.75 + Math.sin(t * 2 + i) * 0.14, 2.4 - k * 2.3, Math.cos(i * 2.4) * 0.6);
      m.rotation.set(t * 1.4 + i, t + i, 0);
      m.scale.set(1, 0.18, 0.65);
    }));
  } },
  '나비': { view: AROUND, set: {}, add: (d) => {
    const flies = [0, 1, 2].map((i) => {
      const fly = d.group(d.figure);
      const color = glow([0xffb6e1, 0x9fdcff, 0xffe28a][i]);
      const wings = [-1, 1].map((s) => {
        const hinge = d.group(fly);
        d.put(hinge, ball(0.09), color, s * 0.085, 0.02, 0).scale.set(1, 0.12, 0.85);
        d.put(hinge, ball(0.06), color, s * 0.06, 0, -0.08).scale.set(1, 0.12, 0.85);
        return hinge;
      });
      d.put(fly, ball(0.025), 0x3b2b35).scale.z = 3;
      return { fly, wings };
    });
    d.tick((t) => flies.forEach(({ fly, wings }, i) => {
      const a = t * 0.8 + (i / 3) * TAU;
      fly.position.set(Math.sin(a) * 0.8, 1.4 + Math.sin(t * 1.7 + i * 2) * 0.4, Math.cos(a) * 0.8);
      fly.rotation.y = a + Math.PI / 2;
      wings.forEach((w, s) => { w.rotation.z = (s ? 1 : -1) * Math.sin(t * 11 + i) * 0.9; });
    }));
  } },
  '색종이': { view: AROUND, set: {}, add: (d) => {
    [0xff6b6b, 0xffd54f, 0x6fb7ff, 0x7be0a0].forEach((color, c) => d.swarm(d.figure, box(0.075, 0.045, 0.008), mat(color), 7, (t, n, one) => {
      const i = n * 4 + c;
      const k = (i / 28 + t * 0.2) % 1;
      one.position.set(Math.sin(i * 2.4) * (0.4 + (i % 4) * 0.14), 2.7 - k * 2.6, Math.cos(i * 2.4) * (0.4 + (i % 4) * 0.14));
      one.rotation.set(t * 3 + i, t * 2 + i, i);
    }));
  } },
});

// 캐릭터에 아이템을 입힌다. 돌려받은 도구의 run(time) 으로 움직이고 clear() 로 벗긴다
export function wear({ character, look, name, applyLook, surface }) {
  const item = COSMETICS[name];
  const shown = { ...look, ...item.set };
  applyLook(character, shown);
  const tools = toolbox(character, shown, surface);
  item.add(tools);
  tools.pack();
  tools.run(1.3);
  return { view: item.view, run: tools.run, clear: tools.clear };
}

// 아바타 창의 칸마다 하나씩 입는다. 입은 것은 숫자 하나로 주고받으니
// 칸의 순서는 바꾸지 말고 새 아이템은 각 줄 뒤에만 덧붙인다 (줄마다 23개까지)
export const SLOTS = {
  hairStyle: ['반묶음', '곱슬머리', '땋은 왕관머리', '머리핀 단발', '리본 포니테일', '방울 양갈래'],
  hairColor: ['투톤 염색', '파스텔빛 머리', '은하수빛 머리', '눈꽃빛 머리', '오로라빛 머리', '하늘 브릿지', '벚꽃 머리', '민트빛 머리'],
  top: ['눈꽃 니트', '산타 옷', '루돌프 잠옷', '눈의 여왕 드레스', '얼음 기사 옷', '밤하늘 로브', '초록 목티', '줄무늬 티', '노란 우비', '세일러 옷', '곰돌이 잠옷'],
  outer: ['체크 코트', '케이프'],
  bottom: ['멜빵바지'],
  shoes: ['털부츠'],
  hat: ['귀마개', '털모자', '루돌프 머리띠', '별빛 왕관', '빨간 리본', '고양이 머리띠', '꼬마 산타모자'],
  glasses: ['하트 안경'],
  neck: ['눈꽃 목도리'],
  deco: ['벙어리장갑', '선물 가방', '여우 꼬리', '펭귄 친구', '오로라 날개', '빛나는 후광', '크로스백', '곰인형'],
  effect: ['입김', '눈 발자국', '따라다니는 눈송이', '하트', '별가루 발자국', '눈보라', '얼음꽃 걸음', '음표', '비눗방울', '반짝반짝', '낙엽', '나비', '색종이'],
};
// 머리색 칸에 보여줄 색 (위에서 아래로)
export const DYES = {
  '투톤 염색': ['#3b2b25', '#ff8fb8'], '파스텔빛 머리': ['#ffd9ec', '#c9b6ff', '#ffb8dc', '#9ff0d8'], '은하수빛 머리': ['#3b2a86', '#6a4bff', '#ff7ad9'],
  '눈꽃빛 머리': ['#ffffff', '#dcd4ff', '#bcd8ff'], '오로라빛 머리': ['#ff8fe0', '#3dffa0', '#2fd8ff', '#8a5cff'], '하늘 브릿지': ['#5cc8ff', '#4a3428'],
  '벚꽃 머리': ['#8a5a62', '#ff9fc0', '#ffd1e1'], '민트빛 머리': ['#d8fff5', '#7ee0cf', '#3b8f86'],
};
const NAMES = Object.keys(SLOTS);
export const slotOf = (name) => NAMES.find((slot) => SLOTS[slot].includes(name));
const BASE = 24;
export const encodeWear = (worn) => NAMES.reduce((code, slot, i) => code + (SLOTS[slot].indexOf(worn[slot]) + 1) * BASE ** i, 0);
const decodeWear = (code) => Object.fromEntries(NAMES.map((slot, i) => [slot, SLOTS[slot][(Math.floor(code / BASE ** i) % BASE) - 1]]));
// 겹치면 뒤에 입는 것이 이긴다: 겉옷이 옷 위, 염색은 머리 모양이 정해진 뒤
const ORDER = ['shoes', 'bottom', 'hairStyle', 'hairColor', 'top', 'outer', 'neck', 'glasses', 'hat', 'deco', 'effect'];

// 마을의 캐릭터에게 입은 것을 모두 입힌다. code 가 0 이면 원래 아바타로 돌아온다
export function dress({ character, look, code, applyLook, surface }) {
  character.costume?.clear();
  character.costume = null;
  const worn = decodeWear(code || 0);
  const items = ORDER.map((slot) => worn[slot]).filter(Boolean).map((name) => COSMETICS[name]);
  const shown = Object.assign({ ...look }, ...items.map((item) => item.set));
  applyLook(character, shown);
  if (!items.length) return;
  const tools = toolbox(character, shown, surface);
  for (const item of items) item.add(tools);
  tools.pack();
  tools.run(1.3);
  character.costume = tools;
}
