// The game canvas (180x320 logical pixels, scaled up with CSS).
export const cv = document.getElementById('game');
export const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
