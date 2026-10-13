import { R } from './util.js';
import { W, H, NCH, NST } from './config.js';

// ---------- backgrounds ----------
// Each chapter keeps its room and furniture (the platforms are gameplay coordinates);
// each stage changes the time of day, weather and small props. BG[ch][s] is pre-drawn once.
export function mk(fn) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); fn(g); return c; }
export function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
// Stepped (pixel) disc.
export function disc(g, cx, cy, r, c) { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); R(g, cx - w, cy + dy, w * 2, 1, c); } }
// Pixel line from (x, y) at angle a (radians, 0 = up, clockwise).
export function ray(g, x, y, a, len, c) { for (let i = 0; i <= len; i++) R(g, Math.round(x + Math.sin(a) * i), Math.round(y - Math.cos(a) * i), 1, 1, c); }
export function cloud(g, x, y, w, c) { R(g, x, y + 3, w, 5, c); R(g, x + 4, y, w - 12, 4, c); R(g, x + Math.round(w * .4), y - 3, Math.round(w * .35), 4, c); }

export const LIVING = [
  { look: '아침', sky: ['#a9d4ea', '#c6e3ef'], leaf: ['#8fb98a', '#7aa877'], wall: '#e8d6b9', stripe: '#e0caa8', floor: ['#a8744a', '#946541'], beam: 'rgba(255,244,214,.2)', beamLen: 70 },
  { look: '한낮', sky: ['#8cc8ec', '#b8e0f2'], leaf: ['#8fb98a', '#7aa877'], wall: '#eadbc0', stripe: '#e2cdab', floor: ['#a8744a', '#946541'], beam: 'rgba(255,250,232,.16)', beamLen: 48, yarn: 1 },
  { look: '오후', sky: ['#9fcbe4', '#d8e5d6'], leaf: ['#86ad7e', '#72a06e'], wall: '#e8d4b4', stripe: '#dfc6a2', floor: ['#a8744a', '#946541'], beam: 'rgba(255,228,170,.22)', beamLen: 86, plant: 1 },
  { look: '노을', sky: ['#ef9d6a', '#f6c98e'], leaf: ['#7d8f6a', '#6c7f5c'], wall: '#e4c8a8', stripe: '#dab894', floor: ['#a46c44', '#8f5f3d'], beam: 'rgba(255,160,100,.24)', beamLen: 96, plant: 1, yarn: 1 },
  { look: '밤', sky: ['#1d2546', '#2a3560'], leaf: ['#2d3b3a', '#26332f'], wall: '#a99a86', stripe: '#a0907b', floor: ['#86603f', '#765436'], moon: 1, lamp: 1, plant: 1 }
];
export function bgLiving(g, L) {
  R(g, 0, 0, W, H, L.wall);
  for (let x = 4; x < W; x += 14) R(g, x, 0, 2, 262, L.stripe);
  R(g, 92, 34, 74, 92, '#fbf3e4'); R(g, 96, 38, 66, 84, L.sky[0]); R(g, 96, 96, 66, 26, L.sky[1]);
  if (L.moon) { R(g, 142, 48, 6, 6, '#f6eec9'); R(g, 141, 49, 8, 4, '#f6eec9'); for (const [x, y] of [[104, 46], [120, 58], [154, 70], [110, 80]]) R(g, x, y, 1, 1, '#fff6d8'); }
  R(g, 100, 98, 18, 24, L.leaf[0]); R(g, 104, 92, 10, 8, L.leaf[0]); R(g, 138, 102, 22, 20, L.leaf[1]);
  R(g, 128, 38, 2, 84, '#fbf3e4'); R(g, 96, 78, 66, 2, '#fbf3e4');
  R(g, 86, 30, 8, 96, '#c97f5d'); R(g, 164, 30, 8, 96, '#c97f5d'); R(g, 84, 28, 90, 3, '#7b5a45');
  if (L.beam) for (let i = 0; i < L.beamLen; i++) R(g, 49 + (i >> 1), 124 + i, 46, 1, L.beam);
  R(g, 18, 58, 38, 30, '#7b5a45'); R(g, 20, 60, 34, 26, '#efe3cc'); R(g, 24, 72, 12, 12, '#e9a066'); R(g, 34, 66, 14, 16, '#8fb0c8');
  R(g, 0, 262, W, 58, L.floor[0]); for (let y = 271; y < H; y += 9) R(g, 0, y, W, 1, L.floor[1]);
  R(g, 0, 262, W, 3, '#f1e6d3');
  R(g, 46, 292, 96, 16, '#c9645a'); R(g, 50, 295, 88, 10, '#d98a6a');
  if (L.lamp) { // floor lamp left of the sofa
    disc(g, 12, 172, 22, 'rgba(255,214,140,.08)'); disc(g, 12, 172, 13, 'rgba(255,214,140,.10)');
    R(g, 11, 178, 2, 84, '#4a3a2e'); R(g, 6, 260, 12, 2, '#4a3a2e'); R(g, 5, 166, 14, 12, '#f2d9a0'); R(g, 5, 176, 14, 2, '#d8b878');
  }
  if (L.plant) { R(g, 104, 250, 12, 12, '#b9704a'); R(g, 106, 238, 3, 12, L.leaf[1]); R(g, 110, 232, 3, 18, L.leaf[0]); R(g, 114, 240, 3, 10, L.leaf[1]); }
  if (L.yarn) { disc(g, 88, 258, 4, '#d96a8a'); R(g, 86, 256, 4, 1, '#f0a0b8'); R(g, 92, 261, 10, 1, '#d96a8a'); }
  // sofa (start, top y=202) and cat tower (landing, top y=173)
  R(g, 23, 202, 34, 60, '#6f8f7a'); R(g, 23, 202, 34, 3, '#89a992');
  R(g, 23, 230, 46, 32, '#5f7f6a'); R(g, 23, 230, 46, 3, '#7b9b85'); R(g, 53, 220, 16, 42, '#56735f');
  R(g, 26, 262, 4, 6, '#4a3528'); R(g, 61, 262, 4, 6, '#4a3528');
  R(g, 138, 173, 42, 8, '#d9c4a0'); R(g, 138, 173, 42, 2, '#ece0c4');
  R(g, 152, 181, 9, 81, '#c9a77c'); for (let y = 183; y < 262; y += 3) R(g, 152, y, 9, 1, '#b38f62');
  R(g, 134, 256, 46, 6, '#d9c4a0');
  R(g, 143, 181, 1, 14, '#7b5a45'); R(g, 141, 195, 5, 5, '#e05a4a');
  if (L.moon) R(g, 0, 0, W, H, 'rgba(20,24,52,.18)'); // night: the whole room a shade darker
}

