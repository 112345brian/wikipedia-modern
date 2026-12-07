// Proves two stylesheets render identically. Loads ONE live page, injects stylesheet A, records
// getComputedStyle (every property) of every element, swaps in stylesheet B on the same page, records
// again, and diffs. Same page state for both, so only the CSS can cause a difference.
// Usage: node scripts/css-compare.mjs <a.css> <b.css> [article-url]
import { chromium } from 'playwright';
import fs from 'node:fs';

const [a, b, url = 'https://en.wikipedia.org/wiki/Logical_atomism'] = process.argv.slice(2);
const cssA = fs.readFileSync(a, 'utf8');
const cssB = fs.readFileSync(b, 'utf8');

const collect = () => {
    const rows = [];
    document.querySelectorAll('body *').forEach((el) => {
        const cs = getComputedStyle(el);
        const m = {};
        for (let k = 0; k < cs.length; k++) { m[cs[k]] = cs.getPropertyValue(cs[k]); }
        rows.push([el.tagName + (el.id ? '#' + el.id : ''), m]);
    });
    return rows;
};

const browser = await chromium.launch();
let bad = 0;

for (const [width, dark] of [[1600, false], [1600, true], [900, false]]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: dark ? 'dark' : 'light' });
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate((css) => { const s = document.createElement('style'); s.id = 'wm-cmp'; s.textContent = css; document.head.appendChild(s); }, cssA);
    await page.waitForTimeout(1500);
    const x = await page.evaluate(collect);
    await page.evaluate((css) => { document.getElementById('wm-cmp').textContent = css; }, cssB);
    await page.waitForTimeout(500);
    const y = await page.evaluate(collect);
    const props = {};
    let elements = 0;
    x.forEach(([tag, m], i) => {
        const o = y[i];
        let differs = false;
        for (const k in m) { if (!o || m[k] !== o[1][k]) { differs = true; props[k] = (props[k] || 0) + 1; } }
        if (differs) { elements++; if (elements <= 3) { console.log('  e.g.', tag, Object.keys(props).slice(0, 4).join(',')); } }
    });
    const n = elements + Math.abs(x.length - y.length);
    console.log(`${width}px ${dark ? 'dark' : 'light'}: ${x.length} elements, ${n} differ` + (n ? ` (props: ${Object.keys(props).slice(0, 8).join(', ')})` : ''));
    bad += n;
    await page.close();
}
await browser.close();
console.log(bad ? 'DIFFERENCES FOUND' : 'identical computed styles');
process.exit(bad ? 1 : 0);
