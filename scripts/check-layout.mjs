// The three rules the layout must never break, checked on live articles, with and without
// Marginalia:
//   1) readable lines: no line of body text is wider than the measure
//   2) no side scrolling: neither the page nor any box in the article
//   3) nothing obscured: sidenotes and pictures never lie over text or each other
// Exit code 1 on any failure. Needs network access. WM_ARTICLES / WM_WIDTHS narrow the run.
import fs from 'node:fs';
import { chromium } from 'playwright';

const css = fs.readFileSync(new URL('../wikipedia-modern.css', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../wikipedia-modern.js', import.meta.url), 'utf8');
const list = (name, fallback) => (process.env[name] ? process.env[name].split(',') : fallback);
const articles = list('WM_ARTICLES', ['Logical_atomism', 'Ludwig_Wittgenstein', 'World_War_II', 'France', 'Iron', 'Pi',
    'Periodic_table', 'Roman_Empire', 'Solar_System', 'List_of_countries_by_population_(United_Nations)']);
const widths = list('WM_WIDTHS', [420, 900, 1280, 1440, 1920]).map(Number);

function inspect() {
    const root = document.querySelector('#mw-content-text .mw-parser-output');
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const name = (e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${e.textContent.trim().slice(0, 30)}"`;
    const seen = (e) => e.getClientRects().length && e.checkVisibility({ visibilityProperty: true })
        && !e.closest('.mwe-math-mathml-a11y');
    // text kept for screen readers (hidden MathML, a card's source line) is not on the page
    const clipped = (e) => {
        for (; e && e !== root; e = e.parentElement) {
            const style = getComputedStyle(e);
            if (style.clipPath !== 'none' || style.clip !== 'auto' || style.opacity === '0'
                || (style.position === 'absolute' && e.offsetWidth <= 1)) return true;
        }
        return false;
    };
    // the boxes of the words themselves
    const lines = (block) => {
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        const out = [];
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const parent = node.parentElement;
            if (!node.textContent.trim() || !parent.checkVisibility({ visibilityProperty: true }) || clipped(parent)) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            out.push(...[...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1));
        }
        return out;
    };
    const meets = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4
        && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4;
    const text = [...root.querySelectorAll('p, li, dd, h2, h3, h4, blockquote')]
        .filter((e) => seen(e) && !e.closest('table, figure, .thumb, .navbox, .infobox, .sidebar'));
    const failures = [];

    const long = text.filter((e) => e.matches('p') && e.getBoundingClientRect().width > 42 * rem + 2);
    if (long.length) failures.push(`1 line length: ${long.length} paragraphs, first ${name(long[0])} ${Math.round(long[0].getBoundingClientRect().width)}px`);

    const sideways = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    if (sideways > 0) failures.push(`2 page scrolls sideways ${sideways}px`);
    const scrollers = [...root.querySelectorAll('*')].filter((e) => seen(e) && e.clientWidth > 1
        && e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX));
    if (scrollers.length) failures.push(`2 ${scrollers.length} boxes scroll sideways, first ${name(scrollers[0])}`);

    // content cut off by a box that neither fits it nor scrolls to it
    const cut = [...root.querySelectorAll('table, mjx-container, pre')].filter((e) => seen(e) && e.clientWidth > 1
        && e.scrollWidth > e.clientWidth + 6 && /hidden|clip/.test(getComputedStyle(e).overflowX));
    if (cut.length) failures.push(`3 ${cut.length} boxes cut off, first ${name(cut[0])}`);

    const covers = [...document.querySelectorAll('.wm-sn'), ...root.querySelectorAll('figure, .thumb, .infobox, .sidebar, table')]
        .filter((e) => seen(e) && !e.parentElement.closest('figure, .thumb, .infobox, .sidebar, table, .wm-sn'));
    const boxes = covers.map((e) => e.getBoundingClientRect());
    const overText = new Set();
    for (const t of text) {
        const rects = lines(t);
        boxes.forEach((b, i) => {
            // a box that is part of a block's own content is laid out in it, not over it
            if (!covers[i].contains(t) && !t.contains(covers[i]) && rects.some((r) => meets(r, b))) overText.add(`${name(covers[i])} over ${name(t)}`);
        });
    }
    if (overText.size) failures.push(`3 ${overText.size} boxes over text, first ${[...overText][0]}`);
    const stacked = [];
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, j) => {
        if (meets(a, b)) stacked.push(`${name(covers[i])} / ${name(covers[i + 1 + j])}`);
    }));
    if (stacked.length) failures.push(`3 ${stacked.length} boxes over each other, first ${stacked[0]}`);

    return failures;
}

const browser = await chromium.launch();
let failed = 0;
for (const article of articles) {
    for (const width of widths) {
        for (const marginalia of width >= 1280 ? ['0', '1'] : ['0']) {
            const page = await browser.newPage({ viewport: { width, height: 1000 }, bypassCSP: true });
            await page.addInitScript((on) => localStorage.setItem('wm-marginalia', on), marginalia);
            // a slow load is not a layout failure: try again
            const url = 'https://en.wikipedia.org/wiki/' + article;
            await page.goto(url, { waitUntil: 'load', timeout: 60000 }).catch(() => page.goto(url, { waitUntil: 'load', timeout: 60000 }));
            await page.addStyleTag({ content: css });
            // logged-out fundraising banners are Wikipedia's own, and random: not what is under test
            await page.addStyleTag({ content: '#siteNotice { display: none !important; }' });
            await page.addScriptTag({ content: js });
            await page.waitForTimeout(2500);
            // formulas are drawn only when scrolled to: visit the whole page first
            await page.evaluate(async () => {
                for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
                    scrollTo(0, y);
                    await new Promise((done) => setTimeout(done, 40));
                }
                scrollTo(0, 0);
            });
            await page.waitForTimeout(1000);
            const failures = await page.evaluate(inspect);
            if (failures.length) failed++;
            console.log(`${failures.length ? 'FAIL' : 'ok  '} ${article} ${width}${marginalia === '1' ? ' marginalia' : ''}`);
            failures.forEach((f) => console.log('       ' + f));
            await page.close();
        }
    }
}
await browser.close();
console.log(`${failed} failing`);
if (failed) process.exit(1);
