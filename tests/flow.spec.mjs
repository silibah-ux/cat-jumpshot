// 전체 플로우 테스트. `npm test` 한 번으로 실행합니다.
// 화면별 스크린샷은 test-results/screens/{phone|desktop}-{화면}.png 에 남습니다.
import { test, expect } from '@playwright/test';

const pageUrl = () => test.info().config.metadata.page + '?test=1';

// Fonts come from Google Fonts; an offline machine should not fail the run because of them.
const ignorable = text => /fonts\.(googleapis|gstatic)\.com|Failed to load resource|ERR_TUNNEL|ERR_INTERNET/.test(text);

async function open(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !ignorable(m.text())) errors.push(m.text()); });
  await page.goto(pageUrl());
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('#ov-title')).toBeVisible();
  return errors;
}

async function snap(page, name) {
  await page.locator('#screen').screenshot({ path: `test-results/screens/${test.info().project.name}-${name}.png` });
}

async function tapScreen(page) {
  const b = await page.locator('#screen').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.45);
}

const screenIs = (page, name) => page.waitForFunction(n => window.__cjs.screen === n, name, { timeout: 15_000 });
const waitJump = page => page.waitForFunction(() => window.__cjs.jumpStart != null, null, { timeout: 20_000 });

// Leave the photo reveal and wait for the next screen.
async function nextCut(page) {
  await page.waitForTimeout(350);
  await tapScreen(page);
  await page.waitForFunction(() => window.__cjs.screen !== 'cut', null, { timeout: 5_000 });
}

// One good shot: wait for the real jump, then tap inside the legend/good window.
async function goodShot(page) {
  await waitJump(page);
  await page.waitForTimeout(110);
  await tapScreen(page);
  await screenIs(page, 'cut');
}
// Press at an exact moment after take-off, from inside the page so test-runner latency can't shift it.
async function shotAt(page, ms) {
  await page.evaluate(ms => new Promise(res => {
    const tick = () => {
      const j = window.__cjs.jumpStart;
      if (window.__cjs.screen === 'play' && j != null && performance.now() - j >= ms) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); res(); }
      else setTimeout(tick, 2);
    };
    tick();
  }), ms);
  await screenIs(page, 'cut');
}
// The bonus round after every 6th cut: run it out, then leave the photo sheet.
async function passZoom(page) {
  await screenIs(page, 'zoom');
  await page.evaluate(() => window.__cjs.skipZoom());
  await screenIs(page, 'strip');
  await page.waitForTimeout(750);
  await page.keyboard.press('Space');
  await screenIs(page, 'play');
}
// One fail: tap before the cat jumps (every cut idles for a while first).
async function earlyShot(page) {
  await page.waitForTimeout(200);
  await tapScreen(page);
  await screenIs(page, 'cut');
  await expect(page.locator('#rv-info .tier')).toHaveText('허공 컷');
}

