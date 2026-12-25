import { pick, $ } from './util.js';
import { ctx } from './canvas.js';
import { W, H, JD, FR, GR, T_PRED, T_LEG, T_GOOD, T_BUTT, CH, NCH, ZONE, LAP, LIVES, ALBUM_MAX, RANK_MAX, PRESSURE, DECOY_X, DECOY_FLEE, REQ, TREAT, ZOOM, isReqCut, runCfg } from './config.js';
import { save, persist, album, storeAlbum } from './storage.js';
import { CATS, CAT_ORDER, drawCat } from './cats.js';
import { catNeed, catOpen, rankSort } from './progress.js';
import { BG } from './backgrounds.js';
import { makeTimeline, makeDecoy, stepDecoy, livePose, shotPose, makeZoom, zoomEnd, zoomHop, zoomPose } from './timeline.js';
import { fx, updateFx, drawDyn, drawPost, drawFinder, STAMP, capture } from './effects.js';
import { audio, sfx } from './audio.js';

// Game state, play flow, screens and input.
// ---------- state ----------
let screenName = 'title';
let play = null;         // current session
let demo = null;         // attract-mode cut on menus
let needCapture = false;
let flash = 0, lastTs = 0, toastAt = 0, toastTimer = null;
const TEST = new URLSearchParams(location.search).has('test');  // ?test: test hook and test-only buttons

function newDemo() { demo = { segs: makeTimeline({ f: [0, 1], real: .4, w: [700, 1500] }), i: 0, segStart: null, jumpStart: null, shot: null, demo: true }; }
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

// The bonus round is on screen (running, paused, or showing its photo sheet).
const inZoom = () => !!(play && play.zoom && (screenName === 'zoom' || screenName === 'strip' || screenName === 'pause'));

function activeCtx() {
  if (play && (screenName === 'play' || screenName === 'cut' || screenName === 'pause' || screenName === 'result')) return { cut: play.cut, ch: play.ch, s: play.cfg.look, cfg: play.cfg };
  const c = runCfg(Math.min(save.reach, LAP - 1));  // menus show the furthest place the player has seen, so home moves on with progress
  return { cut: demo, ch: c.ch, s: c.look, cfg: null };
}

function frame(ts) {
  const dt = Math.min(50, ts - (lastTs || ts)); lastTs = ts;
  if (screenName === 'zoom') stepZoom(ts);
  if (inZoom()) {
    if (screenName === 'zoom') updateFx(null, play.ch, ts, dt);
    drawZoom(screenName === 'pause' ? play.pauseTs : Math.min(ts, play.zoom.start + zoomEnd));
    drawFinder(ctx); drawFlash(dt);
    requestAnimationFrame(frame);
    return;
  }
  const a = activeCtx();
  const frozen = !!(a.cut && a.cut.shot) || screenName === 'pause';
  if (!frozen) updateFx(a.cfg, a.ch, ts, dt);
  if (screenName === 'play') { stepCut(play.cut, ts); if (play.cut.decoy) stepDecoy(play.cut.decoy, ts); }
  else if (!play || screenName === 'title' || screenName === 'cats' || screenName === 'album') stepCut(demo, ts);

  const tDraw = a.cut && a.cut.shot ? a.cut.shot.ts : (screenName === 'pause' ? play.pauseTs : ts);
  ctx.drawImage(BG[a.ch][a.s], 0, 0);
  drawDyn(ctx, a.ch, a.s, tDraw);
  const pal = CATS[save.cat] || CATS.cheese;
  if (a.cut && a.cut.decoy) {
    // Once the real cat jumps, the decoy hops off to the right so the landing spot stays clear.
    const fe = a.cut.jumpStart == null ? -1 : tDraw - a.cut.jumpStart;
    if (fe < 0) { const [dp] = livePose(a.cut.decoy, tDraw); dp.flip = true; drawCat(ctx, DECOY_X, GR, dp, CATS[play.decoyCat], tDraw); }
    else if (DECOY_X + fe * DECOY_FLEE < W + 40) drawCat(ctx, DECOY_X + fe * DECOY_FLEE, GR - 6 * Math.sin(Math.min(1, fe / 300) * Math.PI), { mode: 'jump', p: .5, eyes: 'wide' }, CATS[play.decoyCat], tDraw);
  }
  const [pose, x, y] = a.cut.shot ? shotPose(a.cut.shot) : livePose(a.cut, tDraw);
  drawCat(ctx, x, y, pose, pal, tDraw);
  drawPost(ctx, a.ch);
  if (needCapture && play && a.cut === play.cut) { needCapture = false; const img = capture(); onCaptured(img); }
  drawFinder(ctx);
  drawFlash(dt);
  requestAnimationFrame(frame);
}
function drawFlash(dt) {
  if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + flash.toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt / 160); }
}

