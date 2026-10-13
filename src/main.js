import { pick, $ } from './util.js';
import { ctx } from './canvas.js';
import { W, H, JD, FR, T_PRED, T_LEG, T_GOOD, T_BUTT, CH, NCH, NST, CUTS, CLEAR_OK, STAR3, STAR2, CH_UNLOCK, LIVES, ALBUM_MAX, stageCfg, endlessCfg } from './config.js';
import { save, persist, album, storeAlbum } from './storage.js';
import { CATS, CAT_ORDER, drawCat } from './cats.js';
import { key, chStars, chUnlocked, stUnlocked, endlessOpen, catOpen } from './progress.js';
import { BG } from './backgrounds.js';
import { makeTimeline, ease, livePose, shotPose } from './timeline.js';
import { fx, updateFx, drawDyn, drawPost, drawFinder, STAMP, capture } from './effects.js';
import { audio, sfx } from './audio.js';

// Game state, play flow, screens and input.
// ---------- state ----------
let screenName = 'title';
let play = null;         // current session
let demo = null;         // attract-mode cut on menus
let needCapture = false;
let flash = 0, lastTs = 0, toastAt = 0, toastTimer = null;

function newDemo() { demo = { segs: makeTimeline({ f: [0, 2], real: .4, w: [700, 1500] }), i: 0, segStart: null, jumpStart: null, shot: null, demo: true }; }
newDemo();

function stepCut(cut, ts) {
  if (cut.shot) return;
  if (cut.segStart == null) cut.segStart = ts;
  let seg = cut.segs[cut.i];
  while (ts - cut.segStart >= seg.d) {
    if (seg.k === 'jump' && !cut.demo) { cut.segStart = ts; cut.i++; onMiss(cut); return; }
    cut.segStart += seg.d; cut.i++;
    if (cut.i >= cut.segs.length) { if (cut.demo) newDemo(); return; }
    seg = cut.segs[cut.i];
    if (seg.k === 'jump') { cut.jumpStart = ts; cut.segStart = ts; }
  }
}

function activeCtx() {
  if (play && (screenName === 'play' || screenName === 'cut' || screenName === 'pause' || screenName === 'result')) return { cut: play.cut, ch: play.ch, s: play.mode === 'stage' ? play.s : play.cfg.look, cfg: play.cfg };
  const [ch, s] = menuStage();
  return { cut: demo, ch, s, cfg: null };
}
// Menus show the furthest stage the player has opened, so the home screen moves on with progress.
function menuStage() {
  for (let c = NCH; c >= 1; c--) for (let s = NST; s >= 1; s--) if (stUnlocked(c, s)) return [c, s];
  return [1, 1];
}
// Stage button picture: the stage background around the photo frame, cached as a data URL.
const thumbs = {};
function thumb(c, s) {
  const k = key(c, s);
  if (!thumbs[k]) {
    const t = document.createElement('canvas'); t.width = W; t.height = H; const g = t.getContext('2d');
    g.drawImage(BG[c][s], 0, 0); drawDyn(g, c, s, 0); drawPost(g, c);
    const o = document.createElement('canvas'); o.width = o.height = 48; const og = o.getContext('2d'); og.imageSmoothingEnabled = false;
    og.drawImage(t, 30, 40, 120, 120, 0, 0, 48, 48);
    thumbs[k] = o.toDataURL();
  }
  return thumbs[k];
}

function frame(ts) {
  const dt = Math.min(50, ts - (lastTs || ts)); lastTs = ts;
  const a = activeCtx();
  const frozen = !!(a.cut && a.cut.shot) || screenName === 'pause';
  if (!frozen) updateFx(a.cfg, a.ch, ts, dt);
  if (screenName === 'play') stepCut(play.cut, ts);
  else if (!play || screenName === 'title' || screenName === 'chap' || screenName === 'cats' || screenName === 'album') stepCut(demo, ts);

  const tDraw = a.cut && a.cut.shot ? a.cut.shot.ts : (screenName === 'pause' ? play.pauseTs : ts);
  ctx.drawImage(BG[a.ch][a.s], 0, 0);
  drawDyn(ctx, a.ch, a.s, tDraw);
  const pal = CATS[save.cat] || CATS.cheese;
  const [pose, x, y] = a.cut.shot ? shotPose(a.cut.shot) : livePose(a.cut, tDraw);
  drawCat(ctx, x, y, pose, pal, tDraw);
  drawPost(ctx, a.ch);
  if (needCapture && play && a.cut === play.cut) { needCapture = false; const img = capture(); onCaptured(img); }
  drawFinder(ctx);
  if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + flash.toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt / 160); }
  requestAnimationFrame(frame);
}

