// ---------- cats ----------
export const CATS = {
  cheese: { name: '치즈', desc: '느긋한 거실 터줏대감', body: '#e9963d', stripe: '#b9631e', belly: '#f7e0b8', line: '#3b2316', eye: '#3b2316', nose: '#e57f86', paw: '#f7e0b8', need: 0 },
  tux:    { name: '턱시', desc: '부엌을 지키는 깔끔쟁이', body: '#2f2c37', stripe: null, belly: '#f3efe7', line: '#100e14', eye: '#b9d86a', pupil: true, dark: true, nose: '#e57f86', paw: '#f3efe7', need: 1 },
  cloud:  { name: '구름', desc: '베란다의 도도한 털뭉치', body: '#f4efe6', stripe: '#ddd2c2', belly: '#fffaf2', line: '#5b4d46', eye: '#5f9bd6', pupil: true, fluffy: true, nose: '#e57f86', paw: '#fffaf2', need: 2 },
  bam:    { name: '밤이', desc: '지붕 위의 그림자', body: '#24222c', stripe: null, belly: '#24222c', line: '#07060a', eye: '#f2d14b', pupil: true, dark: true, nose: '#8a5363', paw: '#24222c', need: 3 }
};
export const CAT_ORDER = ['cheese', 'tux', 'cloud', 'bam'];
// need = places a run must pass before the cat joins (tux joins on reaching the 2nd place, 부엌).

export function colorOf(k, p) {
  switch (k) {
    case 'body': return p.body; case 'stripe': return p.stripe; case 'belly': return p.belly;
    case 'line': return p.line; case 'eye': return p.eye; case 'nose': return p.nose; case 'paw': return p.paw;
    case 'pupil': return '#121014'; case 'white': return '#fbf8f2'; case 'tongue': return '#ee7f93'; case 'mouth': return '#2a1416';
  }
  return '#f0f';
}

export function headParts(eyes, pal) {
  const p = [[1, 0, 9, 9, 'body'], [0, 1, 11, 7, 'body'], [1, -2, 2, 2, 'body'], [1, -3, 1, 1, 'body'], [6, -2, 2, 2, 'body'], [7, -3, 1, 1, 'body']];
  if (pal.fluffy) p.push([-1, 5, 2, 3, 'body']);
  if (pal.stripe) p.push([3, 0, 1, 2, 'stripe', 0], [5, 0, 1, 2, 'stripe', 0]);
  if (pal.belly !== pal.body) p.push([8, 5, 3, 3, 'belly', 0]);
  p.push([10, 5, 1, 1, 'nose', 0]);
  const ln = pal.dark ? 'eye' : 'line';
  const open = [[6, 3, 2, 2, 'eye', 0]].concat(pal.pupil ? [[7, 3, 1, 2, 'pupil', 0]] : []);
  const smug = [[5, 4, 1, 1, ln, 0], [6, 3, 1, 1, ln, 0], [7, 4, 1, 1, ln, 0]];
  const E = {
    open, smug,
    blink: [[5, 4, 3, 1, ln, 0]],
    wide: [[5, 2, 3, 3, 'white', 0], [6, 3, 1, 1, 'pupil', 0]],
    oh: open.concat([[9, 7, 2, 2, 'mouth', 0]]),
    mock: smug.concat([[9, 8, 2, 2, 'tongue', 0]])
  };
  return p.concat(E[eyes] || open);
}