test('한 판을 하고 결과에서 베스트컷을 앨범에 담는다', async ({ page }) => {
  const errors = await open(page);
  await snap(page, '01-title');

  await page.click('#b-start');
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#hud-lbl')).toContainText('거실');
  await snap(page, '02-play');

  for (let i = 0; i < 2; i++) {
    await goodShot(page);
    await expect(page.locator('#reveal')).toBeVisible();
    await expect(page.locator('#rv-info .ms')).toBeVisible();
    if (i === 0) { await page.waitForTimeout(700); await snap(page, '03-cut-reveal'); }
    await nextCut(page);
  }
  for (let i = 0; i < 3; i++) { await earlyShot(page); await nextCut(page); }

  await screenIs(page, 'result');
  await expect(page.locator('#ov-result .big')).toHaveText('2컷 찍음');
  await expect(page.locator('#ov-result .eyebrow')).toHaveText('거실까지 갔어요');
  await expect(page.locator('#ov-result .res-head .note')).toContainText('다음 장소까지 4컷');
  // The web build has no leaderboard: the note must not promise one.
  await expect(page.locator('#ov-result .res-head .note')).toContainText('기록은 이 기기에 저장돼요');
  await expect(page.locator('#ov-result .res-head .note')).toContainText('내 랭킹 1위에 올랐어요');
  await expect(page.locator('#ov-result')).not.toContainText('전체 랭킹');
  await expect(page.locator('#ov-result .grid5 .shot')).toHaveCount(2);
  await expect(page.locator('#ov-result .grid5 .shot.best')).toHaveCount(1);
  await snap(page, '04-result');

  // Pick the other cut and keep it.
  const i = await page.locator('#ov-result .grid5 .shot:not(.best)').getAttribute('data-i');
  await page.click(`#ov-result .grid5 .shot[data-i="${i}"]`);
  await expect(page.locator(`#ov-result .grid5 .shot[data-i="${i}"]`)).toHaveClass(/best/);
  await page.click('#r-keep');
  await expect(page.locator('#r-msg')).toContainText('앨범에 담았어요');

  await page.click('#r-home');
  await expect(page.locator('#best-line')).toHaveText('최고 기록 2컷 · 거실까지');
  await page.click('#b-album');
  await expect(page.locator('#album-list .shot')).toHaveCount(1);
  await snap(page, '05-album');
  await page.click('#album-list .shot');
  await expect(page.locator('#viewer')).toBeVisible();
  await expect(page.locator('#viewer .note')).toContainText('거실');
  await snap(page, '06-album-viewer');
  await page.click('#v-del');
  await page.click('#v-del');
  await expect(page.locator('#album-list .empty')).toBeVisible();

  // The ranking keeps finished runs on this device.
  await page.click('#ov-album [data-go="title"]');
  await page.click('#b-rank');
  await expect(page.locator('#rank-list .rank li')).toHaveCount(1);
  await expect(page.locator('#rank-list .rank li').first()).toContainText('2컷');
  await snap(page, '12-rank');

  expect(errors).toEqual([]);
});

// Darkest pixel (0-255) of the photo on screen: the cat's outline is far darker than the living room wall.
const darkest = page => page.locator('#rv-img').evaluate(async img => {
  await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let m = 255;
  for (let i = 0; i < d.length; i += 4) m = Math.min(m, (d[i] + d[i + 1] + d[i + 2]) / 3);
  return m;
});

test('점프 전에 누르면 허공 컷, 끝까지 안 누르면 놓침', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-start');
  await earlyShot(page);
  expect(await darkest(page), '허공 컷 사진에는 고양이가 없어야 함').toBeGreaterThan(90);
  await snap(page, '18-early');
  await nextCut(page);

  await waitJump(page);
  await screenIs(page, 'cut');
  await expect(page.locator('#rv-info .tier')).toHaveText('놓쳤어요');

  expect(errors).toEqual([]);
});

test('점프 직후 100ms 안에 누르면 예측 샷으로 실패', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-start');
  await screenIs(page, 'play');
  // Press inside the page the moment the jump starts, so test-runner latency can't push it past 100 ms.
  await page.evaluate(() => new Promise(res => {
    const tick = () => {
      if (window.__cjs.jumpStart != null) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); res(); }
      else requestAnimationFrame(tick);
    };
    tick();
  }));
  await screenIs(page, 'cut');
  expect(await page.evaluate(() => window.__cjs.shot.kind)).toBe('predict');
  await expect(page.locator('#rv-info .tier')).toHaveText('너무 빨랐어요');
  expect(await page.evaluate(() => [window.__cjs.play.lives, window.__cjs.play.count])).toEqual([2, 0]);
  expect(errors).toEqual([]);
});

