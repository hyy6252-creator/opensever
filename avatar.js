// 아바타 선택지, 저장, 설정 창
export const OPTIONS = {
  shirt: { label: '윗옷', values: [0xff9f43, 0xef5777, 0x575fcf, 0x0be881, 0xffd32a, 0x34ace0, 0xf5f6fa, 0x2f3542] },
  pants: { label: '바지', values: [0x4a5a8a, 0x2f3542, 0x8a5a3b, 0x6ab04c, 0xb33939, 0xd1ccc0, 0x706fd3, 0x227093] },
  hat: { label: '모자', values: ['고깔', '캡', '챙모자', '머리'] },
  hatColor: { label: '모자·머리색', values: [0x2e9e8f, 0xe4695e, 0x3b3b98, 0xf6b93b, 0x2d2d2d, 0x8a5a3b, 0xff9ff3, 0xf5f6fa] },
  skin: { label: '피부', values: [0xffd9b3, 0xf1c27d, 0xc68642, 0x8d5524] },
  gender: { label: '성별', values: ['남', '여'] },
};

// 데이터베이스 규칙을 바꾸지 않으려고 players/{uid}/color 숫자 하나에
// 아바타(아래 LOOK_RANGE 미만)와 점프 횟수(그 위)를 함께 담는다
const BASE = 8;
const KEYS = Object.keys(OPTIONS);
const LOOK_RANGE = BASE ** KEYS.length;

export function pack(look, jumps) {
  return KEYS.reduce((code, key, i) => code + look[key] * BASE ** i, 0) + jumps * LOOK_RANGE;
}

export function unpack(code) {
  const look = {};
  KEYS.forEach((key, i) => {
    look[key] = (Math.floor(code / BASE ** i) % BASE) % OPTIONS[key].values.length;
  });
  return { look, jumps: Math.floor(code / LOOK_RANGE) };
}

export function loadLook() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem('look')) || {};
  } catch { /* 저장값이 깨졌으면 새로 만든다 */ }
  const look = {};
  for (const key of KEYS) {
    const count = OPTIONS[key].values.length;
    const value = saved[key];
    // 처음 온 사람은 윗옷 색을 무작위로 준다
    look[key] = Number.isInteger(value) && value >= 0 && value < count ? value
      : key === 'shirt' ? Math.floor(Math.random() * count) : 0;
  }
  localStorage.setItem('look', JSON.stringify(look));
  return look;
}

export function setupAvatarPanel(look, onChange) {
  const panel = document.getElementById('avatar');
  const toggle = document.getElementById('avatar-button');
  const rows = document.getElementById('avatar-rows');

  for (const key of KEYS) {
    const row = document.createElement('div');
    const title = document.createElement('b');
    title.textContent = OPTIONS[key].label;
    row.append(title);
    const buttons = OPTIONS[key].values.map((value, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      if (typeof value === 'number') {
        button.className = 'swatch';
        button.style.background = `#${value.toString(16).padStart(6, '0')}`;
        button.ariaLabel = `${OPTIONS[key].label} ${i + 1}`;
      } else {
        button.textContent = value;
      }
      button.ariaPressed = String(look[key] === i);
      button.addEventListener('click', () => {
        look[key] = i;
        buttons.forEach((b, j) => { b.ariaPressed = String(i === j); });
        localStorage.setItem('look', JSON.stringify(look));
        onChange();
        button.blur();
      });
      row.append(button);
      return button;
    });
    if (key === 'gender') rows.prepend(row);
    else rows.append(row);
  }

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.blur();
  });
}