// ---------- play flow ----------
function newCut() {
  if (play.mode === 'endless') { play.cfg = endlessCfg(play.count); play.ch = play.cfg.ch; }
  play.cut = { segs: makeTimeline(play.cfg), i: 0, segStart: null, jumpStart: null, shot: null };
  setScreen('play');
  updateHud();
}
function startStage(ch, s) {
  play = { mode: 'stage', ch, s, cfg: stageCfg(ch, s), results: [] };
  fx.birds.length = 0;
  newCut();
  if (ch === 1 && s === 1 && !save.tut) showHint('고양이가 뛰는 순간 탭!', '뛰기 전에 누르면 허공만 찍혀요');
  else showHint('', '');
}
function startEndless() {
  play = { mode: 'endless', count: 0, lives: LIVES, results: [], ch: 1 };
  fx.birds.length = 0;
  newCut();
  showHint('실패 ' + LIVES + '번까지 계속 찍어요', '');
}
function shutter(t) {
  if (screenName !== 'play' || !play || !play.cut || play.cut.shot) return;
  const cut = play.cut;
  if (!t || t > 1e12) t = performance.now();
  let sh;
  if (cut.jumpStart == null) sh = { kind: 'early' };
  else {
    const ms = t - cut.jumpStart;
    if (ms >= JD) return;
    const kind = ms < T_PRED ? 'predict' : ms <= T_LEG ? 'legend' : ms <= T_GOOD ? 'good' : ms <= T_BUTT ? 'butt' : 'out';
    sh = { kind, ms: Math.round(ms) };
    sh.variant = kind === 'legend' ? pick(['superhero', 'starfish', 'elegant']) : kind === 'predict' ? 'takeoff' : 'normal';
    sh.eyes = kind === 'legend' ? pick(['smug', 'wide']) : kind === 'good' ? pick(['wide', 'oh']) : 'oh';
  }
  sh.ts = performance.now();
  cut.shot = sh; needCapture = true; flash = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? .4 : 1;
  sfx.shutter();
  showHint('', '');
  if (!save.tut) { save.tut = true; persist(); }
}
function onMiss(cut) { cut.shot = { kind: 'miss', ts: performance.now() }; needCapture = true; }

const LABEL = {
  legend: ['전설 컷!', '완벽한 타이밍이에요', 'legend'],
  good: ['좋은 컷', '조금만 더 빨랐다면 전설', ''],
  butt: ['흑역사 컷', '엉덩이는 확실히 찍혔어요', ''],
  predict: ['예측 샷!', '뛰기도 전에 타이밍을 읽었어요', 'legend'],
  early: ['허공 컷', '아직 안 뛰었어요. 페이크에 속았어요', 'fail'],
  out: ['프레임 밖', '조금 늦었어요. 꼬리만 남았어요', 'fail'],
  miss: ['놓쳤어요', '벌써 착지해버렸어요', 'fail']
};
const isOk = k => k === 'predict' || k === 'legend' || k === 'good' || k === 'butt';

