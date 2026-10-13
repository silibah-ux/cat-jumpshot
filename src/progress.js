import { save } from './storage.js';
import { CATS } from './cats.js';

// Unlock rules derived from saved stars.
export const key = (c, s) => c + '-' + s;
export const chStars = c => [1, 2, 3, 4, 5].reduce((a, s) => a + (save.stars[key(c, s)] || 0), 0);
export const chUnlocked = c => save.all || c === 1 || chStars(c - 1) >= 8;
export const stUnlocked = (c, s) => save.all || (s === 1 ? chUnlocked(c) : (save.stars[key(c, s - 1)] || 0) > 0);
export const chCleared = c => (save.stars[key(c, 5)] || 0) > 0;
export const endlessOpen = () => save.all || chCleared(1);
export const catOpen = k => save.all || CATS[k].need === 0 || chCleared(CATS[k].need);
