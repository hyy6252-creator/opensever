// 전체 화면 아바타 편집기: 큰 미리보기와, 고를 모양을 그림으로 보여준다
import * as THREE from 'three';
import { OPTIONS, NO_TOP, NO_BOTTOM, NO_SHOES } from './avatar.js';
import { COSMETICS, DYES, dress, encodeWear } from '../gacha/cosmetics.js';
import { GRADES } from '../gacha/gacha.js';

// icon 은 24×24 선 그림의 path
const TABS = [
  { name: '체형', keys: ['gender', 'build', 'skin'], icon: 'M12 3.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM5.5 20.5c0-4 2.9-7 6.5-7s6.5 3 6.5 7' },
  { name: '헤어', keys: ['hair', 'hairColor'], icon: 'M5 15V11a7 7 0 0 1 14 0v4M5 12c3 0 6-1.5 7.5-4 1 2.5 3.5 4 6.5 4' },
  { name: '얼굴', keys: ['eyes', 'mouth'], icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9.5v1M15 9.5v1M8.5 14.5a4.5 4.5 0 0 0 7 0' },
  { name: '상의', keys: ['top', 'shirt'], icon: 'M9 3.5 3.5 7l2 4L8 10v10h8V10l2.5 1 2-4L15 3.5c-.5 1.4-1.6 2.2-3 2.2S9.5 4.9 9 3.5Z' },
  { name: '아우터', keys: ['outer', 'outerColor'], icon: 'M9 3.5 4 7v13h7V8L9 3.5ZM15 3.5 20 7v13h-7V8l2-4.5Z' },
  { name: '하의·신발', keys: ['bottom', 'pants', 'shoes', 'shoeColor'], icon: 'M7 3.5h10l1.5 17H14l-2-10-2 10H5.5L7 3.5Z' },
  { name: '소품', keys: ['hat', 'hatColor', 'glasses', 'neck'], icon: 'M6.5 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM17.5 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM10 12.5h4M3 12l2-5M21 12l-2-5' },
  { name: '장식', keys: ['item'], icon: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2 2-7Z' },
];
// 뽑기 아이템이 들어가는 자리: 기본 항목 → 칸 이름
const SLOT_OF_KEY = { hair: 'hairStyle', hairColor: 'hairColor', top: 'top', shirt: 'top', outer: 'outer', outerColor: 'outer', bottom: 'bottom', pants: 'bottom', shoes: 'shoes', shoeColor: 'shoes', hat: 'hat', hatColor: 'hat', glasses: 'glasses', neck: 'neck', eyes: 'face', mouth: 'beard', skin: 'skin' };
// 한 칸에 기본 항목이 여럿 걸리면 이 항목 아래에만 뽑기 것을 보여준다
const SHOWN_UNDER = { hairStyle: 'hair', face: 'eyes', beard: 'mouth' };
// 기본 항목이 없는 뽑기 칸은 장식 탭 아래에 따로 보여준다
const EXTRA = [['deco', '꾸밈'], ['back', '날개·망토'], ['halo', '후광'], ['ring', '발밑 원'], ['trail', '잔상'], ['effect', '이펙트']];
const NO_HAT = OPTIONS.hat.values.indexOf('없음');

// 그림으로 고르는 항목: 어느 부분을 어떻게 찍을지
const FACE = { turn: 0.25, height: 1.8, distance: 2.1, override: { hat: NO_HAT, glasses: 0 } };
const THUMBNAILS = {
  gender: { turn: 0.35, height: 1.3, distance: 5.4 },
  build: { turn: 0.2, height: 1.2, distance: 5.2, override: { item: 0 } },
  hair: { turn: 0.75, height: 1.86, distance: 2.8, override: { hat: NO_HAT } },
  eyes: FACE,
  mouth: FACE,
  top: { turn: 0.4, height: 1.17, distance: 2.3, override: { item: 0, outer: 0, neck: 0 } },
  outer: { turn: 0.4, height: 1.05, distance: 3, override: { item: 0, neck: 0 } },
  bottom: { turn: 0.35, height: 0.8, distance: 3.6, override: { item: 0, outer: 0 } },
  shoes: { turn: 0.7, height: 0.17, distance: 1.9, override: { bottom: 2 } },
  hat: { turn: 0.45, height: 2.02, distance: 2.9 },
  glasses: { turn: 0.45, height: 1.82, distance: 2.2, override: { hat: NO_HAT } },
  neck: { turn: 0.3, height: 1.34, distance: 2, override: { item: 0 } },
  item: { turn: -0.45, height: 1.32, distance: 2.1 },
};

function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99aa88, 1.7));
  const light = new THREE.DirectionalLight(0xfff2d6, 1.5);
  light.position.set(3, 5, 6);
  scene.add(light);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  return { renderer, scene, camera };
}

