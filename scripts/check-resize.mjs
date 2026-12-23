#!/usr/bin/env node
// Resize check: the page must reflow itself when the window is resized, not only look
// right when it is loaded at that size.
//
// For each size in SIZES it loads the article fresh, records a layout snapshot, then loads
// one page and resizes it live through SEQUENCE (down, back up, and a height change)
// without reloading, and compares each live snapshot with the fresh one. Any difference
// means state computed at load went stale (classes, pinned panel, rail ticks and labels,
// figure placement, overflow). It runs once with the Contents panel pinned and once with
// it collapsed to the rail.
//
// Usage (from this folder):
//   npm install                    # once; add PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 to reuse a browser you already have
//   npm run check-resize           # or: node check-resize.mjs [article-url]
// Exit code 0 = live resize matches fresh loads everywhere; 1 = differences (printed).
// Needs network access to Wikipedia. The userscript and userstyle are injected from the
// repo root (Wikipedia's CSP blocks loading them as ordinary scripts).

import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// WM_SCRIPT / WM_STYLE override the files under test (e.g. an older revision, to confirm the check catches a bug).
const SCRIPT = process.env.WM_SCRIPT || path.join(root, 'wikipedia-modern.js');
const STYLE = process.env.WM_STYLE || path.join(root, 'wikipedia-modern.css');
const URL = process.argv[2] || 'https://en.wikipedia.org/wiki/Neo-Marxism';

// Widths sit clearly on each side of the layout breakpoints (the Contents layout switches near 850px,
// stacked figures at 1200px, phone below): a size right ON a breakpoint depends on the scrollbar width.
const FRESH_SIZES = [[1920, 900], [1366, 900], [1100, 900], [900, 900], [800, 900], [420, 900], [1366, 500]];
const SEQUENCE = [[1920, 900], [1366, 900], [1100, 900], [900, 900], [800, 900], [420, 900], [800, 900], [900, 900], [1100, 900], [1366, 900], [1366, 500], [1366, 900], [1920, 900]];

function snapshot(page) {
    return page.evaluate(() => {
        const rect = (selector) => {
            const el = document.querySelector(selector);

            if (!el) {
                return null;
            }

            const style = getComputedStyle(el);

            if (style.display === 'none' || style.visibility === 'hidden') {
                return 'hidden';
            }

            const box = el.getBoundingClientRect();

            return [Math.round(box.left), Math.round(box.width), Math.round(box.height)];
        };
        const ticks = [...document.querySelectorAll('.wm-tick')].filter((t) => t.getBoundingClientRect().height > 0);
        const figure = document.querySelector('.mw-parser-output .infobox, .mw-parser-output .sidebar');

        return {
            classes: [...document.documentElement.classList].filter((c) => c.startsWith('wm-')).sort().join(' '),
            content: rect('.mw-content-container'),
            panel: rect('.vector-column-start'),
            rail: rect('#wm-outline'),
            tickCount: ticks.length,
            tickHeightSum: ticks.map((t) => Math.round(t.getBoundingClientRect().height)).reduce((a, b) => a + b, 0),
            labelsVisible: [...document.querySelectorAll('.wm-tick-label')]
                .filter((l) => getComputedStyle(l).display !== 'none' && l.getBoundingClientRect().height > 0).length,
            figure: figure
                ? [getComputedStyle(figure).float, Math.round(figure.getBoundingClientRect().left), Math.round(figure.getBoundingClientRect().width)]
                : null,
            horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 1
        };
    });
}

async function load(browser, [width, height], pinPref) {
    for (let attempt = 0; attempt < 3; attempt++) {
        const context = await browser.newContext({ viewport: { width, height } });
        const page = await context.newPage();

        try {
            // null = leave the stored preference alone (the default, pinned); '0' = collapsed rail
            await page.addInitScript((pin) => {
                try {
                    localStorage.removeItem('wm-toc-pin');

                    if (pin !== null) {
                        localStorage.setItem('wm-toc-pin', pin);
                    }
                } catch (e) { /* storage unavailable */ }
            }, pinPref);
            await page.addInitScript({ path: SCRIPT });
            await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
            await page.addStyleTag({ path: STYLE });
            // a logged-out fundraising banner comes and goes between loads
            await page.addStyleTag({ content: '#siteNotice { display: none !important; }' });
            await page.waitForTimeout(3500);

            return { context, page };
        } catch (error) {
            await context.close();
            await new Promise((resolve) => setTimeout(resolve, 2500));
        }
    }

    throw new Error('Could not load ' + URL + ' at ' + width + 'x' + height);
}

const label = ([w, h]) => w + 'x' + h;
const browser = await chromium.launch();
let failures = 0;

for (const [pinPref, name] of [[null, 'pinned panel (default)'], ['0', 'collapsed rail']]) {
    const fresh = {};

    for (const size of FRESH_SIZES) {
        const { context, page } = await load(browser, size, pinPref);

        fresh[label(size)] = await snapshot(page);
        await context.close();
        await new Promise((resolve) => setTimeout(resolve, 800));
    }

    const { context, page } = await load(browser, SEQUENCE[0], pinPref);

    for (const size of SEQUENCE) {
        await page.setViewportSize({ width: size[0], height: size[1] });
        await page.waitForTimeout(1500);

        const live = await snapshot(page);
        const expected = fresh[label(size)];
        if (process.env.DEBUG_RESIZE) {
            console.log('  ' + label(size) + ' live=' + JSON.stringify(live.classes) + ' fresh=' + JSON.stringify(expected.classes));
        }

        const different = Object.keys(expected).filter((k) => JSON.stringify(expected[k]) !== JSON.stringify(live[k]));

        if (different.length) {
            failures += 1;
            console.log('FAIL [' + name + '] resized to ' + label(size));

            for (const key of different) {
                console.log('  ' + key + ': fresh load = ' + JSON.stringify(expected[key]) + ', live resize = ' + JSON.stringify(live[key]));
            }
        }
    }

    await context.close();
    console.log((failures ? '' : 'ok   ') + '[' + name + '] ' + SEQUENCE.length + ' resizes compared with fresh loads');
}

await browser.close();

if (failures) {
    console.log(failures + ' size(s) differ: layout state went stale after a resize.');
    process.exit(1);
}

console.log('Live resize matches a fresh load at every size.');
