// Output is minified (no comments, short names): the two files are generated and pasted, never hand-edited.
// WM_MINIFY=0 gives readable output for debugging.
const minify = process.env.WM_MINIFY !== '0';

// Bundles src/main.ts into ONE self-contained script you paste into User:YourName/common.js,
// and src/styles/main.css into ONE stylesheet you paste into User:YourName/common.css.
import { build, transform } from 'esbuild';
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
    minify,
    legalComments: 'none',
    logLevel: 'info'
});

// CSS: inline `@import "./x.css";` lines verbatim (keeps the cascade order exactly), then minify.
// esbuild's CSS bundler is not used: it would reorder nothing but this keeps the inlining explicit.
function inline(file) {
    return readFileSync(file, 'utf8').replace(/^@import\s+["'](.+?)["'];\s*\n/gm, (_, rel) => inline(resolve(dirname(file), rel)));
}
const css = inline('src/styles/main.css');
const out = minify ? (await transform(css, { loader: 'css', minify: true, legalComments: 'none' })).code : css;
writeFileSync(process.env.WM_CSS_OUT || 'wikipedia-modern.css', out);
