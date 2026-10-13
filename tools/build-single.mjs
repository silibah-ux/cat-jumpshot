// Bundle the game into one self-contained HTML file (dist/cat-jumpshot.html).
// This is the format the claude.ai artifact uses, so the web prototype link can be updated from it.
//   node tools/build-single.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';

// Dependency order: every module appears after the modules it imports.
const ORDER = ['util', 'canvas', 'config', 'storage', 'cats', 'progress', 'backgrounds', 'timeline', 'effects', 'audio', 'main'];

const IMPORT_LINE = /^import\s.+from\s+['"].+['"];?\s*$/;
const strip = src => src
  .split('\n')
  .filter(line => !IMPORT_LINE.test(line))
  .map(line => line.replace(/^export\s+/, ''))
  .join('\n');

// The line-based strip above only understands one-line imports and `export const|let|function`.
// Anything else, or two modules declaring the same top-level name, would silently break the bundle.
const problems = [];
const owner = new Map();
const topNames = line => {
  const m = line.match(/^(?:export\s+)?(?:async\s+)?(function\*?|class|const|let|var)\s+(.*)$/);
  if (!m) return [];
  if (m[1] !== 'const' && m[1] !== 'let' && m[1] !== 'var') return [m[2].match(/^[\w$]+/)[0]];
  // `const a = 1, b = { c: 2 }` -> a, b (names at bracket depth 0)
  const names = [];
  let depth = 0, expectName = true;
  for (let i = 0; i < m[2].length; i++) {
    const ch = m[2][i];
    if (expectName && depth === 0) { const id = m[2].slice(i).match(/^\s*([\w$]+)\s*=/); if (id) names.push(id[1]); expectName = false; }
    if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) depth--;
    else if (ch === ',' && depth === 0) expectName = true;
  }
  return names;
};
function check(m, src) {
  src.split('\n').forEach((line, i) => {
    const at = `src/${m}.js:${i + 1}`;
    if (/^import\b/.test(line) && !IMPORT_LINE.test(line)) problems.push(`${at} import는 한 줄로 써야 합니다`);
    if (/^export\s+(default\b|\{|\*)/.test(line)) problems.push(`${at} export default / export { } / export * 는 지원하지 않습니다`);
    for (const name of topNames(line)) {
      if (owner.has(name)) problems.push(`${at} 최상위 이름 '${name}'이(가) ${owner.get(name)}에도 있습니다`);
      else owner.set(name, at);
    }
  });
}

const html = await readFile('index.html', 'utf8');
const css = await readFile('src/styles.css', 'utf8');
let js = '';
for (const m of ORDER) {
  const src = await readFile(`src/${m}.js`, 'utf8');
  check(m, src);
  js += `// ===== ${m}.js =====\n` + strip(src) + '\n';
}
if (problems.length) {
  console.error('단일 파일 빌드 실패:\n  ' + problems.join('\n  '));
  process.exit(1);
}

// The artifact page is wrapped in its own <html>/<head>/<body>, so emit the page content only.
const head = html.match(/<title>[\s\S]*?(?=<link rel="stylesheet" href="src\/styles\.css">)/)[0];
const body = html.match(/<body>\n([\s\S]*?)<script type="module"/)[1];
const out = `${head.trim()}\n<style>\n${css}</style>\n\n${body.trim()}\n\n<script>\n(() => {\n'use strict';\n${js}})();\n</script>\n`;

await mkdir('dist', { recursive: true });
await writeFile('dist/cat-jumpshot.html', out);
// A full HTML document around the same content, for local preview and `npm run test:single`.
await writeFile('dist/preview.html', `<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n</head>\n<body style="margin:0">\n${out}</body>\n</html>\n`);
console.log(`dist/cat-jumpshot.html  ${(out.length / 1024).toFixed(1)} KB`);
