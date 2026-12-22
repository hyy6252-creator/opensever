// Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹) 의 firebaseConfig.
// databaseURL 이 없으면 로그인 없이 혼자 노는 모드로 실행된다.
// 웹용 apiKey 는 공개되어도 되는 값이며, 접근 제한은 database.rules.json 이 맡는다.
export const firebaseConfig = {
  apiKey: 'AIzaSyChKH46K2tGo6byrw-T5_mP9P1RWc_GDGw',
  authDomain: 'dtest-4e94c.firebaseapp.com',
  projectId: 'dtest-4e94c',
  storageBucket: 'dtest-4e94c.firebasestorage.app',
  messagingSenderId: '555051383015',
  appId: '1:555051383015:web:4028388218a446c4d14a42',
  databaseURL: 'https://dtest-4e94c-default-rtdb.asia-southeast1.firebasedatabase.app',
};
