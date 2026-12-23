// 황금 붕어빵 모형: 도톰하게 찍어 낸 몸에 비늘, 지느러미, 아가미, 웃는 얼굴을 새기고 왕관과 빛살을 둘렀다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from './tree.js';

let model = null; // 한 번만 만들고 복제해서 쓴다 (모양과 재질은 함께 쓴다)

function build() {
  const solid = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  const bins = new Map(); // 재질별로 모아 한 덩이로 합친다
  const parts = new THREE.Group();
  const spin = new THREE.Group();
  const part = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  {
    const gold = (color, emissive, more = {}) => new THREE.MeshStandardMaterial({ color, emissive, roughness: 0.28, metalness: 0.55, ...more });
    const body = gold(0xffc83a, 0x6e4200);
    const raised = gold(0xffe58a, 0x8a5e00); // 볼록 새긴 무늬
    const dark = gold(0xb9781a, 0x3a2200);
    const outline = new THREE.Shape();
    outline.moveTo(0.5, 0);
    outline.bezierCurveTo(0.49, 0.3, 0.06, 0.38, -0.24, 0.12);
    outline.bezierCurveTo(-0.34, 0.19, -0.44, 0.3, -0.58, 0.3);
    outline.quadraticCurveTo(-0.45, 0, -0.58, -0.3);
    outline.bezierCurveTo(-0.44, -0.3, -0.34, -0.19, -0.24, -0.12);
    outline.bezierCurveTo(0.06, -0.37, 0.48, -0.29, 0.5, 0);
    const loaf = new THREE.ExtrudeGeometry(outline, { depth: 0.08, bevelThickness: 0.09, bevelSize: 0.045, bevelSegments: 5, curveSegments: 24 });
    part(spin, loaf.translate(0, 0, -0.04), body);
    // 테두리 띠
    const rim = outline.getSpacedPoints(90).map((p) => new THREE.Vector3(p.x, p.y, 0));
    part(spin, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 180, 0.028, 8, true), raised);
    for (const side of [-1, 1]) { // 앞뒤 양면에 새긴다
      const z = side * 0.135;
      const line = (points, r, material = raised) => part(spin, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, z))), 24, r, 8), material);
      line([[0.19, 0.22], [0.11, 0.1], [0.095, 0], [0.11, -0.1], [0.19, -0.2]], 0.022); // 아가미
      for (const [x, y] of [[0.02, 0.1], [0.02, -0.02], [0.02, -0.14], [-0.09, 0.04], [-0.09, -0.08], [-0.19, 0.01]]) {
        part(spin, new THREE.TorusGeometry(0.058, 0.014, 8, 18, Math.PI), raised, x, y, z).rotation.z = Math.PI / 2; // 비늘
      }
      for (const dy of [-0.16, -0.055, 0.055, 0.16]) line([[-0.34, dy * 0.3], [-0.52, dy * 1.25]], 0.014, dark); // 꼬리 결
      line([[-0.06, 0.24], [0.06, 0.27], [0.18, 0.25]], 0.016, dark); // 등지느러미
      line([[0.06, -0.23], [-0.02, -0.17], [0.03, -0.12]], 0.016, dark); // 배지느러미
      part(spin, new THREE.SphereGeometry(0.075, 20, 14), gold(0xfff6dc, 0x806a30, { metalness: 0.2 }), 0.3, 0.07, z * 0.92).scale.z = 0.5;
      part(spin, new THREE.SphereGeometry(0.043, 16, 12), solid(0x2a1800), 0.31, 0.07, z * 1.2).scale.z = 0.5;
      part(spin, new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.325, 0.088, z * 1.36);
      part(spin, new THREE.SphereGeometry(0.045, 12, 8), solid(0xff7f6a), 0.3, -0.06, z * 0.93).scale.set(1.2, 0.7, 0.35); // 볼
      line([[0.45, -0.03], [0.405, -0.075], [0.36, -0.07]], 0.011, dark); // 웃는 입
    }
    // 작은 왕관
    const crown = new THREE.Group();
    crown.position.set(0.14, 0.34, 0);
    crown.rotation.z = -0.25;
    part(crown, new THREE.CylinderGeometry(0.11, 0.095, 0.07, 20, 1, true), gold(0xffd23f, 0x6a4800, { side: THREE.DoubleSide }));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      part(crown, new THREE.ConeGeometry(0.032, 0.09, 10), raised, Math.sin(a) * 0.105, 0.075, Math.cos(a) * 0.105);
      part(crown, new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: k % 2 ? 0x7fe0ff : 0xff5f8f }), Math.sin(a) * 0.105, 0.13, Math.cos(a) * 0.105);
    }
    spin.add(crown);
    parts.add(spin);
  }
  parts.updateMatrixWorld(true);
  spin.traverse((m) => {
    if (!m.isMesh) return;
    const key = `${m.material.type}/${m.material.color.getHex()}/${m.material.emissive?.getHex()}/${m.material.side}`;
    if (!bins.has(key)) bins.set(key, { material: m.material, list: [] });
    bins.get(key).list.push((m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld));
  });
  const fish = new THREE.Group();
  const body = new THREE.Group();
  for (const { material, list } of bins.values()) body.add(new THREE.Mesh(mergeGeometries(list), material));
  fish.add(body);
    // 퍼지는 빛살
    const rays = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: canvasTexture(256, 256, (ctx) => {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const long = k % 2 ? 92 : 126;
        ctx.fillStyle = k % 2 ? 'rgba(255,244,190,0.55)' : 'rgba(255,205,70,0.6)';
        ctx.beginPath();
        ctx.moveTo(128, 128);
        ctx.lineTo(128 + Math.cos(a - 0.09) * long, 128 + Math.sin(a - 0.09) * long);
        ctx.lineTo(128 + Math.cos(a + 0.09) * long, 128 + Math.sin(a + 0.09) * long);
        ctx.fill();
      }
      const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 84);
      glow.addColorStop(0, 'rgba(255,240,170,0.95)');
      glow.addColorStop(1, 'rgba(255,200,60,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 256, 256);
    }) }));
    rays.scale.setScalar(2.2);
  rays.renderOrder = -1;
  fish.add(rays);
  return fish;
}

// children[0] 은 돌릴 수 있는 붕어빵, children[1] 은 늘 정면을 보는 빛살
export const goldenFish = () => (model ??= build()).clone();
