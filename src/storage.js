// Browser storage: progress/settings and the best-cut album.
export const KEY = 'cat-jumpshot-v1';
// endless: best run {count, avg}. reach: most successful cuts in any run (opens cats). met: cats kept from the old stage saves.
export let save = { endless: null, reach: 0, met: [], cat: 'cheese', all: false, sound: true, tut: false, runs: [] };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) save = Object.assign(save, s); } catch (e) {}
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

export const AKEY = 'cat-jumpshot-album';
export let album = [];
try { album = JSON.parse(localStorage.getItem(AKEY)) || []; } catch (e) {}
// 'ok' | 'trimmed' (oldest dropped to fit) | 'session' (browser storage unavailable: kept until the page closes)
export function storeAlbum() {
  let trimmed = false;
  while (true) {
    try { localStorage.setItem(AKEY, JSON.stringify(album)); return trimmed ? 'trimmed' : 'ok'; }
    catch (e) {
      const quota = e && (e.name === 'QuotaExceededError' || e.code === 22);
      if (quota && album.length > 1) { album.pop(); trimmed = true; } else return 'session';
    }
  }
}