export const KITCHEN = [
  { look: '아침', hour: 8, wall: '#f1eee6', grout: '#dcd6c9', tile: ['#d8cfbd', '#c4b8a1'], item: [83, 108, 6, 8, '#b7c9a0'] },
  { look: '점심', hour: 12, wall: '#f3efe4', grout: '#ddd6c7', tile: ['#d8cfbd', '#c4b8a1'], item: [82, 110, 10, 6, '#d9a35a'] },
  { look: '간식', hour: 15, wall: '#f2ece0', grout: '#dcd3c2', tile: ['#d8cfbd', '#c4b8a1'], item: [83, 104, 8, 12, '#e05a4a'] },
  { look: '저녁', hour: 18, wall: '#ece2d2', grout: '#d6cbb8', tile: ['#d2c6b1', '#bdb098'], item: [81, 111, 11, 5, '#f2f2ee'], lamp: 1 },
  { look: '밤', hour: 22, wall: '#c9c3b8', grout: '#b6afa3', tile: ['#b3aa99', '#a09684'], item: [81, 111, 11, 5, '#d6d6d0'], lamp: 1 }
];
export function bgKitchen(g, L) {
  R(g, 0, 0, W, H, L.wall);
  for (let x = 0; x < W; x += 10) R(g, x, 72, 1, 190, L.grout);
  for (let y = 72; y < 262; y += 10) R(g, 0, y, W, 1, L.grout);
  R(g, 0, 16, W, 56, '#7fa7a0'); R(g, 0, 68, W, 4, '#668d86');
  for (const x of [45, 90, 135]) R(g, x, 16, 2, 52, '#668d86');
  for (const x of [38, 52, 83, 97, 128, 142]) R(g, x, 46, 2, 9, '#ece4cf');
  R(g, 40, 116, 52, 3, '#a5683f'); R(g, 44, 103, 8, 13, '#cfe0d8'); R(g, 56, 106, 8, 10, '#e9c27a'); R(g, 69, 101, 11, 15, '#d98a6a');
  R(g, L.item[0], L.item[1], L.item[2], L.item[3], L.item[4]);
  // wall clock: the hour tells the stage's time of day
  disc(g, 18, 96, 8, '#7b5a45'); disc(g, 18, 96, 7, '#fbf8f2');
  ray(g, 18, 96, 0, 6, '#2b241c'); ray(g, 18, 96, (L.hour % 12) / 12 * Math.PI * 2, 4, '#2b241c');
  if (L.lamp) { disc(g, 112, 118, 34, 'rgba(255,220,150,.08)'); disc(g, 112, 116, 18, 'rgba(255,220,150,.10)'); }
  R(g, 112, 72, 1, 30, '#4b4b4b'); R(g, 104, 102, 17, 7, '#e8b04a'); R(g, 106, 109, 13, 1, L.lamp ? '#fff4c8' : '#f7df9c');
  for (let y = 262; y < H; y += 10) for (let x = 0; x < W; x += 10) R(g, x, y, 10, 10, ((x + y) / 10) % 2 ? L.tile[0] : L.tile[1]);
  // table (start, top y=202), chair, fridge (landing, top y=173)
  R(g, 23, 202, 38, 5, '#a5683f'); R(g, 23, 202, 38, 1, '#c38451'); R(g, 27, 207, 4, 55, '#8c5734'); R(g, 53, 207, 4, 55, '#8c5734');
  R(g, 67, 214, 4, 48, '#8c5734'); R(g, 67, 234, 18, 4, '#a5683f'); R(g, 81, 238, 4, 24, '#8c5734');
  R(g, 138, 173, 42, 89, '#dfe6ea'); R(g, 138, 173, 42, 2, '#f6fafb'); R(g, 138, 205, 42, 1, '#b5bfc5');
  R(g, 141, 180, 2, 18, '#9aa6ad'); R(g, 141, 212, 2, 32, '#9aa6ad');
  R(g, 160, 184, 4, 4, '#e05a4a'); R(g, 169, 188, 4, 4, '#4a90c8'); R(g, 158, 214, 9, 11, '#fffdf7'); R(g, 160, 217, 5, 1, '#9aa6ad'); R(g, 160, 220, 4, 1, '#9aa6ad');
  if (L.hour >= 22) R(g, 0, 0, W, H, 'rgba(20,24,52,.16)');
}

