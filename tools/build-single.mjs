// Bundle the game into one self-contained HTML file (dist/cat-jumpshot.html).
// This is the format the claude.ai artifact uses, so the web prototype link can be updated from it.
//   node tools/build-single.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';

// Dependency order: every module appears after the modules it imports.
const ORDER = ['util', 'canvas', 'config', 'storage', 'cats', 'progress', 'backgrounds', 'timeline', 'effects', 'audio', 'main'];

const strip = src => src
  .split('\n')
  .filter(line => !/^import\s.+from\s+['"].+['"];?\s*$/.test(line))
  .map(line => line.replace(/^export\s+/, ''))
  .join('\n');

const html = await readFile('index.html', 'utf8');
const css = await readFile('src/styles.css', 'utf8');
let js = '';
for (const m of ORDER) js += `// ===== ${m}.js =====\n` + strip(await readFile(`src/${m}.js`, 'utf8')) + '\n';

// The artifact page is wrapped in its own <html>/<head>/<body>, so emit the page content only.
const head = html.match(/<title>[\s\S]*?(?=<link rel="stylesheet" href="src\/styles\.css">)/)[0];
const body = html.match(/<body>\n([\s\S]*?)<script type="module"/)[1];
const out = `${head.trim()}\n<style>\n${css}</style>\n\n${body.trim()}\n\n<script>\n(() => {\n'use strict';\n${js}})();\n</script>\n`;

await mkdir('dist', { recursive: true });
await writeFile('dist/cat-jumpshot.html', out);
// A full HTML document around the same content, for local preview and `npm run test:single`.
await writeFile('dist/preview.html', `<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n</head>\n<body style="margin:0">\n${out}</body>\n</html>\n`);
console.log(`dist/cat-jumpshot.html  ${(out.length / 1024).toFixed(1)} KB`);