function onCaptured(img) {
  const sh = play.cut.shot, ok = isOk(sh.kind);
  const where = play.mode === 'stage' ? play.ch + '-' + play.s + ' ' + CH[play.ch].name : '무한 모드 · ' + CH[play.ch].name;
  play.results.push({ kind: sh.kind, ms: sh.ms, img, where });
  if (play.mode === 'endless') { if (ok) play.count++; else play.lives--; }
  if (sh.kind === 'legend' || sh.kind === 'predict') sfx.legend(); else if (ok) sfx.good(); else sfx.fail();
  updateHud();
  const L = LABEL[sh.kind];
  $('rv-img').src = img;
  $('rv-img').alt = '찍힌 사진: ' + L[0];
  $('rv-info').innerHTML = '<div class="tier ' + L[2] + '">' + L[0] + '</div>' +
    (sh.ms != null ? '<div class="ms">' + sh.ms + '<small>ms</small></div>' : '') +
    '<div class="tsub">' + L[1] + '</div><div class="tnext">탭해서 다음 컷</div>';
  setScreen('cut');
  playReveal();
  toastAt = performance.now();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(nextAfterToast, 3000);
}
// FLIP: lay the polaroid out at its final spot, then animate it from the viewfinder rectangle.
function playReveal() {
  const rv = $('reveal'), box = rv.querySelector('.rv-photo'), paper = rv.querySelector('.paper'), img = $('rv-img');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  paper.classList.remove('tilt');
  rv.hidden = false;
  const k = screenEl.clientWidth / W;
  const sr = screenEl.getBoundingClientRect(), br = box.getBoundingClientRect(), ir = img.getBoundingClientRect();
  const s = (FR.s * k) / ir.width;
  const tx = sr.left + FR.x * k - br.left - (ir.left - br.left) * s;
  const ty = sr.top + FR.y * k - br.top - (ir.top - br.top) * s;
  const dur = reduce ? 1 : 520;
  if (box.animate) {
    box.animate([{ transform: 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')' }, { transform: 'none' }], { duration: dur, easing: 'cubic-bezier(.2,.75,.25,1)' });
    paper.animate([{ backgroundColor: 'rgba(255,255,255,0)', boxShadow: '0 0 0 rgba(0,0,0,0)' }, { backgroundColor: 'rgba(255,255,255,0)', offset: .25 }, { backgroundColor: '#fff', boxShadow: '0 10px 28px rgba(0,0,0,.5)' }], { duration: dur, easing: 'ease-out' });
    rv.querySelector('.rv-bg').animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur * .7, easing: 'ease-out' });
    $('rv-info').animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 0, offset: .55 }, { opacity: 1, transform: 'none' }], { duration: dur + 200, easing: 'ease-out' });
  }
  setTimeout(() => paper.classList.add('tilt'), dur);
}
function nextAfterToast() {
  if (screenName !== 'cut') return;
  clearTimeout(toastTimer);
  $('reveal').hidden = true;
  if (play.mode === 'stage') { if (play.results.length >= CUTS) finishStage(); else newCut(); }
  else { if (play.lives <= 0) finishEndless(); else newCut(); }
}


let dl = null;
if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { dl = d; refreshSaveButtons(); }).catch(() => {});
function refreshSaveButtons() { document.querySelectorAll('[data-dl]').forEach(b => b.hidden = !dl); }

function bestIndex(list) {
  let bi = -1;
  list.forEach((r, i) => { if (isOk(r.kind) && (bi < 0 || r.ms < list[bi].ms)) bi = i; });
  return bi < 0 ? 0 : bi;
}
function gridHTML(list, sel) {
  return '<div class="grid5" role="radiogroup" aria-label="베스트컷 고르기">' + list.map((r, i) =>
    '<button class="shot' + (i === sel ? ' best' : '') + '" data-i="' + i + '" role="radio" aria-checked="' + (i === sel) + '"><img alt="' + LABEL[r.kind][0] + '" src="' + r.img + '"><span class="' + (isOk(r.kind) ? '' : 'f') + '">' + (isOk(r.kind) ? r.ms + 'ms' : LABEL[r.kind][0]) + '</span></button>').join('') + '</div>';
}
function saveBlockHTML() {
  return '<div class="saverow"><p class="note" style="text-align:center">사진을 눌러 베스트컷을 고르세요</p>' +
    '<div class="row"><button class="btn ghost" id="r-keep">앨범에 담기</button><button class="btn ghost" id="r-dl" data-dl hidden>기기에 저장</button></div>' +
    '<p class="msg" id="r-msg" role="status"></p></div>';
}
function wireBest(list) {
  let sel = bestIndex(list);
  const o = $('ov-result');
  o.querySelectorAll('.grid5 .shot').forEach(b => b.onclick = () => {
    sel = +b.dataset.i; sfx.tap();
    o.querySelectorAll('.grid5 .shot').forEach(x => { const on = +x.dataset.i === sel; x.classList.toggle('best', on); x.setAttribute('aria-checked', on); });
    $('r-keep').disabled = false; $('r-keep').textContent = '앨범에 담기'; $('r-msg').textContent = '';
  });
  $('r-keep').onclick = () => {
    const r = list[sel];
    album.unshift({ img: r.img, ms: r.ms == null ? null : r.ms, kind: r.kind, where: r.where, date: STAMP });
    if (album.length > ALBUM_MAX) album.length = ALBUM_MAX;
    const st = storeAlbum();
    $('r-msg').textContent = st === 'ok' ? '앨범에 담았어요. 처음 화면의 앨범에서 볼 수 있어요.'
      : st === 'trimmed' ? '앨범에 담았어요. 공간이 부족해 가장 오래된 사진을 정리했어요.'
      : '앨범에 담았어요. 이 브라우저에서는 창을 닫으면 앨범이 비워져요.';
    $('r-keep').disabled = true; $('r-keep').textContent = '담았어요';
    sfx.good();
  };
  $('r-dl').onclick = () => saveToDevice(list[sel], $('r-msg'));
  refreshSaveButtons();
}
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
async function makeCard(r) {
  const c = document.createElement('canvas'); c.width = 600; c.height = 760;
  const g = c.getContext('2d');
  try { await Promise.all([document.fonts.load('40px "Do Hyeon"'), document.fonts.load('700 40px Silkscreen')]); } catch (e) {}
  g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, 600, 760);
  g.imageSmoothingEnabled = false;
  g.drawImage(await loadImg(r.img), 40, 40, 520, 520);
  g.fillStyle = '#2b241c'; g.textBaseline = 'alphabetic';
  g.font = '48px "Do Hyeon", sans-serif'; g.fillText(LABEL[r.kind][0], 40, 640);
  if (r.ms != null) { g.textAlign = 'right'; g.font = '700 44px Silkscreen, monospace'; g.fillText(r.ms + 'ms', 560, 640); g.textAlign = 'left'; }
  g.fillStyle = '#8b7f6f'; g.font = '26px "Do Hyeon", sans-serif';
  g.fillText((r.where || '') + '  ·  고양이 점프샷', 40, 700);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
