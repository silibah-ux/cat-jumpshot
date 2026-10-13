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

test('스테이지 1-1을 끝까지 하고 베스트컷을 앨범에 담는다', async ({ page }) => {
  const errors = await open(page);
  await snap(page, '01-title');

  await page.click('#b-stage');
  await expect(page.locator('#ov-chap')).toBeVisible();
  await snap(page, '02-chapters');
  await page.click('.stg[data-c="1"][data-s="1"]');
  await expect(page.locator('#hud')).toBeVisible();
  await snap(page, '03-play');

  for (let i = 0; i < 5; i++) {
    await waitJump(page);
    await page.waitForTimeout(110);
    await tapScreen(page);
    await screenIs(page, 'cut');
    await expect(page.locator('#reveal')).toBeVisible();
    await expect(page.locator('#rv-info .ms')).toBeVisible();
    if (i === 0) { await page.waitForTimeout(700); await snap(page, '04-cut-reveal'); }
    await nextCut(page);
  }

  await screenIs(page, 'result');
  await expect(page.locator('#ov-result h2')).toHaveText('클리어!');
  await expect(page.locator('#ov-result .grid5 .shot')).toHaveCount(5);
  await expect(page.locator('#ov-result .grid5 .shot.best')).toHaveCount(1);
  await snap(page, '05-stage-result');

  // Pick a different best cut and keep it.
  const second = page.locator('#ov-result .grid5 .shot[data-i="1"]');
  await second.click();
  await expect(second).toHaveClass(/best/);
  await page.click('#r-keep');
  await expect(page.locator('#r-msg')).toContainText('앨범에 담았어요');

  // Clearing 1-1 opens 1-2.
  await page.click('#r-list');
  await expect(page.locator('.stg[data-c="1"][data-s="2"]')).toBeEnabled();
  await page.click('#ov-chap [data-go="title"]');

  await page.click('#b-album');
  await expect(page.locator('#album-list .shot')).toHaveCount(1);
  await snap(page, '06-album');
  await page.click('#album-list .shot');
  await expect(page.locator('#viewer')).toBeVisible();
  await snap(page, '07-album-viewer');
  await page.click('#v-del');
  await page.click('#v-del');
  await expect(page.locator('#album-list .empty')).toBeVisible();

  expect(errors).toEqual([]);
});

test('점프 전에 누르면 허공 컷, 끝까지 안 누르면 놓침', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-stage');
  await page.click('.stg[data-c="1"][data-s="1"]');

  // 1-1 always idles for at least 1.3 s before anything happens.
  await page.waitForTimeout(300);
  await tapScreen(page);
  await screenIs(page, 'cut');
  await expect(page.locator('#rv-info .tier')).toHaveText('허공 컷');
  await nextCut(page);

  await waitJump(page);
  await screenIs(page, 'cut');
  await expect(page.locator('#rv-info .tier')).toHaveText('놓쳤어요');

  expect(errors).toEqual([]);
});

test('무한 모드는 잠겨 있다가 해금되고, 3번 실패하면 끝난다', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('#b-endless')).toBeDisabled();
  await page.click('#b-unlock');
  await expect(page.locator('#b-endless')).toBeEnabled();
  await page.click('#b-endless');
  await expect(page.locator('#hud')).toBeVisible();

  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(200);
    await tapScreen(page);
    await screenIs(page, 'cut');
    await expect(page.locator('#rv-info .tier')).toHaveText('허공 컷');
    await nextCut(page);
  }
  await screenIs(page, 'result');
  await expect(page.locator('#ov-result .big')).toHaveText('0컷 찍음');
  // No successful cut: the grid shows the last attempts, and the note must say so.
  await expect(page.locator('#ov-result .grid5 .shot')).toHaveCount(3);
  await expect(page.locator('#ov-result .res-head .note')).toContainText('마지막으로 찍은 3장');
  await snap(page, '08-endless-result');

  expect(errors).toEqual([]);
});

test('일시정지, 다시 시작, 고양이 고르기', async ({ page }) => {
  const errors = await open(page);
  await page.click('#b-stage');
  await page.click('.stg[data-c="1"][data-s="1"]');
  await page.click('#pausebtn');
  await expect(page.locator('#ov-pause')).toBeVisible();
  await snap(page, '09-pause');
  await page.click('#p-resume');
  await screenIs(page, 'play');
  await page.click('#pausebtn');
  await page.click('#p-quit');
  await expect(page.locator('#ov-title')).toBeVisible();

  await page.click('#b-cats');
  await expect(page.locator('#cat-list .catc')).toHaveCount(4);
  await expect(page.locator('#cat-list .catc:disabled')).toHaveCount(3);
  await page.click('#ov-cats [data-go="title"]');
  await page.click('#b-unlock');
  await page.click('#b-cats');
  await expect(page.locator('#cat-list .catc:disabled')).toHaveCount(0);
  await page.locator('#cat-list .catc').nth(1).click();
  await expect(page.locator('#cat-list .catc').nth(1)).toHaveClass(/sel/);
  await snap(page, '10-cats');

  expect(errors).toEqual([]);
});