// ---------- play flow ----------
function newCut() {
  play.cfg = runCfg(play.count); play.ch = play.cfg.ch;
  if (play.cfg.decoy && !play.decoyCat) {
    const others = CAT_ORDER.filter(k => k !== save.cat), open = others.filter(catOpen);
    play.decoyCat = pick(open.length ? open : others);
  }
  play.zoom = null;
  const req = isReqCut(play.count) ? (play.asked ? pick(['face', 'butt']) : 'butt') : null;  // a run always opens with the odd one
  if (req) play.asked = true;
  play.cut = { req, segs: makeTimeline(play.cfg), i: 0, segStart: null, jumpStart: null, shot: null, decoy: play.cfg.decoy ? makeDecoy() : null };
  if (req) play.cut.segs[0].d += REQ.lead;
  setScreen('play');
  updateHud();
  showReq(req);
  if (play.news) { showHint(play.news[0], play.news[1]); play.news = null; }
}
function startRun() {
  play = { count: 0, lives: LIVES, results: [], ch: 1, news: null, decoyCat: null, treats: 0, treatTold: false, asked: false, zoom: null, zoomNext: false };
  fx.birds.length = 0;
  newCut();
  if (!save.tut) showHint('고양이가 뛰는 순간 탭!', '뛰기 전에 누르면 허공만 찍혀요');
  else showHint('실패 ' + LIVES + '번까지 계속 찍어요', '성공 ' + ZONE + '컷마다 장소가 바뀌어요');
}
// What the hint says when a run enters a new place or a new pressure starts.
const PRESSURE_NOTE = {
  decoy: '건너편 고양이는 뛰지 않아요. 속지 마세요',
  combo: '방해 요소가 겹쳐 나와요',
  long: '웅크린 채로 훨씬 오래 버티기도 해요',
  wide: '기다리는 시간이 들쭉날쭉해져요',
  snap: '웅크리자마자 뛰기도 해요'
};
const placeName = n => (n >= LAP ? '동네 ' : '') + CH[1 + Math.floor(n / ZONE) % NCH].name;
const reachLabel = n => (n >= LAP ? '동네' : CH[1 + Math.floor(n / ZONE)].name) + '까지';
const iGa = w => (w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '이' : '가';  // Korean subject particle
function onSuccess() {
  const before = save.reach;
  play.count++;
  const n = play.count;
  if (n > save.reach) { save.reach = n; persist(); }
  const joined = CAT_ORDER.find(k => CATS[k].need && catNeed(k) === n && before < n && !save.met.includes(k) && !save.all);
  const pressure = Object.keys(PRESSURE).find(k => PRESSURE[k] === n);
  if (n % ZONE === 0) {
    play.zoomNext = true;
    const first = n === LAP ? '동네 한 바퀴 더 · ' + CH[1].name : placeName(n) + ' 도착';
    play.news = [first, joined ? CATS[joined].name + iGa(CATS[joined].name) + ' 합류했어요' : pressure ? PRESSURE_NOTE[pressure] : CH[1 + Math.floor(n / ZONE) % NCH].line];
  } else if (pressure) play.news = ['조심!', PRESSURE_NOTE[pressure]];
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
  showHint('', ''); showReq(null);
  if (!save.tut) { save.tut = true; persist(); }
}
function onMiss(cut, paused) { cut.shot = { kind: 'miss', ts: performance.now(), paused: !!paused }; needCapture = true; }

const LABEL = {
  legend: ['전설 컷!', '완벽한 타이밍이에요', 'legend'],
  good: ['좋은 컷', '조금만 더 빨랐다면 전설', ''],
  butt: ['흑역사 컷', '엉덩이는 확실히 찍혔어요', ''],
  predict: ['너무 빨랐어요', '뛰는 걸 보기 전에 눌렀어요', 'fail'],
  early: ['허공 컷', '아직 안 뛰었어요. 페이크에 속았어요', 'fail'],
  out: ['프레임 밖', '조금 늦었어요. 꼬리만 남았어요', 'fail'],
  miss: ['놓쳤어요', '벌써 착지해버렸어요', 'fail'],
  zoom: ['우다다 네컷', '', '']   // a photo sheet from the bonus round; only ever an album entry
};
// 'predict' (under T_PRED after take-off) is faster than a person can react: it is a guess, so it counts as a failure.
const isOk = k => k === 'legend' || k === 'good' || k === 'butt';

// ---------- photo requests and the treat gauge ----------
const REQ_TEXT = { face: ['얼굴!', '얼굴이 보일 때 바로 찍기'], butt: ['엉덩이!', '조금 참았다가 엉덩이만 찍기'] };
function showReq(k) { const el = $('req'); el.hidden = !k; if (k) el.innerHTML = REQ_TEXT[k][0] + '<small>' + REQ_TEXT[k][1] + '</small>'; }
// A full gauge wipes one failure. With no failure to wipe it stays full and is spent on the next one.
function spendTreats() {
  if (play.treats < TREAT.max || play.lives >= LIVES || play.lives <= 0) return false;
  play.treats -= TREAT.max; play.lives++; sfx.heal();
  return true;
}
// Adds treats and returns the line that tells the player what happened.
function gainTreats(n) {
  const full = play.treats >= TREAT.max;
  play.treats = Math.min(TREAT.max, play.treats + n);
  if (spendTreats()) return '간식이 다 차서 실패 1개를 지웠어요';
  if (full) return '간식이 가득 찼어요';
  sfx.treat();
  const first = !play.treatTold; play.treatTold = true;
  return '간식 +' + n + (first ? ' · ' + TREAT.max + '개면 실패 1개를 지워요' : '');
}
// What a finished cut does to the gauge.
function settleTreats(kind) {
  const req = play.cut.req;
  if (!isOk(kind)) return spendTreats() ? '모아 둔 간식으로 실패를 지웠어요' : '';
  if (req) return kind === REQ.want[req] ? '의뢰 성공! ' + gainTreats(TREAT.req) : '의뢰는 ' + REQ_TEXT[req][0].slice(0, -1) + ' 사진이었어요';
  return kind === 'legend' ? gainTreats(TREAT.legend) : '';
}

// ---------- zoomies (우다다) ----------
function startZoom() {
  play.zoomNext = false; play.zoom = makeZoom(); play.zoom.start = performance.now();
  fx.birds.length = 0;
  setScreen('zoom'); updateHud(); showReq(null);
  showHint('우다다 타임!', '박자에 맞춰 찍어요. 목숨은 줄지 않아요');
}
function stepZoom(ts) {
  const z = play.zoom, e = ts - z.start, beat = Math.floor(e / ZOOM.beat);
  if (e >= zoomEnd) { endZoom(); return; }
  if (beat !== z.beat) { z.beat = beat; if (e < ZOOM.lead + ZOOM.jumps * ZOOM.beat) sfx.beat(e >= ZOOM.lead); }
}
function drawZoom(ts) {
  const e = ts - play.zoom.start, [pose, x, y] = zoomPose(play.zoom, e);
  ctx.drawImage(BG[play.ch][play.cfg.look], 0, 0);
  drawDyn(ctx, play.ch, play.cfg.look, ts);
  drawCat(ctx, x, y, pose, CATS[save.cat] || CATS.cheese, ts);
  drawPost(ctx, play.ch);
  return x;
}
// Every tap uses a film. The scene is redrawn at the moment of the tap, so the photo matches the judgment.
function zoomShutter(t) {
  const z = play.zoom;
  if (!t || t > 1e12) t = performance.now();
  if (z.film <= 0 || t < z.start + ZOOM.lead / 2) return;  // a tap left over from the last screen doesn't cost film
  z.film--;
  const hop = zoomHop(t - z.start), off = Math.abs(drawZoom(t) - ZOOM.cx);
  const kind = hop < 0 ? 'empty' : off <= ZOOM.great ? 'great' : off <= ZOOM.ok ? 'ok' : 'edge';
  z.shots.push({ kind, off, img: capture() });
  flash = .35; sfx.shutter(); updateHud();
  showHint({ great: '한가운데!', ok: '좋아요', edge: '프레임에 걸렸어요', empty: '빈 사진이에요' }[kind], z.film ? '' : '필름을 다 썼어요');
}
function endZoom() {
  const z = play.zoom, keep = z.shots.filter(s => s.kind === 'great' || s.kind === 'ok');
  const best = keep.slice().sort((a, b) => a.off - b.off).slice(0, 4);
  const line = keep.length >= ZOOM.need ? gainTreats(TREAT.zoom) : '';
  showHint('', ''); updateHud();
  $('st-info').innerHTML = '<div class="tsub">' + (keep.length ? ZOOM.film + '장 중 ' + keep.length + '장을 건졌어요' : '이번엔 다 놓쳤어요') + '</div>' + (line ? '<div class="treat">' + line + '</div>' : '');
  $('st-img').removeAttribute('src'); $('st-msg').textContent = '';
  const kb = $('st-keep'); kb.disabled = true; kb.hidden = !keep.length; kb.textContent = '앨범에 담기';
  setScreen('strip'); toastAt = performance.now();
  const where = placeName(play.count - 1);
  makeStrip(z.shots.filter(s => best.includes(s))).then(img => {
    if (!play || play.zoom !== z) return;
    z.sheet = img; $('st-img').src = img; $('st-img').alt = '우다다 사진 ' + best.length + '장';
    kb.disabled = false;
    kb.onclick = () => { $('st-msg').textContent = keepPhoto({ img, ms: null, kind: 'zoom', where }); kb.disabled = true; kb.textContent = '담았어요'; sfx.good(); };
  });
}
// Four photos on one square sheet; missing ones stay as blank film.
async function makeStrip(shots) {
  const s = 192, gap = 12, c = document.createElement('canvas'); c.width = c.height = s * 2 + gap * 3;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, c.width, c.height);
  const imgs = await Promise.all(shots.map(p => loadImg(p.img)));
  for (let i = 0; i < 4; i++) {
    const x = gap + (i % 2) * (s + gap), y = gap + (i >> 1) * (s + gap);
    if (imgs[i]) g.drawImage(imgs[i], x, y, s, s); else { g.fillStyle = '#d9d0c0'; g.fillRect(x, y, s, s); }
  }
  return c.toDataURL('image/png');
}

