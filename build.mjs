// Bundles src/main.ts into ONE self-contained script you paste into User:YourName/common.js,
// and src/styles/main.css into ONE stylesheet you paste into User:YourName/common.css.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

await build({
    entryPoints: ['src/main.ts'],
    bundle: true,
    format: 'iife',
    target: 'es2017',
    jsx: 'automatic',
    jsxImportSource: 'preact',
    outfile: process.env.WM_OUT || 'wikipedia-modern.js',
    legalComments: 'none',
    logLevel: 'info'
});

// CSS: inline `@import "./x.css";` lines verbatim. esbuild's own CSS bundler would reformat
// the file and drop comments; this keeps the hand-written stylesheet byte-for-byte.
function inline(file) {
    return readFileSync(file, 'utf8').replace(/^@import\s+["'](.+?)["'];\s*\n/gm, (_, rel) => inline(resolve(dirname(file), rel)));
}
writeFileSync(process.env.WM_CSS_OUT || 'wikipedia-modern.css', inline('src/styles/main.css'));
