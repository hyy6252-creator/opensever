import * as THREE from 'three';
import { wear, encodeWear, slotOf, SLOTS, COSMETICS } from './cosmetics.js';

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
  { name: '헤어', color: 0xe8688a, items: [['반묶음', '투톤 염색', '곱슬머리', '하늘 브릿지', '머리핀 단발', '리본 포니테일', '방울 양갈래', '민트', '라벤더', '체리 레드', '애쉬 블루', '피치', '코랄 핑크', '블루 블랙', '애쉬 그레이', '레몬', '에메랄드', '와인', '솜사탕', '노을', '바다', '밀크티', '딸기우유', '버터크림 블론드', '캐시미어 브라운', '코퍼', '딥 틸', '디지털 라벤더', '체리콜라', '로즈 브라운', '아이스 블론드', '모카 무스', '허니 블론드', '세이지 그린', '플럼', '빡빡이', '까까머리', '모범생 바가지 머리'], ['땋은 왕관머리', '파스텔빛 머리', '벚꽃 머리', '민트빛 머리', '아이돌 투블럭', '아이돌 웨이브 장발', '하이 포니테일', '트윈테일', '양갈래 똥머리', '히피펌', '금속 은발', '로즈골드', '샴페인 골드', '메탈 블루', '진주', '오팔', '바코드 머리', '옆머리만 남은 탈모', '뽀글 파마', '뾰족 민머리', '개구쟁이 머리', '대머리 뿔 머리'], ['눈꽃빛 머리', '불꽃 끝', '별빛'], ['여신 웨이브', '은하수빛 머리', '오로라빛 머리', '반짝 대머리', '귤 머리']] },
  { name: '옷', color: 0x3d8bd9, items: [['눈꽃 니트', '체크 코트', '털부츠', '초록 목티', '줄무늬 티', '멜빵바지', '노란 우비', '딸기우유 후드티', '밤하늘 후드티', '코발트 후드티', '민트초코 맨투맨', '솜사탕 맨투맨', '퍼플레드 맨투맨', '블루베리 니트', '말차라떼 니트', '틸 니트', '체리 셔츠', '복숭아 반팔', '레몬 반팔', '바나나우유 가디건', '머스터드 가디건', '알렉산드라이트 가디건', '네온 바람막이', '하늘 바람막이', '라바 오렌지 바람막이', '라벤더 데님재킷', '블랙 데님재킷', '머스터드 데님재킷', '버건디 블레이저', '크림 블레이저', '세이지 블레이저', '디지털 라벤더 블레이저', '코발트 스니커즈', '라바 오렌지 스니커즈', '세이지 로퍼', '머스터드 부츠', '틸 부츠', '라벤더 구두'], ['산타 옷', '루돌프 잠옷', '케이프', '세일러 옷', '곰돌이 잠옷', '라이더 가죽 재킷', '스타디움 점퍼', '롱 트렌치코트', '금빛 포인트 니트', '와인 턱시도', '블랙 골드 니트', '실버 라이더', '네이비 스타디움 점퍼', '펄 트렌치', '금빛 하이탑', '라이트업 운동화', '근육 프린트 쫄티', '하와이안 셔츠 + 반바지', '고무장갑 앞치마', '반짝이 턱시도', '황금 트렌치', '홀로그램 라이더', '날개 운동화'], ['바나나 탈'], ['눈의 여왕 드레스', '얼음 기사 옷', '밤하늘 로브', '오로라 턱시도', '로켓 부츠']] },
  { name: '장식', color: 0x2f8f52, items: [['귀마개', '털모자', '벙어리장갑', '빨간 리본', '크로스백', '딸기 비니', '코발트 비니', '민트 볼캡', '체리 볼캡', '딥 틸 볼캡', '병아리 버킷햇', '하늘 버킷햇', '머스터드 버킷햇', '세이지 버킷햇', '라벤더 베레모', '버터 베레모', '빨간 동그란 안경', '라벤더 동그란 안경', '민트 동그란 안경', '골드 사각 안경', '코발트 사각 안경', '핑크 선글라스', '블루 미러 선글라스', '틸 선글라스', '빨간 머플러', '하늘 머플러', '레몬 머플러', '퍼플레드 머플러', '세이지 머플러', '머스터드 머플러', '민트 크로스백', '핑크 크로스백', '코발트 크로스백', '라벤더 크로스백', '버터 크로스백'], ['루돌프 머리띠', '눈꽃 목도리', '선물 가방', '꼬마 산타모자', '곰인형', '하트 안경', '고양이 머리띠', '꽃 화관', '별 선글라스', '은빛 별 선글라스', '보라 하트 안경', '토끼 귀 머리띠', '꼬마 악마 뿔', '새싹 머리핀', '리본 머리띠', '흰 고양이 귀', '해바라기 화관', 'RGB 게이밍 헤드셋', '아잉눈 >_<', '하트눈', '콧물 · 침', '빙글빙글 눈 @_@', '외계인 초록 피부', '청록 피부', '핑크 피부', '새하얀 피부', '눈물 폭포 ㅠㅠ'], ['왕관', '별빛 왕관', '여우 꼬리', '펭귄 친구', '얼음 왕관', '네온 고양이 헤드셋', '사파이어 왕관', '번개 다람쥐 모자', '불꽃 도마뱀 모자', '새싹 개구리 모자', '상어 모자', '산적 수염', '무지개 수염', '빛나는 후광', '도사 수염', '금빛 피부'], ['산타 수염', '오로라 날개', '천체 왕관', '마왕의 뿔', '공룡 모자', '토끼 귀 모자']] },
  { name: '이펙트', color: 0x8d4fd6, items: [['입김', '눈 발자국', '반짝반짝', '낙엽', '민트 반짝이 원', '핑크 반짝이 원', '하늘 반짝이 원', '보라 반짝이 원', '레몬 반짝이 원', '루비 반짝이 원', '눈꽃 반짝이 원', '새싹 반짝이 원', '한밤 반짝이 원', '사탕 반짝이 원', '코랄 반짝이 원', '벚꽃 잔상', '바다 잔상', '레몬 잔상', '민트 잔상', '보라 잔상', '불꽃 잔상', '눈송이 잔상', '무지개 잔상', '황금 잔상', '사탕 잔상', '은빛 후광', '로즈골드 후광', '민트 후광'], ['네온 후광', '밤하늘 망토', '흑기사 망토', '로열 퍼플 망토', '따라다니는 눈송이', '하트', '나비', '색종이', '음표', '비눗방울', '발밑 반짝이 원', '걸을 때 별 잔상', '꽃잎 흩날림', '공전 구슬', '반딧불', '졸음 Zzz', '머리 위 작은 후광', '히어로 망토', '먹구름', '김 모락모락'], ['별가루 발자국', '박쥐 날개', '오라 기둥', '칼바람 샤샤샥'], ['눈보라', '천사 날개', '얼음 결정 날개', '얼음꽃 걸음', '번개 지지직', '은하 소용돌이', '불사조 날개', '두둥 후광']] },
];
// 등급이 높을수록 착용 모습에 반짝임이 더해진다
for (const { items } of CATEGORIES) items.forEach((pool, grade) => pool.forEach((name) => { COSMETICS[name].grade = grade; }));
const PRICE = 1;
const MANY = 10; // 연속 뽑기 횟수
const MANY_FROM = 5; // 코인이 이만큼은 있어야 연속 뽑기를 한다
const START = 30; // 처음에 주는 코인
const KEY = 'mongle-gacha-2'; // 이름을 바꾸면 모두가 처음부터 시작한다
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
  let version = 0; // 목록을 새로 그릴 때마다 올린다
  let category = 0;
  let saved = { coins: START, owned: [] };
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    if (old && Number.isFinite(old.coins) && Array.isArray(old.owned)) saved = old;
  } catch { /* 처음부터 */ }
  saved.coins = Math.min(saved.coins, 999); // 100코인씩 쓰던 때의 잔액은 줄인다
  saved.worn ??= {}; // 분류 번호: 입은 아이템 이름
  const renamed = (name) => RENAMED[name] ?? name;
  saved.owned = saved.owned.map(renamed);
  // 분류별로 저장하던 것을 칸별로 옮긴다
  saved.worn = Object.fromEntries(Object.values(saved.worn).map(renamed).map((name) => [slotOf(name), name]));
  const today = () => new Date().toLocaleDateString('sv'); // 2026-12-23 꼴
  const keep = () => localStorage.setItem(KEY, JSON.stringify(saved));
  // 다른 탭에서 저장하면 바로 따라간다. 안 그러면 오래 열어 둔 탭이 코인과 기록을 덮어쓴다
  addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    saved = { worn: {}, ...JSON.parse(e.newValue) };
  });
  // 퀘스트 버그 보상: 하던 사람은 한 번만, 찾은 비밀을 처음으로 돌리고 코인 10개를 준다
  let compensated = false;
  if (saved.patch !== 1) {
    if (localStorage.getItem(KEY) !== null) {
      delete saved.found;
      saved.worn = Object.fromEntries(Object.entries(saved.worn).filter(([, name]) => name !== '황금 붕어빵'));
      saved.coins += 10;
      compensated = true;
    }
    saved.patch = 1;
    keep();
  }
  // 로컬에서 시험할 때만: 주소 뒤에 ?reset=quest 를 붙이면 찾은 비밀을 처음으로 돌린다 (코인·아이템은 그대로)
  if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('reset') === 'quest') {
    delete saved.found;
    delete saved.daily;
    delete saved.vault;
    delete saved.tries;
    delete saved.whale;
    saved.worn = Object.fromEntries(Object.entries(saved.worn).filter(([, name]) => name !== '황금 붕어빵'));
    keep();
    history.replaceState(null, '', location.pathname); // 새로고침할 때 또 지우지 않게
  }

  const dialog = $('gacha');
  let toastTimer;
  const toast = (text, ms = 1800) => {
    $('toast').textContent = text;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, ms);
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
  const base = () => ({ ...look, item: 0, hat: 3, outer: 0, neck: 0, eyes: 2, mouth: 1 }); // 아이템이 가려지지 않게 모자·아우터는 벗겨서 보여준다

  const pictureKey = (name) => `${name}/${JSON.stringify(look)}`;
  function picture(name) {
    const key = pictureKey(name);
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

  // 한꺼번에 찍으면 창이 멈칫하므로 조금씩 나눠 찍는다. 지금 보려는 목록(queue)이 먼저이고, 미리 찍기(idle)는 그다음
  let queue = [];
  let idle = [];
  let draining = false;
  function drain() {
    const urgent = queue.length > 0;
    const end = performance.now() + (urgent ? 30 : 8);
    while (performance.now() < end && (queue.length || idle.length)) (queue.shift() ?? idle.shift())();
    draining = queue.length + idle.length > 0;
    if (draining) setTimeout(drain, queue.length ? 0 : 30);
  }
  function pump() {
    if (draining) return;
    draining = true;
    setTimeout(drain, 0);
  }
  const later = (job) => { queue.push(job); pump(); };
  // 창을 열기 전에 모든 카드 사진을 한가할 때 찍어 둔다
  function warm() {
    if (!closet.allowed()) return;
    studio ??= createStudio();
    idle = CATEGORIES.flatMap(({ items }) => items.flat()).map((name) => () => picture(name));
    pump();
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
    camera.position.set(0, 1.5, 5.6 * Math.max(1, 0.85 / camera.aspect, camera.aspect * 0.62)); // 납작한 화면에서는 더 물러난다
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
      queue = []; // 지난 목록의 사진은 더 찍지 않는다
      const current = ++version;
      const jobs = []; // 아직 안 찍힌 사진. 다 찍힌 뒤에 목록을 보여준다
      const animated = []; // 움직이는 카드: 목록을 보여준 뒤에 캐릭터를 세운다
      const sections = GRADES.map((grade, g) => {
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
          if (g >= 2) card.classList.add('rare', `grade-${g}`); // 에픽·전설은 어두운 바탕
          if (g >= 2 && !COSMETICS[name].still) { // 움직임이 있는 것만 계속 그린다
            image = moving(name, 176);
            animated.push({ canvas: image, name });
          } else {
            image = element('img', '');
            image.alt = '';
            image.decoding = 'sync'; // 목록이 뜰 때 그림도 함께 그려진다
          }
          const shown = image;
          // 다 불러온 때를 알려 준다. 해독(decode)은 화면을 그리지 않는 동안 끝나지 않을 수 있어 load 를 기다린다
          const fill = () => new Promise((done) => {
            const source = shown.tagName === 'IMG' ? shown : new Image();
            source.onerror = done;
            source.onload = () => { // 움직이는 카드는 움직이기 전까지 멈춘 사진을 깔아 둔다
              if (source !== shown) shown.getContext('2d').drawImage(source, 0, 0, shown.width, shown.height);
              done();
            };
            source.src = picture(name);
          });
          if (pictures.has(pictureKey(name))) shown.ready = fill();
          else jobs.push(() => { shown.ready = fill(); });
          card.append(image, element('span', '', name));
          if (wearing(name)) card.append(element('em', '', '착용 중'));
          cards.append(card);
        }
        section.append(head, cards);
        return section;
      }).reverse();
      const mount = () => {
        if (current !== version) return; // 그새 다른 탭으로 갔다
        list.replaceChildren(...sections);
        list.scrollTop = scroll;
        for (const card of animated) {
          later(() => {
            film(card.canvas, card.name, performance.now() / 1000);
            live.push(card);
          });
        }
      };
      const settle = () => Promise.race([
        Promise.all(sections.flatMap((section) => [...section.querySelectorAll('img, canvas')]).map((image) => image.ready)),
        new Promise((done) => setTimeout(done, 3000)), // 무슨 일이 있어도 목록은 뜬다
      ]).then(mount);
      if (!jobs.length) settle();
      else {
        const bar = element('i', '');
        const text = element('span', '', '아이템을 불러오는 중… 0%');
        const loading = element('div', 'gacha-loading');
        const track = element('div', '');
        track.append(bar);
        loading.append(text, track);
        list.replaceChildren(loading);
        jobs.forEach((job, i) => later(() => {
          job();
          const percent = Math.round(((i + 1) / jobs.length) * 100);
          text.textContent = `아이템을 불러오는 중… ${percent}%`;
          bar.style.width = `${percent}%`;
        }));
        later(settle);
      }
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
    dialog.style.setProperty('--accent', `#${CATEGORIES[index].color.toString(16).padStart(6, '0')}`); // 제목 띠와 버튼이 분류 색을 따른다
    $('gacha-list').replaceChildren(); // 새 탭은 맨 위부터
    render();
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
    // 움직이는 카드용으로 세워 둔 캐릭터들은 창을 닫으면 치운다
    queue = [];
    live = [];
    for (const { stage, on } of actors.values()) {
      on.clear();
      stage.traverse((o) => o.geometry?.dispose());
    }
    actors.clear();
  });

  // 아바타 창에서 가진 아이템을 고를 수 있게 한다
  const closet = {
    allowed: () => local || Boolean(uid), // 로그인한 사람은 누구나
    // 그 칸에 넣을 수 있는, 가진 아이템
    owned(slot) {
      if (!closet.allowed()) return [];
      const grade = (name) => CATEGORIES.flatMap(({ items }) => items.map((pool, g) => (pool.includes(name) ? g : -1))).find((g) => g >= 0);
      const have = (name) => saved.owned.includes(name) || (name === '황금 붕어빵' && saved.found?.includes('recipe')); // 비밀 메뉴 보상
      return SLOTS[slot].filter(have).map((name) => ({ name, grade: grade(name) ?? 3 }));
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
    setUser: (value) => {
      uid = value;
      if (uid) setTimeout(warm, 2000);
      if (uid && compensated) {
        compensated = false;
        setTimeout(() => toast('퀘스트 버그 보상: 코인 +10 · 퀘스트를 다시 할 수 있어요', 6000), 2500);
      }
    },
    warm,
    toast,
    // 처음 발견한 비밀이면 코인을 주고 true
    has: (key) => !!saved.found?.includes(key),
    reward(key, coins) {
      saved.found ??= [];
      if (saved.found.includes(key)) return false;
      saved.found.push(key);
      saved.coins += coins;
      keep();
      return true;
    },
    // 하루에 한 번 받는 코인. 날짜는 내 컴퓨터 기준
    daily(key) {
      if (saved.daily?.day !== today()) saved.daily = { day: today(), got: [] };
      if (saved.daily.got.includes(key)) return false;
      saved.daily.got.push(key);
      saved.coins += 1;
      keep();
      return true;
    },
    // 지하 보물방: 마지막으로 상자를 연 주(없으면 null)
    vaultWeek: () => saved.vault ?? null,
    vaultTries: () => (saved.tries?.day === new Date().toLocaleDateString('sv') ? saved.tries.n : 0), // 오늘 시도한 횟수
    vaultTry() {
      saved.tries = { day: new Date().toLocaleDateString('sv'), n: this.vaultTries() + 1 };
      keep();
    },
    vaultGrant(week, coins) {
      saved.vault = week;
      saved.found ??= [];
      if (!saved.found.includes('vault')) saved.found.push('vault');
      saved.coins += coins;
      keep();
    },
    // 아기 고래 이야기가 어디까지 왔는지
    whale: () => saved.whale,
    setWhale(state) {
      saved.whale = state;
      keep();
    },
    code: () => encodeWear(saved.worn), // 지금 입은 것
    open(index) {
      if (!closet.allowed()) return toast('로그인하면 뽑기를 할 수 있어요');
      // 코인 채우기는 운영자의 시험용이다
      $('gacha-refill').style.display = local || OWNERS.includes(uid) ? '' : 'none';
      studio ??= createStudio();
      dialog.showModal();
      show(index);
      studio.renderer.setAnimationLoop(frame);
    },
  };
}