async function saveToDevice(r, msgEl) {
  if (!dl) return;
  try {
    const blob = await makeCard(r);
    const name = 'cat-jumpshot-' + (r.ms != null ? r.ms + 'ms' : r.kind) + '.png';
    await dl.save({ filename: name, data: blob });
    if (msgEl) msgEl.textContent = '저장했어요.';
  } catch (e) {
    if (!msgEl) return;
    if (e && e.code === 'declined') msgEl.textContent = '저장을 취소했어요.';
    else if (e && e.code === 'rate_limited') msgEl.textContent = '저장 창이 이미 열려 있어요.';
    else { msgEl.textContent = '이 화면에서는 기기 저장을 쓸 수 없어요.'; dl = null; refreshSaveButtons(); }
  }
}
function goAlbum() {
  const list = $('album-list');
  $('viewer').hidden = true;
  if (!album.length) list.innerHTML = '<p class="empty">아직 담은 사진이 없어요.<br>스테이지 결과 화면에서 베스트컷을 골라 담아보세요.</p>';
  else {
    list.innerHTML = '<div class="album">' + album.map((r, i) => '<button class="shot" data-i="' + i + '"><img alt="' + LABEL[r.kind][0] + '" src="' + r.img + '"><span class="' + (isOk(r.kind) ? '' : 'f') + '">' + (r.ms != null && isOk(r.kind) ? r.ms + 'ms' : LABEL[r.kind][0]) + '</span></button>').join('') + '</div>';
    list.querySelectorAll('.shot').forEach(b => b.onclick = () => { sfx.tap(); openViewer(+b.dataset.i); });
  }
  setScreen('album');
}
function openViewer(i) {
  const r = album[i], v = $('viewer');
  v.innerHTML = '<div class="paper"><img alt="' + LABEL[r.kind][0] + '" src="' + r.img + '"><div class="cap">' + LABEL[r.kind][0] + (r.ms != null ? ' · ' + r.ms + 'ms' : '') + '</div></div>' +
    '<p class="note" style="text-align:center">' + (r.where || '') + ' · ' + r.date + '</p>' +
    '<div class="row"><button class="btn ghost" id="v-close">닫기</button><button class="btn ghost" id="v-del">삭제</button><button class="btn" id="v-dl" data-dl hidden>기기에 저장</button></div>' +
    '<p class="msg" id="v-msg" role="status"></p>';
  v.hidden = false;
  refreshSaveButtons();
  $('v-close').onclick = () => { sfx.tap(); v.hidden = true; };
  let armed = false;
  $('v-del').onclick = () => {
    if (!armed) { armed = true; $('v-del').textContent = '한 번 더 누르면 삭제'; return; }
    album.splice(i, 1); storeAlbum(); goAlbum();
  };
  $('v-dl').onclick = () => saveToDevice(r, $('v-msg'));
}
function finishStage() {
  const okR = play.results.filter(r => isOk(r.kind));
  const cleared = okR.length >= CLEAR_OK;
  const avg = okR.length ? Math.round(okR.reduce((a, r) => a + r.ms, 0) / okR.length) : null;
  const stars = !cleared ? 0 : avg <= STAR3 ? 3 : avg <= STAR2 ? 2 : 1;
  const k = key(play.ch, play.s);
  const prevStars = save.stars[k] || 0, prevBest = save.bestAvg[k];
  if (stars > prevStars) save.stars[k] = stars;
  const newBest = cleared && (prevBest == null || avg < prevBest);
  if (newBest) save.bestAvg[k] = avg;
  persist();
  const hasNext = play.s < NST ? stUnlocked(play.ch, play.s + 1) : (play.ch < NCH && stUnlocked(play.ch + 1, 1));
  const o = $('ov-result');
  o.innerHTML = '<div class="res-head"><p class="eyebrow">' + play.ch + '-' + play.s + ' · ' + CH[play.ch].name + '</p>' +
    '<h2>' + (cleared ? '클리어!' : '아쉽게 실패') + '</h2>' +
    '<div class="stars" aria-label="별 ' + stars + '개">' + [1, 2, 3].map(i => i <= stars ? '<b>★</b>' : '★').join('') + '</div>' +
    (newBest && prevBest != null ? '<span class="badge">개인 최고 기록</span>' : '') +
    '<div class="stat">성공 <em>' + okR.length + '/' + CUTS + '</em>' + (avg != null ? ' · 평균 <em>' + avg + 'ms</em>' : '') + '</div>' +
    '<p class="note">' + (cleared ? '평균 ' + STAR3 + 'ms 이하면 별 3개, ' + STAR2 + 'ms 이하면 별 2개예요.' : CUTS + '컷 중 ' + CLEAR_OK + '컷 이상 찍으면 클리어예요.') +
    (save.bestAvg[k] != null ? ' 최고 평균 ' + save.bestAvg[k] + 'ms.' : '') + '</p></div>' +
    gridHTML(play.results, bestIndex(play.results)) + saveBlockHTML() +
    '<div class="row" style="margin-top:auto"><button class="btn ghost" id="r-list">목록</button><button class="btn ghost" id="r-retry">다시</button>' +
    (cleared && hasNext ? '<button class="btn" id="r-next">다음</button>' : '') + '</div>';
  setScreen('result');
  wireBest(play.results);
  $('r-list').onclick = () => { sfx.tap(); goChapters(); };
  $('r-retry').onclick = () => { sfx.tap(); startStage(play.ch, play.s); };
  if ($('r-next')) $('r-next').onclick = () => { sfx.tap(); if (play.s < NST) startStage(play.ch, play.s + 1); else startStage(play.ch + 1, 1); };
}
function finishEndless() {
  const okR = play.results.filter(r => isOk(r.kind));
  const avg = okR.length ? Math.round(okR.reduce((a, r) => a + r.ms, 0) / okR.length) : null;
  const prev = save.endless;
  const better = !prev || play.count > prev.count || (play.count === prev.count && avg != null && (prev.avg == null || avg < prev.avg));
  if (better && play.count > 0) { save.endless = { count: play.count, avg }; persist(); }
  const top5 = okR.length ? okR.slice().sort((a, b) => a.ms - b.ms).slice(0, 5) : play.results.slice(-5);
  const shown = okR.length ? '아래는 가장 빨랐던 ' + top5.length + '컷이에요.' : '아래는 마지막으로 찍은 ' + top5.length + '장이에요.';
  const o = $('ov-result');
  o.innerHTML = '<div class="res-head"><p class="eyebrow">ENDLESS · 동네 모드</p>' +
    '<div class="big">' + play.count + '컷 찍음</div>' +
    (better && play.count > 0 && prev ? '<span class="badge">새 기록</span>' : '') +
    '<div class="stat">' + (avg != null ? '평균 <em>' + avg + 'ms</em>' : '성공한 컷이 없어요') + '</div>' +
    '<p class="note">' + (save.endless ? '내 최고 기록 ' + save.endless.count + '컷' + (save.endless.avg != null ? ' · 평균 ' + save.endless.avg + 'ms' : '') + '. ' : '') +
    '앱에서는 이 기록이 전체 랭킹에 올라가요. ' + shown + '</p></div>' +
    gridHTML(top5, bestIndex(top5)) + saveBlockHTML() +
    '<div class="row" style="margin-top:auto"><button class="btn ghost" id="r-home">처음으로</button><button class="btn" id="r-again">다시 도전</button></div>';
  setScreen('result');
  wireBest(top5);
  $('r-home').onclick = () => { sfx.tap(); goTitle(); };
  $('r-again').onclick = () => { sfx.tap(); startEndless(); };
}

