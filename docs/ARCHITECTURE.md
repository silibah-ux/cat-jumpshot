# 코드 구조 상세 (이어서 개발하기 위한 지도)

`CLAUDE.md`는 규칙과 요약, 이 문서는 "어디를 고치면 무엇이 바뀌는지"를 정리합니다.
코드 기준일: 2026-12-13 (엔드리스 전환).

## 1. 폴더 구조

```
cat-jumpshot/
├─ index.html                 화면 마크업. <canvas id="game"> 위에 HUD·오버레이(<section class="ov">)를 겹침
├─ src/
│  ├─ util.js         (6줄)   rand, ri, pick, R(사각형 칠하기), $(getElementById)
│  ├─ canvas.js       (4줄)   #game 캔버스와 2D 컨텍스트 (180×320, 스무딩 끔)
│  ├─ config.js      (23줄)   ★ 게임 규칙 숫자 전부
│  ├─ storage.js     (20줄)   localStorage: 진행/설정, 앨범
│  ├─ cats.js        (94줄)   고양이 팔레트 4종 + 사각형 조합으로 그리는 도트
│  ├─ progress.js            고양이 해금 판정, 스테이지 시절 저장 옮기기
│  ├─ backgrounds.js         배경 20장(장소 4 × 시간대 5)을 시작 시 오프스크린 캔버스에 미리 그림
│  ├─ timeline.js    (53줄)   한 컷의 구간 생성 + 시각 t의 고양이 자세 계산
│  ├─ effects.js     (76줄)   참새/빨래/가로등, 밤 조명, 뷰파인더, 사진 캡처
│  ├─ audio.js       (33줄)   Web Audio 합성 효과음
│  ├─ main.js       (443줄)   상태·루프·플레이 흐름·화면·입력·테스트 훅
│  └─ styles.css    (168줄)   전체 스타일 (--u = 화면 너비 1%)
├─ tests/flow.spec.mjs        Playwright 전체 플로우 12개 시나리오 × 2 화면
├─ tools/serve.mjs            의존성 없는 정적 서버 (:5173)
├─ tools/build-single.mjs     모듈을 한 파일로 → dist/cat-jumpshot.html, dist/preview.html
├─ reference/cat-jumpshot-artifact.html   모듈화 전 원본 (수정 금지, 비교용)
├─ playwright.config.mjs      phone(iPhone 13) / desktop(1280×860), TARGET=single 지원
└─ (생성물, git 제외) node_modules/ dist/ test-results/ playwright-report/
```

## 2. 모듈 의존 관계

```
util ─┬─────────────────────────────────────────────┐
canvas┼──────────────────────────── effects ────────┤
config┼── timeline ─────────────────────────────────┤
      ├── backgrounds                               ├── main
storage ─┬─ progress ◄─ cats                        │
         └─ audio ──────────────────────────────────┘
```

- `main.js`만 DOM 이벤트와 화면 전환을 다룹니다. 나머지는 거의 순수 함수/데이터입니다.
- `storage.js`의 `save`, `album`은 **모듈 로드 시점에** localStorage에서 읽힙니다. 여러 모듈이 같은 객체를 공유하며 직접 값을 바꿉니다(`save.cat = k; persist()`).
- `backgrounds.js`의 `BG`도 로드 시점에 미리 그려집니다(`BG[ch][s]`, 0번은 null). 장소 함수(`bgLiving` 등)가 시간대별 모습 표(`LIVING` 등)의 한 줄을 받아 그립니다.

## 3. 런타임 흐름

### 3.1 메인 루프 `frame(ts)` (main.js:42)
매 프레임 순서:
1. `activeCtx()` — 플레이 중이면 `play.cut`, 메뉴면 데모 컷(`demo`, 메뉴 뒤에서 고양이가 계속 뜀)
2. 사진이 찍혔거나 일시정지면 정지(frozen) → `updateFx` 생략
3. `stepCut` — 컷의 구간을 시간에 따라 진행. 점프 구간이 끝날 때까지 안 눌렀으면 `onMiss`. 건너편 고양이가 있으면 `stepDecoy`도 진행
4. 그리기: 배경 `BG[ch][s]` → `drawDyn`(빨래·참새, 빨래는 시간대별) → 건너편 고양이(`DECOY_X`, 왼쪽을 봄) → `drawCat` → `drawPost`(장소4 밤 조명, 다른 장소는 깜빡임 때 어두워짐). `s`는 플레이 중이면 `play.cfg.look`, 메뉴 화면은 지금까지 가 본 가장 먼 곳(`save.reach`)
5. `needCapture`면 **뷰파인더를 그리기 전에** `capture()`로 프레임 영역(FR)을 잘라 사진 생성 → `onCaptured`
6. `drawFinder` → 셔터 플래시

