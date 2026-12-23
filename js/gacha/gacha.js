import * as THREE from 'three';
import { wear, encodeWear, slotOf, SLOTS } from './cosmetics.js';

// 뽑기: 아직 준비 중이라 주인에게만 창이 열린다. 코인과 뽑은 목록은 시험용으로 이 브라우저에만 남는다

// 배포한 곳에서 창을 열 수 있는 계정 (Firebase 콘솔 → Authentication 의 '사용자 UID')
const OWNERS = ['vMFmSOr1byTVkuGfzyHdkIFFvyF2'];
const local = ['localhost', '127.0.0.1'].includes(location.hostname); // 개발 중에는 열어 둔다

export const GRADES = [
  { name: '일반', rate: 60, color: '#7d8a96' },
  { name: '레어', rate: 28, color: '#2f7fd1' },
  { name: '에픽', rate: 10, color: '#8d4fd6' },
  { name: '전설', rate: 2, color: '#d98a0b' },
];
// 분류마다 [일반, 레어, 에픽, 전설] 후보
export const CATEGORIES = [
  { name: '헤어', color: 0xe8688a, items: [['반묶음', '투톤 염색', '곱슬머리', '하늘 브릿지', '머리핀 단발', '리본 포니테일', '방울 양갈래'], ['땋은 왕관머리', '파스텔빛 머리', '벚꽃 머리', '민트빛 머리'], ['은하수빛 머리', '눈꽃빛 머리'], ['오로라빛 머리']] },
  { name: '옷', color: 0x3d8bd9, items: [['눈꽃 니트', '체크 코트', '털부츠', '초록 목티', '줄무늬 티', '멜빵바지', '노란 우비'], ['산타 옷', '루돌프 잠옷', '케이프', '세일러 옷', '곰돌이 잠옷'], ['눈의 여왕 드레스', '얼음 기사 옷'], ['밤하늘 로브']] },
  { name: '장식', color: 0x2f8f52, items: [['귀마개', '털모자', '벙어리장갑', '하트 안경', '빨간 리본', '고양이 머리띠', '크로스백'], ['루돌프 머리띠', '눈꽃 목도리', '선물 가방', '꼬마 산타모자', '곰인형'], ['별빛 왕관', '여우 꼬리', '펭귄 친구'], ['오로라 날개', '빛나는 후광']] },
  { name: '이펙트', color: 0x8d4fd6, items: [['입김', '눈 발자국', '음표', '비눗방울', '반짝반짝', '낙엽'], ['따라다니는 눈송이', '하트', '나비', '색종이'], ['별가루 발자국', '눈보라'], ['얼음꽃 걸음']] },
];
const PRICE = 1;
const MANY = 10; // 연속 뽑기 횟수
const MANY_FROM = 5; // 코인이 이만큼은 있어야 연속 뽑기를 한다
const START = 20; // 시험용 코인
const KEY = 'mongle-gacha';
const RENAMED = { '투톤 단발': '투톤 염색', '브릿지 숏컷': '하늘 브릿지', '파스텔 웨이브': '파스텔빛 머리', '은하수 긴 머리': '은하수빛 머리', '눈꽃 올림머리': '눈꽃빛 머리', '민트 똥머리': '민트빛 머리' };

