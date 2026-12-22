// 마을 전체 채팅. 사람마다 마지막 말 하나만 chat/{uid} 에 두어 기록이 쌓이지 않는다.
const MAX_LINES = 30;
const COOLDOWN = 1000; // ms, database.rules.json 과 같은 값

export function startChat({ game, db, dbApi, uid, name }) {
  const box = document.getElementById('chat');
  const log = document.getElementById('chat-log');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const chatRef = dbApi.ref(db, 'chat');
  const myRef = dbApi.ref(db, `chat/${uid}`);
  let seen = null; // uid -> 마지막으로 본 말의 시각
  let readyAt = 0; // 이때부터 다음 말을 보낼 수 있다

  box.hidden = false;

  // 보이는 줄 수는 사람마다 고르고, 다음에 들어와도 그대로다. 지난 말은 위로 스크롤해서 본다
  const size = document.getElementById('chat-size');
  const resize = () => {
    log.style.setProperty('--lines', size.value);
    log.hidden = size.value === '0';
    log.scrollTop = log.scrollHeight;
  };
  const saved = localStorage.getItem('chatLines');
  if ([...size.options].some((option) => option.value === saved)) size.value = saved;
  resize();
  size.addEventListener('change', () => {
    localStorage.setItem('chatLines', size.value);
    resize();
    size.blur(); // 방향키와 스페이스바가 다시 캐릭터에게 가도록
  });

  function addLine(who, text) {
    const line = document.createElement('div');
    if (who) {
      const b = document.createElement('b');
      b.textContent = `${who}: `;
      line.append(b);
    }
    line.append(text);
    log.append(line);
    while (log.childElementCount > MAX_LINES) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  const denied = (action) => (e) => {
    console.error(e);
    addLine('', `채팅을 ${action} 수 없어요. (${e.code || e.message})`);
  };

  // PC 시계에 기대지 않는다: 처음 받은 것은 접속 전의 말로 치고, 그 뒤에 바뀐 것만 보여준다
  dbApi.onValue(chatRef, (snapshot) => {
    const messages = snapshot.val() || {};
    const first = seen === null;
    seen ??= {};
    for (const [id, message] of Object.entries(messages)) {
      if (seen[id] === message.t) continue;
      seen[id] = message.t;
      // 내 말은 보낼 때 표시한다
      if (first || id === uid) continue;
      addLine(message.name, message.text);
      game.say(id, message.text);
    }
  }, denied('받을'));
  dbApi.onValue(dbApi.ref(db, '.info/connected'), (snapshot) => {
    if (snapshot.val()) dbApi.onDisconnect(myRef).remove().catch(() => {});
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim().slice(0, 60);
    if (!text) {
      input.blur();
      return;
    }
    if (Date.now() < readyAt) return; // 입력한 글은 남겨둔다
    readyAt = Infinity; // 앞의 말이 서버에 닿기 전에는 보내지 않는다
    input.value = '';
    // 서버는 '받은 시각'의 간격을 재므로, 대기 시간도 서버가 받은 뒤부터 센다
    dbApi.set(myRef, { name, text, t: dbApi.serverTimestamp() })
      .then(() => {
        readyAt = Date.now() + COOLDOWN;
        addLine(name, text);
        game.say(null, text);
      })
      .catch((e) => {
        readyAt = Date.now() + COOLDOWN;
        input.value ||= text; // 못 보낸 말은 입력칸에 돌려놓는다
        console.error(e);
        addLine('', '말이 전달되지 않았어요. 잠시 뒤에 Enter 를 다시 눌러 주세요.');
      });
  });

  input.addEventListener('focus', () => game.stopMoving());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') input.blur();
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.target !== document.body) return;
    e.preventDefault();
    input.focus();
  });
}