### 3.2 한 컷의 생애
```
newCut()  → makeTimeline(cfg): [idle, (페이크, idle)×n, crouch, jump(JD=408ms), land(900ms)]
  │          페이크 종류: rise(일어섰다 앉기) / wiggle(엉덩이 흔들기) / tail(꼬리)
  ▼
stepCut   → jump 구간에 들어가는 순간 cut.jumpStart = ts
  ▼
shutter(t) 입력 시각 t (pointerdown/keydown의 e.timeStamp)
  ├ jumpStart 없음                     → early (허공 컷)
  ├ ms = t - jumpStart
  │   <100 predict | ≤185 legend | ≤240 good | ≤300 butt | <408 out
  └ 점프 끝까지 안 누름 (stepCut)      → miss
  ▼
cut.shot 설정 → 다음 프레임에 capture() → onCaptured
  ▼
'cut' 화면: 폴라로이드 FLIP 연출(playReveal), 3초 후 또는 탭(280ms 이후)으로 nextAfterToast
  ▼
목숨 0이면 finishRun / 아니면 newCut (성공이면 onSuccess가 장소 도착·합류·압박 요소 안내를 play.news에 담아 다음 컷 시작 때 보여줌)
```
- 성공 판정 `isOk`: legend, good, butt (predict는 100ms 미만 찍어두기로 보고 실패)
- 사진 속 자세는 `shotPose(sh)`가 `sh.ms`로 다시 계산합니다(라이브 화면과 별개).

### 3.2-1 의뢰·간식·우다다

- 의뢰: `newCut`이 `isReqCut(play.count)`이면 `play.cut.req`(`'face'`/`'butt'`)를 정하고 첫 대기에 `REQ.lead`를 더함. `showReq`가 `#req` 표지를 띄움. 판정은 `settleTreats`
- 간식: `play.treats`. `gainTreats`가 더하고, `spendTreats`가 가득 찼을 때 실패 1개를 지움. 결과 문구는 폴라로이드 아래 `.treat`에 나옴
- 우다다: `onSuccess`가 `ZONE`번째 성공에 `play.zoomNext`를 켬 → `nextAfterToast` → `startZoom`(`'zoom'` 화면) → `zoomEnd` ms 뒤 `endZoom`(`'strip'` 화면) → 탭하면 `newCut`. 고양이 위치는 `zoomPose(z, e)`, 탭은 `zoomShutter`. 탭한 시각으로 장면을 다시 그려 캡처하므로 사진과 판정이 같음
- 테스트 훅: `setReq(kind)`, `skipZoom()`, `zoomRule`

### 3.3 화면 상태 (`screenName`)
| 값 | 보이는 요소 | 들어오는 함수 |
| --- | --- | --- |
| `title` | `#ov-title` | `goTitle()` |
| `chap` | `#ov-chap` | `goChapters()` |
| `cats` | `#ov-cats` | `goCats()` |
| `album` | `#ov-album` (+`#viewer`) | `goAlbum()` |
| `play` | `#hud`, `#hint` | `newCut()` |
| `cut` | `#hud`, `#reveal` | `onCaptured()` |
| `zoom` | `#hud` (필름 수) | `startZoom()` |
| `strip` | `#hud`, `#strip` | `endZoom()` |
| `pause` | `#hud`, `#ov-pause` | `pauseGame()` (Esc, 탭 숨김, II 버튼) |
| `result` | `#ov-result` (innerHTML로 매번 생성) | `finishStage()` / `finishEndless()` |

`setScreen(n)`이 `OVS` 표에 따라 오버레이를 켜고 끕니다. 새 화면을 만들면 `index.html`에 `<section class="ov" id="ov-xxx" hidden>`을 넣고 `OVS`에 등록하세요.
`resumeGame()`은 멈춘 시간만큼 컷 시각을 밀어 **같은 컷을 이어** 갑니다. 점프 중에 멈췄다면 놓침으로 처리해 일시정지로 컷을 다시 뽑을 수 없게 합니다.

## 4. 데이터 형태

```js
// localStorage 'cat-jumpshot-v1'
save = { endless: {count, avg} | null /*최고 기록*/, reach: number /*가장 많이 간 성공 컷 수, 고양이 해금*/,
         runs: [{count, avg, cat, date, t}] /*랭킹 상위 10판, rankSort 순*/,
         met: ['tux', ...] /*스테이지 시절에 얻은 고양이*/, cat: 'cheese'|'tux'|'cloud'|'bam', all: bool /*테스트 해금*/,
         sound: bool, tut: bool /*첫 판 안내 봤음*/ }
// 스테이지 시절 저장(stars, bestAvg)은 progress.js가 읽어 met으로 옮기고 지움

// localStorage 'cat-jumpshot-album' (최대 40장, 용량 초과 시 오래된 것부터 삭제)
album = [{ img: 'data:image/png;base64,...' /*192×192*/, ms: number|null, kind, where: '거실' | '동네 부엌', date: "'26 10 13" }]

// 진행 중 세션
play = { count, lives: 3, results: [], ch, cfg, cut, pauseTs, news: [제목, 설명] | null, decoyCat }
cut  = { segs: [{k, d}], i, segStart, jumpStart, shot, decoy: { segs, i, segStart } | null }
shot = { kind, ms?, variant?, eyes?, ts }
results[] = { kind, ms, img, where }

// 컷 설정 (config.js runCfg(성공 컷 수))
cfg = { ch, lap, look, f: [페이크 최소, 최대], real: 0~1 (페이크가 rise일 확률↑, 웅크림 짧아짐), w: [대기 ms 범위],
        laundry, birds, flicker, decoy: 0|1, cr: [웅크림 최소, 최대 ms] }
```

