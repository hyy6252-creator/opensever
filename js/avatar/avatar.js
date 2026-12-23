// 아바타 선택지와 저장
// 상의·하의의 '없음' 번호. 고르면 아이보리 내복(반팔·반바지) 차림이 된다
export const NO_TOP = 7;
export const NO_BOTTOM = 4;
export const NO_SHOES = 4; // 맨발
const CLOTH_COLORS = [0xff9f43, 0xef5777, 0x575fcf, 0x0be881, 0xffd32a, 0x34ace0, 0xf5f6fa, 0x2f3542];

export const OPTIONS = {
  shirt: { label: '윗옷 색', values: CLOTH_COLORS },
  pants: { label: '하의 색', values: [0x4a5a8a, 0x2f3542, 0x8a5a3b, 0x6ab04c, 0xb33939, 0xd1ccc0, 0x706fd3, 0x227093] },
  // 저장된 번호는 그대로 두고, 고르는 화면에서만 '없음'을 맨 앞에 보여준다
  hat: { label: '모자', values: ['고깔', '캡', '챙모자', '없음', '비니', '왕관', '리본', '헤드폰', '고양이귀', '신사모'], groups: [[null, [3, 0, 1, 2, 4, 5, 6, 7, 8, 9]]] },
  hatColor: { label: '모자색', values: [0x2e9e8f, 0xe4695e, 0x3b3b98, 0xf6b93b, 0x2d2d2d, 0x8a5a3b, 0xff9ff3, 0xf5f6fa] },
  // 앞의 4가지는 저장된 번호를 위해 그대로 두고, 고르는 화면에서는 밝은 순서로 보여준다
  skin: {
    label: '피부 톤',
    values: [0xffd9b3, 0xf1c27d, 0xc68642, 0x8d5524, 0xfbe3d1, 0xf2cdb0, 0xe8bc98, 0xd49c76, 0xa9714d, 0x67402c],
    groups: [[null, [4, 0, 5, 6, 1, 7, 2, 8, 3, 9]]],
  },
  gender: { label: '체형', values: ['남성', '여성', '공통'] },
  // 저장된 번호가 바뀌지 않도록 새 머리는 뒤에만 덧붙인다 (최대 16가지). groups 는 고르는 화면의 묶음이다
  hair: {
    label: '머리 모양',
    values: ['크롭컷', '긴 생머리', '단발', '포니테일', '양갈래', '똥머리', '뾰족', '뽀글', '울프컷', '웨이브', '히메컷', '쉼표머리', '가르마펌', 'C컬 단발'],
    groups: [['짧은 머리', [0, 11, 12, 6]], ['중간 길이', [2, 13, 8, 7]], ['긴 머리', [1, 9, 10]], ['묶은 머리', [3, 4, 5]]],
  },
  hairColor: { label: '머리색', values: [0x6b4a32, 0x2d2d2d, 0xb5793f, 0xf2d27a, 0xd9534f, 0xff9ff3, 0x4a69bd, 0xdfe4ea] },
  bottom: { label: '하의', values: ['바지', '스커트', '반바지', '롱스커트', '없음'], groups: [[null, [4, 0, 1, 2, 3]]] },
  item: { label: '손에 든 것', values: ['없음', '호떡', '붕어빵', '마시멜로', '핫초코'] },
  top: { label: '윗옷', values: ['티셔츠', '맨투맨', '후드티', '셔츠', '블라우스', '가디건', '바람막이', '없음'], groups: [[null, [7, 0, 1, 2, 3, 4]]] },
  // 0 이 보통이라 예전에 저장한 아바타는 보통으로 보인다
  build: { label: '체격', values: ['보통', '슬림', '든든'], groups: [[null, [1, 0, 2]]] },
  // 아래는 두 번째 숫자(extra)에 담는 항목. 0 은 항목이 생기기 전의 모습이다
  eyes: { label: '눈', values: ['동그란', '웃는', '반짝', '졸린'] },
  mouth: { label: '입', values: ['작은 입', '미소', '활짝', '고양이'] },
  outer: { label: '아우터', values: ['없음', '가디건', '바람막이', '코트', '패딩'] },
  outerColor: { label: '아우터 색', values: CLOTH_COLORS },
  shoes: { label: '신발', values: ['단화', '운동화', '부츠', '구두', '없음'], groups: [[null, [4, 0, 1, 2, 3]]] },
  shoeColor: { label: '신발 색', values: [0x3d3d4a, 0xf5f6fa, 0x8a5a3b, 0xc0392b, 0x34608f, 0xe8a0b4] },
  glasses: { label: '안경', values: ['없음', '동그란 안경', '네모 안경', '선글라스'] },
  neck: { label: '목 장식', values: ['없음', '목도리', '나비넥타이', '목걸이'] },
};

