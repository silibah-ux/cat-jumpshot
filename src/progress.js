import { save } from './storage.js';
import { CATS } from './cats.js';
import { NST, CH_UNLOCK } from './config.js';

// Unlock rules derived from saved stars.
export const key = (c, s) => c + '-' + s;
export const chStars = c => { let n = 0; for (let s = 1; s <= NST; s++) n += save.stars[key(c, s)] || 0; return n; };
export const chUnlocked = c => save.all || c === 1 || chStars(c - 1) >= CH_UNLOCK;
export const stUnlocked = (c, s) => save.all || (s === 1 ? chUnlocked(c) : (save.stars[key(c, s - 1)] || 0) > 0);
export const chCleared = c => (save.stars[key(c, NST)] || 0) > 0;
export const endlessOpen = () => save.all || chCleared(1);
export const catOpen = k => save.all || CATS[k].need === 0 || chCleared(CATS[k].need);
