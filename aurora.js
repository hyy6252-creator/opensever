// 숨은 기믹: 모닥불 통나무 의자에 두 명 이상 둘러앉으면 밤이 되며 오로라가 뜬다
import * as THREE from 'three';

const FIRE = { x: -14, z: -14 }; // winter.js 의 모닥불 자리
const REACH = 4.5;
const NEEDED = 2;

export const byTheFire = (characters) => characters
  .filter((c) => c.sitting && Math.hypot((c.goal ?? c.root.position).x - FIRE.x, (c.goal ?? c.root.position).z - FIRE.z) < REACH)
  .length >= NEEDED;

const vertexShader = `
  uniform float time;
  uniform float seed;
  varying vec2 spot;
  void main() {
    spot = uv;
    vec3 p = position;
    p.z += sin(uv.x * 9.0 + time * 0.5 + seed) * 1.6 + sin(uv.x * 21.0 - time * 0.8 + seed) * 0.5;
    p.y += sin(uv.x * 6.0 + time * 0.35 + seed * 2.0) * 0.9;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const fragmentShader = `
  uniform float time;
  uniform float seed;
  uniform float strength;
  uniform vec3 low;
  uniform vec3 high;
  varying vec2 spot;
  void main() {
    float rays = 0.65 + 0.35 * sin(spot.x * 70.0 + sin(spot.x * 17.0 + time * 0.6) * 4.0 + seed);
    float ends = smoothstep(0.0, 0.22, spot.x) * smoothstep(1.0, 0.78, spot.x);
    float fade = smoothstep(0.0, 0.14, spot.y) * pow(1.0 - spot.y, 1.3);
    float swell = 0.75 + 0.25 * sin(spot.x * 5.0 - time * 0.9 + seed);
    gl_FragColor = vec4(mix(low, high, smoothstep(0.1, 0.75, spot.y)), rays * ends * fade * swell * strength);
  }
`;

export function createAurora({ scene, sky, sun }) {
  const day = { background: scene.background.clone(), sky: sky.color.clone(), ground: sky.groundColor.clone(), skyPower: sky.intensity, sunPower: sun.intensity };
  const night = { background: new THREE.Color(0x0e1a38), sky: new THREE.Color(0x7f9ee0), ground: new THREE.Color(0x1f4a4a) };
  const tint = new THREE.Color(0x62e8b4);
  const time = { value: 0 };
  const strength = { value: 0 };

  // 카메라에서 볼 때 모닥불 뒤쪽 하늘에 세 겹의 장막을 친다
  const curtains = new THREE.Group();
  curtains.position.set(FIRE.x, 0, FIRE.z);
  curtains.rotation.y = Math.PI / 4;
  curtains.visible = false;
  for (const [x, y, z, width, height, low, high, seed] of [
    [0, 6.2, -6, 24, 7, 0x3dffa0, 0x8a5cff, 0],
    [-4, 7.6, -10, 30, 8, 0x35e0d0, 0x4f6bff, 2.1],
    [5, 5.2, -3, 17, 5, 0x8cff7a, 0xd66bff, 4.4],
  ]) {
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 80, 1), new THREE.ShaderMaterial({
      uniforms: { time, strength, seed: { value: seed }, low: { value: new THREE.Color(low) }, high: { value: new THREE.Color(high) } },
      vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    curtain.position.set(x, y, z);
    curtains.add(curtain);
  }
  scene.add(curtains);

  let amount = 0;
  return (dt, on) => {
    const goal = on ? 1 : 0;
    if (amount === goal && !on) return;
    amount = on ? Math.min(1, amount + dt / 4) : Math.max(0, amount - dt / 3); // 천천히 저물고 천천히 걷힌다
    const k = THREE.MathUtils.smoothstep(amount, 0, 1);
    time.value += dt;
    strength.value = k * 0.85;
    curtains.visible = k > 0;
    scene.background.copy(day.background).lerp(night.background, k);
    sky.color.copy(day.sky).lerp(night.sky, k).lerp(tint, k * (0.2 + 0.2 * Math.sin(time.value * 0.6)));
    sky.groundColor.copy(day.ground).lerp(night.ground, k);
    sky.intensity = THREE.MathUtils.lerp(day.skyPower, 0.85, k);
    sun.intensity = THREE.MathUtils.lerp(day.sunPower, 0.4, k);
  };
}
