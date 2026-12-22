// 새 버전이 배포되면 접속 중인 사람에게 알린다.
// 배포할 때마다 version.json 의 version 값을 바꿔야 알림이 뜬다.
const CHECK_INTERVAL = 60_000; // ms
const FILES = ['./', 'index.html', 'main.js', 'net.js', 'chat.js', 'update.js', 'firebase-config.js'];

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

  document.getElementById('update-button').addEventListener('click', async () => {
    // 브라우저에 저장된 예전 파일까지 새로 받은 뒤 다시 연다
    await Promise.allSettled(FILES.map((file) => fetch(file, { cache: 'reload' })));
    location.reload();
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
