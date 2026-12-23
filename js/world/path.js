// 장애물을 돌아가는 길 찾기: 마을을 격자로 나눠 너비 우선 탐색을 한다
const CELL = 0.5;

// from 에서 to 까지의 경유점 목록. 갈 수 없는 곳이면 가장 가까이 갈 수 있는 곳까지 간다
export function findPath(from, to, blocked, half) {
  const n = Math.round((half * 2) / CELL) + 1;
  const toCell = (v) => Math.min(n - 1, Math.max(0, Math.round((v + half) / CELL)));
  const point = (index) => ({ x: (index % n) * CELL - half, z: Math.floor(index / n) * CELL - half });
  const free = (i, j) => i >= 0 && j >= 0 && i < n && j < n && !blocked(i * CELL - half, j * CELL - half);

  const start = toCell(from.z) * n + toCell(from.x);
  const goal = toCell(to.z) * n + toCell(to.x);
  const previous = new Map([[start, -1]]);
  const queue = [start];
  let best = start;
  let bestDistance = Infinity;
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const { x, z } = point(current);
    const distance = Math.hypot(x - to.x, z - to.z);
    if (distance < bestDistance) {
      best = current;
      bestDistance = distance;
    }
    if (current === goal) break;
    const i = current % n;
    const j = Math.floor(current / n);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const next = (j + dj) * n + i + di;
      if (previous.has(next) || !free(i + di, j + dj)) continue;
      // 모서리를 비스듬히 파고들지 않게 한다
      if (di && dj && (!free(i + di, j) || !free(i, j + dj))) continue;
      previous.set(next, current);
      queue.push(next);
    }
  }

  const cells = [];
  for (let c = best; c !== -1; c = previous.get(c)) cells.unshift(point(c));
  if (best === goal && !blocked(to.x, to.z)) cells.push({ x: to.x, z: to.z });

  // 곧장 갈 수 있는 구간은 하나로 합친다
  const clear = (a, b) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2);
    for (let s = 1; s <= steps; s++) {
      if (blocked(a.x + ((b.x - a.x) * s) / steps, a.z + ((b.z - a.z) * s) / steps)) return false;
    }
    return true;
  };
  const path = [];
  let anchor = { x: from.x, z: from.z };
  for (let i = 0; i < cells.length;) {
    let far = i;
    for (let k = cells.length - 1; k > i; k--) {
      if (clear(anchor, cells[k])) {
        far = k;
        break;
      }
    }
    anchor = cells[far];
    path.push(anchor);
    i = far + 1;
  }
  return path;
}