export function setupAvatarEditor({ look, makeCharacter, applyLook, breathe, surface, closet, onChange }) {
  const dialog = document.getElementById('avatar');
  const canvas = document.getElementById('avatar-preview');
  const tabBar = document.getElementById('avatar-tabs');
  const body = document.getElementById('avatar-options');
  let studio = null; // 처음 열 때 만든다
  let tab = 0;
  let turn = 0.35;

  function createStudio() {
    const preview = createView(canvas);
    preview.model = makeCharacter(look, preview.scene);
    const shot = createView(document.createElement('canvas'));
    shot.renderer.setSize(160, 160, false);
    shot.model = makeCharacter(look, shot.scene);
    return { preview, shot };
  }

  function thumbnail(key, index) {
    const { renderer, scene, camera, model } = studio.shot;
    const { turn: angle, height, distance, override } = THUMBNAILS[key];
    applyLook(model, { ...draft, ...override, [key]: index });
    model.root.rotation.y = angle;
    camera.position.set(0, height + 0.15, distance);
    camera.lookAt(0, height, 0);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL();
  }

  function renderPreview() {
    const { renderer, scene, camera, model } = studio.preview;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // 좁은 화면에서도 온몸이 보이도록 거리를 늘린다
    // 낮은 화면에서는 아래 보기 버튼에 발이 가리지 않게 더 물러선다
    const distance = 6.4 * Math.max(1, 0.7 / camera.aspect, height < 320 ? 1.3 : 1);
    camera.position.set(0, 1.7, distance);
    camera.lookAt(0, 1.3, 0);
    camera.updateProjectionMatrix();
    model.root.rotation.y = turn;
    breathe(model, true);
    model.costume?.run(performance.now() / 1000);
    renderer.render(scene, camera);
  }

  const resetButton = document.getElementById('avatar-reset');
  const bareButton = document.getElementById('avatar-bare');
  const saveButton = document.getElementById('avatar-save');
  let draft = null; // 창에서 고르는 중인 모습. 저장을 눌러야 내 캐릭터(look)에 반영된다
  let worn = {}; // 창에서 고르는 중인 뽑기 아이템 (분류 번호: 이름)
  const changed = () => Object.keys(look).some((key) => draft[key] !== look[key]) || String(encodeWear(worn)) !== String(encodeWear(closet.worn()));
  const showPreview = () => dress({ character: studio.preview.model, look: draft, code: encodeWear(worn), applyLook, surface });

  function change(values) {
    Object.assign(draft, values);
    showPreview();
    drawOptions();
  }

  function choose(key, index) {
    for (const [slot, name] of Object.entries(worn)) {
      // 수염은 입 아래에 보여줄 뿐이라 입을 바꿔도 남는다
      if ((SLOT_OF_KEY[key] === slot && slot !== 'beard') || key in COSMETICS[name].set) delete worn[slot];
    }
    change({ [key]: index });
    body.querySelector(`[data-choice="${key}-${index}"]`)?.focus();
  }

  resetButton.addEventListener('click', () => { // 마지막으로 저장한 모습으로
    worn = closet.worn();
    change(look);
  });
  saveButton.addEventListener('click', () => {
    Object.assign(look, draft);
    localStorage.setItem('look', JSON.stringify(look));
    closet.wear(worn);
    onChange();
    dialog.close();
  });
  // 내복만 남기고 다 벗는다
  bareButton.addEventListener('click', () => {
    worn = {};
    change({ top: NO_TOP, bottom: NO_BOTTOM, shoes: NO_SHOES, hat: NO_HAT, item: 0, outer: 0, glasses: 0, neck: 0 });
  });

  function drawOptions() {
    resetButton.disabled = saveButton.disabled = !changed();
    bareButton.disabled = draft.top === NO_TOP && draft.bottom === NO_BOTTOM && draft.shoes === NO_SHOES && draft.hat === NO_HAT && !draft.item && !draft.outer && !draft.glasses && !draft.neck && !Object.keys(worn).length;
    const scroll = body.scrollTop;
    body.replaceChildren(...TABS[tab].keys.map((key) => {
      const { label, values, groups } = OPTIONS[key];
      const section = document.createElement('section');
      const title = document.createElement('h3');
      title.textContent = label;
      section.append(title);
      // 묶음이 있으면 작은 제목을 달아 나눠 보여준다
      for (const [name, indexes] of groups ?? [[null, values.map((_, i) => i)]]) {
        if (name) section.append(Object.assign(document.createElement('h4'), { textContent: name }));
        const list = document.createElement('div');
        list.className = THUMBNAILS[key] ? 'tiles' : 'swatches';
        indexes.forEach((i) => {
          const value = values[i];
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.choice = `${key}-${i}`;
          button.ariaPressed = String(draft[key] === i && (key === 'mouth' || !worn[SLOT_OF_KEY[key]])); // 뽑기 것을 입고 있으면 그쪽이 선택된 것
          if (THUMBNAILS[key]) {
            const image = document.createElement('img');
            image.src = thumbnail(key, i);
            image.alt = '';
            const caption = document.createElement('span');
            caption.textContent = value;
            button.append(image, caption);
          } else {
            button.style.background = `#${value.toString(16).padStart(6, '0')}`;
            button.ariaLabel = `${label} ${i + 1}`;
          }
          button.addEventListener('click', () => choose(key, i));
          list.append(button);
        });
        section.append(list);
      }
      if (SLOT_OF_KEY[key]) appendOwned(section, SLOT_OF_KEY[key], '뽑기', key);
      return section;
    }));
    if (TABS[tab].keys.includes('item')) {
      for (const [slot, name] of EXTRA) {
        const section = document.createElement('section');
        section.append(Object.assign(document.createElement('h3'), { textContent: name }));
        appendOwned(section, slot);
        if (section.children.length > 1) body.append(section);
      }
    }
    body.scrollTop = scroll;
  }

  // 그 칸에 맞는 뽑기 아이템을 덧붙인다. 누르면 입고, 다시 누르면 벗는다
  function appendOwned(section, slot, title, key) {
    if (key && key !== (SHOWN_UNDER[slot] ?? slot)) return;
    const items = closet.owned(slot);
    if (!items.length) return;
    if (title) section.append(Object.assign(document.createElement('h4'), { textContent: title }));
    const dyes = slot === 'hairColor';
    const list = document.createElement('div');
    list.className = dyes ? 'dyes' : 'tiles';
    for (const { name, grade } of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'closet';
      button.dataset.choice = name;
      button.ariaPressed = String(worn[slot] === name);
      button.style.setProperty('--grade', GRADES[grade].color);
      const picture = document.createElement(dyes ? 'i' : 'img');
      if (dyes) picture.style.background = `linear-gradient(${DYES[name].join(', ')})`;
      else Object.assign(picture, { src: closet.picture(name), alt: '' });
      button.append(picture, Object.assign(document.createElement('span'), { textContent: name }));
      button.addEventListener('click', () => {
        if (worn[slot] === name) delete worn[slot];
        else worn[slot] = name;
        change({});
        body.querySelector(`[data-choice="${name}"]`)?.focus();
      });
      list.append(button);
    }
    section.append(list);
  }

  const tabs = TABS.map(({ name, icon }, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><span>${name}</span>`;
    button.ariaPressed = String(i === tab);
    button.addEventListener('click', () => {
      tab = i;
      tabs.forEach((b, j) => { b.ariaPressed = String(i === j); });
      body.scrollTop = 0;
      drawOptions();
    });
    tabBar.append(button);
    return button;
  });

  // 미리보기를 끌어서 돌려 본다
  let dragX = null;
  canvas.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    turn += (e.clientX - dragX) * 0.012;
    dragX = e.clientX;
  });
  canvas.addEventListener('pointerup', () => { dragX = null; });
  canvas.addEventListener('pointercancel', () => { dragX = null; });

  for (const button of document.querySelectorAll('#avatar-views button')) {
    button.addEventListener('click', () => { turn = Number(button.dataset.turn); });
  }

  // 창 바깥의 어두운 곳을 누르면 닫힌다 (안에서 끌다가 밖에서 놓은 것은 제외)
  let pressedOutside = false;
  const outside = (e) => {
    const box = dialog.getBoundingClientRect();
    return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
  };
  dialog.addEventListener('pointerdown', (e) => { pressedOutside = e.target === dialog && outside(e); });
  dialog.addEventListener('click', (e) => {
    if (pressedOutside && e.target === dialog && outside(e)) dialog.close();
  });

  document.getElementById('avatar-button').addEventListener('click', (e) => {
    e.currentTarget.blur();
    studio ??= createStudio();
    draft = { ...look };
    worn = closet.worn();
    showPreview();
    turn = 0.35;
    dialog.showModal();
    drawOptions();
    studio.preview.renderer.setAnimationLoop(renderPreview);
  });
  document.getElementById('avatar-done').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => studio.preview.renderer.setAnimationLoop(null));
}
