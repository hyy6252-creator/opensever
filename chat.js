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
  let offset = 0;
  let joinedAt = null;
  let lastSentAt = 0;

  box.hidden = false;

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

  const denied = (e) => {
    console.error(e);
    addLine('', '채팅을 쓸 수 없어요. 데이터베이스 규칙을 확인해 주세요.');
  };

  const receive = (snapshot) => {
    const message = snapshot.val();
    // 내 말은 보낼 때 표시하고, 접속 전에 한 말은 보여주지 않는다
    if (snapshot.key === uid || message.t < joinedAt) return;
    addLine(message.name, message.text);
    game.say(snapshot.key, message.text);
  };

  dbApi.onValue(dbApi.ref(db, '.info/serverTimeOffset'), (snapshot) => {
    offset = snapshot.val() || 0;
    if (joinedAt !== null) return;
    joinedAt = Date.now() + offset;
    dbApi.onChildAdded(chatRef, receive, denied);
    dbApi.onChildChanged(chatRef, receive);
  });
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
    if (Date.now() - lastSentAt < COOLDOWN) return; // 입력한 글은 남겨둔다
    lastSentAt = Date.now();
    input.value = '';
    dbApi.set(myRef, { name, text, t: dbApi.serverTimestamp() })
      .then(() => {
        addLine(name, text);
        game.say(null, text);
      })
      .catch(denied);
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