// ---------- UI ----------
const OVS = { title: 'ov-title', chap: 'ov-chap', cats: 'ov-cats', pause: 'ov-pause', result: 'ov-result', album: 'ov-album' };
function setScreen(n) {
  screenName = n;
  for (const k in OVS) $(OVS[k]).hidden = k !== n;
  const inGame = n === 'play' || n === 'cut' || n === 'pause';
  $('hud').hidden = !inGame;
  if (n !== 'cut') $('reveal').hidden = true;
  if (!inGame) $('hint').hidden = true;
}
function showHint(a, b) { const h = $('hint'); if (!a) { h.hidden = true; return; } h.innerHTML = a + (b ? '<small>' + b + '</small>' : ''); h.hidden = false; }
function updateHud() {
  if (!play) return;
  const f = $('film');
  if (play.mode === 'stage') {
    $('hud-lbl').innerHTML = '<b>' + play.ch + '-' + play.s + '</b>' + CH[play.ch].name;
    let h = '';
    for (let i = 0; i < CUTS; i++) {
      const r = play.results[i];
      if (r) h += isOk(r.kind) ? '<span class="ok"></span>' : '<span class="bad">×</span>';
      else h += '<span class="' + (i === play.results.length ? 'cur' : '') + '"></span>';
    }
    f.innerHTML = h;
  } else {
    $('hud-lbl').innerHTML = '<b>∞</b>' + CH[play.ch].name;
    let h = '<span class="cnt">' + play.count + '</span>';
    for (let i = 0; i < LIVES; i++) h += i < play.lives ? '<span class="ok"></span>' : '<span class="bad">×</span>';
    f.innerHTML = h;
  }
}
function goTitle() {
  play = null; newDemo(); setScreen('title');
  $('b-endless').disabled = !endlessOpen();
  $('endless-lock').hidden = endlessOpen();
  $('best-line').textContent = save.endless ? '무한 모드 최고 ' + save.endless.count + '컷' : '무한 모드 기록 없음';
  $('b-sound').textContent = save.sound ? '소리 켜짐' : '소리 꺼짐';
  $('b-unlock').textContent = save.all ? '테스트용 해금 끄기' : '테스트용 전체 해금';
}
function goChapters() {
  play = null; newDemo();
  const list = $('chap-list'); list.innerHTML = '';
  for (let c = 1; c <= NCH; c++) {
    const open = chUnlocked(c);
    const el = document.createElement('div');
    el.className = 'chap' + (open ? '' : ' locked');
    let h = '<header><h3><b>' + c + '</b>' + CH[c].name + '</h3><span class="st">★ ' + chStars(c) + '/' + NST * 3 + '</span></header><p>' + (open ? CH[c].line : '챕터 ' + (c - 1) + '에서 별 ' + CH_UNLOCK + '개를 모으면 열려요') + '</p><div class="stgs">';
    for (let s = 1; s <= NST; s++) {
      const st = save.stars[key(c, s)] || 0, un = stUnlocked(c, s);
      h += '<button class="stg' + (st ? ' clear' : '') + '" data-c="' + c + '" data-s="' + s + '"' + (un ? '' : ' disabled') + (open ? ' style="background-image:linear-gradient(rgba(18,16,14,.42),rgba(18,16,14,.42)),url(' + thumb(c, s) + ')"' : '') + ' aria-label="스테이지 ' + c + '-' + s + (st ? ', 별 ' + st + '개' : '') + '">' + c + '-' + s + '<i>' + (st ? '★'.repeat(st) : un ? '·' : '잠김') + '</i></button>';
    }
    el.innerHTML = h + '</div>';
    list.appendChild(el);
  }
  list.querySelectorAll('.stg').forEach(b => b.onclick = () => { sfx.tap(); startStage(+b.dataset.c, +b.dataset.s); });
  setScreen('chap');
}
function goCats() {
  const list = $('cat-list'); list.innerHTML = '';
  for (const k of CAT_ORDER) {
    const c = CATS[k], open = catOpen(k);
    const b = document.createElement('button');
    b.className = 'catc' + (save.cat === k ? ' sel' : ''); b.disabled = !open;
    const pc = document.createElement('canvas'); pc.width = 48; pc.height = 34;
    const g = pc.getContext('2d'); drawCat(g, 20, 30, { mode: 'stand', eyes: 'open', tail: .2 }, c, 0);
    b.appendChild(pc);
    b.insertAdjacentHTML('beforeend', '<b>' + c.name + '</b><span>' + (open ? c.desc : '챕터 ' + c.need + ' 클리어 시 합류') + '</span>');
    b.onclick = () => { sfx.tap(); save.cat = k; persist(); goCats(); };
    list.appendChild(b);
  }
  setScreen('cats');
}
function pauseGame() {
  if (screenName !== 'play') return;
  play.pauseTs = performance.now();
  $('p-sound').textContent = save.sound ? '소리 켜짐' : '소리 꺼짐';
  setScreen('pause');
}
function resumeGame() {
  if (screenName !== 'pause') return;
  newCut();
}