## 5. 자주 할 작업별 수정 위치

| 하고 싶은 것 | 고칠 곳 |
| --- | --- |
| 판정 구간·점프 시간 변경 | `config.js` `T_*`, `JD` → 기획서 표도 갱신 안내 |
| 사진 프레임 위치 | `config.js` `FR` + 고양이 궤적(`START_X`, `GL`, `LAND_X`, `GR`, `JD`, `ARC`) + `backgrounds.js` 발판 + `effects.js` 가로등. 고양이와 프레임의 상대 위치가 바뀌면 사진이 판정과 어긋남 |
| 장소당 컷 수 | `config.js` `ZONE` (`LAP`, 고양이 합류 컷 수, 화면 문구가 따라감) |
| 난이도 곡선 | `config.js` `runCfg(n)` |
| 압박 요소 시작 컷·세기 | `config.js` `PRESSURE`, `CROUCH`(`crouchRange`), `WIDE_WAIT`, `DECOY_X`, `DECOY_FLEE`, `FAKES`, `CROUCH_MIN`. 안내 문구는 `main.js` `PRESSURE_NOTE` |
| 목숨 | `config.js` `LIVES` |
| 해금 조건 | `progress.js` `catNeed`·`catOpen`, 고양이는 `cats.js` `need`(지나야 하는 장소 수) |
| 새 고양이 | `cats.js` `CATS` + `CAT_ORDER` |
| 새 장소 | `config.js` `CH` (장소 수 `NCH`는 `CH`에서 자동 계산), `backgrounds.js`의 그리기 함수와 시간대 모습 표, `LOOKS`·`DRAW`, `effects.js` `drawDyn/drawPost`와 `runCfg`의 `ch ===` 분기 |
| 시간대 배경 바꾸기 | `backgrounds.js`의 `LIVING`, `KITCHEN`, `BALCONY`, `ROOF` 표 (하늘색, 소품, 조명, 불빛 비율 등). 빨래는 `effects.js` `LAUNDRY`. 가구·발판 위치는 바꾸지 말 것 |
| 새 방해 요소 | `effects.js` `fx`·`updateFx`·`drawDyn`, `config.js` cfg 플래그 |
| 페이크 동작 추가 | `timeline.js` `makeTimeline`(종류 선택) + `livePose`(자세) |
| 고양이 자세/점프 포즈 | `cats.js` `buildCat` (stand/jump 모드, `L` 표의 variant) |
| 효과음 | `audio.js` `sfx` |
| 결과 화면 문구 | `main.js` `LABEL`, `finishRun` |
| 실제 이미지 리소스로 교체 | `backgrounds.js`(BG[ch][s]를 Image로, 208×448에서 (14,64)부터 180×320 잘라 쓰기), `cats.js` `drawCat`(64×32 칸, 기준점 30,28) — 도트 리소스 지시서 참고 |

## 6. 정리 이력과 남은 후보

2026-10-13 정리 커밋에서 고친 것:
- 규칙 숫자를 `config.js`로 모음: `NCH`, `NST`, `CUTS`, `CLEAR_OK`, `STAR3`, `STAR2`, `CH_UNLOCK`, `LIVES`, `ALBUM_MAX`. 결과·챕터 화면 문구도 이 값을 씀
- 챕터 수 하드코딩(4) 제거 → `NCH = CH.length - 1`
- 무한 모드 결과 문구: 성공 컷이 있으면 "가장 빨랐던 N컷", 없으면 "마지막으로 찍은 N장" (테스트 추가)
- `npm run build`가 여러 줄 import, `export default/{ }/*`, 모듈 간 최상위 이름 중복을 찾아 실패시킴

남은 후보:
1. **장소별 연출이 번호로 분기** — `effects.js`(`ch === 3` 빨래, `ch === 4` 밤 조명), `runCfg`의 방해 요소 플래그. 장소 설정(`CH`)에 연출 플래그를 넣으면 깔끔해집니다.
2. **결과/앨범 HTML을 문자열로 조립** — 현재 데이터는 모두 내부 값이라 안전하지만, 이름 입력 같은 사용자 문자열을 넣게 되면 이스케이프가 필요합니다.
3. **Playwright 1.48 + Node 26 비호환** — 테스트는 Node 22로 실행. Playwright를 올리면 해결될 수 있음(의존성 변경이라 보류).

## 7. 개발 루프

테스트는 Node 22로 실행합니다(Node 26 + Playwright 1.48에서 멈춤, CLAUDE.md 참고). 2026-12-13 기준 `npm test`, `npm run test:single` 모두 12/12 통과.

```bash
npm run dev          # http://localhost:5173  (?test=1 붙이면 window.__cjs 훅 활성)
npm test             # 12 시나리오 × phone/desktop, 스크린샷: test-results/screens/
npm run test:single  # dist 단일 파일로 같은 테스트
npm run build        # dist/cat-jumpshot.html → claude.ai 아티팩트 업데이트용
```
