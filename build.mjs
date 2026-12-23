// Output is readable, so you can see what you are running on Wikipedia and diff it. Minifying saves
// little, because Wikipedia minifies on-wiki scripts itself; WM_MINIFY=1 does it anyway.
const minify = process.env.WM_MINIFY === '1';

// Bundles src/main.ts into ONE self-contained script you paste into User:YourName/common.js,
// and src/styles/main.css into ONE stylesheet you paste into User:YourName/common.css.
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// Optional parts, both on. Set one to false (or name it in WM_OFF, comma-separated) to leave it
// out of both files: its script is dropped and so are its stylesheets.
const features = { referenceCards: true, keyboardShortcuts: true };
const stylesOf = { referenceCards: ['ref-cards.css', 'ref-lists.css'], keyboardShortcuts: ['keys-dialog.css'] };

for (const name of (process.env.WM_OFF || '').split(',').filter(Boolean)) {
    if (!(name in features)) {
        throw new Error('WM_OFF: unknown feature ' + name);
    }
    features[name] = false;
}

const excluded = Object.keys(features).filter((name) => !features[name]).flatMap((name) => stylesOf[name]);

await build({
    entryPoints: ['src/main.ts'],
    bundle: true,
    format: 'iife',
    target: 'es2017',
    outfile: process.env.WM_OUT || 'wikipedia-modern.js',
    minify,
    // without this, a readable build keeps the code of a switched-off feature inside `if (false)`
    minifySyntax: minify || excluded.length > 0,
    // as constants, so a feature that is off is removed from the script, not just skipped
    define: {
        WM_REFERENCE_CARDS: String(features.referenceCards),
        WM_KEYBOARD_SHORTCUTS: String(features.keyboardShortcuts)
    },
    treeShaking: true,
    legalComments: 'none',
    logLevel: 'info'
});

// CSS: inline `@import "./x.css";` lines verbatim (keeps the cascade order exactly), then minify.
// esbuild's CSS bundler is not used: it would reorder nothing but this keeps the inlining explicit.
function inline(file) {
    return readFileSync(file, 'utf8').replace(/^@import\s+["'](.+?)["'];\s*\n/gm, (_, rel) =>
        excluded.some((name) => rel.endsWith('/' + name)) ? '' : inline(resolve(dirname(file), rel)));
}
// Vector has two ways into dark mode: chosen ("night") and following the system ("os"). The sources
// are written for the first; each of their night rules is repeated here for the second, in place,
// so the cascade is the same in both.
const NIGHT = 'html.skin-theme-clientpref-night';

function followSystem(source) {
    const text = source.replace(/\/\*[\s\S]*?\*\//g, '');
    let out = '';
    let start = 0;

    for (let i = 0, depth = 0, open = 0; i < text.length; i++) {
        if (text[i] === '{' && depth++ === 0) {
            open = i;
        } else if (text[i] === '}' && --depth === 0) {
            const prelude = text.slice(start, open).trim();
            const body = text.slice(open + 1, i);

            if (prelude.startsWith('@media')) {
                out += prelude + '{' + followSystem(body) + '}';
            } else {
                out += prelude + '{' + body + '}';
                // selectors only have top-level commas between them here: no night rule uses :is(a, b) on the root
                const night = prelude.split(/,(?![^(]*\))/).filter((s) => s.includes(NIGHT));

                if (night.length) {
                    out += '@media (prefers-color-scheme: dark){'
                        + night.join(',').replaceAll(NIGHT, 'html.skin-theme-clientpref-os') + '{' + body + '}}';
                }
            }

            start = i + 1;
        }
    }

    return out;
}

const css = followSystem(inline('src/styles/main.css'));
const out = minify ? (await transform(css, { loader: 'css', minify: true, legalComments: 'none' })).code : css;
writeFileSync(process.env.WM_CSS_OUT || 'wikipedia-modern.css', out);