// events
const screenEl = $('screen');
screenEl.addEventListener('pointerdown', e => {
  audio();
  if (e.target.closest('button')) return;
  if (screenName === 'play') { e.preventDefault(); shutter(e.timeStamp); }
  else if (screenName === 'cut' && performance.now() - toastAt > 280) { e.preventDefault(); nextAfterToast(); }
});
window.addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'Enter') {
    if (screenName === 'play') { e.preventDefault(); audio(); shutter(e.timeStamp); }
    else if (screenName === 'cut' && performance.now() - toastAt > 280) { e.preventDefault(); nextAfterToast(); }
  } else if (e.code === 'Escape') { if (screenName === 'play') pauseGame(); else if (screenName === 'pause') resumeGame(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
$('pausebtn').onclick = () => { sfx.tap(); pauseGame(); };
$('p-resume').onclick = () => { sfx.tap(); resumeGame(); };
$('p-restart').onclick = () => { sfx.tap(); if (play.mode === 'stage') startStage(play.ch, play.s); else startEndless(); };
$('p-quit').onclick = () => { sfx.tap(); goTitle(); };
$('p-sound').onclick = () => { save.sound = !save.sound; persist(); $('p-sound').textContent = save.sound ? '소리 켜짐' : '소리 꺼짐'; };
$('b-stage').onclick = () => { sfx.tap(); goChapters(); };
$('b-endless').onclick = () => { sfx.tap(); if (endlessOpen()) startEndless(); };
$('b-cats').onclick = () => { sfx.tap(); goCats(); };
$('b-album').onclick = () => { sfx.tap(); goAlbum(); };
$('b-sound').onclick = () => { save.sound = !save.sound; persist(); goTitle(); sfx.tap(); };
$('b-unlock').onclick = () => { save.all = !save.all; persist(); goTitle(); };
document.querySelectorAll('[data-go="title"]').forEach(b => b.onclick = () => { sfx.tap(); goTitle(); });

// sizing
function fit() {
  const r = $('wrap').getBoundingClientRect();
  let w = r.width, h = r.height - 24;
  if (w / h > 9 / 16) w = h * 9 / 16; else h = w * 16 / 9;
  w = Math.max(200, Math.floor(w)); h = Math.floor(w * 16 / 9);
  screenEl.style.width = w + 'px'; screenEl.style.height = h + 'px';
  screenEl.style.setProperty('--u', (w / 100).toFixed(3) + 'px');
}
window.addEventListener('resize', fit);
fit();
goTitle();
if (document.fonts && document.fonts.load) document.fonts.load('700 13px Silkscreen').catch(() => {});
requestAnimationFrame(frame);

// Test hook: only with ?test in the URL. Lets the flow tests wait for the real jump instead of guessing.
if (new URLSearchParams(location.search).has('test')) {
  window.__cjs = {
    get screen() { return screenName; },
    get jumpStart() { return play && play.cut ? play.cut.jumpStart : null; },
    get shot() { return play && play.cut ? play.cut.shot : null; },
    get play() { return play; },
    get album() { return album; }
  };
}