test('3번 실패하면 판이 끝난다', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-start');
  for (let i = 0; i < 3; i++) { await earlyShot(page); await nextCut(page); }
  await screenIs(page, 'result');
  await expect(page.locator('#ov-result .big')).toHaveText('0컷 찍음');
  await expect(page.locator('#ov-result .eyebrow')).toHaveText('이번엔 한 컷도 못 건졌어요');
  // 0 cuts are not saved, so the note must not say the record was.
  await expect(page.locator('#ov-result .res-head .note')).not.toContainText('저장돼요');
  // No successful cut: the grid shows the last attempts, and the note must say so.
  await expect(page.locator('#ov-result .grid5 .shot')).toHaveCount(3);
  await expect(page.locator('#ov-result .res-head .note')).toContainText('마지막으로 찍은 3장');
  await snap(page, '07-result-empty');
  // Failed shots are not marked BEST; keeping one needs a pick first.
  await expect(page.locator('#ov-result .grid5 .shot.best')).toHaveCount(0);
  await expect(page.locator('#r-keep')).toBeDisabled();
  await page.locator('#ov-result .grid5 .shot').first().click();
  await expect(page.locator('#ov-result .grid5 .shot.best')).toHaveCount(1);
  await expect(page.locator('#r-keep')).toBeEnabled();

  expect(errors).toEqual([]);
});

test('성공 6컷이면 부엌으로 바뀌고 턱시가 합류, 24컷부터 건너편 고양이가 나온다', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-start');
  await page.evaluate(() => window.__cjs.skipTo(5));
  await goodShot(page);
  await nextCut(page);
  await passZoom(page);
  await expect(page.locator('#hud-lbl')).toContainText('부엌');
  await expect(page.locator('#hint')).toContainText('부엌 도착');
  await expect(page.locator('#hint')).toContainText('턱시가 합류했어요');
  expect(await page.evaluate(() => window.__cjs.save.reach)).toBe(6);
  await snap(page, '08-new-place');

  await page.evaluate(() => window.__cjs.skipTo(23));
  await goodShot(page);
  await nextCut(page);
  await passZoom(page);
  await expect(page.locator('#hud-lbl')).toContainText('동네 거실');
  await expect(page.locator('#hint')).toContainText('건너편 고양이는 뛰지 않아요');
  expect(await page.evaluate(() => !!window.__cjs.play.cut.decoy)).toBe(true);
  await page.waitForTimeout(1200);
  await snap(page, '09-decoy');

  // A pressure that starts on arrival shares the arrival hint; arrivals on later laps keep a second line.
  await page.evaluate(() => window.__cjs.skipTo(35));
  await goodShot(page);
  await nextCut(page);
  await passZoom(page);
  await expect(page.locator('#hint')).toContainText('동네 베란다 도착');
  await expect(page.locator('#hint small')).toHaveText('웅크린 채로 훨씬 오래 버티기도 해요');
  await page.evaluate(() => window.__cjs.skipTo(77));
  await goodShot(page);
  await nextCut(page);
  await passZoom(page);
  await expect(page.locator('#hint')).toContainText('동네 부엌 도착');
  await expect(page.locator('#hint small')).not.toBeEmpty();

  // The new place opens cats on the cats screen; the run itself goes on.
  await page.click('#pausebtn');
  await page.click('#p-quit');
  await page.click('#b-cats');
  await expect(page.locator('#cat-list .catc:disabled')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('의뢰 컷: 맞는 사진이면 간식 2개, 다른 성공 사진이면 목숨은 그대로', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-start');
  await expect(page.locator('#req')).toBeHidden();
  // The third cut of a run is the first request, and it always asks for the late photo.
  await page.evaluate(() => window.__cjs.skipTo(1));
  await goodShot(page);
  await nextCut(page);
  await expect(page.locator('#req')).toContainText('엉덩이!');
  await page.waitForTimeout(400);
  await snap(page, '13-request');
  await page.evaluate(() => { window.__cjs.play.treats = 0; });
  await shotAt(page, 262);
  await expect(page.locator('#rv-info .tier')).toHaveText('흑역사 컷');
  await expect(page.locator('#rv-info .treat')).toContainText('의뢰 성공! 간식 +2');
  await expect(page.locator('#treats i.on')).toHaveCount(2);
  await page.waitForTimeout(700);
  await snap(page, '14-request-done');
  await nextCut(page);

  await page.evaluate(() => window.__cjs.setReq('face'));
  await expect(page.locator('#req')).toContainText('얼굴!');
  await shotAt(page, 262);
  await expect(page.locator('#rv-info .treat')).toHaveText('의뢰는 얼굴 사진이었어요');
  expect(await page.evaluate(() => [window.__cjs.play.lives, window.__cjs.play.count, window.__cjs.play.treats])).toEqual([3, 4, 2]);
  expect(errors).toEqual([]);
});

test('간식 게이지: 8개가 차면 실패 1개를 지우고, 실패가 없으면 다음 실패에 쓴다', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-start');
  await earlyShot(page);
  await nextCut(page);
  await page.evaluate(() => { window.__cjs.play.treats = 7; });
  await shotAt(page, 125);
  await expect(page.locator('#rv-info .tier')).toHaveText('전설 컷!');
  await expect(page.locator('#rv-info .treat')).toHaveText('간식이 다 차서 실패 1개를 지웠어요');
  expect(await page.evaluate(() => [window.__cjs.play.lives, window.__cjs.play.treats])).toEqual([3, 0]);
  await nextCut(page);
  await page.evaluate(() => { window.__cjs.play.treats = 8; });
  await earlyShot(page);
  await expect(page.locator('#rv-info .treat')).toHaveText('모아 둔 간식으로 실패를 지웠어요');
  expect(await page.evaluate(() => [window.__cjs.play.lives, window.__cjs.play.treats])).toEqual([3, 0]);
  expect(errors).toEqual([]);
});

