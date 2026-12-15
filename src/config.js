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
// The base curve tops out at LAP. From these success counts on, one more pressure is added and stays on.
export const PRESSURE = { decoy: 24, combo: 30, quick: 36, wide: 42, more: 48 };
// Fakes per cut: the count stays a random range so counting fakes never tells which crouch is real.
export const FAKES = { min: 1, max: 3, extraMax: 3 };   // 'more': max +1 at 48, then +1 per lap (24 cuts), up to max + extraMax
export const QUICK_CROUCH = .6;                // 'quick': crouch (the jump tell) lasts this much of its usual length
export const CROUCH_MIN = 260;                 // crouch never shorter than this (ms): the crouch pose itself takes 200 ms
export const WIDE_WAIT = [300, 1800];          // 'wide': idle range, so the rhythm can't be learned (2500 made late cuts drag)
export const GAP_FAKES = 3;                    // past this many fakes, the pauses between fakes shrink so a cut doesn't drag
export const DECOY_X = 152;                    // 'decoy': a second cat on the landing ledge (top y = GR), facing the jumper
export const DECOY_FLEE = .16;                 // when the real cat jumps, the decoy hops off to the right at this speed (px/ms) to clear the landing spot
// Settings for the cut after n successful cuts.
export function runCfg(n) {
  const ch = 1 + Math.floor(n / ZONE) % NCH, on = k => n >= PRESSURE[k];
  return {
    ch, lap: Math.floor(n / LAP),
    f: [Math.min(FAKES.min, Math.floor(n / 6)), Math.min(FAKES.max, 1 + Math.floor(n / 4)) + (on('more') ? Math.min(FAKES.extraMax, 1 + Math.floor((n - PRESSURE.more) / LAP)) : 0)], real: Math.min(.9, .15 + n * .035),
    w: on('wide') ? WIDE_WAIT : [Math.max(500, 1100 - n * 25), Math.max(1200, 2200 - n * 40)],
    laundry: ch === 3 ? 1 : 0, birds: ch === 3 || on('combo') ? 1 : 0, flicker: ch === 4 || on('combo') ? 1 : 0,
    decoy: on('decoy') ? 1 : 0, crouch: on('quick') ? QUICK_CROUCH : 1,
    look: 1 + Math.floor((n % ZONE) * NST / ZONE)  // background look: time moves on while the run stays in a place
  };
}
