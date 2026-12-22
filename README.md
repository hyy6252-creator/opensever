# 몽글 마을

브라우저에서 돌아다니는 작은 3D 마을 (Three.js).

## 조작
- 이동: WASD / 방향키, 또는 바닥 클릭
- 달리기: Shift
- 점프: Space (또는 점프 버튼)
- 앉기: C (또는 앉기 버튼), 움직이면 일어남
- 광장의 벤치·소파·의자는 눌러서 앉기
- 아바타: 오른쪽 아래 버튼
- 미니맵: 오른쪽 위에 내 위치(빨간 화살표)와 다른 사람 위치
- 시점: 쿼터뷰 고정, 끌어서 화면 옮기기(방향키로 걷거나 "내 위치"를 누르면 캐릭터로 돌아옴), 휠(터치는 두 손가락)로 확대·축소
- 채팅: Enter 로 입력하고 보내기, 채팅창은 기본 3줄(숨김·6줄·10줄로 바꿀 수 있음)

## 내 컴퓨터에서 실행
```
python -m http.server 8000
```
브라우저에서 http://localhost:8000 접속.

## 배포할 때
`version.json` 의 `version` 값을 바꿔서 올리면, 접속 중인 사람에게 새로고침 알림이 뜬다.
`note` 에 적은 말이 알림에 함께 표시된다.

## 다음 목표
- [ ] 배고픔·피로·재미 게이지와 가구 상호작용
- [ ] 가구 배치, 벽 세우기
- [ ] NPC 이웃, 낮과 밤, 저장

## 멀티플레이 설정 (Firebase)
1. Authentication > 로그인 방법에서 Google 사용 설정
2. Authentication > 설정 > 승인된 도메인에 `localhost`, `hyy6252-creator.github.io` 추가
3. Realtime Database 만들기, 규칙 탭에 `database.rules.json` 내용 게시
4. 프로젝트 설정 > 내 앱에서 웹 앱을 추가하고 `firebaseConfig` 를 `firebase-config.js` 에 입력

## 계절 광장

광장의 내용은 계절 파일(`winter.js`)에 있어요. 다른 계절은 같은 모양(`palette`, `paintFloor`, `build`)의 파일을 만들고 `plaza.js` 의 `import * as season` 한 줄과 `update.js` 의 파일 목록을 바꾸면 됩니다.
