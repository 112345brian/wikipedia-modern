// Proves two stylesheets render identically. Loads ONE live page, injects stylesheet A, records
// getComputedStyle (every property) of every element, swaps in stylesheet B on the same page, records
// again, and diffs. Same page state for both, so only the CSS can cause a difference.
// With WM_JS=<built wikipedia-modern.js> the script runs too and its UI (the ? dialog, the outline panel) is open while comparing.
// Usage: [WM_JS=wikipedia-modern.js] node scripts/css-compare.mjs <a.css> <b.css> [article-url]
import { chromium } from 'playwright';
import fs from 'node:fs';

const [a, b, url = 'https://en.wikipedia.org/wiki/Logical_atomism'] = process.argv.slice(2);
const cssA = fs.readFileSync(a, 'utf8');
const cssB = fs.readFileSync(b, 'utf8');
const js = process.env.WM_JS ? fs.readFileSync(process.env.WM_JS, 'utf8') : '';

// Both snapshots stay in the page (returning every property of every element is too big for long articles).
const remember = () => {
    window.__wmCmp = Array.from(document.querySelectorAll('body *'), (el) => {
        const cs = getComputedStyle(el);
        const m = {};
        for (let k = 0; k < cs.length; k++) { m[cs[k]] = cs.getPropertyValue(cs[k]); }
        return [el, m];
    });
    return window.__wmCmp.length;
};
const diff = () => {
    const props = {};
    const examples = [];
    let elements = 0;
    window.__wmCmp.forEach(([el, before]) => {
        const cs = getComputedStyle(el);
        const changed = Object.keys(before).filter((k) => cs.getPropertyValue(k) !== before[k]);
        if (changed.length) {
            elements++;
            changed.forEach((k) => { props[k] = 1; });
            if (examples.length < 3) { examples.push(el.tagName + (el.id ? '#' + el.id : '') + ' ' + changed.slice(0, 4).join(',')); }
        }
    });
    return { elements, props: Object.keys(props).slice(0, 8), examples };
};

const browser = await chromium.launch();
let bad = 0;

for (const [width, dark] of [[1600, false], [1600, true], [900, false]]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: dark ? 'dark' : 'light' });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.evaluate((css) => { const s = document.createElement('style'); s.id = 'wm-cmp'; s.textContent = css; document.head.appendChild(s); }, cssA);
    if (js) {
        await page.addScriptTag({ content: js });
        await page.waitForTimeout(2500);
        await page.keyboard.press('?');
        await page.keyboard.press('t');
    }
    await page.waitForTimeout(1500);
    const total = await page.evaluate(remember);
    await page.evaluate((css) => { document.getElementById('wm-cmp').textContent = css; }, cssB);
    await page.waitForTimeout(500);
    const r = await page.evaluate(diff);
    r.examples.forEach((e) => console.log('  e.g.', e));
    console.log(`${width}px ${dark ? 'dark' : 'light'}: ${total} elements, ${r.elements} differ` + (r.elements ? ` (props: ${r.props.join(', ')})` : ''));
    bad += r.elements;
    await page.close();
}
await browser.close();
console.log(bad ? 'DIFFERENCES FOUND' : 'identical computed styles');
process.exit(bad ? 1 : 0);
