// 움직이지 않는 부품을 재질별로 한 덩어리로 합쳐 그리는 횟수를 줄인다.
// 모양이나 위치가 바뀌는 것은 userData.dynamic = true 를 달아 두면 건드리지 않는다.
import { Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CELL = 18; // 화면 밖 덩어리는 안 그리도록 마을을 칸으로 나눠 합친다
const KEEP = ['position', 'normal', 'uv'];

export function mergeStatic(scene) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  const visit = (object) => {
    if (object.userData.dynamic || !object.visible) return;
    if (object.isMesh && !object.isInstancedMesh && !Array.isArray(object.material) && !object.children.length) {
      const { x, z } = object.getWorldPosition(object.position.clone());
      const key = [object.material.uuid, object.castShadow, object.receiveShadow, Math.round(x / CELL), Math.round(z / CELL)].join();
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(object);
    }
    object.children.forEach(visit);
  };
  scene.children.forEach(visit);

  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((m) => {
      const geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(geometry.attributes)) {
        if (!KEEP.includes(name)) geometry.deleteAttribute(name);
      }
      return geometry.applyMatrix4(m.matrixWorld);
    });
    const [first] = meshes;
    const merged = new Mesh(mergeGeometries(parts), first.material);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    parts.forEach((geometry) => geometry.dispose());
    for (const m of meshes) {
      m.removeFromParent();
      m.geometry.dispose(); // 여럿이 함께 쓰던 모양은 다시 필요할 때 자동으로 올라간다
    }
    scene.add(merged);
  }
}
