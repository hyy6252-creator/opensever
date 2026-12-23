// 구글 로그인과 실시간 위치 공유 (Firebase)
import { firebaseConfig } from './firebase-config.js';
import { startChat } from './chat.js';

const SDK = 'https://www.gstatic.com/firebasejs/12.7.0';
const SEND_INTERVAL = 150; // ms. 받는 쪽이 사이를 이어 그린다

const $ = (id) => document.getElementById(id);

export async function startNet(game) {
  if (!firebaseConfig?.databaseURL) {
    $('status').textContent = '혼자 놀기 모드 (Firebase 설정 전)';
    game.ready();
    return;
  }

  const overlay = $('login');
  const button = $('login-button');
  const nickname = $('nickname');
  const error = $('login-error');
  button.disabled = true;
  game.setPaused(true);

  let auth, authApi, db, dbApi;
  try {
    const [appApi, a, d] = await Promise.all(
      ['app', 'auth', 'database'].map((name) => import(`${SDK}/firebase-${name}.js`)),
    );
    authApi = a;
    dbApi = d;
    const app = appApi.initializeApp(firebaseConfig);
    auth = authApi.getAuth(app);
    db = dbApi.getDatabase(app);
    await auth.authStateReady();
    // 새로고침해도 유지되고, 탭이나 브라우저를 닫으면 로그아웃된다
    await authApi.setPersistence(auth, authApi.browserSessionPersistence);
  } catch (e) {
    console.error(e);
    overlay.hidden = false;
    error.textContent = 'Firebase를 불러오지 못했어요. 설정값과 인터넷 연결을 확인해 주세요.';
    game.ready();
    return;
  }

  nickname.value = sessionStorage.getItem('nickname')
    || localStorage.getItem('nickname')
    || `주민${Math.floor(1000 + Math.random() * 9000)}`;
  button.disabled = false;

  // 이미 로그인한 상태면 로그인 화면 없이 바로 들어간다
  if (auth.currentUser) join(auth.currentUser.uid);
  else {
    overlay.hidden = false;
    game.ready();
  }

  button.addEventListener('click', async () => {
    error.textContent = '';
    button.disabled = true;
    try {
      if (!auth.currentUser) {
        await authApi.signInWithPopup(auth, new authApi.GoogleAuthProvider());
      }
      join(auth.currentUser.uid);
    } catch (e) {
      console.error(e);
      error.textContent = `로그인에 실패했어요. (${e.code || e.message})`;
      button.disabled = false;
    }
  });

  function join(uid) {
    // 구글 실명 대신 직접 정한 닉네임만 다른 사람에게 보인다
    const name = nickname.value.trim().slice(0, 12) || '주민';
    localStorage.setItem('nickname', name);
    sessionStorage.setItem('nickname', name);
    game.setPaused(false);
    game.setName(name);
    game.setUser(uid);
    // 아바타는 내 계정에도 저장해서 다른 기기에서 로그인해도 같은 모습이 나온다
    const lookRef = dbApi.ref(db, `looks/${uid}`);
    const restored = game.connectAccount({
      load: async () => (await dbApi.get(lookRef)).val(),
      save: (code, extra) => dbApi.set(lookRef, { color: code, extra })
        .catch(() => dbApi.set(lookRef, code)), // 예전 규칙은 숫자 하나만 받는다
    });
    // 저장해 둔 아바타를 입힌 뒤에 보여준다. 늦으면 4초만 기다린다
    Promise.race([restored, new Promise((r) => setTimeout(r, 4000))]).finally(() => game.ready());
    overlay.hidden = true;

    const playersRef = dbApi.ref(db, 'players');
    const myRef = dbApi.ref(db, `players/${uid}`);
    let connected = false;
    let lastSent = '';
    let oldRules = false; // 규칙에 extra 가 아직 없으면 빼고 보낸다
    let noWear = false; // 규칙에 wear 가 아직 없으면 빼고 보낸다
    let noPet = false; // 규칙에 pet 이 아직 없으면 빼고 보낸다

    // 로컬은 혼자 시험하는 곳: 다른 사람을 받지 않고, 내 위치와 채팅도 올리지 않는다
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    if (!local) startChat({ game, db, dbApi, uid, name });

    // 보물방을 처음 연 순서. 이미 적혀 있으면 0. 로컬에서 시험한 것은 올리지 않는다
    game.connectVault(async () => {
      const ref = dbApi.ref(db, 'vault');
      try {
        const before = (await dbApi.get(ref)).val() || {};
        if (before[uid]) return 0;
        if (local) return Object.keys(before).length + 1;
        await dbApi.set(dbApi.ref(db, `vault/${uid}`), dbApi.serverTimestamp());
        const all = (await dbApi.get(ref)).val();
        return Object.values(all).sort((a, b) => a - b).indexOf(all[uid]) + 1;
      } catch (e) {
        if (local) return 1; // 규칙을 게시하기 전에도 시험할 수 있게
        throw e;
      }
    });

    // 해금한 비밀은 모두가 함께 본다. 로컬에서 시험한 것은 서버에 올리지 않는다
    const questWarn = (e) => console.warn('비밀 해금 공유 실패. 데이터베이스 규칙을 게시해 주세요.', e);
    dbApi.onValue(dbApi.ref(db, 'quests'), (snapshot) => game.setQuests(Object.keys(snapshot.val() || {})), questWarn);
    if (!local) {
      game.connectQuests((key) => dbApi.set(dbApi.ref(db, `quests/${key}`), true).catch(questWarn));
    }

    if (local) {
      $('status').textContent = `${name} 님 · 로컬 혼자 놀기`;
      return;
    }

    const fail = (e) => {
      console.error(e);
      $('status').textContent = '서버 접근이 거부됐어요. 데이터베이스 규칙을 확인해 주세요.';
    };

    const send = (force) => {
      if (!connected) return;
      const { x, z, r, color, extra, wear, pet } = game.getState();
      const state = { name, color, x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(2) };
      if (!oldRules) state.extra = extra;
      if (wear && !noWear) state.wear = wear;
      if (pet && !noPet) state.pet = pet;
      const json = JSON.stringify(state);
      if (!force && json === lastSent) return;
      lastSent = json;
      dbApi.set(myRef, state).catch((e) => {
        if (state.pet !== undefined) {
          console.warn('작은 고래 전송 실패. 데이터베이스 규칙을 게시해 주세요.', e);
          noPet = true;
          return send(true);
        }
        if (state.wear !== undefined) {
          console.warn('뽑기 아이템 전송 실패. 데이터베이스 규칙을 게시해 주세요.', e);
          noWear = true;
          return send(true);
        }
        if (state.extra === undefined) return fail(e);
        console.warn('새 아바타 항목 전송 실패. 데이터베이스 규칙을 게시해 주세요.', e);
        oldRules = true;
        send(true);
      });
    };

    dbApi.onValue(dbApi.ref(db, '.info/connected'), async (snapshot) => {
      connected = snapshot.val() === true;
      if (!connected) {
        $('status').textContent = '연결 중…';
        return;
      }
      // 연결이 끊기면 서버가 내 캐릭터를 지운다
      await dbApi.onDisconnect(myRef).remove().catch(fail);
      send(true);
    });

    dbApi.onValue(playersRef, (snapshot) => {
      const others = snapshot.val() || {};
      delete others[uid];
      game.setRemotePlayers(others);
      $('status').textContent = `${name} 님 · 접속자 ${Object.keys(others).length + 1}명`;
    }, fail);

    setInterval(() => send(false), SEND_INTERVAL);
  }
}
