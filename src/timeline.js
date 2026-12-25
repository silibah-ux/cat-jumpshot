import { rand, ri, pick } from './util.js';
import { START_X, GL, LAND_X, GR, JD, ARC, CROUCH_MIN, ZOOM } from './config.js';

// Cut timeline: idle / fakes / crouch / jump / land, and the cat pose at any moment.
export function makeTimeline(cfg) {
  const segs = [{ k: 'idle', d: rand(cfg.w[0], cfg.w[1]) }];
  const n = ri(cfg.f[0], cfg.f[1]);
  for (let i = 0; i < n; i++) {
    const x = Math.random();
    const k = x < cfg.real * 0.7 ? 'rise' : x < 0.85 ? 'wiggle' : 'tail';
    segs.push({ k, d: k === 'rise' ? rand(1100, 1500) : k === 'wiggle' ? rand(650, 1250) : rand(800, 1200) });
    segs.push({ k: 'idle', d: rand(cfg.w[0] * .55, cfg.w[1] * .8) });
  }
  const cr = cfg.cr || [400, 1000];
  segs.push({ k: 'crouch', d: Math.max(CROUCH_MIN, crouchHold(cr[0], cr[1])) });
  segs.push({ k: 'jump', d: JD });
  segs.push({ k: 'land', d: 900 });
  return segs;
}
// Crouch hold from a truncated exponential between lo and hi: the chance of jumping stays about the same
// at every moment, so a long wait doesn't tell the player the jump is about to come (a uniform pick would).
function crouchHold(lo, hi) {
  const span = hi - lo, m = span / 3, u = Math.random();
  return lo - m * Math.log(1 - u * (1 - Math.exp(-span / m)));
}
// Decoy: a second cat that fakes and crouches on its own clock but never jumps. livePose() draws it.
export function makeDecoy() { return { segs: [{ k: 'idle', d: rand(400, 1200) }], i: 0, segStart: null }; }
export function stepDecoy(dc, ts) {
  if (dc.segStart == null) dc.segStart = ts;
  while (ts - dc.segStart >= dc.segs[0].d) {
    dc.segStart += dc.segs[0].d;
    const k = dc.segs[0].k === 'idle' ? pick(['rise', 'wiggle', 'tail', 'crouch', 'crouch']) : 'idle';
    dc.segs = [{ k, d: k === 'idle' ? rand(500, 1500) : k === 'rise' ? rand(1100, 1500) : k === 'crouch' ? rand(350, 900) : rand(650, 1200) }];
  }
}
export const ease = u => u < 0 ? 0 : u > 1 ? 1 : u;
export function livePose(cut, t) {
  const seg = cut.segs[Math.min(cut.i, cut.segs.length - 1)];
  const e = cut.segStart == null ? 0 : t - cut.segStart, d = seg.d;
  const blink = (t % 3200) < 130 ? 'blink' : 'open';
  switch (seg.k) {
    case 'idle': return [{ mode: 'stand', tail: .25 * Math.sin(t / 600), eyes: blink }, START_X, GL];
    case 'wiggle': {
      let c = ease(e / 200); if (e > d - 260) c = 1 - ease((e - (d - 260)) / 260);
      return [{ mode: 'stand', crouch: c, wig: Math.sin(e / 55) * 1.5 * c, eyes: 'open', tail: .1 }, START_X, GL];
    }
    case 'crouch': {
      const c = ease(e / 200);
      return [{ mode: 'stand', crouch: c, wig: e > d - 90 ? 0 : Math.sin(e / 55) * 1.5 * c, eyes: 'open', tail: .1 }, START_X, GL];
    }
    case 'rise': {
      const u = e / d;
      if (u < .3) { const c = ease(e / 200); return [{ mode: 'stand', crouch: c, wig: Math.sin(e / 55) * 1.5 * c, eyes: 'open', tail: .1 }, START_X, GL]; }
      if (u < .42) { const k = (u - .3) / .12; return [{ mode: 'stand', crouch: 1 - .7 * k, rise: k, eyes: 'open' }, START_X, GL]; }
      if (u < .62) return [{ mode: 'stand', crouch: .3, rise: 1, eyes: 'wide' }, START_X, GL];
      if (u < .8) { const k = (u - .62) / .18; return [{ mode: 'stand', crouch: .3 * (1 - k), rise: 1 - k, eyes: 'open' }, START_X, GL]; }
      return [{ mode: 'stand', look: true, eyes: 'smug', tail: .3 * Math.sin(t / 300) }, START_X, GL];
    }
    case 'tail': return [{ mode: 'stand', crouch: .25, tail: .6 * Math.sin(e / 70), eyes: 'wide' }, START_X, GL];
    case 'jump': { const p = ease(e / d); const [x, y] = arcAt(p); return [{ mode: 'jump', p, eyes: 'open' }, x, y]; }
    case 'land': return [{ mode: 'stand', crouch: .8 * (1 - ease(e / 300)), eyes: e > 400 ? 'smug' : 'open', tail: .2 * Math.sin(t / 500) }, LAND_X, GR];
  }
}
export function arcAt(p) { return [START_X + (LAND_X - START_X) * p, GL + (GR - GL) * p - ARC * 4 * p * (1 - p)]; }
// Zoomies: even hops go left to right, odd hops come back along the same arc.
export function makeZoom() {
  const poses = ['superhero', 'starfish', 'elegant'], v = [];
  while (v.length < ZOOM.jumps) v.push(pick(poses.filter(p => p !== v[v.length - 1])));
  const eyes = v.map(() => pick(['wide', 'oh', 'smug', 'mock']));
  return { start: null, beat: -1, variants: v, eyes, film: ZOOM.film, shots: [] };
}
export const zoomEnd = ZOOM.lead + ZOOM.jumps * ZOOM.beat + ZOOM.tail;
// Index of the hop under way e ms into the round, or -1 while the cat is on a ledge.
export function zoomHop(e) {
  const k = Math.floor((e - ZOOM.lead) / ZOOM.beat);
  return k >= 0 && k < ZOOM.jumps && e - ZOOM.lead - k * ZOOM.beat < JD ? k : -1;
}
export function zoomPose(z, e) {
  const hop = zoomHop(e), since = e - ZOOM.lead;
  if (hop >= 0) {
    const p = (since - hop * ZOOM.beat) / JD, back = hop % 2 === 1, [x, y] = arcAt(back ? 1 - p : p);
    return [{ mode: 'jump', p, variant: z.variants[hop], eyes: z.eyes[hop], flip: back }, x, y];
  }
  const done = since < 0 ? 0 : Math.min(ZOOM.jumps, Math.floor(since / ZOOM.beat) + 1), right = done % 2 === 1;
  const pose = { mode: 'stand', crouch: .7, wig: Math.sin(e / 55) * 1.5, eyes: 'wide', tail: .4 * Math.sin(e / 90), flip: right };
  return right ? [pose, LAND_X, GR] : [pose, START_X, GL];
}
export function shotPose(sh) {
  // Still on the ledge, clear of the frame: the photo is only air.
  if (sh.kind === 'early') return [{ mode: 'stand', crouch: .2, eyes: 'mock', tail: .4 }, START_X, GL];
  if (sh.kind === 'miss') return [{ mode: 'stand', eyes: 'smug', tail: .3 }, LAND_X, GR];
  const p = sh.ms / JD; const [x, y] = arcAt(p);
  return [{ mode: 'jump', p, variant: sh.variant, eyes: sh.eyes }, x, y];
}
