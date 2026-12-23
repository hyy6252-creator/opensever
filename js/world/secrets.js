// 숨은 기믹: 눈사람의 코, 얼음 위 하트, 장터의 비밀 메뉴
import * as THREE from 'three';
import { canvasTexture, haloTexture } from './tree.js';
import { snowman, notes, penguinSpots } from './winter.js';
import { goldenFish } from './goldfish.js';

const ICE = { x: 14, z: -14, r: 4.1 }; // winter.js 의 스케이트장
const RECIPE = [4, 1, 2]; // 핫초코, 호떡, 붕어빵 (장터 쪽지가 단서)
const RECIPE_TIME = 90;
const REWARDS = { nose: 10, heart: 3, recipe: 5 }; // 처음 발견하면 주는 코인 (오로라는 main.js)

export function createSecrets({ scene, me, remotes, blocked, reward, has, toast }) {
  const solid = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  const part = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const sprite = (rgb, size, parent = scene) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(rgb), transparent: true, depthWrite: false }));
    s.scale.setScalar(size);
    parent.add(s);
    return s;
  };
  const found = (key, name) => {
    if (!reward(key, REWARDS[key])) toast(name);
    else toast(`✨ ${name} · 첫 발견 코인 +${REWARDS[key]}`, 3200);
  };

  // ───── 눈사람의 코 ─────
  const carrot = new THREE.Group();
  {
    const orange = solid(0xff8c2e);
    part(carrot, new THREE.ConeGeometry(0.11, 0.52, 12), orange).rotation.z = -Math.PI / 2;
    for (const [turn, tilt] of [[0, 0.5], [2, 0.7], [4, 0.6]]) {
      const leaf = part(carrot, new THREE.SphereGeometry(0.05, 10, 8), solid(0x4f9a45), -0.3, Math.cos(turn) * 0.05, Math.sin(turn) * 0.05);
      leaf.scale.set(2.2, 0.6, 0.6);
      leaf.rotation.set(Math.sin(turn) * tilt, 0, Math.cos(turn) * tilt);
    }
    carrot.userData.dynamic = true;
    scene.add(carrot);
  }
  const glint = sprite('255, 236, 150', 0.5);
  const bubble = (text) => { // 머리 위 혼잣말
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = 'bold 28px system-ui, sans-serif';
    const width = Math.ceil(measure.measureText(text).width) + 48;
    const map = canvasTexture(width, 72, (ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.roundRect(2, 2, width - 4, 68, 30);
      ctx.fill();
      ctx.fillStyle = '#3a3f4a';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, width / 2, 38);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    s.scale.set((width / 72) * 0.65, 0.65, 1);
    s.visible = false;
    scene.add(s);
    return s;
  };
  const sigh = bubble('……코끝이 허전해'); // 코가 없는 눈사람
  sigh.position.set(snowman.x, 3.7, snowman.z);
  let state = 'lost'; // lost: 떨어져 있음, held: 들고 있음, fixed: 눈사람이 되찾음
  let since = 0;
  // 화면에서 살짝 가려지는 곳: 전나무와 트리의 뒤쪽(화면 위쪽). 쪽지·눈사람에서는 떨어뜨린다
  const PINES = [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([sx, sz]) =>
    [[5.5, 22.5, 1.3], [8, 23, 0.9]].flatMap(([a, b, size]) => [[sx * a, sz * b, size], [sx * b, sz * a, size]]));
  const HIDEOUTS = [
    ...PINES.map(([x, z, size]) => [x, z, 0.8 * size + 0.35, size]), // 자리, 뒤로 물러나는 거리, 가리는 반 폭
    [0, 0, 4.3, 3], // 가운데 큰 트리 뒤
  ];
  const openSpot = () => {
    const spots = [];
    for (const [x, z, back, half] of HIDEOUTS) {
      for (const side of [-1.1, -1, 1, 1.1].map((k) => k * half)) { // 가장자리에 두어 끝이 살짝 내비치게
        const at = [x + (-back + side) * Math.SQRT1_2, z + (-back - side) * Math.SQRT1_2];
        if (blocked(...at)) continue;
        if (notes.some((n) => Math.hypot(at[0] - n.x, at[1] - n.z) < 8)) continue;
        if (Math.hypot(at[0] - snowman.x, at[1] - snowman.z) < 10) continue;
        spots.push(at);
      }
    }
    return spots[Math.floor(Math.random() * spots.length)] ?? [3, 9];
  };
  const drop = () => {
    const [x, z] = openSpot();
    scene.add(carrot);
    carrot.position.set(x, 0.13, z); // 눈에 반쯤 묻혀 있다
    carrot.rotation.set(0, Math.random() * 6, 0.35);
    carrot.scale.setScalar(0.8);
    carrot.visible = true;
    state = 'lost';
    snowman.nose.visible = false;
  };
  if (has('nose')) { // 이미 찾아 줬으면 코는 계속 붙어 있다
    state = 'fixed';
    since = -100;
    carrot.visible = false;
    snowman.nose.visible = true;
  } else drop();
  const nose = (time) => {
    const at = me.root.position;
    const toSnowman = Math.hypot(at.x - snowman.x, at.z - snowman.z);
    sigh.visible = state !== 'fixed' && toSnowman < 8;
    // 반짝임은 가까이 가야 보인다
    glint.visible = state === 'lost' && Math.hypot(at.x - carrot.position.x, at.z - carrot.position.z) < 3;
    if (state === 'lost') {
      glint.position.set(carrot.position.x, 0.45, carrot.position.z);
      glint.material.opacity = Math.max(0, Math.sin(time * 2.4)) * 0.8;
      if (Math.hypot(at.x - carrot.position.x, at.z - carrot.position.z) < 1.1) {
        state = 'held';
        me.root.add(carrot);
        carrot.scale.setScalar(0.9);
        since = time;
        toast('당근을 주웠어요');
      }
    } else if (state === 'held') {
      const t = time - since; // 주웠을 때만 잠깐 보이고 품에 넣는다
      carrot.visible = t < 1.5;
      carrot.position.set(0, 3.15 + t * 0.15, 0);
      carrot.rotation.set(0, time * 2, 0);
      carrot.scale.setScalar(0.9 * Math.min(1, (1.5 - t) * 3));
      if (toSnowman < 2) {
        state = 'fixed';
        since = time;
        carrot.visible = false;
        snowman.nose.visible = true;
        found('nose', '눈사람이 코를 되찾았어요!');
      }
    } else {
      const t = time - since;
      const dancing = t < 7;
      snowman.group.position.y = dancing ? Math.abs(Math.sin(t * 6)) * 0.35 : 0;
      snowman.group.rotation.y = snowman.turn + (dancing ? Math.sin(t * 3) * 0.7 : 0);
    }
  };

  // ───── 얼음 위 하트: 둘이 서로를 한 바퀴 돌면 나타난다 ─────
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.75);
  heartShape.bezierCurveTo(-1.3, 0.05, -0.85, 1, 0, 0.42);
  heartShape.bezierCurveTo(0.85, 1, 1.3, 0.05, 0, -0.75);
  const flat = new THREE.ShapeGeometry(heartShape, 24);
  const pink = (opacity) => new THREE.MeshBasicMaterial({ color: 0xff5f8f, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  // 연못 가득 새겨지는 하트: 번지는 빛, 분홍 속, 두 겹의 흰 테두리
  const art = canvasTexture(512, 512, (ctx) => {
    const trace = (size, lift = 0) => { // 가운데가 (256, 256) 인 하트
      const x = (v) => 256 + v * size;
      const y = (v) => 256 - (v + lift) * size;
      ctx.beginPath();
      ctx.moveTo(x(0), y(-0.82));
      ctx.bezierCurveTo(x(-1.35), y(0.02), x(-0.9), y(1.05), x(0), y(0.45));
      ctx.bezierCurveTo(x(0.9), y(1.05), x(1.35), y(0.02), x(0), y(-0.82));
    };
    ctx.shadowColor = '#ff4f8b';
    ctx.shadowBlur = 46;
    const fill = ctx.createRadialGradient(256, 230, 10, 256, 256, 230);
    fill.addColorStop(0, '#ffd3e2');
    fill.addColorStop(0.55, '#ff86ad');
    fill.addColorStop(1, '#f2477d');
    ctx.fillStyle = fill;
    trace(218);
    ctx.fill();
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#ffffff';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    trace(168, 0.015);
    ctx.stroke();
    // 윤기와 반짝임
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(172, 190, 44, Math.PI * 0.95, Math.PI * 1.55);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const [cx, cy, r] of [[338, 176, 24], [372, 236, 12], [196, 306, 15], [288, 356, 10], [256, 214, 9]]) {
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const far = k % 2 ? r * 0.28 : r;
        ctx.lineTo(cx + Math.sin(a) * far, cy - Math.cos(a) * far);
      }
      ctx.fill();
    }
  });
  const bigHeart = new THREE.Group();
  bigHeart.userData.dynamic = true;
  bigHeart.position.set(ICE.x, 0.11, ICE.z);
  bigHeart.rotation.y = Math.PI / 4; // 화면에서 똑바로 보이게
  const face = part(bigHeart, new THREE.PlaneGeometry(7.6, 7.6), new THREE.MeshBasicMaterial({ map: art, transparent: true, depthWrite: false }));
  face.rotation.x = -Math.PI / 2;
  bigHeart.visible = false;
  const small = Array.from({ length: 26 }, () => {
    const m = part(scene, flat, pink(0.9));
    m.userData.dynamic = true;
    m.scale.setScalar(0.17);
    m.visible = false;
    return m;
  });
  scene.add(bigHeart);
  const turns = new Map(); // 두 사람 조합마다 지금까지 돈 각도
  let heartAt = -100;
  const hearts = (time) => {
    const skaters = [['me', me], ...remotes].filter(([, c]) => Math.hypot(c.root.position.x - ICE.x, c.root.position.z - ICE.z) < ICE.r + 0.6);
    for (let i = 0; i < skaters.length; i++) {
      for (let j = i + 1; j < skaters.length; j++) {
        const a = skaters[i][1].root.position;
        const b = skaters[j][1].root.position;
        const gap = Math.hypot(a.x - b.x, a.z - b.z);
        if (gap > 4.2 || gap < 0.5 || time - heartAt < 10) continue;
        const key = `${skaters[i][0]}/${skaters[j][0]}`;
        const angle = Math.atan2(b.x - a.x, b.z - a.z);
        let track = turns.get(key);
        // 펭귄에 밀려 잠깐 벗어나도 이어서 센다
        if (!track || time - track.at > 3) track = { last: angle, sum: 0 };
        track.at = time;
        track.sum += Math.atan2(Math.sin(angle - track.last), Math.cos(angle - track.last));
        track.last = angle;
        turns.set(key, track);
        if (Math.abs(track.sum) >= Math.PI * 1.9) {
          heartAt = time;
          turns.delete(key);
          if (Math.hypot(me.root.position.x - ICE.x, me.root.position.z - ICE.z) < 20) found('heart', '얼음 위에 하트가 새겨졌어요!');
        }
      }
    }
    const t = time - heartAt;
    const showing = t < 12;
    bigHeart.visible = showing;
    if (showing) {
      const grow = Math.min(1, t / 0.9);
      const pop = 1 - (1 - grow) ** 3;
      bigHeart.scale.setScalar(pop * (1 + 0.035 * Math.max(0, Math.sin(t * 4.2)))); // 두근
      face.material.opacity = Math.min(1, (12 - t) / 2.5);
    }
    small.forEach((m, i) => {
      const k = (t * 0.32 + i / small.length) % 1;
      const around = i * 2.399;
      const r = 0.5 + ((i * 0.618) % 1) * 3;
      m.visible = showing && t < 10.5;
      m.position.set(ICE.x + Math.sin(around) * r, 0.3 + k * 3.6, ICE.z + Math.cos(around) * r);
      m.rotation.y = Math.PI / 4 + Math.sin(time * 2 + i) * 0.6;
      m.scale.setScalar(0.14 + (i % 3) * 0.06);
      m.material.opacity = 1 - k;
    });
  };

  // 펭귄들의 중얼거림이 하트의 단서. 시계를 써서 모두에게 같은 말이 보인다
  const MUTTER = ['혼자 빙글… 금방 녹아…', '둘이서… 빙글빙글…', '우린 셋이잖아…', '서로를 보면서 돌면…', '그건 안 녹는대… 꽥'];
  const mutters = MUTTER.map(bubble);
  const mutter = () => {
    const near = Math.hypot(me.root.position.x - ICE.x, me.root.position.z - ICE.z) < 11;
    const clock = Date.now() / 1000 / 3.5;
    const turn = Math.floor(clock) % mutters.length;
    mutters.forEach((s, i) => {
      s.visible = near && !bigHeart.visible && i === turn && clock % 1 < 0.85 && penguinSpots.length > 0;
      if (!s.visible) return;
      const at = penguinSpots[i % penguinSpots.length];
      s.position.set(at.x, 1.85 + Math.sin(clock * 9) * 0.03, at.z);
    });
  };

  // ───── 장터의 비밀 메뉴 ─────
  const fish = goldenFish(); // 모형은 goldfish.js. 아바타 장식으로도 쓴다
  const [spin, rays] = fish.children;
  const sparkleRing = Array.from({ length: 7 }, () => sprite('255, 250, 215', 0.2, fish));
  fish.visible = false;
  me.root.add(fish);
  const shower = Array.from({ length: 24 }, () => {
    const s = sprite('255, 214, 90', 0.3, me.root);
    s.visible = false;
    return s;
  });
  let eaten = [];
  let goldenAt = -100;
  let now = 0;
  const feast = (time) => {
    const t = time - goldenAt;
    const showing = t < 8;
    fish.visible = showing;
    if (showing) {
      fish.position.set(0, 3.55 + Math.sin(t * 2.5) * 0.08, 0);
      const grow = Math.min(1, t * 1.6);
      fish.scale.setScalar(grow * (1 + 0.25 * Math.sin(grow * Math.PI))); // 뿅
      // 화면 쪽을 보며 좌우로 살짝, 가끔 한 바퀴
      const turn = t % 3.2;
      spin.rotation.y = Math.PI / 4 - me.root.rotation.y + Math.sin(t * 2) * 0.35 + (turn < 0.8 ? (turn / 0.8) * Math.PI * 2 : 0);
      spin.rotation.z = Math.sin(t * 3) * 0.08;
      rays.material.rotation = t * 0.5;
      sparkleRing.forEach((s2, k) => {
        const a = (k / sparkleRing.length) * Math.PI * 2 + t * 1.4;
        s2.position.set(Math.cos(a) * 0.85, Math.sin(a) * 0.55, Math.sin(a) * 0.3);
        s2.material.opacity = 0.5 + 0.5 * Math.sin(t * 6 + k * 2);
      });
    }
    shower.forEach((s, i) => {
      const k = (t * 0.6 + i / shower.length) % 1;
      s.visible = showing;
      s.position.set(Math.sin(i * 2.4) * k * 1.4, 2.9 + k * 1.2 - k * k * 3.2, Math.cos(i * 2.4) * k * 1.4);
      s.material.opacity = 1 - k;
    });
  };

  return {
    // 장터에서 간식을 하나 먹었다 (번호는 손에 드는 것의 순서)
    eat(item) {
      eaten = [...eaten.filter((e) => now - e.at < RECIPE_TIME), { item, at: now }].slice(-RECIPE.length);
      if (!has('recipe') && eaten.length === RECIPE.length && eaten.every((e, i) => e.item === RECIPE[i])) { // 황금 붕어빵은 한 번뿐
        eaten = [];
        goldenAt = now;
        found('recipe', '비밀 메뉴: 황금 붕어빵! (아바타 장식에 추가)');
      } else toast(['', '호떡을 받았어요', '붕어빵을 받았어요', '', '핫초코를 받았어요'][item]);
    },
    nearCarrot: (x, z) => state === 'lost' && Math.hypot(x - carrot.position.x, z - carrot.position.z) < 0.7,
    update(time) {
      now = time;
      nose(time);
      hearts(time);
      mutter();
      feast(time);
    },
  };
}
