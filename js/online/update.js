// 새 버전이 배포되면 접속 중인 사람에게 알린다.
// 배포할 때마다 version.json 의 version 값을 바꿔야 알림이 뜬다.
const CHECK_INTERVAL = 60_000; // ms
const FILES = [
  './', 'index.html', 'css/style.css', 'js/main.js', 'js/avatar/avatar.js', 'js/avatar/avatar-editor.js', 'js/avatar/clothes.js', 'js/avatar/features.js', 'js/avatar/wardrobe.js', 'js/world/plaza.js', 'js/world/winter.js', 'js/world/tree.js', 'js/world/aurora.js', 'js/world/path.js', 'js/world/minimap.js', 'js/world/optimize.js', 'js/online/net.js', 'js/online/chat.js', 'js/online/update.js', 'js/online/firebase-config.js', 'js/gacha/gacha.js', 'js/gacha/cosmetics.js',
];

async function fetchVersion() {
  try {
    const response = await fetch('version.json', { cache: 'no-store' });
    return response.ok ? await response.json() : null;
  } catch {
    return null; // 인터넷이 잠깐 끊기면 다음에 다시 확인한다
  }
}

export async function watchUpdates() {
  const banner = document.getElementById('update');
  let current = (await fetchVersion())?.version;

  const refresh = async () => {
    // 브라우저에 저장된 예전 파일까지 새로 받은 뒤 다시 연다
    await Promise.allSettled(FILES.map((file) => fetch(file, { cache: 'reload' })));
    location.reload();
  };
  document.getElementById('update-button').addEventListener('click', refresh);
  // 알림이 떠 있을 때만 Shift+R 로 새로고침한다. 채팅 입력 중에는 글자로 친다.
  addEventListener('keydown', (e) => {
    if (banner.hidden || e.repeat || e.target instanceof HTMLInputElement) return;
    if (e.code !== 'KeyR' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    refresh();
  });

  const check = async () => {
    const latest = await fetchVersion();
    if (!latest) return;
    current ??= latest.version;
    if (latest.version === current) return;
    document.getElementById('update-note').textContent = latest.note || '';
    banner.hidden = false;
  };

  setInterval(check, CHECK_INTERVAL);
  // 다른 탭에 있다가 돌아오면 바로 확인한다
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
}