const $ = (id) => document.getElementById(id);
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function createGacha({ look, makeCharacter, applyLook, surface, onWear }) {
  let uid = null;
  let studio = null; // 처음 열 때 만든다
  let play = null; // 돌아가는 중인 뽑기 연출
  const pictures = new Map();
  const actors = new Map(); // 귀한 아이템은 저마다 캐릭터를 두고 계속 움직인다
  let live = []; // 움직이는 그림: { canvas, name }
  let lastLive = 0;
  let category = 0;
  let saved = { coins: START, owned: [] };
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    if (old && Number.isFinite(old.coins) && Array.isArray(old.owned)) saved = old;
  } catch { /* 처음부터 */ }
  saved.coins = Math.min(saved.coins, 99); // 100코인씩 쓰던 때의 잔액은 줄인다
  saved.worn ??= {}; // 분류 번호: 입은 아이템 이름
  const renamed = (name) => RENAMED[name] ?? name;
  saved.owned = saved.owned.map(renamed);
  // 분류별로 저장하던 것을 칸별로 옮긴다
  saved.worn = Object.fromEntries(Object.values(saved.worn).map(renamed).map((name) => [slotOf(name), name]));
  const keep = () => localStorage.setItem(KEY, JSON.stringify(saved));

  const dialog = $('gacha');
  let toastTimer;
  const toast = (text) => {
    $('toast').textContent = text;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 1800);
  };

  function createStage(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x99aa88, 1.7));
    const light = new THREE.DirectionalLight(0xfff2d6, 1.5);
    light.position.set(3, 5, 6);
    scene.add(light);
    return { renderer, scene, camera: new THREE.PerspectiveCamera(30, 1, 0.1, 50) };
  }
  function createView(canvas) {
    const view = createStage(canvas);
    return { ...view, model: makeCharacter(look, view.scene) };
  }
  const aim = (camera, { height, distance }) => {
    camera.position.set(0, height + 0.25, distance);
    camera.lookAt(0, height, 0);
  };
  const base = () => ({ ...look, item: 0, hat: 3, outer: 0, neck: 0 }); // 아이템이 가려지지 않게 모자·아우터는 벗겨서 보여준다

  function picture(name) {
    const key = `${name}/${JSON.stringify(look)}`;
    if (!pictures.has(key)) {
      const { renderer, scene, camera, model } = studio.shot;
      const on = wear({ character: model, look: base(), name, applyLook, surface });
      model.root.rotation.y = on.view.turn;
      aim(camera, on.view);
      renderer.render(scene, camera);
      pictures.set(key, renderer.domElement.toDataURL());
      on.clear();
    }
    return pictures.get(key);
  }

  // 왼쪽의 뽑기 기계: 레버가 돌고, 캡슐이 굴러 나와 열린다
  const canvas = $('gacha-machine');
  const ease = (t) => THREE.MathUtils.smoothstep(t, 0, 1);

  // 캐릭터 하나에 아이템을 입혀 두고, 촬영용 렌더러로 찍어 2D 그림판에 옮긴다
  function actor(name) {
    const key = `${name}/${JSON.stringify(look)}`;
    if (!actors.has(key)) {
      const stage = new THREE.Scene();
      stage.add(new THREE.HemisphereLight(0xffffff, 0x8890b0, 1.6));
      const sunlight = new THREE.DirectionalLight(0xfff2d6, 1.4);
      sunlight.position.set(3, 5, 6);
      stage.add(sunlight);
      const model = makeCharacter(look, stage);
      const on = wear({ character: model, look: base(), name, applyLook, surface });
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      aim(camera, on.view);
      model.root.rotation.y = on.view.turn;
      actors.set(key, { stage, camera, model, on });
    }
    return actors.get(key);
  }
  function film(canvas, name, time) {
    const { stage, camera, model, on } = actor(name);
    model.root.rotation.y = on.view.turn + Math.sin(time * 0.6) * 0.12;
    on.run(time);
    studio.shot.renderer.render(stage, camera);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(studio.shot.renderer.domElement, 0, 0, canvas.width, canvas.height);
  }
  const moving = (name, size) => {
    const canvas = element('canvas', '');
    canvas.width = canvas.height = size;
    return canvas;
  };

  function frame(now) {
    if (now - lastLive > 80) { // 그림은 초당 12번, 화면에 보이는 것만
      lastLive = now;
      const list = $('gacha-list').getBoundingClientRect();
      for (const { canvas: shown, name } of live) {
        const box = shown.getBoundingClientRect();
        if (!$('gacha-list').contains(shown) || (box.bottom > list.top && box.top < list.bottom)) film(shown, name, now / 1000);
      }
    }
    const { renderer, scene, camera, machine } = studio;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.set(0, 1.5, 5.6 * Math.max(1, 0.85 / camera.aspect));
    camera.lookAt(0, 1.05, 0);
    camera.updateProjectionMatrix();
    const time = now / 1000;
    // 에픽·전설은 캡슐이 열리기 전에 더 오래 떤다
    const wait = play && play.grade >= 2 ? play.grade - 1 : 0;
    const real = play ? (now - play.start) / 1000 : 0;
    const t = real < 2.55 ? real : Math.max(2.55, real - wait);
    const spinning = play && t < 1.2;
    machine.lever.rotation.z = play ? -Math.PI * 2 * ease(t / 1.1) : 0;
    machine.body.position.x = spinning ? Math.sin(t * 38) * 0.018 : 0;
    machine.balls.forEach((b, i) => {
      const { x, y, z } = b.userData.home;
      const stir = spinning ? 0.14 : 0;
      b.position.set(x + Math.sin(time * 17 + i * 2.1) * stir, y + Math.abs(Math.sin(time * 13 + i)) * stir, z + Math.cos(time * 15 + i) * stir);
    });
    // 캡슐: 입구에서 떨어져 튀고, 앞으로 굴러와 흔들리다가 열린다
    const { capsule, lid, flash } = machine;
    capsule.visible = Boolean(play) && t > 1.15;
    if (capsule.visible) {
      const fall = Math.min(1, (t - 1.15) / 0.55);
      const bounce = fall < 0.6 ? 1 - (fall / 0.6) ** 2 : Math.sin(((fall - 0.6) / 0.4) * Math.PI) * 0.25;
      const roll = ease((t - 1.6) / 0.6);
      capsule.position.set(0, 0.24 + bounce * 0.3 + roll * 0.12, 0.62 + roll * 1.05);
      capsule.scale.setScalar(1 + roll * 0.45);
      const trembling = real > 2.2 && real < 2.6 + wait;
      capsule.rotation.set(t < 2.2 ? roll * Math.PI * 2 : 0, 0, trembling ? Math.sin(real * 42) * 0.22 : 0);
      if (trembling && wait) capsule.scale.multiplyScalar(1 + 0.12 * Math.abs(Math.sin(real * 9)) * (real - 2.2));
      const open = ease((t - 2.6) / 0.35);
      lid.position.set(open * 0.25, open * 0.5, 0);
      lid.rotation.z = -open * 1.4;
      flash.scale.setScalar(Math.max(0.001, open * 2.6));
      flash.material.color.set(wait ? GRADES[play.grade].color : 0xffffff);
      flash.material.opacity = Math.sin(Math.min(1, (t - 2.6) / 0.4) * Math.PI) * 0.7;
      flash.visible = t > 2.6 && t < 3;
    }
    renderer.render(scene, camera);
    $('gacha-stage').className = wait && real > 2 ? `charge grade-${play.grade}` : '';
    if (play && real >= 3 + wait && !play.shown) reveal();
  }

  function buildMachine(scene) {
    const material = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...more });
    const add = (parent, geometry, look_, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geometry, look_);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const body = new THREE.Group();
    scene.add(body);
    const paint = material(0xe8688a);
    const cream = material(0xfff3e6);
    const steel = material(0xd7dbe0, { roughness: 0.2, metalness: 0.4 });
    add(body, new THREE.BoxGeometry(1.3, 1.15, 0.9), paint, 0, 0.62, 0);
    add(body, new THREE.BoxGeometry(1.46, 0.14, 1.02), cream, 0, 1.25, 0);
    add(body, new THREE.BoxGeometry(1.46, 0.1, 1.02), cream, 0, 0.05, 0);
    add(body, new THREE.BoxGeometry(0.46, 0.34, 0.06), material(0x2b2f36), 0, 0.3, 0.45);
    add(body, new THREE.BoxGeometry(0.54, 0.05, 0.14), steel, 0, 0.13, 0.5);
    const lever = new THREE.Group();
    lever.position.set(0, 0.82, 0.47);
    body.add(lever);
    add(lever, new THREE.CylinderGeometry(0.21, 0.21, 0.1, 32), steel).rotation.x = Math.PI / 2;
    add(lever, new THREE.BoxGeometry(0.44, 0.1, 0.1), cream, 0, 0, 0.08);
    for (const s of [-1, 1]) add(lever, new THREE.SphereGeometry(0.08, 16, 12), paint, s * 0.22, 0, 0.08);
    const colors = [0xffd54f, 0xff6b6b, 0x8fd3ff, 0xffffff, 0xb08cff, 0x7be0a0];
    const balls = Array.from({ length: 30 }, (_, i) => {
      const a = i * 2.399;
      const r = 0.42 * Math.sqrt((i % 15 + 0.5) / 15);
      const home = new THREE.Vector3(Math.sin(a) * r, 1.45 + Math.floor(i / 10) * 0.18 + (i % 3) * 0.04, Math.cos(a) * r);
      const b = add(body, new THREE.SphereGeometry(0.13, 16, 12), material(colors[i % colors.length]), home.x, home.y, home.z);
      b.userData.home = home;
      return b;
    });
    add(body, new THREE.SphereGeometry(0.66, 40, 28), material(0xdff3ff, { roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }), 0, 1.86, 0);
    add(body, new THREE.CylinderGeometry(0.24, 0.32, 0.18, 24), paint, 0, 2.54, 0);
    add(body, new THREE.SphereGeometry(0.15, 16, 12), cream, 0, 2.7, 0);
    const capsule = new THREE.Group();
    scene.add(capsule);
    const half = (from) => new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, from, Math.PI / 2);
    const bottom = add(capsule, half(Math.PI / 2), material(0xffd54f, { side: THREE.DoubleSide }));
    const lid = new THREE.Group();
    capsule.add(lid);
    add(lid, half(0), material(0xffffff, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
    const flash = add(capsule, new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    capsule.visible = false;
    return { body, paint, lever, balls, capsule, bottom, lid, flash };
  }

  function createStudio() {
    const shot = createView(document.createElement('canvas'));
    shot.renderer.setSize(176, 176, false);
    const { renderer, scene, camera } = createStage(canvas);
    return { shot, renderer, scene, camera, machine: buildMachine(scene) };
  }

  // 가진 것은 누르면 입고, 입은 것을 다시 누르면 벗는다
  function equip(name) {
    const slot = slotOf(name);
    if (saved.worn[slot] === name) delete saved.worn[slot];
    else saved.worn[slot] = name;
    keep();
    onWear();
    render();
    refreshPrize();
  }
  const wearing = (name) => saved.worn[slotOf(name)] === name;

  // 결과 창의 입기 버튼 글자를 맞춘다
  function refreshPrize() {
    for (const button of $('gacha-prize').querySelectorAll('[data-wear]')) {
      const on = wearing(button.dataset.wear);
      button.classList.toggle('on', on);
      if (button.classList.contains('gacha-equip')) button.textContent = on ? '벗기' : '바로 입기';
    }
  }

  const gradeBadge = (grade) => element('small', '', '★'.repeat(grade + 1) + ' ' + GRADES[grade].name);

  // 캡슐이 열린 뒤 무엇이 나왔는지 보여 준다
  function reveal() {
    play.shown = true;
    const { results, grade } = play;
    const card = $('gacha-prize');
    card.style.setProperty('--grade', GRADES[grade].color);
    const done = element('button', 'gacha-done', '확인');
    done.type = 'button';
    done.addEventListener('click', reset);
    if (results.length === 1) {
      const [{ name }] = results;
      card.className = `grade-${grade}`;
      const view = moving(name, 256);
      live.push({ canvas: view, name });
      const button = element('button', 'gacha-equip');
      button.type = 'button';
      button.dataset.wear = name;
      button.addEventListener('click', () => equip(name));
      const buttons = element('div', 'gacha-actions');
      buttons.append(button, done);
      card.replaceChildren(gradeBadge(grade), view, element('b', '', name), element('span', 'gacha-note', '새로 획득!'), buttons);
    } else {
      card.className = 'many';
      const tiles = element('div', 'gacha-tiles');
      for (const result of results) {
        const tile = element('button', result.grade >= 2 ? 'rare' : '');
        tile.type = 'button';
        tile.style.setProperty('--grade', GRADES[result.grade].color);
        tile.dataset.wear = result.name;
        const image = element('img', '');
        image.src = picture(result.name);
        image.alt = '';
        tile.append(image, element('span', '', result.name));
        tile.addEventListener('click', () => equip(result.name));
        tiles.append(tile);
      }
      card.replaceChildren(element('b', '', `${results.length}개 획득`), element('span', 'gacha-note', '누르면 바로 입어요'), tiles, done);
    }
    card.hidden = false;
    refreshPrize();
    render();
  }

  // 연출을 치우고 다음 뽑기를 기다린다
  function reset() {
    play = null;
    $('gacha-prize').hidden = true;
    $('gacha-stage').className = '';
    live = live.filter(({ canvas }) => !$('gacha-prize').contains(canvas));
  }

  function render() {
    const busy = Boolean(play) && !play.shown;
    // 결과가 공개되기 전에는 코인과 목록을 미리 바꾸지 않는다
    if (!busy) {
      $('gacha-coins').textContent = `${saved.coins.toLocaleString()} 코인`;
      const list = $('gacha-list');
      const scroll = list.scrollTop;
      // 귀한 것부터 보여준다
      live = live.filter(({ canvas }) => $('gacha-prize').contains(canvas));
      list.replaceChildren(...GRADES.map((grade, g) => {
        const pool = CATEGORIES[category].items[g];
        const section = element('section', '');
        const head = element('h3', '');
        const badge = element('b', 'gacha-grade', '★'.repeat(g + 1) + ' ' + grade.name);
        badge.style.background = grade.color;
        head.append(badge, element('span', '', pool.every((n) => saved.owned.includes(n)) ? '모두 모음' : `${grade.rate}%`), element('small', '', `${pool.filter((n) => saved.owned.includes(n)).length}/${pool.length} 모음`));
        const cards = element('div', 'gacha-cards');
        for (const name of pool) {
          const owned = saved.owned.includes(name);
          const card = element('button', owned ? 'owned' : '');
          card.type = 'button';
          card.setAttribute('aria-disabled', !owned);
          card.setAttribute('aria-pressed', wearing(name));
          if (owned) card.addEventListener('click', () => equip(name));
          card.style.setProperty('--grade', grade.color);
          let image;
          if (g >= 2) { // 에픽·전설은 어두운 바탕에서 움직인다
            card.classList.add('rare', `grade-${g}`);
            image = moving(name, 176);
            film(image, name, performance.now() / 1000);
            live.push({ canvas: image, name });
          } else {
            image = element('img', '');
            image.src = picture(name);
            image.alt = '';
          }
          card.append(image, element('span', '', name));
          if (wearing(name)) card.append(element('em', '', '착용 중'));
          cards.append(card);
        }
        section.append(head, cards);
        return section;
      }).reverse());
      list.scrollTop = scroll;
    }
    [...$('gacha-tabs').children].forEach((tab, i) => {
      tab.setAttribute('aria-pressed', i === category);
      tab.disabled = busy;
    });
    const left = remaining();
    const many = Math.min(MANY, Math.floor(saved.coins / PRICE));
    $('gacha-draw').disabled = busy || saved.coins < PRICE || !left;
    $('gacha-draw').textContent = left || busy ? `뽑기 (${PRICE}코인)` : '모두 모았어요';
    $('gacha-draw-many').disabled = busy || many < MANY_FROM || !left;
    // 남은 아이템이 적으면 남은 만큼만 뽑는다
    $('gacha-draw-many').textContent = !left && !busy ? `${MANY}회 뽑기` : `${MANY}회 뽑기 (${many < MANY_FROM ? `${MANY_FROM}코인부터` : `${Math.min(many, left || many) * PRICE}코인`})`;
    $('gacha-refill').disabled = busy;
  }

  function show(index) {
    category = index;
    reset();
    studio.machine.paint.color.set(CATEGORIES[index].color);
    render();
    $('gacha-list').scrollTop = 0;
  }

  const unowned = (grade) => CATEGORIES[category].items[grade].filter((n) => !saved.owned.includes(n));
  const remaining = () => GRADES.reduce((sum, _, g) => sum + unowned(g).length, 0);

  // 가진 것은 다시 나오지 않는다. 남은 등급끼리 확률을 나눠 갖는다
  function roll() {
    const open = [0, 1, 2, 3].filter((g) => unowned(g).length);
    let luck = Math.random() * open.reduce((sum, g) => sum + GRADES[g].rate, 0);
    const grade = open.find((g) => (luck -= GRADES[g].rate) < 0) ?? open[0];
    const pool = unowned(grade);
    const name = pool[Math.floor(Math.random() * pool.length)];
    saved.owned.push(name);
    return { name, grade };
  }

  // count 번 뽑는다. 코인이 모자라면 가진 만큼만 뽑는다
  function draw(count) {
    const times = Math.min(count, Math.floor(saved.coins / PRICE), remaining());
    if (times < 1 || (play && !play.shown)) return;
    const results = Array.from({ length: times }, roll);
    saved.coins -= times * PRICE;
    keep(); // 창을 닫아도 결과는 남는다
    reset();
    const grade = Math.max(...results.map((r) => r.grade)); // 가장 좋은 등급이 캡슐 색이 된다
    play = { start: performance.now(), results, grade, shown: false };
    studio.machine.bottom.material.color.set(GRADES[grade].color);
    render();
  }

  $('gacha-tabs').replaceChildren(...CATEGORIES.map(({ name }, i) => {
    const tab = element('button', '', name);
    tab.type = 'button';
    tab.addEventListener('click', () => show(i));
    return tab;
  }));
  $('gacha-draw').addEventListener('click', () => draw(1));
  $('gacha-draw-many').addEventListener('click', () => draw(MANY));
  $('gacha-refill').addEventListener('click', () => { saved.coins = START; keep(); render(); });
  $('gacha-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    studio.renderer.setAnimationLoop(null);
    reset();
  });

  // 아바타 창에서 가진 아이템을 고를 수 있게 한다
  const closet = {
    allowed: () => local || OWNERS.includes(uid),
    // 그 칸에 넣을 수 있는, 가진 아이템
    owned(slot) {
      if (!closet.allowed()) return [];
      const grade = (name) => CATEGORIES.flatMap(({ items }) => items.map((pool, g) => (pool.includes(name) ? g : -1))).find((g) => g >= 0);
      return SLOTS[slot].filter((name) => saved.owned.includes(name)).map((name) => ({ name, grade: grade(name) }));
    },
    worn: () => ({ ...saved.worn }),
    wear(worn) {
      saved.worn = { ...worn };
      keep();
    },
    picture(name) {
      studio ??= createStudio();
      return picture(name);
    },
  };

  return {
    closet,
    setUser: (value) => { uid = value; },
    code: () => encodeWear(saved.worn), // 지금 입은 것
    open(index) {
      if (!local && !OWNERS.includes(uid)) return toast('준비중입니다');
      studio ??= createStudio();
      dialog.showModal();
      show(index);
      studio.renderer.setAnimationLoop(frame);
    },
  };
}