test('우다다 타임: 박자에 맞춰 찍으면 네컷 사진이 나오고 앨범에 담긴다', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-start');
  await page.evaluate(() => window.__cjs.skipTo(5));
  await goodShot(page);
  await page.evaluate(() => { window.__cjs.play.treats = 0; });
  await nextCut(page);
  await screenIs(page, 'zoom');
  await expect(page.locator('#hint')).toContainText('우다다 타임!');
  await expect(page.locator('#hud-lbl')).toContainText('거실');

  // Pausing holds the round where it is.
  await page.keyboard.press('Escape');
  await screenIs(page, 'pause');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await screenIs(page, 'zoom');

  // One press between hops (blank film), then one near the middle of each hop.
  await page.evaluate(() => new Promise(res => {
    const z = window.__cjs.play.zoom, r = window.__cjs.zoomRule;
    const at = [r.lead - 200]; for (let i = 0; i < 7; i++) at.push(r.lead + i * r.beat + (i % 2 ? 252 : 155));
    const tick = () => {
      if (!at.length) return res();
      if (performance.now() - z.start >= at[0]) { at.shift(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); }
      setTimeout(tick, 2);
    };
    tick();
  }));
  await snap(page, '15-zoomies');
  const kinds = await page.evaluate(() => window.__cjs.play.zoom.shots.map(s => s.kind));
  expect(kinds[0]).toBe('empty');
  expect(kinds.slice(1).filter(k => k === 'great' || k === 'ok').length).toBeGreaterThanOrEqual(6);
  await screenIs(page, 'strip');
  await expect(page.locator('#st-info .treat')).toContainText('간식 +2');
  await expect(page.locator('#st-keep')).toBeEnabled();
  await page.waitForTimeout(200);
  await snap(page, '16-zoomies-sheet');
  await page.click('#st-keep');
  await expect(page.locator('#st-msg')).toContainText('앨범에 담았어요');
  // The round costs no lives and is not part of the record.
  expect(await page.evaluate(() => [window.__cjs.play.lives, window.__cjs.play.count, window.__cjs.play.results.length])).toEqual([3, 6, 1]);

  await page.waitForTimeout(750);
  await tapScreen(page);
  await screenIs(page, 'play');
  await expect(page.locator('#hud-lbl')).toContainText('부엌');
  await page.click('#pausebtn');
  await page.click('#p-quit');
  await page.click('#b-album');
  await expect(page.locator('#album-list .shot span')).toHaveText('우다다 네컷');
  await snap(page, '17-album-sheet');
  expect(errors).toEqual([]);
});

