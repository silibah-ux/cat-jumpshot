import { R } from './util.js';
import { W, H } from './config.js';

// ---------- backgrounds ----------
export function mk(fn) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); fn(g); return c; }
export function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export function bgLiving(g) {
  R(g, 0, 0, W, H, '#e8d6b9');
  for (let x = 4; x < W; x += 14) R(g, x, 0, 2, 262, '#e0caa8');
  R(g, 92, 34, 74, 92, '#fbf3e4'); R(g, 96, 38, 66, 84, '#a9d4ea'); R(g, 96, 96, 66, 26, '#c6e3ef');
  R(g, 100, 98, 18, 24, '#8fb98a'); R(g, 104, 92, 10, 8, '#8fb98a'); R(g, 138, 102, 22, 20, '#7aa877');
  R(g, 128, 38, 2, 84, '#fbf3e4'); R(g, 96, 78, 66, 2, '#fbf3e4');
  R(g, 86, 30, 8, 106, '#c97f5d'); R(g, 164, 30, 8, 106, '#c97f5d'); R(g, 84, 28, 90, 3, '#7b5a45');
  for (let i = 0; i < 70; i++) R(g, 26 + (i >> 1), 132 + i, 46, 1, 'rgba(255,244,214,.2)');
  R(g, 18, 58, 38, 30, '#7b5a45'); R(g, 20, 60, 34, 26, '#efe3cc'); R(g, 24, 72, 12, 12, '#e9a066'); R(g, 34, 66, 14, 16, '#8fb0c8');
  R(g, 0, 262, W, 58, '#a8744a'); for (let y = 271; y < H; y += 9) R(g, 0, y, W, 1, '#946541');
  R(g, 0, 262, W, 3, '#f1e6d3');
  R(g, 46, 292, 96, 16, '#c9645a'); R(g, 50, 295, 88, 10, '#d98a6a');
  R(g, 0, 210, 34, 52, '#6f8f7a'); R(g, 0, 210, 34, 3, '#89a992');
  R(g, 0, 238, 46, 24, '#5f7f6a'); R(g, 0, 238, 46, 3, '#7b9b85'); R(g, 30, 228, 16, 34, '#56735f');
  R(g, 3, 262, 4, 6, '#4a3528'); R(g, 38, 262, 4, 6, '#4a3528');
  R(g, 138, 196, 42, 8, '#d9c4a0'); R(g, 138, 196, 42, 2, '#ece0c4');
  R(g, 152, 204, 9, 58, '#c9a77c'); for (let y = 206; y < 262; y += 3) R(g, 152, y, 9, 1, '#b38f62');
  R(g, 134, 256, 46, 6, '#d9c4a0');
  R(g, 143, 204, 1, 14, '#7b5a45'); R(g, 141, 218, 5, 5, '#e05a4a');
}
export function bgKitchen(g) {
  R(g, 0, 0, W, H, '#f1eee6');
  for (let x = 0; x < W; x += 10) R(g, x, 72, 1, 190, '#dcd6c9');
  for (let y = 72; y < 262; y += 10) R(g, 0, y, W, 1, '#dcd6c9');
  R(g, 0, 16, W, 56, '#7fa7a0'); R(g, 0, 68, W, 4, '#668d86');
  for (const x of [45, 90, 135]) R(g, x, 16, 2, 52, '#668d86');
  for (const x of [38, 52, 83, 97, 128, 142]) R(g, x, 46, 2, 9, '#ece4cf');
  R(g, 40, 116, 52, 3, '#a5683f'); R(g, 44, 103, 8, 13, '#cfe0d8'); R(g, 56, 106, 8, 10, '#e9c27a'); R(g, 69, 101, 11, 15, '#d98a6a'); R(g, 83, 108, 6, 8, '#b7c9a0');
  R(g, 112, 72, 1, 30, '#4b4b4b'); R(g, 104, 102, 17, 7, '#e8b04a'); R(g, 106, 109, 13, 1, '#f7df9c');
  for (let y = 262; y < H; y += 10) for (let x = 0; x < W; x += 10) R(g, x, y, 10, 10, ((x + y) / 10) % 2 ? '#d8cfbd' : '#c4b8a1');
  R(g, 0, 210, 38, 5, '#a5683f'); R(g, 0, 210, 38, 1, '#c38451'); R(g, 4, 215, 4, 47, '#8c5734'); R(g, 30, 215, 4, 47, '#8c5734');
  R(g, 44, 222, 4, 40, '#8c5734'); R(g, 44, 238, 18, 4, '#a5683f'); R(g, 58, 242, 4, 20, '#8c5734');
  R(g, 138, 196, 42, 66, '#dfe6ea'); R(g, 138, 196, 42, 2, '#f6fafb'); R(g, 138, 222, 42, 1, '#b5bfc5');
  R(g, 141, 203, 2, 14, '#9aa6ad'); R(g, 141, 227, 2, 24, '#9aa6ad');
  R(g, 160, 207, 4, 4, '#e05a4a'); R(g, 169, 211, 4, 4, '#4a90c8'); R(g, 158, 231, 9, 11, '#fffdf7'); R(g, 160, 234, 5, 1, '#9aa6ad'); R(g, 160, 237, 4, 1, '#9aa6ad');
}
export function bgBalcony(g) {
  const sky = ['#8cc6e6', '#98cdea', '#a6d4ec', '#b5dbef', '#c4e3f1', '#d4eaf2'];
  sky.forEach((c, i) => R(g, 0, i * 22, W, 22, c)); R(g, 0, 132, W, 188, '#d4eaf2');
  const rnd = seeded(7);
  for (let x = -4; x < W; x += 6) { const h = 8 + Math.floor(rnd() * 10); R(g, x, 118 - h, 7, h + 10, '#a9c4b8'); }
  const blocks = [[0, 126, 34], [36, 138, 30], [70, 122, 36], [110, 132, 30], [144, 118, 40]];
  for (const [x, y, w] of blocks) {
    R(g, x, y, w, H - y, '#c8ced6'); R(g, x, y, w, 2, '#dde1e6');
    for (let yy = y + 6; yy < 300; yy += 9) for (let xx = x + 3; xx < x + w - 3; xx += 6) R(g, xx, yy, 3, 4, rnd() > .8 ? '#e7d6a3' : '#9fb0bf');
  }
  R(g, 0, 262, W, 58, '#bfb6a6'); for (let x = 0; x < W; x += 12) R(g, x, 262, 1, 58, '#a99f8e');
  R(g, 0, 213, 36, 49, 'rgba(90,100,110,.15)');
  for (let x = 2; x < 36; x += 5) R(g, x, 213, 2, 49, '#6d7b86');
  R(g, 0, 210, 37, 3, '#7f8d98'); R(g, 0, 210, 37, 1, '#a7b4bd');
  R(g, 138, 196, 42, 40, '#e8e8e2'); R(g, 138, 196, 42, 2, '#f8f8f4');
  R(g, 146, 203, 24, 26, '#c9cac4'); for (let i = 0; i < 4; i++) R(g, 146, 205 + i * 6, 24, 2, '#a7a8a2');
  R(g, 142, 236, 3, 26, '#8b8f93'); R(g, 172, 236, 3, 26, '#8b8f93');
  R(g, 52, 248, 14, 14, '#b9704a'); R(g, 54, 236, 3, 12, '#6f9a5a'); R(g, 58, 232, 3, 16, '#7aa865'); R(g, 62, 238, 3, 10, '#6f9a5a');
}
export function bgRoof(g) {
  const sky = ['#141932', '#181e3b', '#1d2444', '#232a4d', '#2a3257', '#323a62'];
  sky.forEach((c, i) => R(g, 0, i * 30, W, 30, c)); R(g, 0, 180, W, 140, '#323a62');
  const rnd = seeded(42);
  for (let i = 0; i < 60; i++) R(g, Math.floor(rnd() * W), Math.floor(rnd() * 150), 1, 1, rnd() > .7 ? '#fff6d8' : '#9aa3cf');
  R(g, 134, 34, 16, 16, '#f6eec9'); R(g, 132, 36, 20, 12, '#f6eec9'); R(g, 139, 38, 3, 3, '#e3d8ad'); R(g, 144, 44, 2, 2, '#e3d8ad');
  for (let x = 0; x < W;) { const w = 14 + Math.floor(rnd() * 18), h = 30 + Math.floor(rnd() * 60); R(g, x, 230 - h, w, 100 + h, '#262b47'); x += w; }
  for (let x = 0; x < W;) {
    const w = 16 + Math.floor(rnd() * 20), h = 18 + Math.floor(rnd() * 40); R(g, x, 250 - h, w, 80 + h, '#1d2139');
    for (let yy = 254 - h; yy < 320; yy += 7) for (let xx = x + 3; xx < x + w - 2; xx += 5) if (rnd() > .62) R(g, xx, yy, 2, 3, '#f2c14e');
    x += w + 2;
  }
  R(g, 0, 210, 36, 110, '#4a4f63'); R(g, 0, 210, 36, 3, '#6a7088'); for (let y = 220; y < H; y += 12) R(g, 0, y, 36, 1, '#3e4255');
  R(g, 138, 196, 42, 124, '#3d4256'); R(g, 138, 196, 42, 3, '#5d6379'); R(g, 150, 214, 18, 10, '#2f3345');
  R(g, 177, 150, 1, 46, '#5d6379'); R(g, 172, 156, 10, 1, '#5d6379'); R(g, 174, 166, 6, 1, '#5d6379');
  R(g, 112, 120, 3, 200, '#22253a'); R(g, 103, 116, 16, 4, '#383c55'); R(g, 106, 120, 10, 2, '#ffe8a6');
}
export const BG = [null, mk(bgLiving), mk(bgKitchen), mk(bgBalcony), mk(bgRoof)];
