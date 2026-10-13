# 고양이 점프샷 (Cat JumpShot) — 웹 프로토타입

담 위에서 우물쭈물하던 고양이가 뛰는 순간 셔터를 눌러 점프샷을 찍는 반응속도 게임입니다.
지금 단계는 **웹 프로토타입**이고, 여기서 확정한 규칙을 그대로 Unity 앱(iOS 먼저, 2026년 12월 중순 출시 목표)으로 옮깁니다.
사용자(민철)는 한국어로 대화합니다. 답변, 커밋 메시지 본문, UI 문구는 한국어로 씁니다.

## 기준 문서
- 기획서: https://claude.ai/code/artifact/db45a7c7-9cc2-47fb-b10b-ae2cc8512b36
- 리소스 제작 지시서: https://claude.ai/code/artifact/78b2d08b-f42f-4c28-80dc-40943aca3886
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

## "전체 플로우 테스트해줘"
사용자가 이렇게 말하면 아래를 순서대로 하고, 결과를 한국어로 짧게 보고합니다.
1. 처음 한 번만: `npx playwright install chromium`
2. `npm test` (휴대폰 390×844, 데스크톱 1280×860 두 화면에서 4개 시나리오)
3. 실패가 있으면 원인을 찾아 고치고 다시 실행. 테스트를 통과시키려고 테스트를 느슨하게 고치지 말 것
4. `test-results/screens/`의 화면별 스크린샷을 열어 보고 깨진 화면(글자 잘림, 겹침, 빈 화면)이 없는지 확인
5. 코드를 바꿨다면 `npm run test:single`로 단일 파일 빌드도 같은 테스트를 통과하는지 확인

테스트는 `?test=1`로 열 때만 생기는 `window.__cjs` 훅으로 실제 점프 시점을 기다립니다(`src/main.js` 맨 아래). 시나리오를 추가할 때도 시간을 추측하지 말고 이 훅을 쓰세요.

## 구조
| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 마크업 (타이틀, 스테이지 선택, 고양이, 앨범, 일시정지, 결과, 사진 연출) |
| `src/styles.css` | 전체 스타일. 화면 크기 단위는 `--u` (화면 너비의 1%) |
| `src/config.js` | **게임 규칙 숫자**: 좌표, 점프 시간, 판정 구간, 챕터·스테이지 난이도, 무한 모드 난이도 |
| `src/timeline.js` | 한 컷의 진행(대기 → 페이크 → 웅크림 → 점프 → 착지)과 순간별 고양이 자세 |
| `src/cats.js` | 고양이 4마리 팔레트와 코드로 그리는 임시 도트 |
| `src/backgrounds.js` | 챕터 배경 4장 (코드로 그린 임시 도트) |
| `src/effects.js` | 참새·빨래·가로등 방해 요소, 밤 조명, 뷰파인더, 사진 캡처 |
| `src/audio.js` | Web Audio로 만든 임시 효과음 |
| `src/storage.js` | 진행·설정 저장(`cat-jumpshot-v1`), 앨범 저장(`cat-jumpshot-album`, 최대 40장) |
| `src/progress.js` | 별에 따른 스테이지·챕터·무한 모드·고양이 해금 |
| `src/main.js` | 상태, 플레이 흐름, 사진 연출, 결과·앨범 화면, 입력, 테스트 훅 |
| `tools/serve.mjs` | 의존성 없는 정적 서버 |
| `tools/build-single.mjs` | 모듈을 한 파일로 합쳐 `dist/`에 출력 |
| `tests/flow.spec.mjs` | 전체 플로우 테스트 |
| `reference/cat-jumpshot-artifact.html` | 모듈로 나누기 전, 아티팩트에 올라간 원본 단일 파일 (비교용, 수정하지 않음) |
| `docs/ARCHITECTURE.md` | 런타임 흐름, 화면 상태, 데이터 형태, 작업별 수정 위치, 정리 후보 |

모듈 순서(의존 방향): util → canvas → config → storage → cats → progress → backgrounds → timeline → effects → audio → main. 새 모듈을 만들면 `tools/build-single.mjs`의 `ORDER`에도 넣어야 합니다. 단일 파일 빌드는 `import` 줄을 지우고 `export`를 떼어 순서대로 붙이므로, 모듈 사이에 같은 최상위 이름을 두지 마세요.

## 게임 규칙 요약 (자세한 값은 src/config.js)
- 논리 해상도 180×320. 출발 x=16 (윗면 y=210) → 착지 x=170 (윗면 y=196), 점프 480ms, 사진 프레임 (35,136) 64×64
- 판정 (점프 시작 후): 점프 전 허공 컷(실패) / 0~100ms 예측 샷 / ~185 전설 / ~240 좋은 / ~300 흑역사 / 300ms~착지 프레임 밖(실패) / 안 누름 놓침(실패)
- 스테이지: 5컷 중 3컷 성공이면 클리어. 성공 컷 평균 200ms 이하 별 3개, 235ms 이하 별 2개
- 해금: 다음 챕터는 이전 챕터 별 8개, 무한 모드는 1-5 클리어, 고양이는 챕터 1·2·3 클리어 시 턱시·구름·밤이
- 무한 모드: 실패 3번까지, 기록은 성공 컷 수(동점이면 평균 ms)
- 배경 리소스 좌표는 이 좌표의 6배 (1080×1920). 리소스 제작 지시서의 도면과 맞아야 함

## 작업 규칙
- 규칙 숫자는 `src/config.js`에만 둡니다. 다른 파일에 숫자를 복사하지 마세요
- 외부 라이브러리를 추가하지 않습니다. 네트워크는 Google Fonts만 씁니다(아티팩트 CSP 때문)
- `alert`, `confirm`, `prompt`, `<a download>`를 쓰지 않습니다. 아티팩트 화면에서 동작하지 않습니다. 기기 저장은 `window.claude.use('downloads')`가 있을 때만 버튼이 보입니다(로컬에서는 숨겨짐이 정상)
- 저장소 키 이름을 바꾸면 기존 기록이 사라집니다. 바꿔야 하면 옮기는 코드를 같이 넣으세요
- UI 문구는 짧고 구체적으로, 사용자 입장의 말로 씁니다
- 아티팩트를 새 버전으로 올리고 싶으면 `npm run build` 후 `dist/cat-jumpshot.html`을 claude.ai 대화에 첨부해 같은 아티팩트 업데이트를 요청하라고 안내합니다

## 미결 결정 (사용자에게 확인 필요)
- 렌더링 방식: A안 도트풍 일러스트(Bilinear) / B안 진짜 도트(Point). 리소스 제작 지시서 참고
- 예측 샷(100ms 미만)을 랭킹에서 인정할지
- 무한 모드 기록 기준: 성공 컷 수(현재) / 평균 ms
- 게임 이름

## 알려진 문제
- 무한 모드 결과에서 성공 컷이 없을 때도 "가장 빨랐던 5컷"이라고 표시됨 (실제로는 마지막 시도 5장)
- 웹의 ms는 기기·브라우저 터치 지연만큼 높게 나올 수 있음. 판정 감 확인용이며 랭킹 기준이 아님
- 고양이·배경은 코드로 그린 임시 도트. 2차 리소스가 오면 교체 예정
- 규칙 숫자 일부가 아직 `src/main.js`에 있음: 별 기준 200/235ms·클리어 3/5컷(`finishStage`), 무한 모드 목숨 3(`startEndless`), 앨범 40장(`wireBest`). config.js로 옮길 후보
- 챕터 수 4가 `main.js`(`goChapters`, `finishStage`)와 `config.js`(`endlessCfg`)에 하드코딩됨
