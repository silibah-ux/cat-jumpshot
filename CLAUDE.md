# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# 고양이 점프샷 (Cat JumpShot) — 웹 프로토타입

담 위에서 우물쭈물하던 고양이가 뛰는 순간 셔터를 눌러 점프샷을 찍는 반응속도 게임입니다.
지금 단계는 **웹 프로토타입**이고, 여기서 확정한 규칙을 그대로 Unity 앱(iOS 먼저, 2026년 12월 중순 출시 목표)으로 옮깁니다.
사용자(민철)는 한국어로 대화합니다. 답변, 커밋 메시지 본문, UI 문구는 한국어로 씁니다.

## 기준 문서
- 기획서: https://claude.ai/code/artifact/db45a7c7-9cc2-47fb-b10b-ae2cc8512b36
- 도트 리소스 지시서 (2026-10-13, 진짜 도트 확정): https://claude.ai/code/artifact/f0f4baa1-4def-40fe-8b40-589f23cb86c7
  - 이전 리소스 제작 지시서(A안/B안 비교, 프레임 옛 위치): https://claude.ai/code/artifact/78b2d08b-f42f-4c28-80dc-40943aca3886 — 더 이상 기준 아님
- 배포된 웹 프로토타입 (claude.ai 아티팩트): https://claude.ai/artifact/Gd5VzdQM3xuFJV13y9KLMf

**이 저장소의 코드가 게임 규칙의 기준입니다.** 판정 숫자나 화면 흐름을 바꾸면 기획서의 해당 표도 바꿔야 한다고 사용자에게 알려주세요(기획서는 claude.ai 문서라 여기서 직접 고칠 수 없습니다).

## 실행
```bash
npm install
npm run dev          # http://localhost:5173  (ES 모듈이라 index.html을 파일로 직접 열면 안 됨)
npm run build        # dist/cat-jumpshot.html  (아티팩트용 단일 파일) + dist/preview.html
```
빌드 도구, 프레임워크, 번들러는 없습니다. 브라우저가 `src/*.js`를 ES 모듈로 바로 읽습니다.

**Node 버전 주의**: `@playwright/test` 1.48.2는 Node 26에서 `npm test`가 아무 출력 없이 멈춥니다(ESM 로더 문제). 테스트는 Node 22로 실행하세요(`.nvmrc`). 이 Mac에서는:
```bash
PATH="/opt/homebrew/opt/node@22/bin:$PATH" npm test
```
같은 이유로 `npx playwright install chromium`도 압축 풀기에서 멈출 수 있습니다. 그때는 Node 22로 다시 실행하세요.

### 테스트 명령 모음 (모두 Node 22로)
```bash
npm test                                        # 모듈 버전(/index.html), phone + desktop 프로젝트
npm run test:single                             # 빌드 후 dist/preview.html로 같은 테스트 (TARGET=single)
npx playwright test --project=phone -g "일시정지"   # 시나리오 하나만 (-g는 제목 일부)
CHROMIUM_PATH=/path/to/chromium npm test       # 이미 있는 Chromium 재사용
```
- Playwright가 `tools/serve.mjs`를 5173 포트로 알아서 띄우고, 이미 떠 있으면 그대로 씁니다(`reuseExistingServer`). 개발 서버가 떠 있어도 충돌하지 않습니다.
- 서버는 모든 네트워크 인터페이스에서 듣기 때문에 같은 와이파이의 폰에서 `http://<Mac IP>:5173`으로 열 수 있습니다(터치 판정 확인용).
- 린터·포매터는 없습니다.

## "전체 플로우 테스트해줘"
사용자가 이렇게 말하면 아래를 순서대로 하고, 결과를 한국어로 짧게 보고합니다.
1. 처음 한 번만: `npx playwright install chromium`
2. `npm test` (휴대폰 390×844, 데스크톱 1280×860 두 화면에서 9개 시나리오)
3. 실패가 있으면 원인을 찾아 고치고 다시 실행. 테스트를 통과시키려고 테스트를 느슨하게 고치지 말 것
4. `test-results/screens/`의 화면별 스크린샷을 열어 보고 깨진 화면(글자 잘림, 겹침, 빈 화면)이 없는지 확인
5. 코드를 바꿨다면 `npm run test:single`로 단일 파일 빌드도 같은 테스트를 통과하는지 확인

