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
// Ranking: older saves only kept the best run, so it seeds the list.
if (!Array.isArray(save.runs)) save.runs = [];
if (!save.runs.length && save.endless && save.endless.count > 0) save.runs.push({ count: save.endless.count, avg: save.endless.avg, cat: save.cat, date: '', t: 0 });
export const rankSort = (a, b) => b.count - a.count || (a.avg == null) - (b.avg == null) || (a.avg || 0) - (b.avg || 0) || a.t - b.t;
