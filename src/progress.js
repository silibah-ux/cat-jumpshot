import { save, persist } from './storage.js';
import { CATS } from './cats.js';
import { ZONE } from './config.js';

// Unlocks: a cat joins the first time any run reaches its place (CATS[k].need = places passed).
export const catNeed = k => CATS[k].need * ZONE;
export const catOpen = k => save.all || CATS[k].need === 0 || save.met.includes(k) || save.reach >= catNeed(k);

// Saves from the stage version: keep cats already earned by clearing a chapter (its 5th stage), drop stars.
if (save.stars) {
  for (const k in CATS) { const n = CATS[k].need; if (n && (save.stars[n + '-5'] || 0) > 0 && !save.met.includes(k)) save.met.push(k); }
  delete save.stars; delete save.bestAvg;
  persist();
}
if (save.endless && save.endless.count > save.reach) save.reach = save.endless.count;