테스트는 `?test=1`로 열 때만 생기는 `window.__cjs` 훅으로 실제 점프 시점을 기다립니다(`src/main.js` 맨 아래). 시나리오를 추가할 때도 시간을 추측하지 말고 이 훅을 쓰세요.

## 구조
| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 마크업 (타이틀, 고양이, 앨범, 랭킹, 일시정지, 결과, 사진 연출) |
| `src/styles.css` | 전체 스타일. 화면 크기 단위는 `--u` (화면 너비의 1%) |
| `src/config.js` | **게임 규칙 숫자**: 좌표, 점프 시간, 판정 구간, 장소 수·장소당 컷 수(`ZONE`), 목숨, 앨범 장수, 랭킹 판 수, 난이도 곡선(`runCfg`, `crouchRange`)과 압박 요소(`PRESSURE`, `FAKES`, `CROUCH`) |
| `src/timeline.js` | 한 컷의 진행(대기 → 페이크 → 웅크림 → 점프 → 착지)과 순간별 고양이 자세, 건너편 고양이(디코이)의 페이크 진행 |
| `src/cats.js` | 고양이 4마리 팔레트와 코드로 그리는 임시 도트 |
| `src/backgrounds.js` | 배경 20장 = 장소 4 × 시간대 5 (코드로 그린 임시 도트). 장소는 가구·발판, 시간대는 하늘·날씨·소품(`LIVING`, `KITCHEN`, `BALCONY`, `ROOF` 표) |
| `src/effects.js` | 참새·빨래·가로등 방해 요소, 밤 조명, 뷰파인더, 사진 캡처 |
| `src/audio.js` | Web Audio로 만든 임시 효과음 |
| `src/storage.js` | 진행·설정 저장(`cat-jumpshot-v1`), 앨범 저장(`cat-jumpshot-album`, 최대 40장) |
| `src/progress.js` | 고양이 해금(장소 첫 도착), 스테이지 시절 저장 데이터 옮기기, 랭킹 정렬(`rankSort`) |
| `src/main.js` | 상태, 플레이 흐름, 사진 연출, 결과·앨범 화면, 입력, 테스트 훅 |
| `tools/serve.mjs` | 의존성 없는 정적 서버 |
| `tools/build-single.mjs` | 모듈을 한 파일로 합쳐 `dist/`에 출력 |
| `tests/flow.spec.mjs` | 전체 플로우 테스트 |
| `reference/cat-jumpshot-artifact.html` | 모듈로 나누기 전, 아티팩트에 올라간 원본 단일 파일 (비교용, 수정하지 않음) |
| `docs/ARCHITECTURE.md` | 런타임 흐름, 화면 상태, 데이터 형태, 작업별 수정 위치, 정리 후보 |

모듈 순서(의존 방향): util → canvas → config → storage → cats → progress → backgrounds → timeline → effects → audio → main. 새 모듈을 만들면 `tools/build-single.mjs`의 `ORDER`에도 넣어야 합니다. 단일 파일 빌드는 `import` 줄을 지우고 `export`를 떼어 순서대로 붙이므로, import는 한 줄로, export는 `export const/let/function`만 쓰고, 모듈 사이에 같은 최상위 이름을 두지 마세요. 어기면 `npm run build`가 파일:줄을 알려주며 실패합니다.

## 게임 규칙 요약 (자세한 값은 src/config.js)
- 논리 해상도 180×320. 사진 프레임은 정가운데 (58,128) 64×64. 출발 x=39 (윗면 y=202) → 착지 x=170 (윗면 y=173), 점프 408ms
  - 점프 궤적은 프레임을 (35,136)에 두던 시절의 480ms 궤적을 프레임과 함께 (+23, −8) 옮기고, 더 높은 착지대에서 끊은 것. 그래서 같은 ms에 찍히는 사진은 예전과 같고, 판정 구간도 그대로 맞음
  - 프레임 위치를 바꾸려면 고양이 궤적(START_X, GL, GR, JD, ARC)과 배경 발판도 같이 옮겨야 사진과 판정이 맞음
