// Assembles dist/extension/ from extension/ plus the built wikipedia-modern.{css,js}.
// Run via `npm run build:extension`, which builds first.
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const out = 'dist/extension';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync('extension', out, { recursive: true, filter: (src) => !src.endsWith('.md') });
cpSync('wikipedia-modern.css', `${out}/wikipedia-modern.css`);
cpSync('wikipedia-modern.js', `${out}/wikipedia-modern.js`);
console.log(`extension assembled in ${out} (load via about:debugging > Load Temporary Add-on > manifest.json)`);
