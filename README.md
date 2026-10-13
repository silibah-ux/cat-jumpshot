# 고양이 점프샷 — 웹 프로토타입

고양이가 뛰는 순간 셔터를 눌러 점프샷을 찍는 반응속도 게임의 웹 프로토타입입니다.

```bash
npm install
npm run dev     # http://localhost:5173 에서 플레이
npm test        # 전체 플로우 테스트 (처음 한 번은 npx playwright install chromium)
npm run build   # dist/cat-jumpshot.html 단일 파일 만들기
```

- 4챕터 20스테이지, 무한 모드, 고양이 4마리, 베스트컷 앨범
- 처음 화면의 "테스트용 전체 해금"으로 모든 스테이지와 고양이를 바로 열 수 있습니다
- 개발 규칙과 구조는 `CLAUDE.md`에 있습니다
