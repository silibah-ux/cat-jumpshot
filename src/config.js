// Game rules. The web prototype is the source of truth: change numbers here, then sync the planning doc.
export const W = 180, H = 320;
// Photo frame sits dead centre. The flight is the original 480 ms arc moved with the frame (+23, -8),
// cut short where it meets a higher landing ledge so the cat still lands on screen.
// At any ms the cat sits in the frame exactly as before, so photos still match the judgment tiers below.
export const FR = { x: (W - 64) / 2, y: (H - 64) / 2, s: 64 };
export const START_X = 39, GL = 202, LAND_X = 170, GR = 173, JD = 408, ARC = 24.5;
export const T_PRED = 100, T_LEG = 185, T_GOOD = 240, T_BUTT = 300;

export const CH = [null,
  { name: '거실', line: '오늘도 소파에서 캣타워로.' },
  { name: '부엌', line: '식탁에서 냉장고 위로, 간식 냄새를 따라.' },
  { name: '베란다', line: '처음 맡는 바깥 공기. 빨래가 펄럭인다.' },
  { name: '지붕', line: '달빛 아래, 동네에서 가장 높은 점프.' }
];
export const NCH = CH.length - 1, NST = 5;     // places, background looks per place (time of day moves on)
export const ZONE = 6;                         // successful cuts spent in each place
export const LAP = ZONE * NCH;                 // one trip through every place (24 cuts); the run then loops as "동네"
export const LIVES = 3;                        // failures allowed in a run
export const ALBUM_MAX = 40;                   // photos kept in the album
export const RANK_MAX = 10;                    // runs kept in the ranking
// The base curve tops out at LAP. From these success counts on, one more pressure is added and stays on.
export const PRESSURE = { decoy: 24, combo: 30, long: 36, wide: 42, snap: 48 };
// Fakes per cut: the count stays a random range so counting fakes never tells which crouch is real.
// Fakes stay few: none for the first cuts, then at most one, at most two after a full lap. The crouch carries the difficulty.
export const FAKES = { oneAt: 6, twoAt: 24 };
// Crouch hold: the cat crouches, then jumps after a random hold (ms). The range widens from cut 0 to CROUCH.span,
// so the jump moment gets harder to read. 'long' adds CROUCH.longAdd to the top; 'snap' lets the hold drop to CROUCH_MIN.
export const CROUCH = { lo0: 550, lo1: 320, hi0: 1000, hi1: 2600, span: 42, longAdd: 1400 };
export const CROUCH_MIN = 260;                 // crouch never shorter than this (ms): the crouch pose itself takes 200 ms
export const WIDE_WAIT = [300, 2500];          // 'wide': idle range, so the rhythm can't be learned
export const DECOY_X = 152;                    // 'decoy': a second cat on the landing ledge (top y = GR), facing the jumper
export const DECOY_FLEE = .16;                 // when the real cat jumps, the decoy hops off to the right at this speed (px/ms) to clear the landing spot
// Photo requests: the last cut of every REQ.every asks for one kind of photo. 'face' wants a legend cut, 'butt' wants
// a late one. Missing the request only loses the treats, never a life. lead = extra idle time to read the request.
export const REQ = { every: 3, lead: 900, want: { face: 'legend', butt: 'butt' } };
export const isReqCut = n => n % REQ.every === REQ.every - 1;
// Treat gauge: a full gauge wipes one failure. On a request cut only the request pays.
export const TREAT = { max: 8, legend: 1, req: 2, zoom: 2 };
// Zoomies (우다다): bonus round after every ZONE cuts, before leaving the place. The cat hops back and forth on a steady
// beat (ms). Every tap uses one film, no lives are lost and nothing counts toward the record.
// Photos are judged by how far the cat is from cx (px): within 'great' or 'ok' is a keeper; 'need' keepers earn the treats.
export const ZOOM = { jumps: 8, film: 8, beat: 900, lead: 1800, tail: 500, cx: 88, great: 14, ok: 30, need: 4 };
function crouchRange(n, on) {
  const k = Math.min(1, n / CROUCH.span);
  let lo = CROUCH.lo0 + (CROUCH.lo1 - CROUCH.lo0) * k, hi = CROUCH.hi0 + (CROUCH.hi1 - CROUCH.hi0) * k;
  if (on('long')) hi += CROUCH.longAdd;
  if (on('snap')) lo = CROUCH_MIN;
  return [lo, hi];
}
// Settings for the cut after n successful cuts.
export function runCfg(n) {
  const ch = 1 + Math.floor(n / ZONE) % NCH, on = k => n >= PRESSURE[k];
  return {
    ch, lap: Math.floor(n / LAP),
    f: [0, n < FAKES.oneAt ? 0 : n < FAKES.twoAt ? 1 : 2], real: Math.min(.9, .15 + n * .035),
    cr: crouchRange(n, on),
    w: on('wide') ? WIDE_WAIT : [Math.max(500, 1100 - n * 25), Math.max(1200, 2200 - n * 40)],
    laundry: ch === 3 ? 1 : 0, birds: ch === 3 || on('combo') ? 1 : 0, flicker: ch === 4 || on('combo') ? 1 : 0,
    decoy: on('decoy') ? 1 : 0,
    look: 1 + Math.floor((n % ZONE) * NST / ZONE)  // background look: time moves on while the run stays in a place
  };
}
