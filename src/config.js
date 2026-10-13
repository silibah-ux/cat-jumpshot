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
export const NCH = CH.length - 1, NST = 5;     // chapters, stages per chapter
export const CUTS = 5, CLEAR_OK = 3;           // cuts per stage, successful cuts needed to clear
export const STAR3 = 200, STAR2 = 235;         // stage average ms for 3 / 2 stars
export const CH_UNLOCK = 8;                    // stars in the previous chapter that open the next one
export const LIVES = 3;                        // endless mode: failures allowed
export const ALBUM_MAX = 40;                   // photos kept in the album
export const STAGES = {
  1: [{ f: [0, 0], real: 0, w: [1300, 2300] }, { f: [0, 1], real: .1, w: [1100, 2200] }, { f: [1, 1], real: .2, w: [1000, 2000] }, { f: [1, 2], real: .3, w: [900, 2000] }, { f: [1, 2], real: .4, w: [900, 1900] }],
  2: [{ f: [1, 1], real: .4 }, { f: [1, 2], real: .45 }, { f: [1, 2], real: .5 }, { f: [2, 2], real: .55 }, { f: [2, 3], real: .6 }],
  3: [{ f: [1, 2], real: .55, laundry: 1 }, { f: [1, 2], real: .6, laundry: 1, birds: 1 }, { f: [2, 3], real: .65, laundry: 1, birds: 1 }, { f: [2, 3], real: .7, laundry: 1, birds: 1 }, { f: [2, 3], real: .75, laundry: 1, birds: 1 }],
  4: [{ f: [2, 3], real: .7 }, { f: [2, 3], real: .75, flicker: 1 }, { f: [2, 3], real: .8, flicker: 1 }, { f: [2, 3], real: .85, flicker: 1 }, { f: [3, 3], real: .9, flicker: 1 }]
};
export function stageCfg(ch, s) { return Object.assign({ w: [800, 1800] }, STAGES[ch][s - 1]); }
export function endlessCfg(n) {
  const ch = 1 + Math.floor(n / 6) % NCH;
  return { ch, f: [Math.min(3, Math.floor(n / 6)), Math.min(3, 1 + Math.floor(n / 4))], real: Math.min(.9, .15 + n * .035), w: [Math.max(500, 1100 - n * 25), Math.max(1200, 2200 - n * 40)], laundry: ch === 3 ? 1 : 0, birds: ch === 3 ? 1 : 0, flicker: ch === 4 ? 1 : 0,
    look: 1 + Math.floor((n % 6) * NST / 6) };  // background stage look: time moves on as the run stays in a chapter
}
