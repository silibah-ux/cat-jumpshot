import { rand, R } from './util.js';
import { cv } from './canvas.js';
import { W, H, FR } from './config.js';

// Ambient obstacles, night lighting, the viewfinder overlay and photo capture.
export const fx = { birds: [], nextBird: 0, gust: 0, nextGust: 0, lampOff: 0, nextFlick: 0 };
export function updateFx(cfg, ch, ts, dt) {
  if (cfg && cfg.birds) {
    if (ts > fx.nextBird) { fx.birds.push({ x: W + 6, y: rand(92, 124), v: rand(.05, .08) }); fx.nextBird = ts + rand(1800, 4200); }
  }
  for (const b of fx.birds) b.x -= b.v * dt;
  fx.birds = fx.birds.filter(b => b.x > -10);
  if (cfg && cfg.laundry && ts > fx.nextGust) { fx.gust = 1; fx.nextGust = ts + rand(2500, 5000); }
  fx.gust = Math.max(0, fx.gust - dt / 700);
  if (cfg && cfg.flicker && ts > fx.nextFlick) { fx.lampOff = rand(90, 260); fx.nextFlick = ts + rand(900, 2600); }
  fx.lampOff = Math.max(0, fx.lampOff - dt);
  if (ch !== 3) fx.birds.length = 0;
}
export function drawDyn(g, ch, t) {
  if (ch === 3) {
    R(g, 0, 62, W, 1, '#5d6a75');
    const items = [[22, 'shirt', '#f4f2ec'], [52, 'towel', '#e79a9a'], [96, 'shirt', '#9ec1e0'], [130, 'towel', '#f2d27a'], [158, 'sock', '#ffffff']];
    items.forEach(([x, k, c], i) => {
      const dx = Math.round(Math.sin(t / 650 + i) * 1 + fx.gust * Math.sin(t / 55 + i) * 4);
      R(g, x + 2, 60, 1, 4, '#c96a5a');
      if (k === 'shirt') { R(g, x + dx, 64, 16, 14, c); R(g, x - 4 + dx, 64, 4, 6, c); R(g, x + 16 + dx, 64, 4, 6, c); R(g, x + 6 + dx, 64, 4, 2, 'rgba(0,0,0,.12)'); }
      else if (k === 'towel') { R(g, x + dx, 63, 11, 19, c); R(g, x + dx, 77, 11, 2, 'rgba(255,255,255,.5)'); }
      else { R(g, x + dx, 63, 3, 9, c); R(g, x + dx, 70, 6, 3, c); R(g, x + 7 + dx, 63, 3, 9, c); }
    });
  }
  for (const b of fx.birds) {
    const up = Math.floor(t / 120) % 2, x = Math.round(b.x), y = Math.round(b.y);
    R(g, x, y, 5, 2, '#39384a'); R(g, x - 1, y, 1, 1, '#e8a33c');
    if (up) { R(g, x + 1, y - 2, 2, 2, '#39384a'); } else { R(g, x + 1, y + 2, 2, 2, '#39384a'); }
  }
}
export function drawPost(g, ch) {
  if (ch !== 4) return;
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = fx.lampOff > 0 ? '#5b5e86' : '#8f92bd';
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  if (fx.lampOff <= 0) {
    const gr = g.createRadialGradient(110, 122, 4, 110, 160, 90);
    gr.addColorStop(0, 'rgba(255,214,140,.28)'); gr.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = gr; g.fillRect(0, 100, W, 140);
  }
  g.globalCompositeOperation = 'source-over';
  if (fx.lampOff <= 0) R(g, 106, 120, 10, 2, '#ffe8a6');
}
export function drawFinder(g) {
  g.fillStyle = 'rgba(10,8,6,.24)';
  g.fillRect(0, 0, W, FR.y); g.fillRect(0, FR.y + FR.s, W, H - FR.y - FR.s);
  g.fillRect(0, FR.y, FR.x, FR.s); g.fillRect(FR.x + FR.s, FR.y, W - FR.x - FR.s, FR.s);
  g.fillStyle = 'rgba(255,252,240,.95)';
  const L = 8, x0 = FR.x - 1, y0 = FR.y - 1, x1 = FR.x + FR.s, y1 = FR.y + FR.s;
  g.fillRect(x0, y0, L, 1); g.fillRect(x0, y0, 1, L); g.fillRect(x1 - L + 1, y0, L, 1); g.fillRect(x1, y0, 1, L);
  g.fillRect(x0, y1, L, 1); g.fillRect(x0, y1 - L + 1, 1, L); g.fillRect(x1 - L + 1, y1, L, 1); g.fillRect(x1, y1 - L + 1, 1, L);
  const cx = FR.x + FR.s / 2, cy = FR.y + FR.s / 2;
  g.fillStyle = 'rgba(255,252,240,.5)'; g.fillRect(cx - 2, cy, 5, 1); g.fillRect(cx, cy - 2, 1, 5);
}
export const d0 = new Date();
export const STAMP = "'" + String(d0.getFullYear()).slice(2) + ' ' + String(d0.getMonth() + 1).padStart(2, '0') + ' ' + String(d0.getDate()).padStart(2, '0');
export function capture() {
  const s = document.createElement('canvas'); s.width = 192; s.height = 192;
  const g = s.getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(cv, FR.x, FR.y, FR.s, FR.s, 0, 0, 192, 192);
  g.fillStyle = 'rgba(255,196,120,.10)'; g.fillRect(0, 0, 192, 192);
  const v = g.createRadialGradient(96, 96, 60, 96, 96, 140);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.3)');
  g.fillStyle = v; g.fillRect(0, 0, 192, 192);
  g.font = '700 13px Silkscreen, monospace'; g.textAlign = 'right';
  g.fillStyle = 'rgba(255,120,30,.4)'; g.fillText(STAMP, 184, 183);
  g.fillStyle = '#ffa04a'; g.fillText(STAMP, 183, 182);
  return s.toDataURL('image/png');
}