function onCaptured(img) {
  const sh = play.cut.shot, ok = isOk(sh.kind);
  const where = placeName(play.count);
  play.results.push({ kind: sh.kind, ms: sh.ms, img, where });
  if (ok) onSuccess(); else play.lives--;
  const treat = settleTreats(sh.kind);
  if (sh.kind === 'legend') sfx.legend(); else if (ok) sfx.good(); else sfx.fail();
  updateHud();
  const L = LABEL[sh.kind];
  $('rv-img').src = img;
  $('rv-img').alt = '찍힌 사진: ' + L[0];
  $('rv-info').innerHTML = '<div class="tier ' + L[2] + '">' + L[0] + '</div>' +
    (sh.ms != null ? '<div class="ms">' + sh.ms + '<small>ms</small></div>' : '') +
    '<div class="tsub">' + (sh.paused ? '점프 중에 멈춰서 놓쳤어요' : sh.kind === 'butt' && play.cut.req === 'butt' ? '노린 대로 엉덩이만 찍었어요' : L[1]) + '</div>' +
    (treat ? '<div class="treat">' + treat + '</div>' : '') + '<div class="tnext">탭해서 다음 컷</div>';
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
  if (play.lives <= 0) finishRun(); else if (play.zoomNext) startZoom(); else newCut();
}


