// The right-hand column must never change the body text: every paragraph keeps its size when
// whatever actually floats right is removed, and the page never scrolls sideways.
import fs from 'node:fs';
import { chromium } from 'playwright';

const css = fs.readFileSync(new URL('../wikipedia-modern.css', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../wikipedia-modern.js', import.meta.url), 'utf8');
const articles = ['Logical_atomism', 'Ludwig_Wittgenstein', 'Bertrand_Russell', 'World_War_II', 'Albert_Einstein', 'France', 'Iron'];
const widths = [900, 1279, 1280, 1400, 1600, 2048];

const browser = await chromium.launch();
let failures = 0;
for (const article of articles) {
    for (const width of widths) {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, bypassCSP: true });
        // WM_MARGINALIA=1 runs the same check with marginalia mode on
        if (process.env.WM_MARGINALIA) {
            await page.addInitScript(() => localStorage.setItem('wm-marginalia', '1'));
        }
        await page.goto('https://en.wikipedia.org/wiki/' + article, { waitUntil: 'load' });
        await page.addStyleTag({ content: css });
        await page.addScriptTag({ content: js });
        await page.waitForTimeout(2500);
        const result = await page.evaluate(() => {
            const floats = [...document.querySelectorAll('.mw-parser-output *')]
                .filter((e) => getComputedStyle(e).float === 'right');
            const side = '.infobox, .sidebar, .mw-stack, figure, .thumb';
            const text = [...document.querySelectorAll('.mw-parser-output p, .mw-parser-output > ul > li, .mw-parser-output section > ul > li')]
                .filter((e) => e.offsetHeight > 0 && !e.closest('table, figure, .thumb, .mw-stack, .sidebar')
                    && !e.querySelector(side) && !floats.some((f) => e === f || f.contains(e) || e.contains(f)));
            const size = (e) => `${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`;
            const before = text.map(size);
            floats.forEach((f) => f.style.setProperty('display', 'none', 'important'));
            const changed = text.filter((e, i) => size(e) !== before[i]);
            return {
                paragraphs: text.length,
                changed: changed.length,
                first: changed[0]?.textContent.slice(0, 60),
                sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
        });
        const ok = result.changed === 0 && result.sideways <= 0;
        if (!ok) failures++;
        console.log(`${ok ? 'ok  ' : 'FAIL'} ${article} ${width} ${JSON.stringify(result)}`);
        await page.close();
    }
}
await browser.close();
if (failures) process.exit(1);