export function buildCat(pose, pal, t) {
  const out = [];
  const add = (parts, ox, oy, mirror, wid) => {
    for (const q of parts) {
      const x = mirror ? wid - q[0] - q[2] : q[0];
      out.push([ox + x, oy + q[1], q[2], q[3], q[4], q[5]]);
    }
  };
  const tail = (bx, by, a0, curl, n) => {
    let x = bx, y = by;
    const sz = pal.fluffy ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = a0 - i * curl;
      x += -Math.cos(a) * 1.7; y += -Math.sin(a) * 1.7;
      out.push([x - 1, y - 1, sz, sz, (pal.stripe && i % 3 === 2) ? 'stripe' : 'body']);
    }
  };
  const eyes = pose.eyes || 'open';
  if (pose.mode === 'jump') {
    const p = pose.p, tl = Math.round((0.5 - p) * 4), v = pose.variant || (p < 0.12 ? 'takeoff' : p > 0.78 ? 'tuck' : 'normal');
    tail(-12, -9, 0.35 + 0.25 * Math.sin(t / 90), 0.05, 8);
    out.push([-12, -11 + Math.round(tl / 2), 9, 6, 'body'], [-5, -12, 10, 7, 'body'], [3, -12 - Math.round(tl / 2), 8, 7, 'body']);
    const L = {
      takeoff: [[-17, -8, 6, 2], [-16, -6, 6, 2], [10, -7, 5, 2], [11, -5, 4, 2]],
      normal: [[-17, -8, 6, 2], [-16, -6, 5, 2], [10, -8, 6, 2], [11, -6, 5, 2]],
      superhero: [[-19, -10, 7, 2], [-18, -8, 7, 2], [11, -11, 7, 2], [11, -9, 6, 2]],
      starfish: [[-10, -6, 2, 6], [-7, -6, 2, 7], [6, -6, 2, 6], [9, -6, 2, 7]],
      elegant: [[-18, -9, 7, 2], [-15, -6, 4, 2], [11, -10, 6, 2], [12, -7, 4, 2]],
      tuck: [[-9, -6, 5, 3], [9, -6, 2, 6], [12, -7, 2, 6]]
    }[v];
    for (const l of L) out.push([l[0], l[1], l[2], l[3], 'body']);
    if (pal.belly !== pal.body) out.push([-4, -6, 10, 1, 'belly', 0]);
    if (pal.stripe) out.push([-8, -12, 1, 3, 'stripe', 0], [-4, -12, 1, 3, 'stripe', 0], [0, -12, 1, 3, 'stripe', 0]);
    add(headParts(eyes, pal), 9, -18 - tl, false, 11);
    return out;
  }
  // stand / sit
  const c = pose.crouch || 0, w = Math.round(pose.wig || 0), r = pose.rise || 0, lean = pose.lean || 0;
  const L = Math.round(5 - 3 * c), lift = Math.round(2 * r), bb = -L, bt = bb - 9;
  tail(-10 + w, bt + 3, 1.1 + (pose.tail || 0), 0.13, pal.fluffy ? 7 : 8);
  out.push([-10 + w, bt + 1, 8, 8, 'body'], [-6, bt - Math.round(lift / 2), 14, 9, 'body']);
  out.push([-9 + w, bb, 2, L, 'body'], [-6 + w, bb, 2, L, 'body'], [3, bb - lift, 2, L + lift, 'body'], [6, bb - lift, 2, L + lift, 'body']);
  if (lean > 0) out.push([8, bt - 1 - lift, lean + 1, 5, 'body']);
  if (pal.paw !== pal.body) out.push([-9 + w, -1, 2, 1, 'paw', 0], [-6 + w, -1, 2, 1, 'paw', 0], [3, -1, 2, 1, 'paw', 0], [6, -1, 2, 1, 'paw', 0]);
  if (pal.belly !== pal.body) out.push([-4, bb - 3, 10, 3, 'belly', 0]);
  if (pal.stripe) out.push([-7 + w, bt + 1, 1, 4, 'stripe', 0], [-3, bt, 1, 4, 'stripe', 0], [1, bt, 1, 4, 'stripe', 0]);
  add(headParts(eyes, pal), 5 + lean, bt - 5 - lift, !!pose.look, 11);
  return out;
}

// pose.flip draws the cat facing left (the decoy on the landing ledge).
export function drawCat(g, ox, oy, pose, pal, t) {
  const parts = buildCat(pose, pal, t);
  ox = Math.round(ox); oy = Math.round(oy);
  const X = q => Math.round(ox + (pose.flip ? -q[0] - q[2] : q[0]));
  g.fillStyle = pal.line;
  for (const q of parts) if (q[5] !== 0) g.fillRect(X(q) - 1, Math.round(oy + q[1]) - 1, q[2] + 2, q[3] + 2);
  for (const q of parts) { g.fillStyle = colorOf(q[4], pal); g.fillRect(X(q), Math.round(oy + q[1]), q[2], q[3]); }
}