let dl = null;
if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { dl = d; refreshSaveButtons(); }).catch(() => {});
function refreshSaveButtons() { document.querySelectorAll('[data-dl]').forEach(b => b.hidden = !dl); }

function bestIndex(list) {
  let bi = -1;
  list.forEach((r, i) => { if (isOk(r.kind) && (bi < 0 || r.ms < list[bi].ms)) bi = i; });
  return bi;  // -1 when no cut succeeded: nothing is marked BEST until the player picks one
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
// Puts a photo in the album and returns the line to show.
function keepPhoto(r) {
  album.unshift({ img: r.img, ms: r.ms == null ? null : r.ms, kind: r.kind, where: r.where, date: STAMP });
  if (album.length > ALBUM_MAX) album.length = ALBUM_MAX;
  const st = storeAlbum();
  return st === 'ok' ? '앨범에 담았어요. 처음 화면의 앨범에서 볼 수 있어요.'
    : st === 'trimmed' ? '앨범에 담았어요. 공간이 부족해 가장 오래된 사진을 정리했어요.'
    : '앨범에 담았어요. 이 브라우저에서는 창을 닫으면 앨범이 비워져요.';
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
    $('r-msg').textContent = keepPhoto(r);
    $('r-keep').disabled = true; $('r-keep').textContent = '담았어요';
    sfx.good();
  };
  $('r-keep').disabled = sel < 0;
  $('r-dl').onclick = () => { if (sel >= 0) saveToDevice(list[sel], $('r-msg')); };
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
  if (!album.length) list.innerHTML = '<p class="empty">아직 담은 사진이 없어요.<br>판이 끝난 뒤 결과 화면에서 베스트컷을 골라 담아보세요.</p>';
  else {
    list.innerHTML = '<div class="album">' + album.map((r, i) => '<button class="shot" data-i="' + i + '"><img alt="' + LABEL[r.kind][0] + '" src="' + r.img + '"><span class="' + (isOk(r.kind) ? '' : r.kind === 'zoom' ? 'z' : 'f') + '">' + (r.ms != null && isOk(r.kind) ? r.ms + 'ms' : LABEL[r.kind][0]) + '</span></button>').join('') + '</div>';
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
function finishRun() {
  const okR = play.results.filter(r => isOk(r.kind));
  const avg = okR.length ? Math.round(okR.reduce((a, r) => a + r.ms, 0) / okR.length) : null;
  const prev = save.endless;
  const better = !prev || play.count > prev.count || (play.count === prev.count && avg != null && (prev.avg == null || avg < prev.avg));
  if (better && play.count > 0) { save.endless = { count: play.count, avg }; persist(); }
  let rankPos = 0;
  if (play.count > 0) {
    const run = { count: play.count, avg, cat: save.cat, date: STAMP, t: Date.now() };
    save.runs.push(run); save.runs.sort(rankSort);
    if (save.runs.length > RANK_MAX) save.runs.length = RANK_MAX;
    rankPos = save.runs.indexOf(run) + 1; persist();
  }
  const top5 = okR.length ? okR.slice().sort((a, b) => a.ms - b.ms).slice(0, 5) : play.results.slice(-5);
  const shown = okR.length ? '아래는 가장 빨랐던 ' + top5.length + '컷이에요.' : '아래는 마지막으로 찍은 ' + top5.length + '장이에요.';
  const o = $('ov-result');
  const next = play.count < LAP ? ZONE - play.count % ZONE : 0;
  o.innerHTML = '<div class="res-head"><p class="eyebrow">' + (play.count ? reachLabel(play.count) + ' 갔어요' : '이번엔 한 컷도 못 건졌어요') + '</p>' +
    '<div class="big">' + play.count + '컷 찍음</div>' +
    (better && play.count > 0 && prev ? '<span class="badge">새 기록</span>' : '') +
    '<div class="stat">' + (avg != null ? '평균 <em>' + avg + 'ms</em>' : '성공한 컷이 없어요') + '</div>' +
    '<p class="note">' + (save.endless ? '내 최고 기록 ' + save.endless.count + '컷' + (save.endless.avg != null ? ' · 평균 ' + save.endless.avg + 'ms' : '') + '. ' : '') +
    (next ? '다음 장소까지 ' + next + '컷 남았었어요. ' : '') + (rankPos ? '내 랭킹 ' + rankPos + '위에 올랐어요. ' : '') + (play.count ? '기록은 이 기기에 저장돼요. ' : '') + shown + '</p></div>' +
    gridHTML(top5, bestIndex(top5)) + saveBlockHTML() +
    '<div class="row" style="margin-top:auto"><button class="btn ghost" id="r-home">처음으로</button><button class="btn" id="r-again">다시 도전</button></div>';
  setScreen('result');
  wireBest(top5);
  $('r-home').onclick = () => { sfx.tap(); goTitle(); };
  $('r-again').onclick = () => { sfx.tap(); startRun(); };
}

// ---------- UI ----------
const OVS = { title: 'ov-title', cats: 'ov-cats', pause: 'ov-pause', result: 'ov-result', album: 'ov-album', rank: 'ov-rank' };
function goRank() {
  const list = $('rank-list'), runs = save.runs || [];
  if (!runs.length) list.innerHTML = '<p class="empty">아직 기록이 없어요.<br>한 판을 끝내면 여기에 올라가요.</p>';
  else list.innerHTML = '<ol class="rank">' + runs.map((r, i) =>
    '<li class="' + (i === 0 ? 'top' : '') + '"><span class="no">' + (i + 1) + '</span>' +
    '<span class="who"><b>' + r.count + '컷</b><small>' + reachLabel(r.count) + ' · ' + (CATS[r.cat] || CATS.cheese).name + '</small></span>' +
    '<span class="avg">' + (r.avg != null ? r.avg + 'ms' : '-') + '<small>' + (r.date || '이전 기록') + '</small></span></li>').join('') + '</ol>';
  setScreen('rank');
}
function setScreen(n) {
  screenName = n;
  for (const k in OVS) $(OVS[k]).hidden = k !== n;
  const inGame = n === 'play' || n === 'cut' || n === 'pause' || n === 'zoom' || n === 'strip';
  $('strip').hidden = n !== 'strip';
  if (n !== 'play' && n !== 'pause') $('req').hidden = true;
  $('hud').hidden = !inGame;
  if (n !== 'cut') $('reveal').hidden = true;
  if (!inGame) $('hint').hidden = true;
}
function showHint(a, b) { const h = $('hint'); if (!a) { h.hidden = true; return; } h.innerHTML = a + (b ? '<small>' + b + '</small>' : ''); h.hidden = false; }
function updateHud() {
  if (!play) return;
  const z = play.zoom;  // the bonus round still belongs to the place just finished
  $('hud-lbl').innerHTML = z ? placeName(play.count - 1) + '<span class="film">필름 ' + z.film + '장</span>' : '<b>∞</b>' + placeName(play.count);
  let h = '<span class="cnt">' + play.count + '</span>';
  for (let i = 0; i < LIVES; i++) h += i < play.lives ? '<span class="ok"></span>' : '<span class="bad">×</span>';
  $('film').innerHTML = h;
  $('treats').innerHTML = Array.from({ length: TREAT.max }, (_, i) => '<i' + (i < play.treats ? ' class="on"' : '') + '></i>').join('');
  $('treats').setAttribute('aria-label', '간식 ' + play.treats + ' / ' + TREAT.max);
}
function goTitle() {
  play = null; newDemo(); setScreen('title');
  $('best-line').textContent = save.endless ? '최고 기록 ' + save.endless.count + '컷 · ' + reachLabel(save.endless.count) : '아직 기록이 없어요';
  $('b-sound').textContent = save.sound ? '소리 켜짐' : '소리 꺼짐';
  $('b-unlock').hidden = !TEST && !save.all;  // test helper: shown with ?test, or while it is on so it can be turned off
  $('b-unlock').textContent = save.all ? '테스트용 해금 끄기' : '테스트용 전체 해금';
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
    b.insertAdjacentHTML('beforeend', '<b>' + c.name + '</b><span>' + (open ? c.desc : CH[c.need + 1].name + '에 처음 도착하면 합류 (' + catNeed(k) + '컷)') + '</span>');
    b.onclick = () => { sfx.tap(); save.cat = k; persist(); goCats(); };
    list.appendChild(b);
  }
  setScreen('cats');
}
function pauseGame() {
  if (screenName !== 'play' && screenName !== 'zoom') return;
  play.pauseTs = performance.now();
  $('p-sound').textContent = save.sound ? '소리 켜짐' : '소리 꺼짐';
  setScreen('pause');
}
// Resume the same cut where it stopped. Pausing mid-jump counts as a miss, so pausing can't re-roll a cut.
function resumeGame() {
  if (screenName !== 'pause') return;
  const cut = play.cut, gap = performance.now() - play.pauseTs;
  if (play.zoom) { play.zoom.start += gap; setScreen('zoom'); return; }
  if (cut.segStart != null) cut.segStart += gap;
  if (cut.decoy && cut.decoy.segStart != null) cut.decoy.segStart += gap;
  setScreen('play');
  if (cut.jumpStart == null || cut.shot) return;
  if (cut.segs[cut.i].k === 'jump') { const now = performance.now(); cut.i++; cut.segStart = now; cut.jumpStart = now - JD; onMiss(cut, true); }
  else cut.jumpStart += gap;
}

// events
const screenEl = $('screen');
screenEl.addEventListener('pointerdown', e => {
  audio();
  if (e.target.closest('button')) return;
  if (screenName === 'play') { e.preventDefault(); shutter(e.timeStamp); }
  else if (screenName === 'zoom') { e.preventDefault(); zoomShutter(e.timeStamp); }
  else if (screenName === 'strip' && performance.now() - toastAt > 700) { e.preventDefault(); newCut(); }
  else if (screenName === 'cut' && performance.now() - toastAt > 280) { e.preventDefault(); nextAfterToast(); }
});
window.addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'Enter') {
    if (screenName === 'play') { e.preventDefault(); audio(); shutter(e.timeStamp); }
    else if (screenName === 'zoom') { e.preventDefault(); audio(); if (!e.repeat) zoomShutter(e.timeStamp); }
    else if (screenName === 'strip' && !(e.target.closest && e.target.closest('button')) && performance.now() - toastAt > 700) { e.preventDefault(); newCut(); }
    else if (screenName === 'cut' && performance.now() - toastAt > 280) { e.preventDefault(); nextAfterToast(); }
  } else if (e.code === 'Escape') { if (screenName === 'play' || screenName === 'zoom') pauseGame(); else if (screenName === 'pause') resumeGame(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
$('pausebtn').onclick = () => { sfx.tap(); pauseGame(); };
$('p-resume').onclick = () => { sfx.tap(); resumeGame(); };
$('p-restart').onclick = () => { sfx.tap(); startRun(); };
$('p-quit').onclick = () => { sfx.tap(); goTitle(); };
$('p-sound').onclick = () => { save.sound = !save.sound; persist(); $('p-sound').textContent = save.sound ? '소리 켜짐' : '소리 꺼짐'; };
$('b-start').onclick = () => { sfx.tap(); startRun(); };
$('b-cats').onclick = () => { sfx.tap(); goCats(); };
$('b-album').onclick = () => { sfx.tap(); goAlbum(); };
$('b-rank').onclick = () => { sfx.tap(); goRank(); };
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
if (TEST) {
  window.__cjs = {
    get screen() { return screenName; },
    get jumpStart() { return play && play.cut ? play.cut.jumpStart : null; },
    get shot() { return play && play.cut ? play.cut.shot : null; },
    get play() { return play; },
    get album() { return album; },
    get save() { return save; },
    // Jump ahead in the current run (tests only): the next success counts as cut n + 1.
    skipTo(n) { if (play) play.count = n; },
    // Swap the request on the current cut, or drop it with null.
    setReq(k) { if (play && play.cut) { play.cut.req = k; showReq(k); } },
    zoomRule: ZOOM,
    // Run the bonus round out without waiting for every hop.
    skipZoom() { if (screenName === 'zoom') play.zoom.start = performance.now() - zoomEnd; }
  };
}