- 판정 (점프 시작 후): 점프 전 허공 컷(실패) / 0~100ms 예측 샷(실패, 반응이 아니라 찍어두기로 봄) / ~185 전설 / ~240 좋은 / ~300 흑역사 / 300ms~착지(408ms) 프레임 밖(실패) / 안 누름 놓침(실패)
- 구조: 스테이지 없이 한 판이 계속 이어짐. 실패 3번이면 끝. 기록은 성공 컷 수(동점이면 평균 ms)
- 장소: 성공 6컷(`ZONE`)마다 거실 → 부엌 → 베란다 → 지붕. 24컷(`LAP`)부터 '동네'로 거실부터 다시 돎
- 난이도: 페이크는 적게(`FAKES`: 0~5컷 0번, 6컷부터 0~1번, 24컷부터 0~2번) 두고, 난이도는 웅크린 채 버티는 시간(`CROUCH`)이 맡음. 버티는 시간은 잘린 지수분포(`crouchHold`)라 오래 기다려도 곧 뛴다는 신호가 되지 않음. 범위는 0컷 0.55~1.0초에서 42컷 0.32~2.6초로 넓어짐(`crouchRange`). 그 뒤로 `PRESSURE`: 24 건너편 고양이(뛰지 않음), 30 방해 요소 겹침(참새 + 조명 깜빡임), 36 오래 버티기(상한 +1.4초), 42 대기 시간 0.3~2.5초, 48 웅크리자마자 뛰기(하한 260ms, `CROUCH_MIN`). 판정 구간은 바꾸지 않음
- 랭킹: 이 기기에서 끝낸 판 상위 10개(`RANK_MAX`, `save.runs`). 컷 수, 같으면 평균 ms 순. 예전 저장의 최고 기록 하나가 첫 항목으로 들어감. 온라인 랭킹은 없음
- 해금: 고양이는 장소에 처음 도착하면 합류(최고 도달 6·12·18컷에 턱시·구름·밤이). 스테이지 시절 저장에서 챕터를 깬 고양이는 `save.met`으로 남김
- 그래픽은 진짜 도트: 1배(180×320)로 그리고 정수배 확대, Point 필터. 배경 리소스는 기기 여백 포함 208×448, 게임 영역은 (14,64)부터. 도트 리소스 지시서의 도면과 맞아야 함
- 한 장소에 머무는 6컷 동안 배경 1→5로 시간이 흐름(`runCfg`의 `look`). 메뉴 배경은 지금까지 가 본 가장 먼 곳

## 작업 규칙
- 규칙 숫자는 `src/config.js`에만 둡니다. 다른 파일에 숫자를 복사하지 마세요
- 외부 라이브러리를 추가하지 않습니다. 네트워크는 Google Fonts만 씁니다(아티팩트 CSP 때문)
- `alert`, `confirm`, `prompt`, `<a download>`를 쓰지 않습니다. 아티팩트 화면에서 동작하지 않습니다. 기기 저장은 `window.claude.use('downloads')`가 있을 때만 버튼이 보입니다(로컬에서는 숨겨짐이 정상)
- 저장소 키 이름을 바꾸면 기존 기록이 사라집니다. 바꿔야 하면 옮기는 코드를 같이 넣으세요
- UI 문구는 짧고 구체적으로, 사용자 입장의 말로 씁니다
- 아티팩트를 새 버전으로 올리고 싶으면 `npm run build` 후 `dist/cat-jumpshot.html`을 claude.ai 대화에 첨부해 같은 아티팩트 업데이트를 요청하라고 안내합니다

## 미결 결정 (사용자에게 확인 필요)
- 도트 리소스 지시서의 "확인이 필요한 결정" 표 (1차 납품일, iPad, 고양이 표정 처리, 밤 장면 고양이 색, 빨래 프레임)
- 기록 기준: 성공 컷 수(현재) / 판정 등급 점수 합
- 24컷 이후 압박 요소의 순서와 간격 (지금 값은 제안, 플레이테스트로 확정)
- 게임 이름

## 알려진 문제
- 웹의 ms는 기기·브라우저 터치 지연만큼 높게 나올 수 있음. 판정 감 확인용이며 랭킹 기준이 아님
- 고양이·배경은 코드로 그린 임시 도트. 2차 리소스가 오면 교체 예정
- 장소별 연출은 아직 번호로 분기함: 빨래·참새는 장소 3, 밤 조명·가로등은 장소 4 (`effects.js`, `runCfg`). 장소를 추가하면 여기도 봐야 함