export const BALCONY = [
  { look: '맑은 아침', sky: ['#8cc6e6', '#98cdea', '#a6d4ec', '#b5dbef', '#c4e3f1', '#d4eaf2'], trees: '#a9c4b8', wall: '#c8ced6', top: '#dde1e6', win: '#9fb0bf', lit: .2, litC: '#e7d6a3', floor: ['#bfb6a6', '#a99f8e'] },
  { look: '흐린 낮', sky: ['#a9c0cf', '#b2c7d4', '#bccfd9', '#c6d6de', '#d0dde3', '#dae4e8'], trees: '#a3b8ae', wall: '#c4c9cf', top: '#d6dade', win: '#9eabb6', lit: .15, litC: '#e7d6a3', floor: ['#b9b1a3', '#a49b8c'], clouds: [[6, 18, 50, '#eef2f4'], [66, 38, 62, '#e6ecef'], [128, 12, 46, '#eef2f4'], [30, 60, 40, '#e2e9ec']] },
  { look: '바람 부는 오후', sky: ['#6fb3e0', '#7cbbe4', '#8cc3e7', '#9dcbea', '#afd4ec', '#c2ddee'], trees: '#9fbcae', wall: '#c8ced6', top: '#dde1e6', win: '#9fb0bf', lit: .15, litC: '#e7d6a3', floor: ['#bfb6a6', '#a99f8e'], streaks: [[0, 22, 70], [84, 34, 96], [24, 54, 58], [110, 72, 70]] },
  { look: '노을', sky: ['#f08a4b', '#f39a58', '#f5ab6a', '#f5bd83', '#f2cd9e', '#ead8bd'], trees: '#9a9a7a', wall: '#cdbfb3', top: '#e2d4c6', win: '#a49a9a', lit: .4, litC: '#ffd27a', floor: ['#b8a594', '#a29080'] },
  { look: '해질녘', sky: ['#3f3a6e', '#4f4479', '#665083', '#835e8a', '#a46f8c', '#c3858c'], trees: '#5e6378', wall: '#8b8ca3', top: '#a2a3b8', win: '#6c6f88', lit: .6, litC: '#ffd27a', floor: ['#8f8896', '#7d7684'] }
];
export function bgBalcony(g, L) {
  L.sky.forEach((c, i) => R(g, 0, i * 22, W, 22, c)); R(g, 0, 132, W, 188, L.sky[5]);
  if (L.clouds) for (const [x, y, w, c] of L.clouds) cloud(g, x, y, w, c);
  if (L.streaks) for (const [x, y, w] of L.streaks) { R(g, x, y, w, 2, 'rgba(255,255,255,.55)'); R(g, x + 8, y + 3, w - 20, 1, 'rgba(255,255,255,.35)'); }
  const rnd = seeded(7);
  for (let x = -4; x < W; x += 6) { const h = 8 + Math.floor(rnd() * 10); R(g, x, 118 - h, 7, h + 10, L.trees); }
  const blocks = [[0, 126, 34], [36, 138, 30], [70, 122, 36], [110, 132, 30], [144, 118, 40]];
  for (const [x, y, w] of blocks) {
    R(g, x, y, w, H - y, L.wall); R(g, x, y, w, 2, L.top);
    for (let yy = y + 6; yy < 300; yy += 9) for (let xx = x + 3; xx < x + w - 3; xx += 6) R(g, xx, yy, 3, 4, rnd() < L.lit ? L.litC : L.win);
  }
  R(g, 0, 262, W, 58, L.floor[0]); for (let x = 0; x < W; x += 12) R(g, x, 262, 1, 58, L.floor[1]);
  // railing (start, top y=202), air conditioner (landing, top y=173), pot
  R(g, 23, 205, 36, 57, 'rgba(90,100,110,.15)');
  for (let x = 25; x < 59; x += 5) R(g, x, 205, 2, 57, '#6d7b86');
  R(g, 23, 202, 37, 3, '#7f8d98'); R(g, 23, 202, 37, 1, '#a7b4bd');
  R(g, 138, 173, 42, 40, '#e8e8e2'); R(g, 138, 173, 42, 2, '#f8f8f4');
  R(g, 146, 180, 24, 26, '#c9cac4'); for (let i = 0; i < 4; i++) R(g, 146, 182 + i * 6, 24, 2, '#a7a8a2');
  R(g, 142, 213, 3, 49, '#8b8f93'); R(g, 172, 213, 3, 49, '#8b8f93');
  R(g, 75, 248, 14, 14, '#b9704a'); R(g, 77, 236, 3, 12, '#6f9a5a'); R(g, 81, 232, 3, 16, '#7aa865'); R(g, 85, 238, 3, 10, '#6f9a5a');
  if (L.lit >= .6) R(g, 138, 173, 42, 89, 'rgba(40,30,70,.18)');
}