// 데이터베이스 규칙을 바꾸지 않으려고 players/{uid}/color 숫자 하나에
// 아바타(아래 LOOK_RANGE 미만)와 앉기 여부, 점프 횟수(그 위)를 함께 담는다
const BASE = 16; // 항목 하나에 넣을 수 있는 최대 선택지 수
const KEYS = Object.keys(OPTIONS);
const EXTRA = ['eyes', 'mouth', 'outer', 'outerColor', 'shoes', 'shoeColor', 'glasses', 'neck'];
// 손에 든 것, 윗옷 종류, 체격은 나중에 생겨서 위쪽 빈자리에 담는다. 예전 화면이 보낸 숫자도 그대로 읽힌다
const PACKED = KEYS.filter((key) => key !== 'item' && key !== 'top' && key !== 'build' && !EXTRA.includes(key));
const LOOK_RANGE = BASE ** PACKED.length;
const JUMPS = 64; // 점프 횟수는 바뀐 것만 알면 되니 작게 돌려 쓴다
const TOP_UNIT = LOOK_RANGE * JUMPS * 2;
const BUILD_UNIT = TOP_UNIT * 8; // 윗옷은 8가지까지
const ITEM_UNIT = 2 ** 48;

export function pack(look, jumps, sitting = false) {
  return PACKED.reduce((code, key, i) => code + look[key] * BASE ** i, 0)
    + ((jumps % JUMPS) * 2 + (sitting ? 1 : 0)) * LOOK_RANGE
    + look.top * TOP_UNIT
    + look.build * BUILD_UNIT
    + look.item * ITEM_UNIT;
}

export function packExtra(look) {
  return EXTRA.reduce((code, key, i) => code + look[key] * BASE ** i, 0);
}

// 예전에 윗옷으로 골랐던 가디건·바람막이는 같은 색 아우터로 옮긴다
function moveOuter(look) {
  if (look.top !== 5 && look.top !== 6) return look;
  Object.assign(look, { outer: look.top - 4, outerColor: look.shirt, top: 0 });
  return look;
}

export function unpack(code, extra = 0) {
  const look = {};
  EXTRA.forEach((key, i) => {
    look[key] = (Math.floor(extra / BASE ** i) % BASE) % OPTIONS[key].values.length;
  });
  PACKED.forEach((key, i) => {
    look[key] = (Math.floor(code / BASE ** i) % BASE) % OPTIONS[key].values.length;
  });
  look.item = Math.floor(code / ITEM_UNIT) % OPTIONS.item.values.length;
  look.top = (Math.floor(code / TOP_UNIT) % 8) % OPTIONS.top.values.length;
  look.build = Math.floor((code % ITEM_UNIT) / BUILD_UNIT) % OPTIONS.build.values.length;
  const state = Math.floor((code % TOP_UNIT) / LOOK_RANGE);
  return { look: moveOuter(look), jumps: Math.floor(state / 2), sitting: state % 2 === 1 };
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
  // 머리 모양이 생기기 전에 여자를 고른 사람은 긴 머리를 유지한다
  if (saved.hair === undefined && look.gender === 1) look.hair = 1;
  // 하의를 따로 고르기 전에 여자였던 사람은 치마를 유지한다
  if (saved.bottom === undefined && look.gender === 1) look.bottom = 1;
  moveOuter(look);
  localStorage.setItem('look', JSON.stringify(look));
  return look;
}
