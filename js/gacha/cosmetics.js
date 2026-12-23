// 뽑기 아이템의 모양. 기본 아바타 위에 색을 바꾸고 장식을 덧붙인다 (창의 미리보기용, 나중에 착용에도 쓴다)
import * as THREE from 'three';
import { OPTIONS } from '../avatar/avatar.js';
import { HEAD_Y, shade, gloss, drape, cut, overEars, parted, swept, straight, strand } from '../avatar/wardrobe.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { goldenFish } from '../world/goldfish.js';

const TAU = Math.PI * 2;
const materials = new Map();
const mat = (color, more = {}) => {
  const key = `${color}/${JSON.stringify(more)}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide, ...more }));
  return materials.get(key);
};
const glow = (color) => mat(color, { emissive: color, emissiveIntensity: 0.8 });
const mist = (color, opacity) => mat(color, { transparent: true, opacity, depthWrite: false });
// 작은 것은 면을 적게 나눈다. 화면에서 몇 점 안 되는 크기라 차이가 안 보인다
const ball = (r) => new THREE.SphereGeometry(r, ...(r < 0.035 ? [8, 6] : r < 0.1 ? [12, 8] : [16, 12]));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ring = (r, tube, arc = TAU) => new THREE.TorusGeometry(r, tube, tube < 0.02 ? 5 : 8, r < 0.06 ? 16 : r < 0.2 ? 24 : 36, arc);
const tube = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length < 4 ? 12 : 20, r, r < 0.02 ? 5 : 8);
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
  // 머리의 피부만 매끈하게 광낸다
  const polish = () => {
    for (const m of character.parts.skin) {
      if (m.parent !== character.head) continue;
      const shiny = mat(m.material.color.getHex(), { roughness: 0.14, metalness: 0.12, emissive: m.material.color.getHex(), emissiveIntensity: 0.1 });
      swapped.push([m, m.geometry, m.material]);
      m.geometry = m.geometry.clone();
      m.material = shiny;
    }
  };
  // 몸통과 따로 소매만 다른 색으로
  const sleeves = (color) => {
    for (const m of character.parts.shirt) if (character.arms.includes(m.parent)) m.material = mat(color);
  };
  const locks = [];
  let mane = null; // 새로 씌운 머리. 없으면 원래 머리를 쓴다
  const joined = (shapes) => {
    if (shapes.length < 2) return shapes;
    const flat = shapes.map((g) => (g.index ? g.toNonIndexed() : g));
    const one = mergeGeometries(flat);
    return one ? [one] : shapes;
  };
  const restyle = (shapes) => {
    const { base, top } = character.hair[look.hair];
    base.visible = top.visible = false; // applyLook 이 다시 켠다
    const material = mat(OPTIONS.hairColor.values[look.hairColor], { vertexColors: true, roughness: 0.6 });
    mane = joined(shapes).map((geometry) => {
      const m = put(character.head, geometry, material, 0, HEAD_Y, 0);
      m.userData.hair = true;
      return m;
    });
  };
  const pieces = () => mane ?? Object.values(character.hair[look.hair]).flatMap((group) => group.children);
  const lock = (geometry, x, y, z) => {
    const m = put(character.head, geometry, OPTIONS.hairColor.values[look.hairColor], x, y, z);
    locks.push(m);
    return m;
  };
  // 머리카락을 위아래로 물들인다. stops 는 아래에서 위로
  const dye = (stops, more = {}) => {
    const material = mat(0xffffff, { vertexColors: true, roughness: 0.55, ...more });
    const colors = stops.map((c) => new THREE.Color(c));
    const mix = new THREE.Color();
    const list = pieces();
    if (!list.length) return;
    let low = Infinity;
    let high = -Infinity;
    for (const { geometry } of list) {
      geometry.computeBoundingBox();
      low = Math.min(low, geometry.boundingBox.min.y);
      high = Math.max(high, geometry.boundingBox.max.y);
    }
    for (const piece of list) {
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
    const count = pieces().length;
    const mix = new THREE.Color();
    let last = -1;
    ticks.push((time) => {
      if (Math.abs(time - last) < 0.09) return; // 색은 초당 10번만 바꾼다
      last = time;
      for (const [piece, original] of swapped.slice(swapped.length - count)) {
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
    const meshes = added.filter((m) => m.isMesh && !m.isInstancedMesh && !m.material.map && !m.children.length && !m.userData.hair);
    const pose = (m) => [...m.position, ...m.quaternion, ...m.scale].join();
    const run = (time) => ticks.forEach((fn) => fn(time));
    run(0.37);
    const first = meshes.map(pose);
    run(2.91);
    const bins = new Map();
    meshes.forEach((m, i) => {
      if (pose(m) !== first[i] || m.scale.x * m.scale.y * m.scale.z < 0) return;
      const key = `${m.parent.uuid}/${m.material.uuid}/${Boolean(m.userData.fx)}`;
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
      one.userData.fx = list[0].userData.fx;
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
    mane = null;
  };
  const front = (y) => surface(look, y) + 0.015;
  // 화면을 축소하면 작아서 안 보이는 이펙트를 감춘다. 반짝임·빛·흩날림과, 이펙트 칸에서 더한 것 전부
  let hidden = false;
  const lod = (far) => {
    if (far === hidden) return;
    hidden = far;
    for (const o of added) if (o.userData.fx || o.isPoints || o.isSprite || o.isInstancedMesh) o.visible = !far;
  };
  // fn 이 더한 것을 이펙트로 표시한다
  const effects = (fn) => {
    const from = added.length;
    fn();
    for (const o of added.slice(from)) o.userData.fx = true;
  };
  return {
    bare: look.hat === 3, // 모자를 안 썼는지
    head: character.head, body: character.body, arms: character.arms, legs: character.legs, figure: character.figure,
    put, sprite, sleeves, polish, lock, restyle, group, snowflake, swarm, paint, dye, flow, halo, sparkles, circle, front, clear, pack, lod, effects, tick: (fn) => ticks.push(fn), run: (time) => ticks.forEach((fn) => fn(time)),
  };
}

// 몸 둘레를 감싸는 천. 앞은 gap 만큼 열어 둔다
const cloth = (top, bottom, height, gap = 0) => new THREE.CylinderGeometry(top, bottom, height, 40, 1, true, gap / 2, TAU - gap);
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
    // a 방향에서 땋은 줄이 지나는 자리. 앞은 높고 뒤는 낮게, 머리 겉면에 반쯤 묻힌다
    const at = (a, lift) => {
      const up = 0.245 + 0.075 * Math.cos(a) + lift;
      const r = Math.sqrt(0.447 ** 2 - up ** 2);
      return [Math.sin(a) * r, HEAD_Y + up, Math.cos(a) * r * 0.97];
    };
    for (let i = 0; i < 52; i++) {
      const a = (i / 52) * TAU;
      const bead = d.lock(ball(0.043), ...at(a, i % 2 ? 0.022 : -0.022));
      bead.scale.set(1.25, 0.72, 1.25);
      bead.rotation.set(0, a, i % 2 ? 0.45 : -0.45);
    }
    for (const a of [0.55, 0.85, 1.15]) {
      const [x, y, z] = at(a, 0.015);
      d.put(d.head, ball(0.034), 0xffffff, x * 1.09, y, z * 1.09);
      d.put(d.head, ball(0.015), 0xffd54f, x * 1.17, y, z * 1.17);
    }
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
    d.put(d.body, pleated(cloth(0.15, 0.46, 0.55, 1.5), 12, 0.11), 0xb8323f, 0, 1.13, -0.01);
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
    d.put(d.body, cloth(0.19, 0.5, 0.75), mist(0xbfeaff, 0.55), 0, 0.62, 0);
    d.put(d.body, cloth(0.2, 0.7, 0.98, 2.1), mist(0xf2fcff, 0.42), 0, 0.73, -0.02);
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
    const cape = drapedCape(d, 0x2a3d7c, 0x5f86d8, 0xbfe6ff);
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
    d.put(d.body, pleated(cloth(0.19, 0.6, 1.2, 0.9)), night, 0, 0.8, 0);
    d.put(d.body, cloth(0.2, 0.68, 1.05, 2.6), mist(0x6a4bd8, 0.4), 0, 0.82, -0.04);
    d.put(d.body, ring(0.6, 0.026), gold, 0, 0.2, 0).rotation.x = Math.PI / 2;
    d.put(d.body, ring(0.55, 0.01), gold, 0, 0.32, 0).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) d.put(d.body, tube([[s * 0.09, 1.4, 0.15], [s * 0.14, 0.9, 0.3], [s * 0.27, 0.22, 0.54]], 0.018), gold);
    d.put(d.body, cloth(0.16, 0.36, 0.25), night, 0, 1.3, 0);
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
  '오로라 날개': { view: { turn: 2.85, height: 1.5, distance: 6 }, set: {} },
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
    d.put(d.body, cloth(0.19, 0.42, 0.72), 0xffcf33, 0, 1, 0);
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

  '하트 안경': { view: HEAD, set: {}, add: (d) => {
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

// ───── 헤어 색: [아래에서 위로] ─────
const METAL = { metalness: 0.35, roughness: 0.22, emissive: 0x242424 };
const solid = (hex) => [hex, hex];
const PLAIN = {
  '민트': 0xa8e6cf, '라벤더': 0xc7b3e8, '체리 레드': 0xd7263d, '애쉬 블루': 0x8fa3bf, '피치': 0xf5c3a8, '코랄 핑크': 0xf58a7e, '블루 블랙': 0x1c2240,
  '애쉬 그레이': 0xa9a39c, '레몬': 0xf5e08a, '에메랄드': 0x1fa774, '와인': 0x7a1f3d, '솜사탕': 0xbfdcf5, '노을': 0xf29a3f, '바다': 0x1f4e9c,
  '밀크티': 0xc9a57b, '딸기우유': 0xf7d3da, '버터크림 블론드': 0xead9a8, '캐시미어 브라운': 0x7a5040, '코퍼': 0xb4502a, '딥 틸': 0x0f5c5c,
  '디지털 라벤더': 0xa996d6, '체리콜라': 0x4a1420, '로즈 브라운': 0x8a4f4a, '아이스 블론드': 0xe9e4da, '모카 무스': 0x80513c, '허니 블론드': 0xd19a3e,
  '세이지 그린': 0x9caf88, '플럼': 0x4b1f4f,
};
const SHINY = {
  '금속 은발': [0x9aa2ad, 0xf2f4f7], '로즈골드': [0xc97d74, 0xf7cdbd], '샴페인 골드': [0xc7a96a, 0xf8e9bd],
  '메탈 블루': [0x33476e, 0x9db4e0], '진주': [0xd8d0cc, 0xfff8f2], '오팔': [0xbfe8dc, 0xe6d9ff],
};
const colorItem = (stops, more, extra) => ({ view: HAIR, set: {}, still: !extra, add: (d) => {
  d.dye(stops, more);
  extra?.(d);
} });
for (const [name, hex] of Object.entries(PLAIN)) COSMETICS[name] = colorItem(solid(hex));
for (const [name, stops] of Object.entries(SHINY)) COSMETICS[name] = colorItem(stops, METAL);
COSMETICS['불꽃 끝'] = colorItem([0xffd23f, 0xff5a1f, 0x3a1c14, 0x2a1712], { emissive: 0x2a0c00 }, (d) =>
  d.sparkles(d.head, 12, [0xffc24a, 0xff7a2a], 0.11, (t, i) => [Math.sin(1.4 + i * 0.3) * 0.5, 1.45 + (i % 4) * 0.08, Math.cos(1.4 + i * 0.57) * 0.45], true));
COSMETICS['별빛'] = colorItem([0xd9c58c, 0xf6ecd2, 0xffffff], { emissive: 0x2c2410 }, (d) =>
  d.sparkles(d.head, 20, [0xffffff, 0xffe9a0], 0.13, (t, i) => {
    const a = 1 + ((i * 2.399) % (TAU - 2));
    return [Math.sin(a) * 0.49, 1.6 + ((i * 0.381) % 0.75), Math.cos(a) * 0.49];
  }, true));

// ───── 헤어 모양 ─────
const at = (geometry) => geometry; // 머리 중심이 원점인 모양
const cap = (from, to, { radius = 0.425, gap = 0, tilt = -0.28, light = () => 1 } = {}) => {
  // 머리에 딱 붙는 짧은 머리. gap 은 얼굴 쪽을 비우는 각도
  const geometry = new THREE.SphereGeometry(radius, 48, 24, Math.PI / 2 + gap / 2, TAU - gap, from, to - from).rotateX(tilt);
  return shade(geometry, light);
};
const speckle = (x, y, z) => 0.72 + 0.28 * Math.abs(Math.sin(x * 190 + y * 170) * Math.sin(z * 210));
const lump = (r, x, y, z) => shade(new THREE.SphereGeometry(r, 14, 10).translate(x, y, z), gloss);
const short = (bangs, side, back, more = {}) => drape({ hem: cut({ bangs, side, back, tips: 0.02 }), tuck: 0.06, ...more });
const tiedCap = (bangs) => drape({ hem: cut({ bangs, side: -0.04, back: -0.22, tips: 0 }), tuck: 0.03 });
const band = (x, y, z, radius) => shade(new THREE.TorusGeometry(radius, 0.032, 10, 28).rotateX(Math.PI / 2 - 0.5).translate(x, y, z), () => 0.6);
const swirl = (size, rows, amount) => Array.from({ length: rows }, (_, i) => {
  const a = i * 2.399;
  const h = 1 - ((i + 0.5) / rows) * 1.25;
  const r = Math.sqrt(1 - h * h) * amount;
  return [size, Math.sin(a) * r, h * amount, Math.cos(a) * r];
}).filter(([, , y, z]) => !(z > 0.2 && y < 0.26)).map(([s, x, y, z]) => lump(s, x, y + 0.02, z - 0.02));
const waves = (amount, often) => (a, y) => overEars(a, y) + amount * Math.sin(y * often + Math.sin(a * 5)) * THREE.MathUtils.smoothstep(-y, 0, 0.16);
// 매끈한 머리에 도는 윤기
const shine = (d) => {
  const spot = d.put(d.head, ball(0.075), light(0xffffff, 0.22), -0.15, 2.17, 0.27);
  spot.scale.set(1.2, 0.55, 0.5);
  spot.rotation.set(-0.7, -0.5, 0.3);
};

// 머리 모양 아이템은 원래 머리를 감추고 새 모양을 씌운다. 색은 내 머리색과 염색을 따른다
const styleItem = (shapes, extra, more = {}) => ({ view: HAIR, set: { ...noHat, hair: 0 }, still: true, add: (d) => {
  d.restyle(shapes());
  extra?.(d);
}, ...more });

Object.assign(COSMETICS, {
  '아이돌 투블럭': styleItem(() => [
    drape({ hem: cut({ bangs: (a) => 0.17 + 0.13 * THREE.MathUtils.clamp(a, -1, 1), side: 0.15, back: 0.04, tips: 0.045 }), tuck: -0.02, volume: (a, y) => 1 + 0.13 * THREE.MathUtils.smoothstep(y, 0.1, 0.4) }),
    cap(0.9, 2.05, { radius: 0.415, gap: 2.2, light: speckle }),
  ]),
  '아이돌 웨이브 장발': styleItem(() => [drape({ hem: cut({ bangs: swept, side: -0.42, back: -0.52, face: 0.9, tips: 0.07 }), flare: 0.12, tuck: 0.1, volume: waves(0.06, 17) })]),
  '하이 포니테일': styleItem(() => [
    tiedCap(swept), band(0, 0.23, -0.42, 0.09),
    strand([[0, 0.25, -0.39], [0, 0.26, -0.57], [0.02, 0.02, -0.65], [0.05, -0.46, -0.55]], 0.165, 0.45),
  ]),
  '트윈테일': styleItem(() => [
    tiedCap(parted),
    ...[-1, 1].flatMap((s) => [band(s * 0.43, 0.05, -0.12, 0.07), strand([[s * 0.39, 0.08, -0.12], [s * 0.54, 0.02, -0.13], [s * 0.56, -0.3, -0.1], [s * 0.48, -0.68, -0.02]], 0.125, 0.35)]),
  ]),
  '양갈래 똥머리': styleItem(() => [tiedCap(straight), lump(0.165, -0.3, 0.38, -0.03), lump(0.165, 0.3, 0.38, -0.03)],
    (d) => [-1, 1].forEach((s) => d.put(d.head, ring(0.115, 0.025), 0xff8fb8, s * 0.25, 2.12, -0.02).rotation.set(Math.PI / 2, s * 0.6, 0))),
  '히피펌': styleItem(() => [drape({ hem: cut({ bangs: parted, side: -0.6, back: -0.68, face: 0.9, tips: 0.05 }), flare: 0.22, tuck: 0.08, volume: waves(0.12, 34) })]),
  '여신 웨이브': styleItem(() => [drape({ hem: cut({ bangs: parted, side: -0.82, back: -1.02, face: 0.9, tips: 0.09 }), flare: 0.2, tuck: 0.08, volume: waves(0.07, 15) })],
    (d) => [-1, 0, 1].forEach((i) => d.put(d.head, ball(0.028), glow(0xffe28a), i * 0.09, 2.19 - Math.abs(i) * 0.02, 0.39))),
  '빡빡이': styleItem(() => [], shine),
  '바코드 머리': styleItem(() => [
    cap(1.2, 2.05, { radius: 0.418, gap: 2.6, light: speckle }),
    ...[-0.16, -0.08, 0, 0.08, 0.16, 0.24].map((z) => {
      const r = Math.sqrt(0.415 ** 2 - (z - 0.04) ** 2);
      return shade(new THREE.TorusGeometry(r, 0.011, 6, 40, Math.PI * 0.7).rotateZ(Math.PI * 0.15).translate(0, 0, z - 0.04), () => 0.85);
    }),
  ], shine),
  '옆머리만 남은 탈모': styleItem(() => [cap(1.15, 2.0, { radius: 0.442, gap: 2.3, tilt: -0.2, light: gloss })], shine),
  '뽀글 파마': styleItem(() => [cap(0, 1.5, { radius: 0.43, light: gloss }), ...swirl(0.13, 56, 0.46)]),
  '뾰족 민머리': styleItem(() => [strand([[0, 0.37, 0.02], [0.01, 0.55, 0.05], [0.05, 0.68, 0.02]], 0.085, 0.2)], shine),
  '까까머리': styleItem(() => [cap(0, 1.45, { radius: 0.412, tilt: -0.34, light: speckle })]),
  '개구쟁이 머리': styleItem(() => [
    short((a) => 0.27 - 0.03 * Math.abs(Math.sin(a * 6)), 0.04, -0.18),
    ...[[-0.16, 0.2, -0.3], [0, 0.24, 0.04], [0.15, 0.16, 0.24], [0.04, -0.08, -0.12]].map(([x, z, lean]) =>
      strand([[x, 0.38, z], [x + lean * 0.2, 0.55, z + 0.04], [x + lean * 0.55, 0.62, z + 0.08]], 0.085, 0.25)),
  ]),
  '모범생 바가지 머리': styleItem(() => [drape({ hem: cut({ bangs: (a) => 0.17 - 0.008 * Math.abs(Math.sin(a * 13)), side: -0.05, back: -0.1, face: 0.95, tips: 0, locks: 0 }), flare: 0, tuck: 0.02, volume: (a, y) => 1.04 + 0.03 * THREE.MathUtils.smoothstep(y, 0, 0.3) })]),
  '대머리 뿔 머리': styleItem(() => [
    cap(1.3, 2.08, { radius: 0.436, gap: 2.5, tilt: -0.22, light: gloss }),
    ...[-1, 1].flatMap((s) => [
      strand([[s * 0.31, -0.02, -0.04], [s * 0.47, 0.16, -0.05], [s * 0.6, 0.38, -0.1], [s * 0.63, 0.7, -0.2]], 0.17, 0.22),
      strand([[s * 0.34, 0.04, -0.16], [s * 0.5, 0.18, -0.24], [s * 0.6, 0.3, -0.34], [s * 0.66, 0.48, -0.42]], 0.11, 0.25),
      strand([[s * 0.36, -0.04, 0.06], [s * 0.5, 0.06, 0.05], [s * 0.6, 0.18, 0.02], [s * 0.7, 0.34, -0.02]], 0.085, 0.25),
    ]),
  ], shine),
  // 내 피부색 그대로 광을 낸 민머리. 윤기와 번쩍임은 머리 겉면에 붙인다
  '반짝 대머리': styleItem(() => [], (d) => {
    d.polish();
    const on = (mesh, x, y, z, lift = 1) => { // (x, y, z) 방향의 머리 겉면에 눕혀 붙인다
      const n = new THREE.Vector3(x, y, z).normalize();
      d.put(d.head, mesh, mesh.userData.material, n.x * 0.4 * lift, HEAD_Y + n.y * 0.38 * lift, n.z * 0.38 * lift)
        .quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    };
    const gloss = (r, sx, sy, material, x, y, z, lift) => {
      const geometry = ball(r).scale(sx, sy, 0.1);
      geometry.userData.material = material;
      on(geometry, x, y, z, lift);
    };
    gloss(0.15, 1.25, 0.72, mist(0xffffff, 0.3), -0.38, 0.8, 0.46, 1.0);
    gloss(0.085, 1.35, 0.68, mist(0xffffff, 0.6), -0.4, 0.8, 0.45, 1.012);
    gloss(0.036, 1.3, 0.8, glow(0xffffff), -0.42, 0.8, 0.43, 1.026);
    gloss(0.022, 1, 1, glow(0xffffff), -0.6, 0.62, 0.5, 1.012);
    gloss(0.07, 1.5, 0.3, mist(0xffffff, 0.45), 0.66, 0.66, -0.36, 1.01);
    // 번쩍 하는 네 갈래 빛
    const glints = [[-0.3, 2.3, 0.3, 0.17], [0.34, 2.24, 0.24, 0.09], [0.06, 2.3, -0.33, 0.1], [-0.42, 2.0, -0.06, 0.07]].map(([x, y, z, r]) => {
      const g = d.group(d.head, x, y, z);
      d.put(g, starShape(r, 0.14, 4), glow(0xffffff));
      d.put(g, starShape(r * 0.55, 0.2, 4), glow(0xfff1a8), 0, 0, 0.004).rotation.z = Math.PI / 4;
      return g;
    });
    d.halo(d.head, 0xfff3c4, 0.85, -0.22, 2.24, 0.26, 0.55);
    d.halo(d.head, 0xffd76a, 1.7, 0, 2.05, -0.62, 0.4); // 뒤통수에 파묻히지 않게 떨어뜨린다
    d.tick((t) => glints.forEach((g, i) => {
      const flash = Math.max(0, Math.sin(t * 2.1 - i * 1.6)) ** 6;
      g.scale.setScalar(0.4 + flash * 0.9);
      g.rotation.z = flash * 0.5;
    }));
  }, { still: false }),
});

// ───── 옷과 신발 ─────
const cloths = new Map(); // 무늬가 있는 옷감은 한 번만 만든다
const fabric = (name, paint, more = {}) => {
  if (!cloths.has(name)) {
    const map = drawn(`cloth-${name}`, 128, paint);
    cloths.set(name, new THREE.MeshStandardMaterial({ map, roughness: 0.5, side: THREE.DoubleSide, ...more }));
  }
  return cloths.get(name);
};
const bands = (hues) => (ctx, c) => {
  const fill = ctx.createLinearGradient(0, 0, c * 2, c * 2);
  hues.forEach((hue, i) => fill.addColorStop(i / (hues.length - 1), hue));
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, c * 2, c * 2);
};
const dots = (base, hue, count, r) => (ctx, c) => {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, c * 2, c * 2);
  ctx.fillStyle = hue;
  for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.arc((i * 47.3) % (c * 2), (i * 29.7 + (i % 7) * 11) % (c * 2), r * (1 + (i % 3) * 0.5), 0, TAU);
    ctx.fill();
  }
};

const CHEST = (d, y, lift = 0) => d.front(y) + lift;
const lapels = (d, color) => [-1, 1].forEach((s) => d.put(d.body, tube([[s * 0.1, 1.41, CHEST(d, 1.4)], [s * 0.085, 1.27, CHEST(d, 1.27, 0.008)], [s * 0.02, 1.1, CHEST(d, 1.1, 0.008)]], 0.024), color));
const bowtie = (d, color) => {
  for (const s of [-1, 1]) d.put(d.body, new THREE.ConeGeometry(0.032, 0.07, 10), color, s * 0.04, 1.375, CHEST(d, 1.375, 0.02)).rotation.z = s * Math.PI / 2;
  d.put(d.body, ball(0.018), color, 0, 1.375, CHEST(d, 1.375, 0.03));
};
const buttons = (d, color, x = 0, ys = [1.0, 1.1, 1.2]) => ys.forEach((y) => d.put(d.body, ball(0.018), color, x, y, CHEST(d, y, 0.012)));
const zip = (d, color, from = 0.09, to = -0.05) => d.put(d.body, tube([[from, 1.34, CHEST(d, 1.34, 0.008)], [(from + to) / 2, 1.15, CHEST(d, 1.15, 0.012)], [to, 0.96, CHEST(d, 0.96, 0.008)]], 0.009), color);
const armRing = (d, color, y, radius = 0.085, width = 0.014) => d.arms.forEach((arm) => d.put(arm, ring(radius, width), color, 0, y, 0).rotation.x = Math.PI / 2);
const waist = (d, color, y, width = 0.022) => d.put(d.body, ring(CHEST(d, y), width), color, 0, y, 0).rotation.x = Math.PI / 2;
const chestDisc = (d, color, r, x, y) => d.put(d.body, ball(r), color, x, y, CHEST(d, y)).scale.set(1, 1, 0.22);
const glitter = (d, hues, count = 16) => d.sparkles(d.body, count, hues, 0.09, (t, i) => {
  const y = 0.92 + ((i * 0.137) % 0.46);
  const a = i * 2.399;
  return [Math.sin(a) * 0.31, y, Math.cos(a) * 0.27];
}, true);
const paintBoth = (d, material) => { d.paint('shirt', material); d.paint('inner', material); };

const WEAR = (set, add, more) => ({ view: BODY, set, add, still: true, ...more });
const tee = (color, deco) => WEAR({ top: 0, outer: 0 }, (d) => { paintBoth(d, color); waist(d, color, 0.93, 0.012); deco?.(d); });
const sweat = (color, trim) => WEAR({ top: 1, outer: 0 }, (d) => { paintBoth(d, color); armRing(d, trim, -0.465, 0.082, 0.018); });
const hoodie = (color) => WEAR({ top: 2, outer: 0 }, (d) => paintBoth(d, color));
const knit = (color, trim, deco) => WEAR({ top: 1, outer: 0 }, (d) => {
  paintBoth(d, color);
  d.put(d.body, ring(0.125, 0.04), trim, 0, 1.415, 0).rotation.x = Math.PI / 2;
  for (const y of [1.03, 1.09]) waist(d, trim, y, 0.008);
  armRing(d, trim, -0.44, 0.084, 0.012);
  deco?.(d);
});
const shirt = (color, button) => WEAR({ top: 3, outer: 0 }, (d) => { paintBoth(d, color); buttons(d, button, 0, [1.0, 1.09, 1.18, 1.27]); });
const cardigan = (color, button) => WEAR({ top: 5, outer: 0 }, (d) => { d.paint('shirt', color); d.paint('inner', 0xfbf6ea); buttons(d, button, 0.06, [0.98, 1.07, 1.16]); });
const windbreaker = (color, accent) => WEAR({ outer: 2 }, (d) => { d.paint('shirt', color); zip(d, accent, 0, 0); armRing(d, accent, -0.25, 0.088); });
const denim = (color) => WEAR({ outer: 1 }, (d) => {
  d.paint('shirt', color);
  for (const s of [-1, 1]) {
    d.put(d.body, box(0.085, 0.022, 0.012), 0xd9a441, s * 0.11, 1.21, CHEST(d, 1.21, -0.008));
    d.put(d.body, box(0.07, 0.06, 0.008), color, s * 0.11, 1.16, CHEST(d, 1.16, -0.012));
    d.put(d.body, ball(0.013), 0xd9a441, s * 0.11, 1.2, CHEST(d, 1.2, 0.004));
  }
  armRing(d, 0xd9a441, -0.46, 0.082, 0.006);
});
const blazer = (color, lapel) => WEAR({ outer: 1 }, (d) => {
  d.paint('shirt', color);
  lapels(d, lapel);
  buttons(d, 0xd9b45a, 0.04, [0.98, 1.07]);
  d.put(d.body, box(0.075, 0.016, 0.012), 0xffffff, -0.12, 1.22, CHEST(d, 1.22, -0.008));
});
const tux = (cloth, satin, more) => WEAR({ outer: 1, pants: 1, bottom: 0 }, (d) => {
  d.paint('shirt', cloth);
  d.paint('inner', 0xffffff);
  d.paint('pants', 0x1b1b22);
  lapels(d, satin);
  bowtie(d, satin);
  buttons(d, 0xf2d27a, 0.045, [0.99, 1.07]);
  more?.(d);
});
const stadium = (body, sleeve, stripe) => WEAR({ outer: 1 }, (d) => {
  d.paint('shirt', body);
  d.sleeves(sleeve);
  waist(d, stripe, 0.93);
  armRing(d, stripe, -0.465, 0.083, 0.02);
  chestDisc(d, stripe, 0.055, -0.11, 1.2);
  d.put(d.body, ring(0.026, 0.008, TAU * 0.75), body, -0.11, 1.2, CHEST(d, 1.2, 0.016)).rotation.z = 0.8;
});
const trench = (color, belt, more) => WEAR({ outer: 3 }, (d) => {
  d.paint('shirt', color);
  waist(d, belt, 1.02, 0.026);
  d.put(d.body, box(0.075, 0.065, 0.02), 0xd9b45a, 0, 1.02, CHEST(d, 1.02, 0.014));
  lapels(d, color);
  more?.(d);
});
const rider = (color, metal) => WEAR({ outer: 2 }, (d) => {
  d.paint('shirt', color);
  lapels(d, color);
  zip(d, metal);
  for (const s of [-1, 1]) d.put(d.body, box(0.09, 0.012, 0.012), metal, s * 0.12, 1.06, CHEST(d, 1.06, -0.004)).rotation.z = s * 0.5;
  d.arms.forEach((arm) => d.put(arm, box(0.07, 0.012, 0.11), metal, 0, -0.01, 0));
});
const shoes = (style, color, deco, set = {}) => ({ view: { turn: 0.7, height: 0.2, distance: 2.1 }, set: { shoes: style, shoeColor: 1, ...set }, still: true, add: (d) => {
  d.paint('shoeColor', color);
  deco?.(d);
} });
const sole = (d, color) => d.legs.forEach((leg) => d.put(leg, ring(0.13, 0.022), color, 0, -0.71, 0.055).rotation.x = Math.PI / 2);
const wing = (d) => d.legs.forEach((leg, i) => {
  const s = i ? 1 : -1;
  for (let k = 0; k < 3; k++) {
    const feather = d.put(leg, ball(0.05), 0xffffff, s * (0.14 + k * 0.012), -0.63 + k * 0.045, -0.02 - k * 0.05);
    feather.scale.set(0.2, 0.55, 2 - k * 0.3);
    feather.rotation.x = 0.35 + k * 0.25;
  }
});

const sequin = (base, hue) => fabric(`sequin-${base}`, dots(base, hue, 90, 1.4), { roughness: 0.3, metalness: 0.35 });
const HOLO = () => fabric('holo', bands(['#ffc2e8', '#c9b6ff', '#9fe8ff', '#b8ffd0', '#fff3a8', '#ffc2e8']), { roughness: 0.2, metalness: 0.3, emissive: 0x241a30 });
const AURORA = () => fabric('aurora', bands(['#ff8fe0', '#8a5cff', '#2fd8ff', '#3dffa0', '#8a5cff', '#ff8fe0']), { roughness: 0.25, metalness: 0.35, emissive: 0x2a1850 });
const GOLDEN = () => fabric('golden', bands(['#f7d774', '#fff2b8', '#d9a62e', '#f7d774', '#b9851c']), { roughness: 0.22, metalness: 0.55, emissive: 0x3a2600 });
const SILVER = () => fabric('silver', bands(['#cfd5de', '#ffffff', '#9aa4b3', '#e8ecf2']), { roughness: 0.2, metalness: 0.55, emissive: 0x202228 });
const PEARL = () => fabric('pearl', bands(['#fffaf2', '#f1e6ff', '#fff0f4', '#e8fbff', '#fffaf2']), { roughness: 0.2, metalness: 0.2, emissive: 0x222026 });

Object.assign(COSMETICS, {
  // 상의
  '딸기우유 후드티': hoodie(0xffc1d5),
  '밤하늘 후드티': hoodie(0x1d2350),
  '코발트 후드티': hoodie(0x1546c8),
  '민트초코 맨투맨': sweat(0xa8e6cf, 0x5a3a28),
  '솜사탕 맨투맨': sweat(0xc9e2f7, 0xffc8e0),
  '퍼플레드 맨투맨': sweat(0x9b1b4b, 0x6d1134),
  '블루베리 니트': knit(0x3f3f9e, 0x2b2b74),
  '말차라떼 니트': knit(0x9fb76a, 0xefe6cc),
  '틸 니트': knit(0x0f766e, 0x0a534e),
  '체리 셔츠': shirt(0xd92f3f, 0xffffff),
  '복숭아 반팔': tee(0xffc9a6),
  '레몬 반팔': tee(0xfbe27a),
  '바나나우유 가디건': cardigan(0xfbe79a, 0x8a6a3a),
  '머스터드 가디건': cardigan(0xd59b1f, 0x5a3a1a),
  '알렉산드라이트 가디건': cardigan(0x17805f, 0xd9b45a),
  '금빛 포인트 니트': knit(0xfaf3e0, 0xd9a62e, (d) => { waist(d, 0xd9a62e, 1.2, 0.012); glitter(d, [0xffd76a], 10); }),
  '블랙 골드 니트': knit(0x17171c, 0xd9a62e, (d) => { waist(d, 0xd9a62e, 1.2, 0.012); glitter(d, [0xffd76a, 0xfff2b8], 14); }),
  '근육 프린트 쫄티': tee(0xf1c29a, (d) => {
    for (const s of [-1, 1]) {
      d.put(d.body, ball(0.085), 0xe0a478, s * 0.08, 1.23, CHEST(d, 1.23, -0.035)).scale.set(1, 0.7, 0.45);
      for (const y of [1.11, 1.04, 0.97]) d.put(d.body, ball(0.038), 0xd8976a, s * 0.042, y, CHEST(d, y, -0.014)).scale.set(1, 0.72, 0.35);
    }
    d.put(d.body, ring(0.11, 0.016), 0x2f3542, 0, 1.415, 0).rotation.x = Math.PI / 2;
  }),
  '하와이안 셔츠 + 반바지': WEAR({ top: 0, outer: 0, bottom: 2 }, (d) => {
    paintBoth(d, fabric('hawaii', (ctx, c) => {
      dots('#1fb5b0', '#ff7a59', 16, 7)(ctx, c);
      ctx.fillStyle = '#fff3a8';
      for (let i = 0; i < 14; i++) ctx.fillRect((i * 53) % (c * 2), (i * 37) % (c * 2), 9, 4);
    }));
    d.paint('pants', 0xf2a65a);
    buttons(d, 0xffffff);
    // 꽃목걸이
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      d.put(d.body, ball(0.034), [0xff5f8f, 0xffd23f, 0xffffff][i % 3], Math.sin(a) * 0.17, 1.37 - Math.max(0, Math.cos(a)) * 0.13, Math.cos(a) * CHEST(d, 1.27, 0.01));
    }
  }),
  '고무장갑 앞치마': WEAR({ top: 0, outer: 0 }, (d) => {
    paintBoth(d, 0xfff6e8);
    const pink = 0xff6f9f;
    d.put(d.body, box(0.24, 0.3, 0.02), pink, 0, 1.11, CHEST(d, 1.11));
    d.put(d.body, cloth(0.2, 0.3, 0.36, 3.6), pink, 0, 0.79, 0).rotation.y = Math.PI;
    d.put(d.body, box(0.11, 0.07, 0.012), 0xffffff, 0, 1.04, CHEST(d, 1.04, 0.016));
    waist(d, 0xffffff, 0.96, 0.016);
    for (const s of [-1, 1]) d.put(d.body, tube([[s * 0.1, 1.26, CHEST(d, 1.26)], [s * 0.11, 1.38, CHEST(d, 1.37)], [s * 0.08, 1.43, 0]], 0.016), pink);
    d.arms.forEach((arm) => {
      d.put(arm, ball(0.11), 0xff8a3d, 0, -0.53, 0).scale.set(0.95, 1.05, 0.95);
      d.put(arm, new THREE.CylinderGeometry(0.092, 0.082, 0.17, 16), 0xff8a3d, 0, -0.41, 0);
    });
  }),
  '바나나 탈': { ...WEAR({ top: 2, outer: 0, hat: 3, bottom: 0 }, (d) => {
    const yellow = mat(0xffd83a, { roughness: 0.45, emissive: 0x3a2c00 });
    const cream = mat(0xfff3bd, { roughness: 0.6, emissive: 0x3a3418 });
    const brown = 0x7a5324;
    paintBoth(d, 0xffd83a);
    d.paint('pants', 0xffd83a);
    // 통통한 몸통
    d.put(d.body, new THREE.LatheGeometry([[0, 0.66], [0.2, 0.68], [0.31, 0.8], [0.34, 1.0], [0.31, 1.2], [0.23, 1.38], [0.14, 1.45]].map(([r, y]) => new THREE.Vector2(r, y)), 32), yellow, 0, 0, 0).scale.z = 0.88;
    // 벗겨져 바깥으로 말린 껍질 네 장: 겉은 노랑, 안은 크림색
    for (const a of [0.78, 2.36, 3.93, 5.5]) {
      const peel = d.group(d.body, Math.sin(a) * 0.24, 1.04, Math.cos(a) * 0.21);
      peel.rotation.y = a;
      const curve = [[0, 0.14, 0], [0, -0.12, 0.19], [0, -0.21, 0.4], [0, -0.05, 0.57]];
      d.put(peel, strand(curve, 0.17, 0.4), yellow, 0, 0, 0).scale.x = 1.25;
      d.put(peel, strand(curve.map(([x, y, z]) => [x, y + 0.085, z - 0.02]), 0.125, 0.4), cream, 0, 0, 0).scale.x = 1.3;
      d.put(peel, ball(0.04), brown, 0, -0.05, 0.57);
    }
    // 동그랗고 두툼한 후드와 굽은 꼭지
    plushHood(d, yellow, cream);
    d.put(d.head, tube([[0, 2.34, -0.04], [0.01, 2.54, -0.05], [0.09, 2.66, -0.05], [0.19, 2.69, -0.05]], 0.095), yellow);
    d.put(d.head, ball(0.1), brown, 0.2, 2.69, -0.05).scale.set(0.8, 1, 1);
    for (const s of [-1, 1]) {
      d.put(d.head, ball(0.072), 0xff9bb0, s * 0.42, 2.02, 0.32).scale.set(1, 0.62, 0.45);
      d.put(d.head, ball(0.042), 0x2b2530, s * 0.15, 2.35, 0.33);
      d.put(d.head, ball(0.014), 0xffffff, s * 0.15 + 0.014, 2.365, 0.368);
    }
    d.put(d.head, ring(0.045, 0.009, Math.PI), brown, 0, 2.32, 0.37).rotation.z = Math.PI;
    d.arms.forEach((arm) => {
      d.put(arm, ball(0.12), yellow, 0, -0.52, 0);
      d.put(arm, ring(0.09, 0.028), cream, 0, -0.43, 0).rotation.x = Math.PI / 2;
    });
  }), view: { turn: 0.35, height: 1.6, distance: 4.8 } },

  // 아우터
  '네온 바람막이': windbreaker(0xd7f542, 0x2f3542),
  '하늘 바람막이': windbreaker(0x8fd0f5, 0xffffff),
  '라바 오렌지 바람막이': windbreaker(0xff5a1f, 0xfff2e0),
  '라벤더 데님재킷': denim(0xb7a3df),
  '블랙 데님재킷': denim(0x23232a),
  '머스터드 데님재킷': denim(0xc99520),
  '버건디 블레이저': blazer(0x7a1830, 0x561022),
  '크림 블레이저': blazer(0xf1e6cc, 0xdccca6),
  '세이지 블레이저': blazer(0x9caf88, 0x7f926d),
  '디지털 라벤더 블레이저': blazer(0xb5a1e0, 0x937fc4),
  '라이더 가죽 재킷': rider(mat(0x1a1a20, { roughness: 0.3, metalness: 0.25 }), 0xc8ccd4),
  '스타디움 점퍼': stadium(0x9e1b32, 0xf6f1e6, 0xf2c14e),
  '네이비 스타디움 점퍼': stadium(0x1d2a57, 0xf6f1e6, 0xf2c14e),
  '롱 트렌치코트': trench(0xc9a877, 0x8a6a45),
  '펄 트렌치': trench(PEARL(), 0xd9c9a8, (d) => glitter(d, [0xffffff, 0xf1e6ff], 10)),
  '실버 라이더': rider(SILVER(), 0x5a6472),
  '와인 턱시도': tux(sequin('#5a0f24', '#c2455f'), 0x2a0710),
  '반짝이 턱시도': tux(sequin('#14141c', '#ffd76a'), 0x0c0c10, (d) => glitter(d, [0xffffff, 0xffd76a], 24)),
  '황금 트렌치': trench(GOLDEN(), 0x6b4a12, (d) => glitter(d, [0xffffff, 0xffe27a], 20)),
  '홀로그램 라이더': WEAR({ outer: 2 }, (d) => { rider(HOLO(), 0xffffff).add(d); glitter(d, [0xffffff, 0xc9b6ff, 0x9fe8ff], 14); }),
  '오로라 턱시도': tux(AURORA(), 0x241a52, (d) => {
    glitter(d, [0xffffff, 0x9fe8ff, 0xff8fe0], 30);
    d.halo(d.body, 0x8a5cff, 1.5, 0, 1.15, -0.25, 0.4);
  }),

  // 신발
  '코발트 스니커즈': shoes(1, 0x1546c8),
  '라바 오렌지 스니커즈': shoes(1, 0xff5a1f),
  '세이지 로퍼': shoes(0, 0x8a9e76, (d) => d.legs.forEach((leg) => d.put(leg, box(0.13, 0.02, 0.035), 0xd9b45a, 0, -0.565, 0.1))),
  '머스터드 부츠': shoes(2, 0xc99520),
  '틸 부츠': shoes(2, 0x0f766e),
  '라벤더 구두': shoes(3, 0xb7a3df),
  '금빛 하이탑': shoes(2, GOLDEN(), (d) => { sole(d, 0xfffaf0); d.legs.forEach((leg) => d.put(leg, box(0.12, 0.018, 0.02), 0xfffaf0, 0, -0.47, 0.085)); }),
  '라이트업 운동화': shoes(1, 0xf5f6fa, (d) => {
    sole(d, glow(0x5fe6ff));
    d.legs.forEach((leg) => d.halo(leg, 0x5fe6ff, 0.45, 0, -0.69, 0.06, 0.55));
  }),
  '날개 운동화': shoes(1, GOLDEN(), wing),
  '로켓 부츠': { ...shoes(2, SILVER(), (d) => d.legs.forEach((leg, i) => {
    const s = i ? 1 : -1;
    d.put(leg, ring(0.135, 0.02), 0xff8a1f, 0, -0.55, 0.015).rotation.x = Math.PI / 2;
    d.put(leg, new THREE.CylinderGeometry(0.055, 0.075, 0.19, 14), 0xe5484d, s * 0.15, -0.52, -0.06);
    d.put(leg, new THREE.ConeGeometry(0.055, 0.09, 14), 0xf5f6fa, s * 0.15, -0.38, -0.06);
    d.put(leg, new THREE.ConeGeometry(0.052, 0.14, 12), glow(0xffa51f), s * 0.15, -0.68, -0.06).rotation.x = Math.PI;
    d.halo(leg, 0xff8a1f, 0.45, s * 0.15, -0.68, -0.06, 0.8);
  })), still: false },
});
// 빛이 은은하게 일렁이는 것만 계속 그린다
COSMETICS['라이트업 운동화'].still = COSMETICS['오로라 턱시도'].still = false;

// ───── 장식: 모자, 머리띠, 안경, 머플러, 가방, 표정, 수염, 피부 ─────
const CROWN = { turn: 0.4, height: 2.08, distance: 3.3 };
const BUST = { turn: 0.3, height: 1.62, distance: 3.2 };
// 기본 모자 모양을 빌려 색만 바꾼다
const baseHat = (hat, color, deco) => ({ view: CROWN, set: { hat }, still: true, add: (d) => {
  if (color !== undefined) d.paint('hatColor', color);
  deco?.(d);
} });
const headwear = (add, more) => ({ view: CROWN, set: noHat, still: true, add, ...more });
const headband = (d, color) => d.put(d.head, ring(0.455, 0.024, Math.PI), color, 0, 1.86, 0);
const ribbed = (d, color, y, r, width = 0.02) => d.put(d.head, ring(r, width), color, 0, y, 0).rotation.x = Math.PI / 2;
const gem = (d, color, x, y, z, size = 0.045, tall = 1.3) => d.put(d.head, new THREE.OctahedronGeometry(size), color, x, y, z).scale.y = tall;
const beret = (color) => headwear((d) => {
  const top = d.put(d.head, ball(0.43), color, 0.05, 2.22, -0.04);
  top.scale.set(1.08, 0.34, 1.05);
  top.rotation.z = -0.18;
  d.put(d.head, new THREE.CylinderGeometry(0.018, 0.024, 0.09, 8), color, 0.08, 2.39, -0.04);
});
const flowers = (hues, center) => headwear((d) => {
  ribbed(d, 0x4f8f4a, 2.14, 0.43, 0.022);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    const x = Math.sin(a) * 0.435;
    const z = Math.cos(a) * 0.435;
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * TAU;
      d.put(d.head, ball(0.033), hues[i % hues.length], x + Math.cos(a) * Math.cos(b) * 0.042, 2.15 + Math.sin(b) * 0.042, z - Math.sin(a) * Math.cos(b) * 0.042);
    }
    d.put(d.head, ball(0.024), center, x * 1.05, 2.15, z * 1.05);
  }
});
const headphones = (d, color, glowing) => {
  headband(d, color);
  for (const s of [-1, 1]) {
    d.put(d.head, new THREE.CylinderGeometry(0.15, 0.15, 0.12, 20), color, s * 0.47, 1.84, 0).rotation.z = Math.PI / 2;
    d.put(d.head, ring(0.1, 0.018), glow(glowing), s * 0.535, 1.84, 0).rotation.y = Math.PI / 2;
  }
};
// 얼굴만 내놓고 머리를 감싸는 동물 모자

// 두툼한 동물 모자: 동그랗게 뚫린 얼굴 자리에 도톰한 테를 두르고, 턱 밑에 방울을 늘어뜨린다
const plush = (add) => headwear(add, { view: { turn: 0.35, height: 2.08, distance: 4 } });
const tall = (add) => headwear(add, { view: { turn: 0.35, height: 2.25, distance: 4.7 } });
const plushHood = (d, color, trim, fluffy = false) => {
  const radius = 0.55;
  const open = 0.79; // 얼굴 자리의 크기
  const rim = radius * Math.sin(open);
  const depth = radius * Math.cos(open) - 0.02;
  d.put(d.head, new THREE.SphereGeometry(radius, 32, 20, 0, TAU, open, Math.PI - open).rotateX(Math.PI / 2), color, 0, 1.87, -0.02);
  d.put(d.head, new THREE.TorusGeometry(rim, 0.088, 10, 40), trim, 0, 1.87, depth);
  if (fluffy) { // 테 둘레의 보송한 털
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU;
      const out = rim + Math.sin(i * 2.4) * 0.028;
      d.put(d.head, ball(0.044 + (i % 3) * 0.007), trim, Math.sin(a) * out, 1.87 + Math.cos(a) * out, depth + Math.cos(i * 3.7) * 0.026);
    }
  }
  for (const s of [-1, 1]) {
    d.put(d.body, tube([[s * 0.09, 1.43, 0.24], [s * 0.11, 1.32, d.front(1.32) + 0.04], [s * 0.1, 1.22, d.front(1.22) + 0.05]], 0.014), trim);
    d.put(d.body, ball(0.06), trim, s * 0.1, 1.18, d.front(1.18) + 0.055);
  }
};

const spectacles = (d, frame, lens, shape) => {
  for (const s of [-1, 1]) {
    const x = s * 0.145;
    if (shape === 'round') {
      d.put(d.head, ring(0.092, 0.014), frame, x, 1.83, 0.43);
      if (lens !== null) d.put(d.head, new THREE.CircleGeometry(0.086, 24), lens, x, 1.83, 0.428);
    } else if (shape === 'square') {
      for (const up of [-1, 1]) {
        d.put(d.head, box(0.2, 0.02, 0.016), frame, x, 1.83 + up * 0.066, 0.43);
        d.put(d.head, box(0.02, 0.14, 0.016), frame, x + up * 0.09, 1.83, 0.43);
      }
    } else if (shape === 'shade') {
      d.put(d.head, ball(0.1), lens, x, 1.83, 0.418).scale.set(1.08, 0.76, 0.2);
      d.put(d.head, box(0.19, 0.018, 0.016), frame, x, 1.9, 0.436);
    } else {
      const make = shape === 'star' ? starShape(0.13, 0.5) : heartShape(0.11);
      d.put(d.head, make, frame, x, 1.83, 0.43);
      d.put(d.head, make.clone().scale(0.62, 0.62, 1), lens, x, 1.83, 0.434);
    }
    d.put(d.head, box(0.016, 0.016, 0.285), frame, s * 0.316, 1.84, 0.31).rotation.y = -s * 0.677;
    d.put(d.head, box(0.016, 0.016, 0.21), frame, s * 0.405, 1.84, 0.1);
  }
  d.put(d.head, box(0.08, 0.018, 0.016), frame, 0, 1.85, 0.435);
};
const eyewear = (frame, lens, shape) => ({ view: HEAD, set: { glasses: 0 }, still: true, add: (d) => spectacles(d, frame, lens, shape) });
const muffler = (color, edge) => ({ view: { turn: 0.3, height: 1.3, distance: 2.6 }, set: { neck: 0 }, still: true, add: (d) => {
  d.put(d.body, ring(0.15, 0.064), color, 0, 1.405, 0).rotation.x = Math.PI / 2;
  d.put(d.body, box(0.11, 0.3, 0.042), color, 0.08, 1.22, d.front(1.22) + 0.02).rotation.z = 0.08;
  d.put(d.body, box(0.115, 0.035, 0.048), edge, 0.07, 1.1, d.front(1.2) + 0.02).rotation.z = 0.08;
} });
const satchel = (bag, flap) => ({ view: BODY, set: {}, still: true, add: (d) => {
  d.put(d.body, tube([[-0.2, 1.4, 0.05], [0.02, 1.18, d.front(1.18)], [0.24, 0.94, 0.17]], 0.02), flap);
  d.put(d.body, box(0.2, 0.17, 0.11), bag, 0.33, 0.87, 0.1);
  d.put(d.body, box(0.21, 0.07, 0.12), flap, 0.33, 0.94, 0.1);
  d.put(d.body, ball(0.022), 0xf2c14e, 0.33, 0.9, 0.17);
} });

const face = (add, more) => ({ view: { turn: 0.2, height: 1.8, distance: 2.3 }, set: {}, still: true, add, ...more });
const newEyes = (add) => face(add, { set: { eyes: -1 } }); // 원래 눈은 감춘다
const stroke = (d, points, color, r = 0.016) => d.put(d.head, tube(points, r), color);
const beard = (add) => ({ view: BUST, set: {}, still: true, add });
const tuft = (d, color, x, y, z, sx, sy, sz, lean = 0) => {
  const m = d.put(d.head, ball(0.1), color, x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.z = lean;
};
// 수염 가닥: 결 색을 가진 끝이 뾰족한 다발. 좌우 한 쌍은 s 로 뒤집는다
const hairy = (color) => mat(color, { vertexColors: true, roughness: 0.65, emissive: color > 0xe00000 && (color & 0xff) > 0xc0 ? 0x2a2a2a : 0x000000 });
const lockOf = (d, color, points, thick, belly = 0.35) => d.put(d.head, strand(points, thick, belly), hairy(color));
const pair = (d, color, points, thick, belly) => [-1, 1].forEach((s) => lockOf(d, color, points.map(([x, y, z]) => [s * x, y, z]), thick, belly));
// 얼굴 겉면의 앞쪽 거리
const cheek = (x, y) => 0.38 * Math.sqrt(Math.max(0.04, 1 - (x / 0.4) ** 2 - ((y - 1.84) / 0.38) ** 2));
// 턱에 붙어 아래로 흘러내리는 한 장. 세로 결과 뾰족한 끝을 넣고, hues 로 위에서 아래로 물들인다
function fleece(d, hues, { bottom, width = 0.24, puff = 0.05, lift = 0, tips = 0.05, side = 0.355, ridges = 21 }) {
  const columns = 72;
  const rows = 30;
  const positions = [];
  const colors = [];
  const index = [];
  const palette = hues.map((h) => new THREE.Color(h));
  const mix = new THREE.Color();
  const low = d.front(Math.max(bottom, 0.95)) + 0.07;
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= columns; i++) {
      const u = (i / columns) * 2 - 1;
      const from = [u * side, 1.648 + 0.16 * u ** 6];
      const to = [u * width, bottom + Math.abs(u) ** 1.7 * (from[1] - bottom) * 0.7];
      const belly = Math.sin(Math.PI * v);
      const groove = Math.sin(u * ridges + Math.sin(v * 7 + u * 3) * 1.4);
      const x = THREE.MathUtils.lerp(from[0], to[0], v) + u * belly * puff * 0.9;
      const y = THREE.MathUtils.lerp(from[1], to[1], v) - tips * v ** 4 * Math.abs(Math.sin(u * ridges * 0.5));
      const z = THREE.MathUtils.lerp(cheek(from[0], from[1]) + 0.012, low - Math.abs(u) * 0.08, v)
        + (puff * belly + 0.016 * groove * Math.min(1, v * 4)) * (1 - u * u * 0.55) + lift;
      positions.push(x, y, z);
      const t = Math.min(0.999, v) * (palette.length - 1);
      mix.copy(palette[Math.floor(t)]).lerp(palette[Math.floor(t) + 1] ?? palette.at(-1), t % 1);
      const light = 0.9 + 0.12 * groove + 0.05 * belly;
      colors.push(mix.r * light, mix.g * light, mix.b * light);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i;
      const b = a + columns + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  d.put(d.head, geometry, mat(0xffffff, { vertexColors: true, roughness: 0.65, emissive: hues[0] > 0xf00000 && (hues[0] & 0xff) > 0xc0 ? 0x2a2a2a : 0x000000 }));
}
// 가운데에서 갈라져 끝이 말려 올라가는 콧수염
const handlebar = (d, color, thick = 0.055, curl = 0.05) => {
  pair(d, color, [[0.005, 1.735, 0.39], [0.09, 1.71, 0.41], [0.19, 1.695, 0.38], [0.265, 1.72, 0.32], [0.28, 1.72 + curl, 0.3]], thick, 0.3);
  pair(d, color, [[0.01, 1.73, 0.395], [0.08, 1.685, 0.405], [0.16, 1.655, 0.375], [0.22, 1.66, 0.33]], thick * 0.7, 0.3);
};

// 산타처럼 동글동글한 털뭉치가 층층이 내려오는 수염
const fluff = (color) => mat(color, { roughness: 0.9, emissive: color, emissiveIntensity: (color & 0xff) > 0xc0 && color > 0xe00000 ? 0.22 : 0.08 });
function puffBeard(d, hues, moustacheHue = hues[0]) {
  const puff = (color, x, y, z, r, sx = 1, sy = 1, sz = 0.82, lean = 0) => {
    const m = d.put(d.head, ball(r * 1.18), fluff(color), x, y, z); // 넉넉히 겹쳐야 구슬이 아니라 털처럼 보인다
    m.scale.set(sx, sy, sz);
    m.rotation.z = lean;
  };
  // 귀밑에서 턱으로
  for (const s of [-1, 1]) for (const [x, y, z, r] of [[0.375, 1.8, 0.1, 0.055], [0.355, 1.7, 0.19, 0.07], [0.31, 1.6, 0.25, 0.088]]) puff(hues[0], s * x, y, z, r);
  [
    [1.585, 0.33, 0.092, [-0.21, -0.07, 0.07, 0.21]],
    [1.47, 0.35, 0.1, [-0.24, -0.09, 0.09, 0.24]],
    [1.355, 0.36, 0.098, [-0.17, 0, 0.17]],
    [1.25, 0.36, 0.09, [-0.08, 0.08]],
    [1.165, 0.36, 0.072, [0]],
  ].forEach(([y, z, r, xs], row) => xs.forEach((x, i) => puff(hues[row], x, y + Math.abs(x) * 0.12, z + (i % 2) * 0.012, r)));
  // 도톰하게 말려 올라간 콧수염
  for (const s of [-1, 1]) {
    puff(moustacheHue, s * 0.092, 1.705, 0.425, 0.082, 1.4, 0.72, 0.75, -s * 0.22);
    puff(moustacheHue, s * 0.2, 1.7, 0.39, 0.055, 1.25, 0.75, 0.75, s * 0.25);
    puff(moustacheHue, s * 0.262, 1.732, 0.35, 0.032);
  }
}

const skinned = (material, deco, more) => ({ view: { turn: 0.35, height: 1.5, distance: 3.8 }, set: {}, still: true, add: (d) => {
  d.paint('skin', material());
  deco?.(d);
}, ...more });

Object.assign(COSMETICS, {
  // 일반 모자
  '딸기 비니': baseHat(4, 0xff4f6d),
  '코발트 비니': baseHat(4, 0x1546c8),
  '민트 볼캡': baseHat(1, 0xa8e6cf),
  '체리 볼캡': baseHat(1, 0xd92f3f),
  '딥 틸 볼캡': baseHat(1, 0x0f766e),
  '병아리 버킷햇': baseHat(2, 0xffd83a),
  '하늘 버킷햇': baseHat(2, 0x5cc8ef),
  '머스터드 버킷햇': baseHat(2, 0xd59b1f),
  '세이지 버킷햇': baseHat(2, 0x9caf88),
  '라벤더 베레모': beret(0xb7a3df),
  '버터 베레모': beret(0xf6e3a1),
  // 일반 안경
  '빨간 동그란 안경': eyewear(0xe0364a, null, 'round'),
  '라벤더 동그란 안경': eyewear(0xa68ae0, null, 'round'),
  '민트 동그란 안경': eyewear(0x3fc9a0, null, 'round'),
  '골드 사각 안경': eyewear(0xd9a62e, null, 'square'),
  '코발트 사각 안경': eyewear(0x1546c8, null, 'square'),
  '핑크 선글라스': eyewear(0xff5f9e, 0x7a1f5c, 'shade'),
  '블루 미러 선글라스': eyewear(0x3a4560, 0x3fa9ff, 'shade'),
  '틸 선글라스': eyewear(0x0f766e, 0x0b2f30, 'shade'),
  // 일반 머플러, 가방
  '빨간 머플러': muffler(0xd92f3f, 0xf7f3ea),
  '하늘 머플러': muffler(0x8fd0f5, 0xffffff),
  '레몬 머플러': muffler(0xfbe27a, 0xffffff),
  '퍼플레드 머플러': muffler(0x9b1b4b, 0xf7d3da),
  '세이지 머플러': muffler(0x9caf88, 0xf1ead8),
  '머스터드 머플러': muffler(0xd59b1f, 0x6a4a14),
  '민트 크로스백': satchel(0xa8e6cf, 0x4fae8c),
  '핑크 크로스백': satchel(0xffb7d0, 0xe0668f),
  '코발트 크로스백': satchel(0x1f5ad8, 0x123a94),
  '라벤더 크로스백': satchel(0xc7b3e8, 0x8a70c4),
  '버터 크로스백': satchel(0xfbe79a, 0xc9a23a),

  // 레어
  '꽃 화관': flowers([0xff8fb8, 0xfff0f5, 0xc7a6ff], 0xffd23f),
  '해바라기 화관': flowers([0xffc21f], 0x5a3418),
  '별 선글라스': eyewear(0xff5f9e, 0x5a1640, 'star'),
  '은빛 별 선글라스': eyewear(0xcfd8e6, 0x5fd0ff, 'star'),
  '보라 하트 안경': eyewear(0x8a3ffc, 0xe0b8ff, 'heart'),
  '토끼 귀 머리띠': headwear((d) => {
    headband(d, 0xf7f3ea);
    for (const s of [-1, 1]) {
      const ear = d.group(d.head, s * 0.18, 2.46, 0);
      ear.rotation.z = -s * 0.2;
      d.put(ear, ball(0.1), 0xf7f3ea).scale.set(0.8, 2.3, 0.45);
      d.put(ear, ball(0.06), 0xffb0c4, 0, 0, 0.038).scale.set(0.7, 2.7, 0.3);
    }
  }),
  '꼬마 악마 뿔': headwear((d) => {
    headband(d, 0x1c1c22);
    for (const s of [-1, 1]) d.put(d.head, new THREE.ConeGeometry(0.07, 0.2, 14), 0xd9263a, s * 0.24, 2.33, 0.02).rotation.z = -s * 0.45;
  }),
  '새싹 머리핀': headwear((d) => {
    d.put(d.head, new THREE.CylinderGeometry(0.014, 0.018, 0.2, 8), 0x3f8f4a, 0, 2.34, 0);
    for (const s of [-1, 1]) {
      const leaf = d.put(d.head, ball(0.075), 0x7ed957, s * 0.075, 2.45, 0);
      leaf.scale.set(1.2, 0.4, 0.75);
      leaf.rotation.z = s * 0.45;
    }
  }),
  '리본 머리띠': headwear((d) => {
    headband(d, 0xd92f3f);
    for (const s of [-1, 1]) {
      const loop = d.put(d.head, ring(0.085, 0.045), 0xe0364a, 0.13 + s * 0.12, 2.34, 0.08);
      loop.scale.set(1.15, 0.85, 1);
      loop.rotation.z = s * 0.3;
    }
    d.put(d.head, ball(0.06), 0xc22a3d, 0.13, 2.33, 0.1);
  }),
  '흰 고양이 귀': baseHat(8, 0xfaf7f0),
  'RGB 게이밍 헤드셋': headwear((d) => {
    headphones(d, 0x1c1c24, 0x39ffc0);
    [0xff4f6d, 0xffd23f, 0x39ffc0, 0x3fa9ff, 0xb46bff].forEach((hue, i) => d.put(d.head, ball(0.03), glow(hue), Math.cos(0.5 + i * 0.535) * 0.47, 1.86 + Math.sin(0.5 + i * 0.535) * 0.47, 0.01));
  }),

  // 에픽 모자

  // 전설 모자
  '마왕의 뿔': headwear((d) => {
    const horn = mat(0x23121c, { roughness: 0.2, metalness: 0.55, emissive: 0x3a0612 });
    for (const s of [-1, 1]) {
      d.put(d.head, strand([[s * 0.26, 0.3, 0.04], [s * 0.58, 0.44, 0.02], [s * 0.66, 0.74, 0], [s * 0.5, 0.98, -0.03]], 0.11, 0.12), horn, 0, HEAD_Y, 0);
      for (const [x, y] of [[0.45, 2.21], [0.59, 2.42]]) d.put(d.head, ring(0.09, 0.016), glow(0xff3048), s * x, y, 0.02).rotation.set(Math.PI / 2, s * 0.8, 0);
      d.halo(d.head, 0xff2a48, 0.65, s * 0.5, 2.82, 0, 0.75);
    }
    gem(d, glow(0xff3048), 0, 2.19, 0.4, 0.06);
  }, { still: false }),
  '공룡 모자': plush((d) => {
    const green = 0x63c46a;
    const belly = 0xd8f29a;
    plushHood(d, green, belly);
    // 모자 위의 커다란 눈
    for (const s of [-1, 1]) {
      d.put(d.head, ball(0.15), green, s * 0.23, 2.36, 0.12);
      d.put(d.head, ball(0.105), 0xffffff, s * 0.23, 2.375, 0.21);
      d.put(d.head, ball(0.066), 0x22232b, s * 0.215, 2.375, 0.29);
      d.put(d.head, ball(0.024), 0xffffff, s * 0.215 + 0.028, 2.405, 0.35);
      d.put(d.head, ball(0.012), 0xffffff, s * 0.215 - 0.02, 2.35, 0.352);
      d.put(d.head, ball(0.072), 0xff9bb0, s * 0.42, 2.02, 0.31).scale.set(1, 0.62, 0.45);
      d.put(d.head, ball(0.018), 0x2f7a3c, s * 0.055, 2.31, 0.475);
    }
    // 얼굴 위쪽의 동글동글한 이빨
    for (const a of [-0.72, -0.36, 0, 0.36, 0.72]) {
      const tooth = d.put(d.head, new THREE.ConeGeometry(0.047, 0.105, 14), mat(0xffffff, { emissive: 0x777777 }), Math.sin(a) * 0.37, 1.86 + Math.cos(a) * 0.37 - 0.052, 0.4);
      tooth.rotation.z = Math.PI - a;
    }
    // 정수리에서 등으로 이어지는 통통한 뿔
    [[0.4, 0.13], [1.05, 0.15], [1.7, 0.14], [2.3, 0.11]].forEach(([a, size]) => {
      const spike = d.group(d.head, 0, 1.87 + Math.cos(a) * 0.56, -0.02 - Math.sin(a) * 0.55);
      spike.rotation.x = -a;
      d.put(spike, new THREE.ConeGeometry(size * 0.75, size * 1.3, 18), 0xffb340, 0, size * 0.45, 0).scale.x = 0.75;
      d.put(spike, ball(size * 0.2), 0xffb340, 0, size * 1.06, 0).scale.x = 0.75;
    });
    for (const [x, y, z, r] of [[-0.45, 2.22, -0.14, 0.07], [0.5, 2.06, -0.12, 0.055], [0.33, 2.29, -0.29, 0.06], [-0.3, 1.86, -0.47, 0.075], [0.22, 1.72, -0.49, 0.05]]) d.put(d.head, ball(r), 0x3f9e52, x, y, z).scale.setScalar(0.85);
  }),
  '토끼 귀 모자': tall((d) => {
    const white = 0xfffaf4;
    const pink = 0xffadc4;
    plushHood(d, white, 0xfff1ea, true);
    // 도톰한 귀. 오른쪽은 끝이 살짝 접혔다
    for (const s of [-1, 1]) {
      const ear = d.group(d.head, s * 0.21, 2.34, -0.05);
      ear.rotation.z = -s * 0.2;
      if (s < 0) {
        d.put(ear, ball(0.135), white, 0, 0.31, 0).scale.set(1, 2.55, 0.62);
        d.put(ear, ball(0.078), pink, 0, 0.32, 0.066).scale.set(1, 3.3, 0.35);
      } else {
        const bend = [[0, 0, 0], [0.01, 0.3, 0], [0.07, 0.5, 0.02], [0.21, 0.51, 0.05], [0.29, 0.38, 0.07]];
        d.put(ear, tube(bend, 0.115), white).scale.z = 0.7;
        d.put(ear, ball(0.115), white, 0.29, 0.38, 0.049).scale.z = 0.7;
        d.put(ear, tube([[0, 0.08, 0.075], [0.012, 0.3, 0.078], [0.07, 0.48, 0.1]], 0.045), pink).scale.z = 1;
      }
    }
    // 모자에 달린 얼굴
    for (const s of [-1, 1]) {
      d.put(d.head, ball(0.043), 0x2b2530, s * 0.15, 2.365, 0.265);
      d.put(d.head, ball(0.015), 0xffffff, s * 0.15 + 0.016, 2.382, 0.303);
      d.put(d.head, ball(0.075), pink, s * 0.42, 2.04, 0.31).scale.set(1, 0.62, 0.45);
      for (const lift of [-0.022, 0.022]) d.put(d.head, tube([[s * 0.075, 2.315 + lift * 0.4, 0.34], [s * 0.18, 2.312 + lift, 0.33], [s * 0.28, 2.3 + lift * 1.6, 0.28]], 0.006), 0xc9a9a0);
    }
    d.put(d.head, heartShape(0.036), 0xff6f95, 0, 2.325, 0.362);
    // 귀 밑의 리본
    for (const s of [-1, 1]) d.put(d.head, ball(0.072), 0xff7fa3, -0.26 + s * 0.074, 2.46, 0.11).scale.set(1.15, 0.8, 0.55);
    d.put(d.head, ball(0.037), 0xe85d84, -0.26, 2.46, 0.15);
    d.put(d.head, ball(0.14), white, 0, 1.62, -0.52);
  }),

  // 표정
  '아잉눈 >_<': newEyes((d) => {
    for (const s of [-1, 1]) stroke(d, [[s * 0.2, 1.885, 0.36], [s * 0.09, 1.835, 0.405], [s * 0.2, 1.785, 0.36]], 0x2b2b33);
  }),
  '하트눈': newEyes((d) => {
    for (const s of [-1, 1]) d.put(d.head, heartShape(0.085), glow(0xff3b6f), s * 0.14, 1.835, 0.4);
  }),
  '빙글빙글 눈 @_@': newEyes((d) => {
    for (const s of [-1, 1]) {
      d.put(d.head, new THREE.CircleGeometry(0.095, 24), 0xffffff, s * 0.145, 1.83, 0.392);
      stroke(d, Array.from({ length: 30 }, (_, i) => {
        const a = (i / 29) * TAU * 2.4;
        const r = 0.008 + (i / 29) * 0.075;
        return [s * 0.145 + Math.cos(a) * r, 1.83 + Math.sin(a) * r, 0.405];
      }), 0x2b2b33, 0.009);
    }
  }),
  '콧물 · 침': face((d) => {
    const snot = mat(0x9fdcff, { transparent: true, opacity: 0.85, roughness: 0.1 });
    stroke(d, [[0.035, 1.76, 0.39], [0.05, 1.69, 0.405], [0.055, 1.63, 0.39]], snot, 0.018);
    d.put(d.head, ball(0.045), snot, 0.055, 1.615, 0.39);
    stroke(d, [[-0.05, 1.66, 0.37], [-0.065, 1.6, 0.38], [-0.065, 1.56, 0.36]], snot, 0.012);
    d.put(d.head, ball(0.026), snot, -0.065, 1.55, 0.36);
  }),
  '눈물 폭포 ㅠㅠ': newEyes((d) => {
    const tear = mat(0x6fc8ff, { transparent: true, opacity: 0.82, roughness: 0.1, emissive: 0x0d5a9e });
    for (const s of [-1, 1]) {
      stroke(d, [[s * 0.07, 1.86, 0.395], [s * 0.21, 1.86, 0.375]], 0x2b2b33);
      stroke(d, [[s * 0.14, 1.86, 0.39], [s * 0.14, 1.8, 0.4]], 0x2b2b33);
      stroke(d, [[s * 0.15, 1.8, 0.39], [s * 0.2, 1.68, 0.4], [s * 0.21, 1.45, 0.36], [s * 0.2, 1.2, 0.32]], tear, 0.042);
      for (const [x, y] of [[0.2, 1.17], [0.27, 1.11], [0.15, 1.1]]) d.put(d.head, ball(0.045), tear, s * x, y, 0.33);
    }
    d.sparkles(d.head, 10, [0x9fdcff, 0xffffff], 0.08, (t, i) => [(i % 2 ? 1 : -1) * (0.17 + (i % 3) * 0.05), 1.12 + ((i * 0.13) % 0.25), 0.4], true);
  }),

  // 수염
  '산타 수염': beard((d) => {
    const white = 0xffffff;
    puffBeard(d, [white, white, white, white, 0xf2f6ff]);
    for (const s of [-1, 1]) for (const [x, y, r] of [[0.08, 1.955, 0.036], [0.14, 1.975, 0.046], [0.205, 1.955, 0.033]]) d.put(d.head, ball(r), fluff(white), s * x, y, 0.385 - (x - 0.08) * 0.28);
  }),
  '산적 수염': beard((d) => {
    const dark = 0x4a2a17;
    puffBeard(d, [0x5a3620, dark, dark, 0x3d2213, 0x3d2213]);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) d.put(d.head, ball(0.05 - k * 0.006), fluff(dark), s * (0.11 + k * 0.01), 1.24 - k * 0.07, 0.4);
      d.put(d.head, ring(0.032, 0.015), 0xf2b233, s * 0.133, 1.06, 0.4).rotation.x = Math.PI / 2;
      d.put(d.head, ball(0.04), fluff(dark), s * 0.135, 1.015, 0.4);
    }
    for (const s of [-1, 1]) for (const [x, y, r] of [[0.08, 1.96, 0.038], [0.14, 1.985, 0.046], [0.21, 1.975, 0.032]]) d.put(d.head, ball(r), fluff(dark), s * x, y, 0.385 - (x - 0.08) * 0.28);
  }),
  '무지개 수염': beard((d) => {
    puffBeard(d, [0xff6fa0, 0xffa24a, 0xffe04a, 0x5fe08a, 0x4fbcff], 0xff6fa0);
    d.put(d.head, ball(0.065), fluff(0xa87bff), 0, 1.09, 0.4);
    for (const [x, y, r] of [[-0.2, 1.52, 0.04], [0.18, 1.4, 0.034], [0.02, 1.24, 0.03]]) d.put(d.head, starShape(r, 0.32, 4), glow(0xffffff), x, y, 0.49);
  }),
  '도사 수염': { view: { turn: 0.3, height: 1.48, distance: 3.9 }, set: {}, still: true, add: (d) => {
    for (const s of [-1, 1]) for (const [x, y, z, r] of [[0.29, 1.65, 0.24, 0.07], [0.19, 1.59, 0.31, 0.078]]) d.put(d.head, ball(r), fluff(0xfdfdf8), s * x, y, z).scale.z = 0.8;
    const white = 0xf7f7f0;
    fleece(d, [white, white, 0xd6dfe8], { bottom: 0.98, width: 0.09, puff: 0.04, tips: 0.13, side: 0.24, ridges: 17 });
    for (const [x, end] of [[0.03, 0.9], [0.075, 1.03]]) pair(d, white, [[x, 1.56, 0.4], [x + 0.035, 1.32, 0.36], [x - 0.01, 1.12, 0.37], [x + 0.03, end, 0.35]], 0.028, 0.3);
    // 가슴까지 흘러내리는 콧수염과 눈썹
    pair(d, white, [[0.005, 1.74, 0.39], [0.13, 1.72, 0.4], [0.24, 1.6, 0.36], [0.27, 1.4, 0.34], [0.33, 1.22, 0.3], [0.4, 1.17, 0.27]], 0.042, 0.2);
    pair(d, white, [[0.05, 1.95, 0.395], [0.16, 2.0, 0.39], [0.29, 1.95, 0.32], [0.39, 1.8, 0.24], [0.42, 1.62, 0.2]], 0.038, 0.2);
    d.put(d.head, ball(0.032), 0xf7f7f0, 0, 1.585, 0.425);
  } },

  // 피부
  '금빛 피부': skinned(() => mat(0xf2c14e, { metalness: 0.55, roughness: 0.25, emissive: 0x4a3000 }), (d) => glitter(d, [0xffffff, 0xffe27a], 18)),
  '외계인 초록 피부': skinned(() => mat(0x8fd14f, { roughness: 0.6 })),
  '청록 피부': skinned(() => mat(0x3fc4b4, { roughness: 0.6 })),
  '핑크 피부': skinned(() => mat(0xff9fc0, { roughness: 0.6 })),
  '새하얀 피부': skinned(() => mat(0xfbfbff, { roughness: 0.6 })),
});

// ───── 이펙트: 발밑 원, 잔상, 후광, 날개·망토, 그 밖의 효과 ─────
// 눈 위에서도 보이도록 빛을 더하는 재질 대신 스스로 빛나는 재질을 쓴다
const FLOOR = { turn: 0.45, height: 0.9, distance: 4.8 };
const TRAIL = { turn: 1.1, height: 0.9, distance: 5.2 };
const ABOVE = { turn: 0.3, height: 1.95, distance: 4 };
const WINGS = { turn: 2.75, height: 1.45, distance: 5.6 };
const effect = (view, add) => ({ view, set: {}, add });
const quiet = (view, add) => ({ view, set: {}, still: true, add });
const flat = (mesh) => { mesh.rotation.x = Math.PI / 2; return mesh; };

const floorRing = (hues) => effect(FLOOR, (d) => {
  flat(d.put(d.figure, ring(0.62, 0.022), glow(hues[0]), 0, 0.07, 0));
  flat(d.put(d.figure, ring(0.47, 0.01), glow(hues[1]), 0, 0.07, 0));
  d.swarm(d.figure, starShape(0.06, 0.3, 4), glow(hues[0]), 8, (t, i, one) => {
    const a = (i / 8) * TAU + 0.3;
    one.position.set(Math.sin(a) * 0.62, 0.17, Math.cos(a) * 0.62);
    one.scale.setScalar(0.4 + 0.9 * Math.abs(Math.sin(t * 1.6 + i * 1.3)));
  });
});
const stepTrail = (hues, make) => effect(TRAIL, (d) => hues.forEach((hue, c) => {
  d.swarm(d.figure, make(), glow(hue), 7, (t, n, one) => {
    const i = n * hues.length + c;
    const total = 7 * hues.length;
    const k = (i / total + t * 0.16) % 1;
    one.position.set(Math.sin(i * 5.1) * 0.24, 0.16 + Math.abs(Math.sin(i * 3.3)) * 0.55, -0.25 - k * 1.5);
    one.scale.setScalar((1 - k) * 1.3);
    one.rotation.set(0.2, i, t + i);
  });
}));
const dot = () => ball(0.05);
const star = () => starShape(0.09, 0.45);
const headRing = (color, more) => quiet(ABOVE, (d) => {
  flat(d.put(d.head, ring(0.3, 0.032), glow(color), 0, 2.52, 0));
  d.halo(d.head, color, 0.95, 0, 2.52, 0, 0.45);
  more?.(d);
});

const cape = (outer, lining, trim) => quiet(BACK, (d) => drapedCape(d, outer, lining, trim));

Object.assign(COSMETICS, {
  // 발밑 반짝이 원
  '민트 반짝이 원': floorRing([0x3fe0b0, 0xbdfbe2]),
  '핑크 반짝이 원': floorRing([0xff6fae, 0xffc4dd]),
  '하늘 반짝이 원': floorRing([0x4fb8ff, 0xc4e8ff]),
  '보라 반짝이 원': floorRing([0x9a6bff, 0xd9c8ff]),
  '레몬 반짝이 원': floorRing([0xffd21f, 0xfff0a0]),
  '루비 반짝이 원': floorRing([0xe0244a, 0xff8fa3]),
  '눈꽃 반짝이 원': floorRing([0x9fd8ff, 0xffffff]),
  '새싹 반짝이 원': floorRing([0x66c93a, 0xc9f0a0]),
  '한밤 반짝이 원': floorRing([0x27306e, 0x8a9cff]),
  '사탕 반짝이 원': floorRing([0xff8fd0, 0x7fe0ff]),
  '코랄 반짝이 원': floorRing([0xff7a62, 0xffc0ae]),
  '발밑 반짝이 원': effect(FLOOR, (d) => {
    d.circle(0xffb02e, 0.95);
    flat(d.put(d.figure, ring(0.8, 0.02), glow(0xffd76a), 0, 0.08, 0));
    d.sparkles(d.figure, 24, [0xffd76a, 0xff9fd8, 0x9fdcff], 0.13, (t, i, k) => [Math.sin(i * 2.4) * 0.75, 0.1 + k * 0.6, Math.cos(i * 2.4) * 0.75]);
  }),

  // 잔상
  '벚꽃 잔상': stepTrail([0xffa8c8, 0xffd9e6], dot),
  '바다 잔상': stepTrail([0x1f8ad0, 0x7fd8ff], dot),
  '레몬 잔상': stepTrail([0xffd21f, 0xfff0a0], dot),
  '민트 잔상': stepTrail([0x3fe0b0, 0xbdfbe2], dot),
  '보라 잔상': stepTrail([0x9a6bff, 0xd9c8ff], dot),
  '불꽃 잔상': stepTrail([0xff4f1a, 0xffc21f], () => new THREE.ConeGeometry(0.05, 0.14, 8)),
  '눈송이 잔상': stepTrail([0x9fd8ff, 0xffffff], () => new THREE.OctahedronGeometry(0.06)),
  '무지개 잔상': stepTrail([0xff4f6d, 0xffa02a, 0xffd83a, 0x55d66a, 0x3fa9ff, 0x9a6bff], dot),
  '황금 잔상': stepTrail([0xe0a81f, 0xffe27a], () => new THREE.OctahedronGeometry(0.06)),
  '사탕 잔상': stepTrail([0xff5f9e, 0xffffff, 0x5fd0ff], () => new THREE.TorusGeometry(0.04, 0.022, 8, 16)),
  '걸을 때 별 잔상': stepTrail([0xffd21f, 0xff9fd8, 0x7fd8ff], star),

  // 후광
  '은빛 후광': headRing(0xcfd8e6),
  '로즈골드 후광': headRing(0xf2a58c),
  '민트 후광': headRing(0x5fe0b8),
  '네온 후광': headRing(0xff3fd0, (d) => flat(d.put(d.head, ring(0.36, 0.014), glow(0x3fe6ff), 0, 2.52, 0))),
  '머리 위 작은 후광': quiet(ABOVE, (d) => {
    flat(d.put(d.head, ring(0.19, 0.035), glow(0xffc21f), 0, 2.48, 0));
    d.halo(d.head, 0xffd76a, 0.8, 0, 2.48, 0, 0.7);
  }),
  '두둥 후광': effect(),

  // 날개
  '천사 날개': quiet(WINGS),
  '불사조 날개': effect(WINGS),
  '박쥐 날개': quiet(WINGS),
  '얼음 결정 날개': quiet(WINGS),

  // 망토
  '히어로 망토': cape(0xd9232e, 0x8f1520, 0xf2c14e),
  '밤하늘 망토': cape(0x243070, 0x6a7ae0, 0xaab8ff),
  '흑기사 망토': cape(0x26262e, 0x8a1c28, 0x9aa2ad),
  '로열 퍼플 망토': cape(0x55228c, 0xc02a6a, 0xf2c14e),

  // 그 밖의 효과
  '공전 구슬': effect(AROUND, (d) => [0xff6fae, 0x5fd0ff, 0xffd21f].forEach((hue, i) => {
    const orb = d.group(d.figure);
    d.put(orb, ball(0.085), glow(hue));
    d.halo(orb, hue, 0.45, 0, 0, 0, 0.7);
    d.tick((t) => {
      const a = t * 1.3 + (i / 3) * TAU;
      orb.position.set(Math.sin(a) * 0.65, 1.2 + 0.18 * Math.sin(a * 2), Math.cos(a) * 0.65);
    });
  })),
  '반딧불': effect(AROUND, (d) => Array.from({ length: 9 }, (_, i) => {
    const bug = d.group(d.figure);
    d.put(bug, ball(0.028), glow(0xc8e82a));
    d.halo(bug, 0xd6ff5a, 0.34, 0, 0, 0, 0.75);
    d.tick((t) => bug.position.set(Math.sin(i * 2.4 + t * 0.4) * (0.5 + (i % 3) * 0.17), 0.5 + ((i * 0.23) % 1.6) + 0.12 * Math.sin(t * 1.7 + i), Math.cos(i * 1.7 + t * 0.5) * 0.55));
  })),
  '졸음 Zzz': effect(ABOVE, (d) => [0, 1, 2].forEach((i) => {
    const z = d.put(d.head, shape([[-0.1, 0.1], [0.1, 0.1], [0.1, 0.06], [-0.04, -0.06], [0.1, -0.06], [0.1, -0.1], [-0.1, -0.1], [-0.1, -0.06], [0.04, 0.06], [-0.1, 0.06]]), glow(0x4a78e0), 0, 2.4, 0);
    d.tick((t) => {
      const k = (t * 0.28 + i / 3) % 1;
      z.position.set(0.25 + k * 0.4, 2.25 + k * 0.75, 0.1);
      z.scale.setScalar(0.45 + k * 0.9);
    });
  })),
  '꽃잎 흩날림': effect(AROUND, (d) => [0xffa8c8, 0xffd9e6].forEach((hue, c) => d.swarm(d.figure, shape([[0, -0.06], [0.04, 0], [0.025, 0.055], [0, 0.04], [-0.025, 0.055], [-0.04, 0]]), glow(hue), 12, (t, n, one) => {
    const i = n * 2 + c;
    const k = (i / 24 + t * 0.12) % 1;
    one.position.set(Math.sin(i * 2.4 + t * 0.5) * (0.4 + (i % 5) * 0.13), 2.6 - k * 2.5, Math.cos(i * 1.9) * 0.6);
    one.rotation.set(t * 2 + i, i, t + i);
  }))),
  '칼바람 샤샤샥': effect(AROUND, (d) => [0, 1, 2, 3, 4].forEach((i) => {
    const cut = d.group(d.figure, 0, 0.4 + i * 0.4, 0);
    flat(d.put(cut, ring(0.62 + (i % 2) * 0.14, 0.02, Math.PI * 0.55), glow(i % 2 ? 0x7fd8ff : 0xeaf6ff))).rotation.y = (i - 2) * 0.12;
    flat(d.put(cut, ring(0.54, 0.008, Math.PI * 0.35), glow(0x5fb8ff), 0, -0.05, 0));
    d.tick((t) => {
      cut.rotation.y = -t * (3.4 + i * 0.3) - i * 1.9;
      cut.scale.setScalar(0.8 + 0.3 * Math.abs(Math.sin(t * 3 + i * 1.3)));
    });
  })),
  '번개 지지직': effect(AROUND),
  '은하 소용돌이': effect({ turn: 0.4, height: 0.9, distance: 5.4 }, (d) => {
    [0x6a4bff, 0xff7ad9, 0x5fd0ff].forEach((hue, arm) => d.swarm(d.figure, ball(0.045), glow(hue), 16, (t, i, one) => {
      const k = i / 16;
      const a = (arm / 3) * TAU + k * 4.6 + t * 1.1;
      const r = 0.22 + k * 0.85;
      one.position.set(Math.sin(a) * r, 0.1 + 0.05 * Math.sin(k * 9 + t * 2), Math.cos(a) * r);
      one.scale.setScalar(1.3 - k * 0.8);
    }));
    d.halo(d.figure, 0x8a5cff, 2.4, 0, 0.25, 0, 0.6);
    d.sparkles(d.figure, 22, [0xffffff, 0xc9b6ff], 0.13, (t, i, k) => [Math.sin(i * 2.4 + t) * 0.7, 0.1 + k * 1.3, Math.cos(i * 2.4 + t) * 0.7]);
  }),
  '김 모락모락': effect(ABOVE, (d) => d.swarm(d.head, ball(0.08), mist(0xc9d6e8, 0.6), 12, (t, i, one) => {
    const k = (i / 12 + t * 0.22) % 1;
    one.position.set(((i % 3) - 1) * 0.2 + Math.sin(t * 2 + i) * 0.07 * k, 2.3 + k * 0.75, -0.02);
    one.scale.setScalar(Math.sin(k * Math.PI) * 1.25);
  })),
  '오라 기둥': effect({ turn: 0.35, height: 1.3, distance: 5.4 }, (d) => {
    d.put(d.figure, new THREE.CylinderGeometry(0.62, 0.62, 2.7, 32, 1, true), mist(0xffd04a, 0.2), 0, 1.4, 0);
    d.put(d.figure, new THREE.CylinderGeometry(0.5, 0.5, 2.3, 32, 1, true), mist(0xffe98a, 0.18), 0, 1.2, 0);
    flat(d.put(d.figure, ring(0.64, 0.028), glow(0xffc21f), 0, 0.07, 0));
    d.swarm(d.figure, box(0.018, 0.16, 0.018), glow(0xffd21f), 16, (t, i, one) => {
      const k = (i / 16 + t * 0.3) % 1;
      one.position.set(Math.sin(i * 2.4) * 0.55, k * 2.7, Math.cos(i * 2.4) * 0.55);
      one.scale.setScalar(Math.sin(k * Math.PI));
    });
  }),
  '먹구름': effect({ turn: 0.3, height: 2, distance: 4.8 }, (d) => {
    for (const [x, y, r] of [[-0.3, 2.78, 0.19], [0, 2.86, 0.26], [0.3, 2.78, 0.2], [-0.12, 2.73, 0.19], [0.14, 2.73, 0.19]]) d.put(d.head, ball(r), 0x5b6478, x, y, 0);
    d.swarm(d.head, box(0.016, 0.11, 0.016), glow(0x3f8fe0), 12, (t, i, one) => {
      const k = (i / 12 + t * 0.9) % 1;
      one.position.set(((i * 0.137) % 0.8) - 0.4, 2.62 - k * 0.7, i % 2 ? 0.34 : -0.3);
    });
  }),
});

// ───── 날개: 어깨에서 솟았다가 바깥으로 뻗는 뼈대를 따라 깃을 층층이 단다 ─────
const span = () => new THREE.CatmullRomCurve3([[0, 0, 0], [0.2, 0.32, 0], [0.46, 0.57, 0], [0.82, 0.7, 0], [1.14, 0.66, 0]].map((p) => new THREE.Vector3(...p)));
// 길이 1 의 깃 한 장. 끝은 둥글게 모인다
const plume = () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.035);
  s.bezierCurveTo(0.25, 0.12, 0.7, 0.13, 0.9, 0.07);
  s.quadraticCurveTo(1.05, 0, 0.92, -0.055);
  s.bezierCurveTo(0.65, -0.11, 0.25, -0.09, 0, -0.035);
  return new THREE.ShapeGeometry(s, 10);
};
// u 0(어깨)~1(날개 끝)에서 깃이 향하는 각도와 길이
const lie = (u) => THREE.MathUtils.degToRad(u < 0.55 ? -102 + u * 55 : -72 + ((u - 0.55) / 0.45) ** 1.4 * 92);
const reach = (u) => (u < 0.55 ? 0.34 + u * 0.55 : 0.64 + 0.2 * Math.sin(((u - 0.55) / 0.45) * Math.PI * 0.85));
function eachSide(d, make) {
  return [-1, 1].map((s) => {
    const wing = d.group(d.body, s * 0.09, 1.2, -0.27);
    const side = d.group(wing);
    side.scale.x = s;
    side.rotation.y = s * 0.2; // 끝이 살짝 뒤로 젖는다
    make(side, s);
    return wing;
  });
}
// colors(u, 층) 가 깃 색을 정한다. 층 0 은 긴 깃, 1·2 는 그 위를 덮는 짧은 깃
function featherWings(d, colors, { size = 1, bone = 0xffffff } = {}) {
  const curve = span();
  const silk = (color) => mat(color, { emissive: color, emissiveIntensity: 0.3, roughness: 0.55 });
  return eachSide(d, (side) => {
    side.scale.multiplyScalar(size);
    for (const [layer, count, length, depth] of [[0, 17, 1, 0], [1, 15, 0.56, -0.024], [2, 13, 0.3, -0.048]]) {
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const at = curve.getPoint(u);
        const m = d.put(side, plume(), silk(colors(u, layer)), at.x, at.y - layer * 0.008, depth - i * 0.0012);
        const long = reach(u) * length;
        m.scale.set(long, long * (layer ? 1.15 : 0.88), 1);
        m.rotation.z = lie(u);
      }
    }
    d.put(side, new THREE.TubeGeometry(curve, 24, 0.042, 10), silk(bone), 0, 0, -0.062);
    d.put(side, ball(0.05), silk(bone), 1.14, 0.66, -0.062);
  });
}
const breathe = (d, wings, amount = 0.1) => d.tick((t) => wings.forEach((g, i) => { g.rotation.y = (i ? -1 : 1) * amount * Math.sin(t * 1.7); }));
// 여러 색 사이를 u 로 골라 온다
const ramp = (hues) => (u) => hues[Math.min(hues.length - 1, Math.floor(u * hues.length))];

COSMETICS['천사 날개'].add = (d) => {
  featherWings(d, (u, layer) => [0xeef3ff, 0xfffbef, 0xffffff][layer], { size: 1.05 });
  d.halo(d.body, 0xfff1c0, 1.9, 0, 1.45, -0.55, 0.4);
  d.sparkles(d.body, 14, [0xffffff, 0xfff1b8], 0.1, (t, i) => [((i % 2) * 2 - 1) * (0.3 + (i % 7) * 0.13), 0.95 + ((i * 0.29) % 1.05), -0.42], true);
};
COSMETICS['불사조 날개'].add = (d) => {
  const hues = [ramp([0xc81e18, 0xe4301a, 0xff4f1a, 0xff6a1f, 0xff8a1f]), ramp([0xff7a1a, 0xff961f, 0xffb22a]), ramp([0xffd23f, 0xffe27a, 0xfff0a8])];
  breathe(d, featherWings(d, (u, layer) => hues[layer](u), { size: 1.12, bone: 0xffc21f }), 0.14);
  d.sparkles(d.body, 26, [0xffc21f, 0xff6a1f, 0xffe27a], 0.14, (t, i, k) => [((i % 2) * 2 - 1) * (0.3 + (i % 7) * 0.14), 0.75 + k * 1.35 + (i % 3) * 0.1, -0.36]);
  d.halo(d.body, 0xff7a1a, 2.4, 0, 1.4, -0.55, 0.5);
};
COSMETICS['오로라 날개'].add = (d) => {
  const hues = [ramp([0x5fe8c8, 0x5fc8ff, 0x7f9cff, 0xa987ff, 0xd98cf0, 0xff9fd6]), ramp([0xb6f8e2, 0xb9dcff, 0xd2c6ff, 0xf6c6ee]), () => 0xffffff];
  breathe(d, featherWings(d, (u, layer) => hues[layer](u), { size: 1.08, bone: 0xd8fff2 }), 0.08);
  d.sparkles(d.body, 20, [0xffffff, 0x9fdcff, 0xff9fd8], 0.12, (t, i) => [((i % 2) * 2 - 1) * (0.35 + (i % 8) * 0.12), 0.85 + ((i * 0.31) % 1.25), -0.42], true);
};

COSMETICS['박쥐 날개'].add = (d) => eachSide(d, (side) => {
  const skin = (tone) => mat(tone, { emissive: tone, emissiveIntensity: 0.25, roughness: 0.6 });
  const bone = 0x24103c;
  // 손가락뼈 사이가 안으로 팬 날개막
  const web = new THREE.Shape();
  web.moveTo(0, 0.04);
  web.quadraticCurveTo(0.12, 0.5, 0.52, 0.68);
  web.quadraticCurveTo(0.95, 0.9, 1.34, 0.72);
  web.quadraticCurveTo(1.06, 0.56, 1.08, 0.08);
  web.quadraticCurveTo(0.84, 0.3, 0.74, -0.22);
  web.quadraticCurveTo(0.52, 0.04, 0.36, -0.34);
  web.quadraticCurveTo(0.22, -0.02, 0, -0.14);
  d.put(side, new THREE.ShapeGeometry(web, 20), skin(0x5a2a8c), 0, 0, 0);
  const wrist = [0.54, 0.68, -0.012];
  d.put(side, tube([[0, 0.02, -0.012], [0.14, 0.44, -0.012], wrist], 0.052), bone);
  for (const [bend, end] of [[[0.96, 0.84], [1.34, 0.72]], [[0.86, 0.5], [1.08, 0.08]], [[0.7, 0.32], [0.74, -0.22]], [[0.48, 0.24], [0.36, -0.34]]]) {
    d.put(side, tube([wrist, [...bend, -0.012], [...end, -0.012]], 0.022), bone);
    d.put(side, ball(0.026), bone, ...end, -0.012);
  }
  d.put(side, ball(0.062), bone, ...wrist);
  d.put(side, new THREE.ConeGeometry(0.045, 0.19, 10), 0xf1e6ff, 0.52, 0.81, -0.012).rotation.z = 0.3;
});

COSMETICS['얼음 결정 날개'].add = (d) => eachSide(d, (side) => {
  const curve = span();
  for (const [count, length, depth, width] of [[13, 1.05, 0, 0.15], [11, 0.55, -0.03, 0.12]]) {
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      const at = curve.getPoint(u);
      const long = reach(u) * length * (i % 2 ? 0.84 : 1.08);
      const angle = lie(u);
      const shard = d.put(side, new THREE.OctahedronGeometry(0.5), depth ? mat(0xf2fcff, { emissive: 0x8fd8ff, emissiveIntensity: 0.5, roughness: 0.1, flatShading: true }) : crystal(), at.x + Math.cos(angle) * long * 0.48, at.y + Math.sin(angle) * long * 0.48, depth);
      shard.scale.set(long, long * width, 0.05);
      shard.rotation.z = angle;
    }
  }
  d.put(side, new THREE.TubeGeometry(curve, 24, 0.038, 6), crystal(), 0, 0, -0.06);
  d.put(side, new THREE.OctahedronGeometry(0.085), glow(0xeaffff), 0.46, 0.57, -0.08).scale.y = 1.5;
  d.halo(side, 0x6fd0ff, 1.5, 0.6, 0.35, -0.08, 0.35);
});

COSMETICS['두둥 후광'].view = { turn: 0.2, height: 1.45, distance: 6.2 };
COSMETICS['두둥 후광'].still = false;

// ───── 주름 잡힌 망토: 어깨에서 좁게 시작해 아래로 갈수록 골이 깊어지고 밑단이 물결친다 ─────
const FOLDS = 5; // 좌우 반쪽에 잡히는 주름 수
function capePoint(u, v) { // u -1(왼쪽 끝)~1(오른쪽 끝), v 0(어깨)~1(밑단)
  const half = THREE.MathUtils.lerp(0.21, 0.66, v ** 0.85);
  const wave = Math.sin(u * Math.PI * FOLDS + 0.5 * Math.sin(v * 3));
  const deep = 0.075 * THREE.MathUtils.smoothstep(v, 0, 0.55);
  const wrap = 0.2 * (1 - THREE.MathUtils.smoothstep(v, 0, 0.22)) * u * u; // 어깨를 감싼다
  return [
    u * half,
    1.41 - v * 1.17 - v ** 5 * 0.05 * (1 + wave) - 0.035 * u * u * v,
    -(0.2 + 0.24 * v) + 0.07 * u * u + wrap - wave * deep,
    wave,
  ];
}
function capeSheet(color, inset) {
  const columns = 50; // 주름 하나에 다섯 칸
  const rows = 14;
  const positions = [];
  const colors = [];
  const index = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const [x, y, z, wave] = capePoint((i / columns) * 2 - 1, j / rows);
      positions.push(x, y, z + inset);
      const light = 1 + 0.32 * wave * Math.min(1, (j / rows) * 2.5); // 골은 어둡게, 마루는 밝게
      colors.push(light, light, light);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i;
      const b = a + columns + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return [geometry, mat(color, { vertexColors: true, roughness: 0.8 })];
}
// 겉감, 안감, 밑단과 옆단의 테두리, 어깨 깃과 버클
function drapedCape(d, outer, lining, trim) {
  const group = d.group(d.body);
  d.put(group, ...capeSheet(outer, 0));
  d.put(group, ...capeSheet(lining, 0.016));
  const edge = (points) => d.put(group, tube(points.map(([u, v]) => capePoint(u, v).slice(0, 3)), 0.015), trim);
  edge(Array.from({ length: 41 }, (_, i) => [i / 20 - 1, 1]));
  for (const s of [-1, 1]) {
    edge(Array.from({ length: 13 }, (_, j) => [s, j / 12]));
    d.put(group, ball(0.046), trim, s * 0.17, 1.39, 0.06);
  }
  d.put(group, ring(0.175, 0.036, TAU), outer, 0, 1.41, -0.02).rotation.x = Math.PI / 2;
  d.put(group, tube([[-0.17, 1.38, 0.085], [0, 1.33, d.front(1.33) + 0.02], [0.17, 1.38, 0.085]], 0.012), trim);
  return group;
}
// 둘러 입는 천에 세로 주름을 잡는다
function pleated(geometry, folds = 14, depth = 0.09) {
  const spot = geometry.attributes.position;
  const { height } = geometry.parameters;
  for (let i = 0; i < spot.count; i++) {
    const down = 0.5 - spot.getY(i) / height;
    const wave = Math.sin(Math.atan2(spot.getX(i), spot.getZ(i)) * folds);
    const k = 1 + depth * wave * down;
    spot.setXYZ(i, spot.getX(i) * k, spot.getY(i) - 0.025 * down ** 4 * (1 + wave), spot.getZ(i) * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// ───── 후광과 발밑 원은 살짝 둥실거린다 ─────
function floating(name, part, move) {
  const plain = COSMETICS[name].add;
  COSMETICS[name].add = (d) => {
    const parent = d[part];
    const before = parent.children.length;
    plain(d);
    const fresh = parent.children.slice(before);
    const group = d.group(parent);
    for (const object of fresh) group.add(object);
    d.tick((t) => move(group, t));
  };
}
for (const name of ['은빛 후광', '로즈골드 후광', '민트 후광', '네온 후광', '머리 위 작은 후광', '빛나는 후광']) {
  floating(name, 'head', (g, t) => { g.position.y = Math.sin(t * 1.8) * 0.035; });
}
for (const name of ['민트', '핑크', '하늘', '보라', '레몬', '루비', '눈꽃', '새싹', '한밤', '사탕', '코랄', '발밑'].map((x) => `${x} 반짝이 원`)) {
  floating(name, 'figure', (g, t) => {
    g.position.y = Math.sin(t * 1.8) * 0.022;
    g.rotation.y = t * 0.25;
    g.scale.x = g.scale.z = 1 + Math.sin(t * 1.8) * 0.035;
  });
}

// ───── 귀여운 장식: 아이템마다 작은 참(charm)을 달아 준다 ─────
function charm(d, kind, parent, x, y, z, size = 1) {
  const g = d.group(parent, x, y, z);
  g.scale.setScalar(size);
  const dot = (color, r, px, py, pz = 0, sx = 1, sy = 1, sz = 1) => d.put(g, ball(r), color, px, py, pz).scale.set(sx, sy, sz);
  const eyes = (gap, py, pz) => [-1, 1].forEach((s) => dot(0x2b2530, 0.0085, s * gap, py, pz));
  if (kind === 'heart') {
    d.put(g, heartShape(0.066), 0xffffff, 0, 0, 0);
    d.put(g, heartShape(0.05), 0xff5f86, 0, 0, 0.006);
  } else if (kind === 'star') {
    d.put(g, starShape(0.08, 0.5), 0xffffff, 0, 0, 0);
    d.put(g, starShape(0.06, 0.5), mat(0xffd23f, { emissive: 0x8a6200 }), 0, 0, 0.006);
    eyes(0.015, 0.002, 0.012);
  } else if (kind === 'flower') {
    for (let k = 0; k < 5; k++) dot(0xfff4f8, 0.028, Math.sin((k / 5) * TAU) * 0.036, Math.cos((k / 5) * TAU) * 0.036, 0, 1, 1, 0.45);
    dot(0xffc21f, 0.022, 0, 0, 0.012, 1, 1, 0.6);
  } else if (kind === 'bear' || kind === 'bunny') {
    const fur = kind === 'bear' ? 0xc58a57 : 0xfffaf4;
    for (const s of [-1, 1]) {
      if (kind === 'bear') dot(fur, 0.024, s * 0.043, 0.045, 0, 1, 1, 0.6);
      else {
        dot(fur, 0.022, s * 0.027, 0.075, 0, 1, 2.5, 0.6);
        dot(0xffadc4, 0.012, s * 0.027, 0.075, 0.012, 1, 3, 0.4);
      }
      dot(0xff9bb0, 0.012, s * 0.04, -0.012, 0.03, 1, 0.7, 0.4);
    }
    dot(fur, 0.058, 0, 0, 0, 1, 0.92, 0.55);
    dot(0xfff1e0, 0.025, 0, -0.016, 0.028, 1.1, 0.85, 0.6);
    dot(0x4a2c22, 0.009, 0, -0.01, 0.045);
    eyes(0.022, 0.012, 0.033);
  } else if (kind === 'cloud') {
    for (const [px, py, r] of [[-0.042, -0.006, 0.033], [0, 0.012, 0.045], [0.044, -0.006, 0.033]]) dot(0xffffff, r, px, py, 0, 1, 1, 0.5);
    eyes(0.018, 0, 0.024);
  } else if (kind === 'moon') {
    d.put(g, ring(0.048, 0.018, Math.PI * 1.25), mat(0xffd23f, { emissive: 0x8a6200 }), 0, 0, 0.008).rotation.z = Math.PI * 0.6;
    d.put(g, starShape(0.026, 0.45), mat(0xfff3b0, { emissive: 0x8a7a30 }), 0.045, 0.035, 0.01);
  } else if (kind === 'cherry') {
    for (const s of [-1, 1]) {
      dot(0xe8243c, 0.033, s * 0.033, -0.028, 0.012);
      dot(0xffffff, 0.008, s * 0.033 - 0.01, -0.017, 0.043);
      d.put(g, tube([[s * 0.033, 0, 0.012], [s * 0.018, 0.035, 0.012], [0, 0.052, 0.012]], 0.006), 0x3f8f4a);
    }
    dot(0x5fbf5a, 0.022, 0.026, 0.056, 0.012, 1.3, 0.55, 0.5);
  } else { // 과일: 귤, 복숭아, 레몬
    const [skin, wide] = { tangerine: [0xff9a1f, 1], peach: [0xff9d8a, 1], lemon: [0xffdf33, 1.25] }[kind];
    dot(skin, 0.055, 0, -0.006, 0, wide, 0.92, 0.6);
    dot(0x4fae4a, 0.025, 0.025, 0.048, 0.012, 1.4, 0.55, 0.5);
    eyes(0.019, -0.004, 0.034);
  }
  return g;
}

const chest = (kind, x = 0, y = 1.17, size = 1.25) => (d) => charm(d, kind, d.body, x, y, d.front(y) + 0.012, size);
const brooch = (kind) => chest(kind, -0.115, 1.22, 0.8);
const onShoe = (kind, y = -0.592, z = 0.205, size = 0.75) => (d) => d.legs.forEach((leg) => charm(d, kind, leg, 0, y, z, size).rotation.x = -0.45);
const onHat = (kind, x, y, z, size = 1.15, turn = 0) => (d) => { charm(d, kind, d.head, x, y, z, size).rotation.set(-0.3, turn, 0); };
const bearEars = (color) => (d) => [-1, 1].forEach((s) => {
  d.put(d.head, ball(0.1), color, s * 0.3, 2.34, -0.02).scale.z = 0.65;
  d.put(d.head, ball(0.055), 0xffc9d6, s * 0.3, 2.34, 0.045).scale.z = 0.4;
});
const tassels = (color) => (d) => {
  for (const x of [0.04, 0.115]) d.put(d.body, ball(0.038), color, x, 1.045, d.front(1.2) + 0.02);
  charm(d, 'bear', d.body, 0.08, 1.21, d.front(1.22) + 0.048, 0.7);
};
const onBag = (kind) => (d) => charm(d, kind, d.body, 0.33, 0.875, 0.17, 0.95);
const starClasp = (d) => {
  for (let i = 0; i < 18; i++) {
    const a = 0.75 + (i / 17) * (TAU - 1.5);
    d.put(d.body, ball(0.052), 0xfffaf4, Math.sin(a) * 0.2, 1.4, Math.cos(a) * 0.2);
  }
  charm(d, 'star', d.body, 0, 1.34, d.front(1.34) + 0.03, 0.9);
};

const CUTE = {
  '딸기우유 후드티': chest('bunny'), '밤하늘 후드티': chest('moon'), '코발트 후드티': chest('star'),
  '민트초코 맨투맨': chest('bear'), '솜사탕 맨투맨': chest('cloud'), '퍼플레드 맨투맨': chest('heart'),
  '블루베리 니트': chest('bunny', 0, 1.14), '말차라떼 니트': chest('flower', 0, 1.14), '틸 니트': chest('bear', 0, 1.14),
  '체리 셔츠': chest('cherry', -0.11, 1.2, 0.95), '복숭아 반팔': chest('peach'), '레몬 반팔': chest('lemon'),
  '바나나우유 가디건': chest('bear', -0.12, 1.1, 0.85), '머스터드 가디건': chest('flower', -0.12, 1.1, 0.95), '알렉산드라이트 가디건': chest('star', -0.12, 1.1, 0.9),
  '초록 목티': chest('tangerine'), '줄무늬 티': chest('heart', 0, 1.2),
  '네온 바람막이': brooch('star'), '하늘 바람막이': brooch('cloud'), '라바 오렌지 바람막이': brooch('tangerine'),
  '라벤더 데님재킷': brooch('flower'), '블랙 데님재킷': brooch('moon'), '머스터드 데님재킷': brooch('bear'),
  '버건디 블레이저': brooch('cherry'), '크림 블레이저': brooch('bunny'), '세이지 블레이저': brooch('flower'), '디지털 라벤더 블레이저': brooch('heart'),
  '딸기 비니': bearEars(0xff4f6d), '코발트 비니': bearEars(0x1546c8),
  '민트 볼캡': onHat('bear', 0, 2.17, 0.47), '체리 볼캡': onHat('cherry', 0, 2.17, 0.47), '딥 틸 볼캡': onHat('star', 0, 2.17, 0.47),
  '병아리 버킷햇': onHat('flower', 0.31, 2.18, 0.37, 1.3, 0.7), '하늘 버킷햇': onHat('cloud', 0.31, 2.18, 0.37, 1.2, 0.7),
  '머스터드 버킷햇': onHat('bear', 0.31, 2.18, 0.37, 1.1, 0.7), '세이지 버킷햇': onHat('flower', 0.31, 2.18, 0.37, 1.3, 0.7),
  '라벤더 베레모': onHat('heart', -0.24, 2.29, 0.3, 1.1, -0.5), '버터 베레모': onHat('cherry', -0.24, 2.29, 0.3, 1.1, -0.5),
  '빨간 머플러': tassels(0xf7f3ea), '하늘 머플러': tassels(0xffffff), '레몬 머플러': tassels(0xffffff),
  '퍼플레드 머플러': tassels(0xf7d3da), '세이지 머플러': tassels(0xf1ead8), '머스터드 머플러': tassels(0xfff1c8),
  '민트 크로스백': onBag('bear'), '핑크 크로스백': onBag('bunny'), '코발트 크로스백': onBag('star'), '라벤더 크로스백': onBag('cloud'), '버터 크로스백': onBag('flower'), '크로스백': onBag('tangerine'),
  '코발트 스니커즈': onShoe('star'), '라바 오렌지 스니커즈': onShoe('tangerine'), '세이지 로퍼': onShoe('flower', -0.592, 0.2),
  '머스터드 부츠': onShoe('bear', -0.47, 0.11, 0.8), '틸 부츠': onShoe('bunny', -0.47, 0.11, 0.8), '라벤더 구두': onShoe('heart'),
  '금빛 하이탑': onShoe('star', -0.47, 0.11, 0.9), '라이트업 운동화': onShoe('cloud'),
  '히어로 망토': starClasp, '밤하늘 망토': starClasp, '흑기사 망토': starClasp, '로열 퍼플 망토': starClasp,
  '산타 옷': chest('bear', -0.12, 1.2, 0.8), '노란 우비': chest('cloud', -0.11, 1.2, 0.9), '멜빵바지': chest('bunny', 0, 1.07, 0.8),
};
for (const [name, extra] of Object.entries(CUTE)) {
  const plain = COSMETICS[name].add;
  COSMETICS[name].add = (d) => {
    plain(d);
    extra(d);
  };
}

// 좋은 등급일수록 반짝임이 더해진다 (점 묶음 하나라 가볍다)
const SPOTS = { hairStyle: 'head', hairColor: 'head', hat: 'head', glasses: 'head', face: 'head', beard: 'head', top: 'body', outer: 'body', neck: 'body', deco: 'body', bottom: 'legs', shoes: 'legs', skin: 'body' };
const AREAS = { head: [2.05, 0.3, 0.56], body: [1.15, 0.3, 0.45], legs: [0.3, 0.22, 0.34] }; // 가운데 높이, 위아래 폭, 둘레
function flair(d, slot, grade) {
  const area = AREAS[SPOTS[slot]];
  if (!area || !(grade >= 2)) return;
  const [y, tall, radius] = area;
  const legend = grade === 3;
  d.sparkles(d.figure, legend ? 14 : 6, legend ? [0xffd23f, 0xff9fd8, 0x9fdcff, 0xffffff] : [0xc9a6ff, 0xffffff], legend ? 0.13 : 0.1, (t, i) => {
    const a = i * 2.399;
    return [Math.sin(a) * radius, y + (((i * 0.37) % 1) - 0.5) * tall * 2, Math.cos(a) * radius];
  }, true);
}

// ───── 귤 머리: 어떤 머리 모양이든 그 위에 귤 하나만 올라간다 ─────
COSMETICS['귤 머리'] = { view: { turn: 0.35, height: 2.14, distance: 3.6 }, set: noHat, add: (d) => {
  const fruit = d.group(d.head, 0, 2.27, 0); // 아랫면이 정수리에 살짝 얹힌다
  const skin = mat(0xff9a1f, { roughness: 0.35, emissive: 0x4a2200 });
  d.put(fruit, ball(0.2), skin, 0, 0.15, 0).scale.set(1.06, 0.85, 1.06);
  d.put(fruit, new THREE.CylinderGeometry(0.016, 0.022, 0.06, 8), 0x6b4a22, 0, 0.33, 0);
  for (const s of [-1, 1]) {
    const leaf = d.put(fruit, ball(0.075), 0x4fae4a, s * 0.082, 0.335, 0);
    leaf.scale.set(1.25, 0.32, 0.72);
    leaf.rotation.z = s * (s > 0 ? 0.35 : 0.1);
    d.put(fruit, ball(0.022), 0x2b2530, s * 0.068, 0.16, 0.205);
    d.put(fruit, ball(0.008), 0xffffff, s * 0.068 + 0.008, 0.17, 0.225);
    d.put(fruit, ball(0.03), 0xff6f6f, s * 0.122, 0.12, 0.178).scale.set(1, 0.6, 0.45);
  }
  d.put(fruit, ring(0.024, 0.006, Math.PI), 0x7a3a10, 0, 0.13, 0.213).rotation.z = Math.PI;
  d.halo(fruit, 0xffb02a, 0.85, 0, 0.16, -0.22, 0.6);
  d.tick((t) => { // 가끔 통 하고 튄다
    const beat = (t % 2.4) / 0.5;
    const hop = beat < 1 ? Math.sin(beat * Math.PI) : 0;
    fruit.position.y = 2.27 + hop * 0.09;
    fruit.scale.set(1 - hop * 0.05, 1 + hop * 0.08, 1 - hop * 0.05);
  });
} };

// ───── 동물 모자: 두툼한 테, 큼직한 눈, 통통한 장식 ─────
const slab = (points, depth, bevel = 0.02) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))),
  { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 }).translate(0, 0, -depth / 2);
function bigEyes(d, gap, y, z, r) {
  for (const s of [-1, 1]) {
    d.put(d.head, ball(r), 0xffffff, s * gap, y, z);
    d.put(d.head, ball(r * 0.64), 0x22232b, s * (gap - r * 0.08), y, z + r * 0.55);
    d.put(d.head, ball(r * 0.24), 0xffffff, s * (gap - r * 0.08) + r * 0.22, y + r * 0.27, z + r * 1.12);
    d.put(d.head, ball(r * 0.11), 0xffffff, s * (gap - r * 0.08) - r * 0.2, y - r * 0.22, z + r * 1.14);
  }
}
const blush = (d) => [-1, 1].forEach((s) => d.put(d.head, ball(0.08), 0xff9bb0, s * 0.42, 2.03, 0.31).scale.set(1, 0.62, 0.45));

COSMETICS['번개 다람쥐 모자'] = tall((d) => {
  const fur = 0xd98a45;
  const cream = 0xffe9cc;
  plushHood(d, fur, cream, true);
  for (const s of [-1, 1]) { // 동글동글한 귀와 귀 끝 털
    d.put(d.head, ball(0.16), fur, s * 0.34, 2.37, -0.03).scale.z = 0.65;
    d.put(d.head, ball(0.095), 0xffb7a8, s * 0.34, 2.37, 0.06).scale.z = 0.4;
    d.put(d.head, new THREE.ConeGeometry(0.05, 0.13, 10), 0x8a4f26, s * 0.4, 2.55, -0.03).rotation.z = -s * 0.4;
  }
  bigEyes(d, 0.15, 2.34, 0.25, 0.07);
  d.put(d.head, ball(0.036), 0x4a2a1a, 0, 2.29, 0.37);
  for (const s of [-1, 1]) d.put(d.head, box(0.036, 0.055, 0.02), 0xffffff, s * 0.02, 2.23, 0.405); // 앞니
  d.put(d.head, slab([[0.02, 0.17], [-0.09, -0.01], [-0.01, -0.01], [-0.03, -0.15], [0.1, 0.04], [0.015, 0.04]], 0.045), glow(0xffd21f), 0.02, 2.6, 0.03);
  // 위로 말린 커다란 꼬리
  [[1.45, -0.56, 0.13], [1.6, -0.68, 0.17], [1.82, -0.75, 0.2], [2.07, -0.74, 0.22], [2.3, -0.66, 0.2], [2.42, -0.52, 0.13]].forEach(([y, z, r], i) => {
    d.put(d.head, ball(r), i % 2 ? 0xc5752f : fur, 0, y, z);
    if (i > 0 && i < 5) d.put(d.head, ball(r * 0.55), cream, 0, y, z - r * 0.62);
  });
  blush(d);
});

COSMETICS['불꽃 도마뱀 모자'] = plush((d) => {
  const skin = 0x9a4fc0;
  const belly = 0xffd76a;
  plushHood(d, skin, belly);
  for (const s of [-1, 1]) d.put(d.head, ball(0.15), skin, s * 0.23, 2.35, 0.12);
  bigEyes(d, 0.23, 2.37, 0.2, 0.1);
  for (const s of [-1, 1]) d.put(d.head, ball(0.018), 0x4a1d66, s * 0.055, 2.3, 0.33);
  for (const a of [-0.42, 0.42]) d.put(d.head, new THREE.ConeGeometry(0.04, 0.1, 12), mat(0xffffff, { emissive: 0x777777 }), Math.sin(a) * 0.36, 1.87 + Math.cos(a) * 0.36 - 0.05, 0.4).rotation.z = Math.PI - a; // 송곳니
  [[0.4, 0.26, 0xffd23f], [1.0, 0.33, 0xff8a1f], [1.65, 0.29, 0xff5a1f], [2.25, 0.22, 0xff3d2a]].forEach(([a, size, hue]) => { // 타오르는 볏
    const flame = d.group(d.head, 0, 1.87 + Math.cos(a) * 0.55, -0.02 - Math.sin(a) * 0.54);
    flame.rotation.x = -a;
    d.put(flame, ball(size * 0.34), glow(hue), 0, size * 0.1, 0).scale.x = 0.7;
    d.put(flame, new THREE.ConeGeometry(size * 0.33, size * 0.85, 14), glow(hue), 0, size * 0.55, 0).scale.x = 0.7;
    d.put(flame, new THREE.ConeGeometry(size * 0.17, size * 0.45, 10), glow(0xfff0a0), 0.03, size * 0.5, 0.02).rotation.z = -0.35;
  });
  d.halo(d.head, 0xff7a1a, 0.9, 0, 2.5, -0.3, 0.45);
  for (const [x, y, z, r] of [[-0.46, 2.18, -0.12, 0.07], [0.48, 2.02, -0.15, 0.06], [0.34, 2.29, -0.27, 0.055], [-0.24, 1.8, -0.47, 0.07]]) d.put(d.head, ball(r), 0x6e2f94, x, y, z).scale.setScalar(0.85);
  blush(d);
});

COSMETICS['새싹 개구리 모자'] = plush((d) => {
  const skin = 0x8ed44a;
  const leafy = 0x2fa855;
  plushHood(d, skin, 0xeaf8b8);
  for (const s of [-1, 1]) d.put(d.head, ball(0.19), skin, s * 0.25, 2.35, 0.08);
  bigEyes(d, 0.25, 2.38, 0.19, 0.12);
  d.put(d.head, tube([[-0.11, 2.3, 0.36], [0, 2.265, 0.4], [0.11, 2.3, 0.36]], 0.012), 0x2a5a20);
  d.put(d.head, new THREE.CylinderGeometry(0.022, 0.03, 0.2, 10), leafy, 0, 2.51, -0.08);
  for (const s of [-1, 1]) {
    const leaf = d.put(d.head, ball(0.12), leafy, s * 0.11, 2.64, -0.08);
    leaf.scale.set(1.15, 0.36, 0.72);
    leaf.rotation.z = s * 0.45;
  }
  blush(d);
  for (const s of [-1, 1]) d.put(d.head, ball(0.12), 0xeaf8b8, s * 0.48, 1.72, -0.02).scale.set(0.5, 1, 0.8); // 앞발 같은 볼록이
});

COSMETICS['상어 모자'] = plush((d) => {
  const skin = 0x6f9fd0;
  const belly = 0xf4faff;
  plushHood(d, skin, belly);
  bigEyes(d, 0.25, 2.33, 0.23, 0.08);
  for (let i = -3; i <= 3; i++) { // 얼굴 위쪽의 둥근 이빨
    const a = i * 0.25;
    d.put(d.head, new THREE.ConeGeometry(0.038, 0.09, 4), mat(0xffffff, { emissive: 0x777777 }), Math.sin(a) * 0.36, 1.87 + Math.cos(a) * 0.36 - 0.045, 0.41).rotation.z = Math.PI - a;
  }
  const fin = d.put(d.head, slab([[-0.19, 0], [0.19, 0], [0.13, 0.2], [-0.1, 0.36], [-0.13, 0.17]], 0.07, 0.035), skin, 0, 2.38, -0.14);
  fin.rotation.y = -Math.PI / 2;
  for (const s of [-1, 1]) {
    const side = d.put(d.head, ball(0.17), skin, s * 0.57, 1.82, -0.12);
    side.scale.set(1, 0.36, 0.72);
    side.rotation.z = -s * 0.6;
    for (let i = 0; i < 3; i++) d.put(d.head, tube([[s * (0.53 - i * 0.02), 2.0, -0.12 - i * 0.08], [s * (0.55 - i * 0.02), 1.92, -0.11 - i * 0.08], [s * (0.54 - i * 0.02), 1.84, -0.1 - i * 0.08]], 0.012), 0x3f6a96);
  }
  blush(d);
});

// ───── 네온 고양이 헤드셋: 어두운 몸체에 굵은 네온 선 ─────
COSMETICS['네온 고양이 헤드셋'] = headwear((d) => {
  const body = 0x2b2344;
  const pink = mat(0xff4fd0, { emissive: 0xff4fd0, emissiveIntensity: 1.1 });
  const cyan = mat(0x3fe8ff, { emissive: 0x3fe8ff, emissiveIntensity: 1.1 });
  d.put(d.head, ring(0.47, 0.062, Math.PI), body, 0, 1.86, 0);
  d.put(d.head, ring(0.535, 0.018, Math.PI), pink, 0, 1.86, 0);
  for (const s of [-1, 1]) {
    const cup = d.group(d.head, s * 0.48, 1.84, 0);
    cup.rotation.z = Math.PI / 2;
    d.put(cup, new THREE.CylinderGeometry(0.17, 0.19, 0.15, 28), body);
    d.put(cup, ring(0.14, 0.028), cyan, 0, -s * 0.082, 0).rotation.x = Math.PI / 2;
    d.put(cup, ball(0.06), pink, 0, -s * 0.082, 0).scale.y = 0.45;
    d.halo(d.head, 0x3fe8ff, 0.62, s * 0.6, 1.84, 0, 0.6);
    // 도톰한 고양이 귀와 네온 테두리
    const ear = d.group(d.head, s * 0.26, 2.3, 0);
    ear.rotation.z = -s * 0.36;
    d.put(ear, slab([[-0.14, 0], [0.14, 0], [0.01, 0.25], [-0.01, 0.25]], 0.08, 0.025), body);
    d.put(ear, tube([[-0.15, 0.02, 0.07], [-0.02, 0.265, 0.07], [0.02, 0.265, 0.07], [0.15, 0.02, 0.07]], 0.022), pink);
    d.put(ear, slab([[-0.065, 0.045], [0.065, 0.045], [0, 0.165]], 0.015, 0.008), cyan, 0, 0, 0.072);
    d.halo(d.head, 0xff4fd0, 0.6, s * 0.31, 2.42, 0.08, 0.55);
  }
  d.put(d.head, tube([[-0.5, 1.72, 0.05], [-0.46, 1.62, 0.24], [-0.22, 1.63, 0.4]], 0.018), body);
  d.put(d.head, ball(0.045), cyan, -0.2, 1.635, 0.41);
}, { view: { turn: 0.4, height: 2.05, distance: 3.5 } });

// ───── 왕관: 뾰족한 금테, 끝 구슬, 보석 ─────
// 둥근 띠의 윗변을 뾰족뾰족하게 세운다. heights(i) 는 i 번째 봉우리의 높이
function crownBand(d, material, { radius, y, low, points, heights, flare = 0.04 }) {
  const columns = points * 14;
  const positions = [];
  const index = [];
  for (let i = 0; i <= columns; i++) {
    const turn = i / columns;
    const a = turn * TAU;
    const at = turn * points + 0.5; // 정면에 봉우리가 온다
    const peak = (1 - Math.abs((at % 1) * 2 - 1)) ** 1.7;
    const h = low + heights(Math.floor(at) % points) * peak;
    const out = radius + flare * (h / 0.25);
    positions.push(Math.sin(a) * radius, y, Math.cos(a) * radius, Math.sin(a) * out, y + h, Math.cos(a) * out);
    if (i < columns) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  d.put(d.head, geometry, material);
  d.put(d.head, ring(radius, 0.028), material, 0, y, 0).rotation.x = Math.PI / 2;
  d.put(d.head, ring(radius + 0.005, 0.014), material, 0, y + low * 0.82, 0).rotation.x = Math.PI / 2;
  // 봉우리 끝의 자리
  return Array.from({ length: points }, (_, i) => {
    const a = (i / points) * TAU;
    const h = low + heights(i);
    const out = radius + flare * (h / 0.25);
    return [Math.sin(a) * out, y + h, Math.cos(a) * out];
  });
}
const around = (count, radius, place) => Array.from({ length: count }, (_, i) => {
  const a = (i / count) * TAU;
  place(i, Math.sin(a) * radius, Math.cos(a) * radius, a);
});
const jewel = (color) => mat(color, { emissive: color, emissiveIntensity: 0.45, roughness: 0.08, metalness: 0.2, flatShading: true });
const metal = (color, glowing) => mat(color, { emissive: glowing, roughness: 0.22, metalness: 0.45 });
const crownwear = (add, more) => headwear(add, { view: { turn: 0.35, height: 2.28, distance: 3.2 }, ...more });
function setStones(d, radius, y, hues, count = 10, size = 0.042) {
  around(count, radius + 0.02, (i, x, z, a) => {
    const stone = d.put(d.head, new THREE.OctahedronGeometry(i % 2 ? size * 0.66 : size), jewel(hues[i % hues.length]), x, y, z);
    stone.scale.set(1, 1.25, 0.6);
    stone.rotation.y = a;
  });
}

COSMETICS['왕관'] = crownwear((d) => {
  const gold = metal(0xffc93c, 0x6a4200);
  const tips = crownBand(d, gold, { radius: 0.29, y: 2.22, low: 0.11, points: 8, heights: (i) => (i % 2 ? 0.09 : 0.14) });
  for (const [x, y, z] of tips) d.put(d.head, ball(0.032), mat(0xfff8ee, { emissive: 0x554c40, roughness: 0.2 }), x, y + 0.012, z);
  setStones(d, 0.29, 2.28, [0xe0243a, 0x2458e8]);
  d.put(d.head, ball(0.265), mat(0xc4162e, { roughness: 0.9 }), 0, 2.27, 0).scale.set(1, 0.82, 1); // 붉은 벨벳
  for (const turn of [0, Math.PI / 2]) d.put(d.head, ring(0.265, 0.024, Math.PI), gold, 0, 2.3, 0).rotation.y = turn + Math.PI / 4;
  d.put(d.head, ball(0.055), gold, 0, 2.59, 0);
  d.put(d.head, box(0.03, 0.12, 0.03), gold, 0, 2.68, 0);
  d.put(d.head, box(0.095, 0.03, 0.03), gold, 0, 2.69, 0);
  around(36, 0.3, (i, x, z) => d.put(d.head, ball(0.048), 0xfffaf2, x, 2.2, z)); // 흰 털 테
  around(9, 0.34, (i, x, z) => d.put(d.head, ball(0.014), 0x26222a, x, 2.2, z));
});

COSMETICS['사파이어 왕관'] = crownwear((d) => {
  const silver = metal(0xe8eefa, 0x3a4256);
  const blue = jewel(0x1f5ae0);
  const tips = crownBand(d, silver, { radius: 0.29, y: 2.21, low: 0.09, points: 9, heights: (i) => [0.23, 0.15, 0.09, 0.12, 0.07, 0.07, 0.12, 0.09, 0.15][i] });
  tips.forEach(([x, y, z], i) => {
    const big = i === 0;
    d.put(d.head, new THREE.OctahedronGeometry(big ? 0.07 : 0.035), blue, x, y + (big ? 0.06 : 0.035), z).scale.y = 1.4;
  });
  setStones(d, 0.29, 2.255, [0x1f5ae0, 0xffffff], 14, 0.036);
  d.put(d.head, new THREE.OctahedronGeometry(0.085), blue, 0, 2.33, 0.34).scale.set(0.85, 1.25, 0.6);
  d.put(d.head, ring(0.082, 0.014), silver, 0, 2.33, 0.335).scale.y = 1.35;
  d.halo(d.head, 0x4f8cff, 0.5, 0, 2.33, 0.36, 0.55);
});

COSMETICS['얼음 왕관'] = crownwear((d) => {
  const frost = mat(0xdff4ff, { emissive: 0x2a5f86, roughness: 0.15, metalness: 0.4 });
  crownBand(d, frost, { radius: 0.29, y: 2.21, low: 0.08, points: 12, heights: (i) => (i % 2 ? 0.05 : 0.09) });
  [0, 1, 11, 2, 10, 4, 8, 6].forEach((i, n) => { // 앞이 높은 얼음 기둥
    const a = (i / 12) * TAU;
    const h = [0.46, 0.33, 0.33, 0.25, 0.25, 0.28, 0.28, 0.3][n];
    const shard = d.put(d.head, new THREE.OctahedronGeometry(0.5), crystal(), Math.sin(a) * 0.32, 2.25 + h * 0.45, Math.cos(a) * 0.32);
    shard.scale.set(h * 0.26, h, h * 0.26);
    shard.rotation.set(Math.cos(a) * 0.14, 0, -Math.sin(a) * 0.14);
  });
  setStones(d, 0.29, 2.25, [0x8fe8ff, 0xffffff], 12, 0.034);
  d.put(d.head, new THREE.OctahedronGeometry(0.06), glow(0xeaffff), 0, 2.3, 0.335).scale.set(1, 1.3, 0.6);
  d.halo(d.head, 0x8fe0ff, 1.1, 0, 2.45, -0.1, 0.5);
});

COSMETICS['별빛 왕관'] = crownwear((d) => {
  const gold = metal(0xfff0c0, 0x8a6a20);
  const tips = crownBand(d, gold, { radius: 0.29, y: 2.21, low: 0.09, points: 7, heights: (i) => [0.22, 0.15, 0.11, 0.09, 0.09, 0.11, 0.15][i] });
  tips.forEach(([x, y, z], i) => {
    const star = d.put(d.head, slab(Array.from({ length: 10 }, (_, k) => {
      const a = (k / 10) * TAU;
      const r = (k % 2 ? 0.45 : 1) * (i ? 0.06 : 0.1);
      return [Math.sin(a) * r, Math.cos(a) * r];
    }), 0.02, 0.008), glow(i % 2 ? 0x9fe4ff : 0xffe270), x, y + (i ? 0.04 : 0.07), z);
    star.rotation.y = (i / 7) * TAU;
  });
  setStones(d, 0.29, 2.255, [0xff8fc0, 0x8fe0ff, 0xffe270], 12, 0.034);
  d.halo(d.head, 0xffd76a, 1.2, 0, 2.5, -0.15, 0.6);
  d.sparkles(d.head, 9, [0xfff3b0, 0xffffff], 0.11, (t, i) => [(i - 4) * 0.1, 2.56 + (i % 3) * 0.1, 0.26 - Math.abs(i - 4) * 0.04], true);
}, { still: false });

COSMETICS['천체 왕관'] = crownwear((d) => {
  const gold = metal(0xffd76a, 0x7a5200);
  const tips = crownBand(d, gold, { radius: 0.28, y: 2.2, low: 0.09, points: 8, heights: (i) => (i % 2 ? 0.09 : 0.17) });
  tips.forEach(([x, y, z], i) => d.put(d.head, ball(i % 2 ? 0.024 : 0.034), glow(i % 2 ? 0x9fd8ff : 0xfff3b0), x, y + 0.02, z));
  setStones(d, 0.28, 2.245, [0x6a5cff, 0x9fd8ff], 12, 0.036);
  d.put(d.head, ring(0.47, 0.018), gold, 0, 2.47, 0).rotation.set(Math.PI / 2 - 0.16, 0.14, 0);
  d.put(d.head, ring(0.36, 0.011), glow(0x9fd8ff), 0, 2.57, 0).rotation.set(Math.PI / 2 + 0.2, -0.12, 0);
  [[0, 0.075, 0x6fb7ff], [1.4, 0.05, 0xff8fd0], [2.6, 0.06, 0xffd23f], [3.9, 0.045, 0x9affc0], [5.1, 0.055, 0xc79bff]].forEach(([a, size, hue]) => {
    const spot = [Math.sin(a) * 0.47, 2.47 + Math.cos(a) * 0.07, Math.cos(a) * 0.47];
    d.put(d.head, ball(size), glow(hue), ...spot);
    d.halo(d.head, hue, size * 6, ...spot, 0.55);
  });
  d.put(d.head, starShape(0.12, 0.4, 8), glow(0xfff3b0), 0, 2.75, 0);
  d.halo(d.head, 0xfff3b0, 0.6, 0, 2.75, 0, 0.6);
  d.sparkles(d.head, 14, [0xffffff, 0xfff1a8, 0x9fd8ff], 0.12, (t, i) => {
    const a = i * 2.399;
    return [Math.sin(a) * 0.52, 2.35 + ((i * 0.137) % 0.45), Math.cos(a) * 0.52];
  }, true);
}, { view: { turn: 0.4, height: 2.3, distance: 3.6 }, still: false });

// ───── 번개: 지그재그 전기 줄기가 발밑에서 솟아 몸을 감싼다 ─────
// 점을 잇는 가는 막대들을 하나로 합친다
function jagged(points, radius) {
  const up = new THREE.Vector3(0, 1, 0);
  return mergeGeometries(points.slice(1).map((to, i) => {
    const from = points[i];
    const way = to.clone().sub(from);
    const piece = new THREE.CylinderGeometry(radius * (1 - (i + 1) / points.length * 0.6), radius * (1 - i / points.length * 0.6), way.length() * 1.08, 4, 1, true);
    piece.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.normalize()));
    return piece.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  }));
}
const noise = (n) => { const x = Math.sin(n * 91.73) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }; // -1~1, 늘 같은 값
COSMETICS['번개 지지직'].add = (d) => {
  const core = mat(0xffffff, { emissive: 0xdfe8ff, emissiveIntensity: 1.2 });
  const bolts = [];
  const sheath = (color) => mat(color, { emissive: color, emissiveIntensity: 0.9, transparent: true, opacity: 0.48, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * TAU + 0.35;
    const tall = 1.55 + (i % 3) * 0.33;
    const frames = [0, 1, 2].map((frame) => {
      const g = d.group(d.figure);
      const seed = i * 17 + frame * 5 + 1;
      const points = Array.from({ length: 9 }, (_, k) => {
        const u = k / 8;
        const a = turn + u * 0.9 + noise(seed + k) * 0.22;
        const r = 0.66 - 0.2 * Math.sin(u * Math.PI) + noise(seed + k * 3) * 0.12 * (k ? 1 : 0);
        return new THREE.Vector3(Math.sin(a) * r, 0.06 + u * tall + noise(seed + k * 7) * 0.05, Math.cos(a) * r);
      });
      const fork = [3, 6].map((k) => [points[k], points[k].clone().add(new THREE.Vector3(noise(seed + k) * 0.26, 0.12, noise(seed - k) * 0.26)), points[k].clone().add(new THREE.Vector3(noise(seed * 2 + k) * 0.34, 0.3, noise(seed * 3 - k) * 0.34))]);
      for (const path of [points, ...fork]) {
        d.put(g, jagged(path, 0.014), core);
        d.put(g, jagged(path, 0.038), sheath(i % 3 === 2 ? 0x7a2fe0 : 0x1f46e0));
      }
      const end = points.at(-1);
      d.put(g, ball(0.045), core, end.x, end.y, end.z);
      d.halo(g, 0x3f66ff, 0.34, end.x, end.y, end.z, 0.6);
      return g;
    });
    bolts.push(frames);
  }
  d.halo(d.body, 0x4f6bff, 2.1, 0, 1.1, -0.3, 0.22);
  d.sparkles(d.figure, 22, [0xffffff, 0x8fb4ff, 0xc9a8ff], 0.16, (t, i, k) => [Math.sin(i * 2.4) * (0.45 + k * 0.4), 0.08 + Math.abs(Math.sin(k * 7 + i)) * 0.45, Math.cos(i * 2.4) * (0.45 + k * 0.4)]);
  d.tick((t) => bolts.forEach((frames, i) => {
    const beat = Math.floor(t * 9 + i * 1.7);
    const shown = noise(beat * 3 + i) > -0.55 ? ((beat % 3) + 3) % 3 : -1; // 가끔은 꺼져서 지직거린다
    frames.forEach((g, n) => { g.visible = n === shown; });
  }));
};

// ───── 두둥 후광: 가는 빛줄기와 먹선이 몸 뒤에서 터진다. 늘 화면을 바라본다 ─────
const burst = () => drawn('burst', 512, (ctx, c) => {
  const ray = (angle, inner, outer, half, style) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(angle - half) * c * inner, c + Math.sin(angle - half) * c * inner);
    ctx.lineTo(c + Math.cos(angle) * c * outer, c + Math.sin(angle) * c * outer);
    ctx.lineTo(c + Math.cos(angle + half) * c * inner, c + Math.sin(angle + half) * c * inner);
    ctx.fill();
  };
  for (let i = 0; i < 26; i++) ray((i / 26) * TAU + noise(i) * 0.09, 0.34, 0.8 + noise(i + 40) * 0.19, 0.035, 'rgb(34 22 28 / .9)'); // 먹선
  for (let i = 0; i < 18; i++) ray((i / 18) * TAU + 0.17 + noise(i + 7) * 0.08, 0.14, 0.74 + noise(i + 90) * 0.24, 0.12, i % 3 ? '#ffc21f' : '#ff8a1f');
  for (let i = 0; i < 14; i++) ray((i / 14) * TAU + noise(i + 3) * 0.15, 0.08, 0.55 + noise(i + 60) * 0.18, 0.11, '#fff2a0');
  const core = ctx.createRadialGradient(c, c, 0, c, c, c * 0.46);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.5, 'rgb(255 250 220 / .95)');
  core.addColorStop(1, 'rgb(255 214 80 / 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, c * 2, c * 2);
});
COSMETICS['두둥 후광'].add = (d) => {
  const sun = d.sprite(d.body, burst(), 0xffffff, 3.3, 1);
  sun.material.blending = THREE.NormalBlending;
  sun.position.set(0, 1.25, 0);
  const glare = d.halo(d.body, 0xffc84a, 2.2, 0, 1.25, -0.2, 0.55);
  d.sparkles(d.body, 16, [0xffffff, 0xffe45c, 0xff9fd8], 0.19, (t, i, k) => {
    const a = i * 2.399;
    const r = 0.55 + k * 0.9;
    return [Math.sin(a) * r, 1.25 + Math.cos(a) * r, Math.sin(a * 3) * 0.3];
  });
  d.tick((t) => {
    const beat = (t % 1.3) / 1.3; // 두- 둥
    const size = 3.3 * (1 + 0.24 * Math.exp(-beat * 9) + 0.13 * Math.exp(-((beat - 0.22) ** 2) * 260));
    sun.scale.set(size, size, 1);
    sun.material.rotation = Math.floor(t / 1.3) * 0.21; // 박자마다 빛줄기가 새로 터진 듯 돌아선다
    glare.scale.setScalar(size * 0.66);
  });
};

// ───── 전설 더 꾸미기: 원래 모양 위에 장식을 얹는다 ─────
function deluxe(name, extra, view) {
  const item = COSMETICS[name];
  const plain = item.add;
  item.add = (d) => { plain?.(d); extra(d); };
  item.still = false;
  if (view) item.view = view;
}
const orbit = (d, parent, geometry, material, count, y, radius, speed = 0.7, bob = 0.05) => d.swarm(parent, geometry, material, count, (t, i, one) => {
  const a = (i / count) * TAU + t * speed;
  one.position.set(Math.sin(a) * radius, y + Math.sin(t * 2 + i * 1.9) * bob, Math.cos(a) * radius);
  one.rotation.set(0, a, t * 0.8 + i);
});

// 금빛 초승달 관, 진주 가닥, 머리 뒤의 빛 고리
deluxe('여신 웨이브', (d) => {
  const gold = glow(0xffd76a);
  const pearl = mat(0xfff6fa, { roughness: 0.2, emissive: 0x665a66 });
  d.put(d.head, tube([[-0.4, 2.1, 0.17], [-0.24, 2.17, 0.35], [0, 2.2, 0.42], [0.24, 2.17, 0.35], [0.4, 2.1, 0.17]], 0.016), gold);
  d.put(d.head, new THREE.TorusGeometry(0.085, 0.02, 8, 28, Math.PI * 1.25).rotateZ(-Math.PI * 1.125), gold, 0, 2.3, 0.4);
  d.put(d.head, new THREE.OctahedronGeometry(0.04), glow(0x8fe8ff), 0, 2.3, 0.42).scale.y = 1.4;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) d.put(d.head, starShape(0.07 - i * 0.009), gold, s * (0.2 + i * 0.065), 2.26 - i * 0.035 + (i === 1 ? 0.05 : 0), 0.38 - i * 0.055);
    for (let i = 0; i < 9; i++) d.put(d.head, ball(i === 8 ? 0.038 : 0.022), i === 8 ? gold : pearl, s * (0.43 + Math.sin(i * 0.5) * 0.025), 2.06 - i * 0.075, 0.2);
    // 귀 뒤에서 펼쳐지는 빛 깃
    for (let i = 0; i < 4; i++) {
      const feather = d.put(d.head, ball(0.08), mat(0xfff1c0, { emissive: 0xffd76a, emissiveIntensity: 0.55 }), s * (0.52 + i * 0.035), 2.2 - i * 0.085, -0.03);
      feather.scale.set(1.9 - i * 0.28, 0.33, 0.22);
      feather.rotation.z = s * (0.75 - i * 0.28);
    }
  }
  const ringOfLight = d.put(d.head, ring(0.66, 0.018), light(0xffd76a, 0.9), 0, 1.98, -0.34);
  d.put(d.head, ring(0.76, 0.007), light(0xffffff, 0.6), 0, 1.98, -0.34);
  d.halo(d.head, 0xffc85a, 2, 0, 1.95, -0.62, 0.55);
  orbit(d, d.head, starShape(0.055), gold, 6, 1.9, 0.68, 0.6, 0.12);
  d.tick((t) => ringOfLight.scale.setScalar(1 + Math.sin(t * 2) * 0.025));
}, { turn: 0.3, height: 1.92, distance: 4.1 });

// 오로라 망토, 금빛 견장, 발밑의 빛 띠
deluxe('오로라 턱시도', (d) => {
  drapedCape(d, 0x5a3fd0, 0x2fd8c8, 0xffd76a);
  const gold = glow(0xffd76a);
  for (const s of [-1, 1]) {
    d.put(d.body, ball(0.085), gold, s * 0.24, 1.37, 0.01).scale.set(1.2, 0.45, 1);
    for (let i = 0; i < 5; i++) d.put(d.body, ball(0.018), gold, s * (0.19 + i * 0.03), 1.31, 0.075 - i * 0.006).scale.y = 2.4;
  }
  d.put(d.body, new THREE.OctahedronGeometry(0.052), glow(0x7ffff0), 0, 1.33, d.front(1.33) + 0.05).scale.y = 1.3;
  const bands = [[0x5fe8c8, 0.62, 0.05], [0x8a5cff, 0.76, 0.14], [0xff8fe0, 0.9, 0.04]].map(([color, r, y]) => {
    const band = d.put(d.figure, ring(r, 0.012), light(color, 0.85), 0, y, 0);
    band.rotation.x = Math.PI / 2;
    return band;
  });
  orbit(d, d.figure, starShape(0.07), gold, 7, 1.05, 0.7, 0.8, 0.22);
  d.halo(d.body, 0x2fd8c8, 1.9, 0, 0.75, -0.4, 0.4);
  d.tick((t) => bands.forEach((band, i) => band.scale.setScalar(1 + Math.sin(t * 2.2 - i * 1.3) * 0.05)));
}, { turn: 0.45, height: 1.05, distance: 5 });

// 커다란 로켓, 날개 지느러미, 길게 뿜는 불꽃과 연기
deluxe('로켓 부츠', (d) => {
  const red = mat(0xe5484d, { roughness: 0.3, emissive: 0x3a0a0c });
  const white = mat(0xf7f8fc, { roughness: 0.3, emissive: 0x333338 });
  const flames = [];
  d.legs.forEach((leg, i) => {
    const s = i ? 1 : -1;
    const x = s * 0.2;
    d.put(leg, new THREE.CylinderGeometry(0.08, 0.095, 0.3, 16), white, x, -0.43, -0.08);
    d.put(leg, new THREE.ConeGeometry(0.082, 0.15, 16), red, x, -0.205, -0.08);
    d.put(leg, ring(0.09, 0.018), glow(0xffd76a), x, -0.52, -0.08).rotation.x = Math.PI / 2;
    d.put(leg, ball(0.038), glow(0x6fe8ff), x, -0.39, 0.008);
    d.put(leg, box(0.11, 0.13, 0.022), red, x + s * 0.105, -0.53, -0.08).rotation.z = s * -0.55;
    for (const [r, long, color] of [[0.085, 0.36, 0xff5a1f], [0.055, 0.27, 0xffa51f], [0.03, 0.18, 0xfff2a0]]) {
      const flame = d.put(leg, new THREE.ConeGeometry(r, long, 14).rotateX(Math.PI).translate(0, -long / 2, 0), light(color, 0.9), x, -0.57, -0.08);
      flames.push(flame);
    }
    d.halo(leg, 0xff8a1f, 0.75, x, -0.66, -0.08, 0.85);
    d.sparkles(leg, 10, [0xffd23f, 0xff6a1f, 0xffffff], 0.11, (t, n, k) => [x + Math.sin(n * 2.4) * k * 0.2, -0.6 - k * 0.16, -0.08 - k * 0.3 + Math.cos(n * 3.1) * 0.05]);
  });
  const pad = d.put(d.figure, ring(0.5, 0.016), light(0xff9a1f, 0.8), 0, 0.03, 0);
  pad.rotation.x = Math.PI / 2;
  d.tick((t) => {
    flames.forEach((flame, i) => flame.scale.set(1, 0.85 + 0.3 * Math.abs(Math.sin(t * 17 + i * 2.1)), 1));
    pad.scale.setScalar(1 + ((t * 0.9) % 1) * 0.25);
  });
}, { turn: 0.8, height: 0.3, distance: 2.8 });

// 황금 공룡: 작은 날개, 꼬리, 금관
deluxe('공룡 모자', (d) => {
  const green = mat(0x63c46a, { roughness: 0.6 });
  const orange = mat(0xffb340, { emissive: 0xff8a1f, emissiveIntensity: 0.35 });
  const gold = glow(0xffd23f);
  const skin = mat(0x8fe0b0, { emissive: 0x2a8a5a, emissiveIntensity: 0.4, side: THREE.DoubleSide });
  const wings = [-1, 1].map((s) => {
    const wing = d.group(d.body, s * 0.1, 1.2, -0.24);
    d.put(wing, shape([[0, 0], [s * 0.3, 0.38], [s * 0.72, 0.46], [s * 0.58, 0.2], [s * 0.66, 0.04], [s * 0.42, 0.06], [s * 0.38, -0.14], [s * 0.18, -0.03]]), skin);
    d.put(wing, tube([[0, 0, 0.02], [s * 0.3, 0.38, 0.02], [s * 0.72, 0.46, 0.02]], 0.028), green);
    d.put(wing, ball(0.04), orange, s * 0.72, 0.46, 0.02);
    return wing;
  });
  const tail = d.group(d.body, 0, 0.82, -0.2);
  d.put(tail, tube([[0, 0, 0], [0, -0.2, -0.24], [0.12, -0.3, -0.46], [0.34, -0.24, -0.58]], 0.085), green);
  d.put(tail, ball(0.085), green, 0.34, -0.24, -0.58);
  for (const [x, y, z, r] of [[0, 0, -0.15, 0.08], [0.02, -0.13, -0.36, 0.07], [0.17, -0.2, -0.53, 0.06]]) d.put(tail, new THREE.ConeGeometry(r * 0.7, r * 1.6, 10), orange, x, y + r * 0.6, z);
  // 앞머리에 씌운 작은 금관
  const crown = d.group(d.head, 0, 2.54, 0.02);
  crown.scale.setScalar(1.35);
  d.put(crown, new THREE.CylinderGeometry(0.11, 0.1, 0.06, 18, 1, true), mat(0xffd23f, { metalness: 0.6, roughness: 0.25, emissive: 0x5a3c00, side: THREE.DoubleSide }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    d.put(crown, new THREE.ConeGeometry(0.032, 0.09, 10), gold, Math.sin(a) * 0.105, 0.07, Math.cos(a) * 0.105);
    d.put(crown, ball(0.018), glow(i % 2 ? 0x7fe0ff : 0xff6f9a), Math.sin(a) * 0.105, 0.125, Math.cos(a) * 0.105);
  }
  orbit(d, d.head, starShape(0.065), gold, 5, 1.9, 0.76, 0.8, 0.16);
  d.halo(d.body, 0x7dffb0, 1.9, 0, 1.35, -0.55, 0.4);
  d.tick((t) => {
    wings.forEach((wing, i) => { wing.rotation.y = (i ? -1 : 1) * 0.18 * Math.sin(t * 2.4); });
    tail.rotation.y = Math.sin(t * 1.6) * 0.22;
    crown.position.y = 2.54 + Math.sin(t * 2) * 0.015;
  });
}, { turn: 0.55, height: 1.75, distance: 5.2 });

// 달토끼: 초승달, 작은 날개, 솜꼬리, 별
deluxe('토끼 귀 모자', (d) => {
  const gold = glow(0xffd76a);
  const cotton = mat(0xfffaf4, { emissive: 0x555058 });
  breathe(d, featherWings(d, (u, layer) => [0xffd9ec, 0xfff0f7, 0xffffff][layer], { size: 0.62 }), 0.16);
  d.put(d.head, new THREE.TorusGeometry(0.13, 0.038, 10, 30, Math.PI * 1.3).rotateZ(Math.PI * 0.35), gold, -0.38, 2.38, 0.24);
  d.put(d.head, starShape(0.06), gold, -0.35, 2.4, 0.3);
  d.put(d.body, ball(0.15), cotton, 0, 0.84, -0.27);
  for (let i = 0; i < 9; i++) d.put(d.body, ball(0.065), cotton, Math.sin(i * 2.4) * 0.1, 0.84 + Math.cos(i * 2.4) * 0.1, -0.31);
  d.put(d.body, starShape(0.085), gold, 0, 1.3, d.front(1.3) + 0.075);
  orbit(d, d.head, starShape(0.06), gold, 4, 2.3, 0.78, 0.7, 0.2);
  orbit(d, d.head, heartShape(0.06), glow(0xff9fc4), 3, 1.75, 0.74, -0.6, 0.14);
  d.halo(d.head, 0xffb8dc, 2.1, 0, 2.05, -0.6, 0.42);
}, { turn: 0.45, height: 1.8, distance: 5.4 });

// ───── 황금 붕어빵: 뽑기에는 없고, 장터의 비밀 메뉴를 찾은 사람만 쓴다 ─────
COSMETICS['황금 붕어빵'] = { view: { turn: 0.35, height: 2.5, distance: 3 }, still: false, headRoom: 0.45, add: (d) => {
  const holder = d.group(d.head, 0, 2.77, 0);
  const fish = goldenFish();
  const [body, rays] = fish.children;
  rays.scale.setScalar(1.15);
  fish.scale.setScalar(0.52);
  holder.add(fish);
  d.sparkles(holder, 6, [0xfff3b0, 0xffffff], 0.1, (t, i) => {
    const a = (i / 6) * TAU + t * 1.2;
    return [Math.cos(a) * 0.46, Math.sin(a) * 0.24, Math.sin(a) * 0.3];
  }, true);
  d.tick((t) => {
    holder.position.y = 2.77 + Math.sin(t * 2.2) * 0.035;
    body.rotation.y = Math.sin(t * 1.4) * 0.6;
    body.rotation.z = Math.sin(t * 2.2) * 0.07;
    rays.material.rotation = t * 0.5;
  });
} };

for (const [name, item] of Object.entries(COSMETICS)) item.name = name;

// 캐릭터에 아이템을 입힌다. 돌려받은 도구의 run(time) 으로 움직이고 clear() 로 벗긴다
export function wear({ character, look, name, applyLook, surface }) {
  const item = COSMETICS[name];
  const shown = { ...look, ...item.set };
  applyLook(character, shown);
  const tools = toolbox(character, shown, surface);
  item.add(tools);
  flair(tools, slotOf(name), item.grade);
  tools.pack();
  tools.run(1.3);
  return { view: item.view, run: tools.run, clear: tools.clear };
}

// 아바타 창의 칸마다 하나씩 입는다. 입은 것은 숫자로 주고받으니
// 칸의 순서는 바꾸지 말고 새 아이템은 각 줄 뒤에만 덧붙인다 (줄마다 담을 수 있는 수는 아래 CODES)
export const SLOTS = {
  hairStyle: ['반묶음', '곱슬머리', '땋은 왕관머리', '머리핀 단발', '리본 포니테일', '방울 양갈래', '아이돌 투블럭', '아이돌 웨이브 장발', '하이 포니테일', '트윈테일', '양갈래 똥머리', '히피펌', '여신 웨이브', '빡빡이', '바코드 머리', '옆머리만 남은 탈모', '뽀글 파마', '뾰족 민머리', '까까머리', '개구쟁이 머리', '모범생 바가지 머리', '대머리 뿔 머리', '반짝 대머리'],
  hairColor: ['투톤 염색', '파스텔빛 머리', '은하수빛 머리', '눈꽃빛 머리', '오로라빛 머리', '하늘 브릿지', '벚꽃 머리', '민트빛 머리', '민트', '라벤더', '체리 레드', '애쉬 블루', '피치', '코랄 핑크', '블루 블랙', '애쉬 그레이', '레몬', '에메랄드', '와인', '솜사탕', '노을', '바다', '밀크티', '딸기우유', '버터크림 블론드', '캐시미어 브라운', '코퍼', '딥 틸', '디지털 라벤더', '체리콜라', '로즈 브라운', '아이스 블론드', '모카 무스', '허니 블론드', '세이지 그린', '플럼', '금속 은발', '로즈골드', '샴페인 골드', '메탈 블루', '진주', '오팔', '불꽃 끝', '별빛'],
  top: ['눈꽃 니트', '산타 옷', '루돌프 잠옷', '눈의 여왕 드레스', '얼음 기사 옷', '밤하늘 로브', '초록 목티', '줄무늬 티', '노란 우비', '세일러 옷', '곰돌이 잠옷', '딸기우유 후드티', '밤하늘 후드티', '코발트 후드티', '민트초코 맨투맨', '솜사탕 맨투맨', '퍼플레드 맨투맨', '블루베리 니트', '말차라떼 니트', '틸 니트', '체리 셔츠', '복숭아 반팔', '레몬 반팔', '바나나우유 가디건', '머스터드 가디건', '알렉산드라이트 가디건', '금빛 포인트 니트', '블랙 골드 니트', '근육 프린트 쫄티', '하와이안 셔츠 + 반바지', '고무장갑 앞치마', '바나나 탈'],
  outer: ['체크 코트', '케이프', '네온 바람막이', '하늘 바람막이', '라바 오렌지 바람막이', '라벤더 데님재킷', '블랙 데님재킷', '머스터드 데님재킷', '버건디 블레이저', '크림 블레이저', '세이지 블레이저', '디지털 라벤더 블레이저', '라이더 가죽 재킷', '스타디움 점퍼', '네이비 스타디움 점퍼', '롱 트렌치코트', '펄 트렌치', '실버 라이더', '와인 턱시도', '반짝이 턱시도', '황금 트렌치', '홀로그램 라이더', '오로라 턱시도'],
  bottom: ['멜빵바지'],
  shoes: ['털부츠', '코발트 스니커즈', '라바 오렌지 스니커즈', '세이지 로퍼', '머스터드 부츠', '틸 부츠', '라벤더 구두', '금빛 하이탑', '라이트업 운동화', '날개 운동화', '로켓 부츠'],
  hat: ['귀마개', '털모자', '루돌프 머리띠', '별빛 왕관', '빨간 리본', '고양이 머리띠', '꼬마 산타모자', '딸기 비니', '코발트 비니', '민트 볼캡', '체리 볼캡', '딥 틸 볼캡', '병아리 버킷햇', '하늘 버킷햇', '머스터드 버킷햇', '세이지 버킷햇', '라벤더 베레모', '버터 베레모', '꽃 화관', '해바라기 화관', '토끼 귀 머리띠', '꼬마 악마 뿔', '새싹 머리핀', '리본 머리띠', '흰 고양이 귀', 'RGB 게이밍 헤드셋', '왕관', '얼음 왕관', '사파이어 왕관', '네온 고양이 헤드셋', '번개 다람쥐 모자', '불꽃 도마뱀 모자', '새싹 개구리 모자', '상어 모자', '천체 왕관', '마왕의 뿔', '공룡 모자', '토끼 귀 모자', '귤 머리'],
  glasses: ['하트 안경', '빨간 동그란 안경', '라벤더 동그란 안경', '민트 동그란 안경', '골드 사각 안경', '코발트 사각 안경', '핑크 선글라스', '블루 미러 선글라스', '틸 선글라스', '별 선글라스', '은빛 별 선글라스', '보라 하트 안경'],
  neck: ['눈꽃 목도리', '빨간 머플러', '하늘 머플러', '레몬 머플러', '퍼플레드 머플러', '세이지 머플러', '머스터드 머플러'],
  deco: ['벙어리장갑', '선물 가방', '여우 꼬리', '펭귄 친구', '오로라 날개', '빛나는 후광', '크로스백', '곰인형', '민트 크로스백', '핑크 크로스백', '코발트 크로스백', '라벤더 크로스백', '버터 크로스백', '황금 붕어빵'],
  effect: ['입김', '눈 발자국', '따라다니는 눈송이', '하트', '별가루 발자국', '눈보라', '얼음꽃 걸음', '음표', '비눗방울', '반짝반짝', '낙엽', '나비', '색종이', '공전 구슬', '반딧불', '졸음 Zzz', '꽃잎 흩날림', '칼바람 샤샤샥', '번개 지지직', '은하 소용돌이', '김 모락모락', '오라 기둥', '먹구름'],
  face: ['아잉눈 >_<', '하트눈', '빙글빙글 눈 @_@', '콧물 · 침', '눈물 폭포 ㅠㅠ'],
  beard: ['산타 수염', '산적 수염', '무지개 수염', '도사 수염'],
  skin: ['금빛 피부', '외계인 초록 피부', '청록 피부', '핑크 피부', '새하얀 피부'],
  halo: ['은빛 후광', '로즈골드 후광', '민트 후광', '네온 후광', '머리 위 작은 후광', '두둥 후광'],
  back: ['천사 날개', '불사조 날개', '박쥐 날개', '얼음 결정 날개', '히어로 망토', '밤하늘 망토', '흑기사 망토', '로열 퍼플 망토'],
  ring: ['민트 반짝이 원', '핑크 반짝이 원', '하늘 반짝이 원', '보라 반짝이 원', '레몬 반짝이 원', '루비 반짝이 원', '눈꽃 반짝이 원', '새싹 반짝이 원', '한밤 반짝이 원', '사탕 반짝이 원', '코랄 반짝이 원', '발밑 반짝이 원'],
  trail: ['벚꽃 잔상', '바다 잔상', '레몬 잔상', '민트 잔상', '보라 잔상', '불꽃 잔상', '눈송이 잔상', '무지개 잔상', '황금 잔상', '사탕 잔상', '걸을 때 별 잔상'],
};
// 머리색 칸에 보여줄 색 (위에서 아래로)
export const DYES = {
  '투톤 염색': ['#3b2b25', '#ff8fb8'], '파스텔빛 머리': ['#ffd9ec', '#c9b6ff', '#ffb8dc', '#9ff0d8'], '은하수빛 머리': ['#3b2a86', '#6a4bff', '#ff7ad9'],
  '눈꽃빛 머리': ['#ffffff', '#dcd4ff', '#bcd8ff'], '오로라빛 머리': ['#ff8fe0', '#3dffa0', '#2fd8ff', '#8a5cff'], '하늘 브릿지': ['#5cc8ff', '#4a3428'],
  '벚꽃 머리': ['#8a5a62', '#ff9fc0', '#ffd1e1'], '민트빛 머리': ['#d8fff5', '#7ee0cf', '#3b8f86'],
};
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
for (const [name, hex] of Object.entries(PLAIN)) DYES[name] = [css(hex), css(hex)];
for (const [name, stops] of Object.entries(SHINY)) DYES[name] = [css(stops[1]), '#ffffff', css(stops[0])];
DYES['불꽃 끝'] = ['#2a1712', '#ff5a1f', '#ffd23f'];
DYES['별빛'] = ['#ffffff', '#f6ecd2', '#d9c58c'];
const NAMES = Object.keys(SLOTS);
export const slotOf = (name) => NAMES.find((slot) => SLOTS[slot].includes(name));
// 착용 정보는 숫자 두 개다. 숫자 하나는 2^53 까지만 정확해서, 칸마다 담을 수 있는 수를 곱한 값이 그 아래여야 한다
const CODES = [
  { hairStyle: 32, hairColor: 64, top: 48, outer: 32, bottom: 4, shoes: 16, hat: 48, glasses: 16, neck: 10, deco: 16, effect: 25, halo: 8 },
  { face: 8, beard: 8, skin: 8, back: 16, ring: 16, trail: 16 }, // 둘째는 곱해서 2^21 까지
];
export const encodeWear = (worn) => CODES.map((radix) => {
  let place = 1;
  return Object.entries(radix).reduce((code, [slot, size]) => {
    code += (SLOTS[slot].indexOf(worn[slot]) + 1) * place;
    place *= size;
    return code;
  }, 0);
});
const decodeWear = (codes) => Object.fromEntries(CODES.flatMap((radix, n) => {
  let rest = codes[n] || 0;
  return Object.entries(radix).map(([slot, size]) => {
    const name = SLOTS[slot][(rest % size) - 1];
    rest = Math.floor(rest / size);
    return [slot, name];
  });
}));
// 겹치면 뒤에 입는 것이 이긴다: 겉옷이 옷 위, 염색은 머리 모양이 정해진 뒤
const EFFECT_SLOTS = ['halo', 'ring', 'trail', 'effect']; // 멀리서는 통째로 감추는 칸
const ORDER = ['skin', 'face', 'beard', 'shoes', 'bottom', 'hairStyle', 'hairColor', 'top', 'outer', 'neck', 'glasses', 'hat', 'back', 'deco', 'halo', 'ring', 'trail', 'effect'];

// 마을의 캐릭터에게 입은 것을 모두 입힌다. code 는 encodeWear 의 두 숫자이고, 없으면 원래 아바타로 돌아온다
export function dress({ character, look, code, applyLook, surface }) {
  character.costume?.clear();
  character.costume = null;
  const worn = decodeWear(code || []);
  const items = ORDER.map((slot) => worn[slot]).filter(Boolean).map((name) => COSMETICS[name]);
  const shown = Object.assign({ ...look }, ...items.map((item) => item.set));
  applyLook(character, shown);
  character.headRoom = Math.max(0, ...items.map((item) => item.headRoom ?? 0));
  if (!items.length) return;
  const tools = toolbox(character, shown, surface);
  for (const item of items) {
    const slot = slotOf(item.name);
    if (EFFECT_SLOTS.includes(slot)) tools.effects(() => item.add(tools));
    else item.add(tools);
    flair(tools, slot, item.grade);
  }
  tools.pack();
  tools.run(1.3);
  character.costume = tools;
}