export const ROOF = [
  { look: '초저녁', sky: ['#202a55', '#26315e', '#2d3867', '#353f70', '#3e4779', '#484f82'], moon: 6, lit: .5, stars: 25 },
  { look: '반달', sky: ['#141932', '#181e3b', '#1d2444', '#232a4d', '#2a3257', '#323a62'], moon: 10, lit: .38, stars: 60 },
  { look: '깊은 밤', sky: ['#0b0f24', '#0f1430', '#13193a', '#181f44', '#1e254e', '#252c58'], moon: 15, lit: .22, stars: 95 },
  { look: '구름 낀 밤', sky: ['#171c35', '#1b213e', '#202747', '#262d50', '#2c345a', '#343c64'], moon: 20, lit: .3, stars: 30, clouds: 1 },
  { look: '보름달', sky: ['#18204a', '#1d2652', '#232c5b', '#2a3364', '#323b6e', '#3b4378'], moon: 'full', lit: .32, stars: 70 }
];
export function bgRoof(g, L) {
  L.sky.forEach((c, i) => R(g, 0, i * 30, W, 30, c)); R(g, 0, 180, W, 140, L.sky[5]);
  const st = seeded(42);
  for (let i = 0; i < L.stars; i++) R(g, Math.floor(st() * W), Math.floor(st() * 150), 1, 1, st() > .7 ? '#fff6d8' : '#9aa3cf');
  if (L.moon === 'full') { disc(g, 142, 42, 15, 'rgba(246,238,201,.10)'); disc(g, 142, 42, 11, '#f6eec9'); R(g, 136, 38, 4, 3, '#e3d8ad'); R(g, 145, 46, 3, 3, '#e3d8ad'); R(g, 141, 34, 2, 2, '#e3d8ad'); }
  else {
    R(g, 134, 34, 16, 16, '#f6eec9'); R(g, 132, 36, 20, 12, '#f6eec9'); R(g, 139, 38, 3, 3, '#e3d8ad'); R(g, 144, 44, 2, 2, '#e3d8ad');
    // phase: cover the moon with its own shape in sky colour, shifted left (L.moon = lit columns)
    if (L.moon < 20) { const dx = -L.moon; R(g, 134 + dx, 34, 16, 16, L.sky[1]); R(g, 132 + dx, 36, 20, 12, L.sky[1]); }
  }
  if (L.clouds) { R(g, 112, 40, 52, 4, '#3a4068'); R(g, 120, 37, 30, 3, '#3a4068'); R(g, 128, 48, 48, 3, '#353b62'); R(g, 0, 70, 60, 3, '#2e3458'); R(g, 10, 67, 30, 3, '#2e3458'); }
  const rnd = seeded(42);
  for (let x = 0; x < W;) { const w = 14 + Math.floor(rnd() * 18), h = 30 + Math.floor(rnd() * 60); R(g, x, 230 - h, w, 100 + h, '#262b47'); x += w; }
  for (let x = 0; x < W;) {
    const w = 16 + Math.floor(rnd() * 20), h = 18 + Math.floor(rnd() * 40); R(g, x, 250 - h, w, 80 + h, '#1d2139');
    for (let yy = 254 - h; yy < 320; yy += 7) for (let xx = x + 3; xx < x + w - 2; xx += 5) if (rnd() < L.lit) R(g, xx, yy, 2, 3, '#f2c14e');
    x += w + 2;
  }
  // roof (start, top y=202), chimney block (landing, top y=173), street lamp beside the photo frame
  R(g, 23, 202, 36, 118, '#4a4f63'); R(g, 23, 202, 36, 3, '#6a7088'); for (let y = 212; y < H; y += 12) R(g, 23, y, 36, 1, '#3e4255');
  R(g, 138, 173, 42, 147, '#3d4256'); R(g, 138, 173, 42, 3, '#5d6379'); R(g, 150, 191, 18, 10, '#2f3345');
  R(g, 177, 127, 1, 46, '#5d6379'); R(g, 172, 133, 10, 1, '#5d6379'); R(g, 174, 143, 6, 1, '#5d6379');
  R(g, 135, 112, 3, 208, '#22253a'); R(g, 126, 108, 16, 4, '#383c55'); R(g, 129, 112, 10, 2, '#ffe8a6');
}

const LOOKS = [null, LIVING, KITCHEN, BALCONY, ROOF];
const DRAW = [null, bgLiving, bgKitchen, bgBalcony, bgRoof];
export const BG = [null];
for (let c = 1; c <= NCH; c++) { BG[c] = [null]; for (let s = 1; s <= NST; s++) BG[c][s] = mk(g => DRAW[c](g, LOOKS[c][s - 1])); }
export const lookName = (c, s) => LOOKS[c][s - 1].look;
