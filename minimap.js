// 오른쪽 위 미니맵. 화면에서 위쪽이 지도에서도 위쪽이 되도록 시점을 따라 돈다.
const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

export function createMinimap({ half, plaza, circles, rects }) {
  const canvas = document.getElementById('minimap');
  const ctx = canvas.getContext('2d');

  return function draw({ angle, me, others }) {
    const size = canvas.clientWidth;
    if (!size) return;
    const ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(size * ratio)) {
      canvas.width = canvas.height = Math.round(size * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // 어느 각도로 돌려도 마을 모서리가 잘리지 않는 크기
    const scale = size / (half * 2 * Math.SQRT2);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // 마을 좌표 -> 지도 좌표
    const toMap = (x, z) => [
      size / 2 + (x * cos - z * sin) * scale,
      size / 2 + (x * sin + z * cos) * scale,
    ];

    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#e4eef6';
    ctx.fillRect(-half, -half, half * 2, half * 2);
    ctx.fillStyle = '#d9c29a';
    ctx.fillRect(-half, -2, half * 2, 4);
    ctx.fillRect(-2, -half, 4, half * 2);
    ctx.fillStyle = '#c3d8ea'; // 광장
    ctx.beginPath();
    ctx.arc(0, 0, plaza, 0, Math.PI * 2);
    ctx.fill();
    for (const r of rects) {
      ctx.fillStyle = r.color || '#b5654a';
      ctx.fillRect(r.x - r.hw, r.z - r.hd, r.hw * 2, r.hd * 2);
    }
    for (const c of circles) {
      ctx.fillStyle = c.color || (c.r > 2 ? '#6cc4e8' : '#4fa35a'); // 큰 원은 연못, 작은 원은 나무
      ctx.beginPath();
      ctx.arc(c.x, c.z, Math.max(c.r, 1.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#fff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const other of others) {
      const [x, y] = toMap(other.x, other.z);
      ctx.fillStyle = hex(other.color);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#333';
      ctx.strokeText(other.name, x, y - 7);
      ctx.fillStyle = '#fff';
      ctx.fillText(other.name, x, y - 7);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fff';
    }

    // 나는 바라보는 방향이 보이는 화살표
    const [x, y] = toMap(me.x, me.z);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle - me.r);
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.lineTo(5, -5);
    ctx.lineTo(0, -2);
    ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.fillStyle = '#e8383d';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
}