test('일시정지, 다시 시작, 고양이 고르기', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-start');
  await page.click('#pausebtn');
  await expect(page.locator('#ov-pause')).toBeVisible();
  await snap(page, '10-pause');
  await page.click('#p-resume');
  await screenIs(page, 'play');
  await page.click('#pausebtn');
  await page.click('#p-quit');
  await expect(page.locator('#ov-title')).toBeVisible();

  await page.click('#b-cats');
  await expect(page.locator('#cat-list .catc')).toHaveCount(4);
  await expect(page.locator('#cat-list .catc:disabled')).toHaveCount(3);
  await expect(page.locator('#cat-list .catc').nth(1)).toContainText('부엌에 처음 도착하면 합류 (6컷)');
  await snap(page, '11-cats');
  await page.click('#ov-cats [data-go="title"]');
  await page.click('#b-unlock');
  await page.click('#b-cats');
  await expect(page.locator('#cat-list .catc:disabled')).toHaveCount(0);
  await page.locator('#cat-list .catc').nth(1).click();
  await expect(page.locator('#cat-list .catc').nth(1)).toHaveClass(/sel/);

  expect(errors).toEqual([]);
});

test('일시정지는 컷을 다시 뽑지 않는다: 점프 전이면 같은 컷을 잇고, 점프 중이면 놓침', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-start');
  await screenIs(page, 'play');
  const segs = await page.evaluate(() => JSON.stringify(window.__cjs.play.cut.segs));
  await page.keyboard.press('Escape');
  await screenIs(page, 'pause');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await screenIs(page, 'play');
  expect(await page.evaluate(() => JSON.stringify(window.__cjs.play.cut.segs))).toBe(segs);

  await waitJump(page);
  await page.keyboard.press('Escape');
  await screenIs(page, 'pause');
  await page.keyboard.press('Escape');
  await screenIs(page, 'cut');
  await expect(page.locator('#rv-info .tier')).toHaveText('놓쳤어요');
  await expect(page.locator('#rv-info .tsub')).toHaveText('점프 중에 멈춰서 놓쳤어요');
  expect(await page.evaluate(() => window.__cjs.play.lives)).toBe(2);
  expect(errors).toEqual([]);
});

test('테스트용 전체 해금은 ?test 없이 열면 보이지 않는다', async ({ page }) => {
  await page.goto(test.info().config.metadata.page);
  await expect(page.locator('#ov-title')).toBeVisible();
  await expect(page.locator('#b-unlock')).toBeHidden();
});

test('스테이지 시절 저장 데이터: 깬 챕터의 고양이는 남고 별은 지워진다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pageUrl());
  await page.evaluate(() => localStorage.setItem('cat-jumpshot-v1', JSON.stringify({ stars: { '1-1': 3, '1-5': 2 }, bestAvg: { '1-1': 180 }, endless: { count: 9, avg: 201 }, cat: 'cheese', all: false, sound: true, tut: true })));
  await page.reload();
  await expect(page.locator('#best-line')).toHaveText('최고 기록 9컷 · 부엌까지');
  const s = await page.evaluate(() => window.__cjs.save);
  expect(s.stars).toBeUndefined();
  expect(s.met).toEqual(['tux']);
  expect(s.reach).toBe(9);
  // The old best run seeds the ranking.
  expect(s.runs).toEqual([{ count: 9, avg: 201, cat: 'cheese', date: '', t: 0 }]);
  await page.click('#b-cats');
  // tux: kept from chapter 1. cloud and bam still need 12 and 18 cuts.
  await expect(page.locator('#cat-list .catc:disabled')).toHaveCount(2);

  expect(errors).toEqual([]);
});
