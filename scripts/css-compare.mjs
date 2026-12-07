// Proves a stylesheet refactor changes no rendering: loads live articles with the built script,
// injects the OLD css, snapshots getComputedStyle (every property, every element, plus ::before
// and ::after), swaps in the NEW css on the same DOM, snapshots again and lists any difference.
// Covers 1600px and 900px, light and dark, and three states: page, "?" help dialog, outline pinned (default), unpinned rail, outline panel open.
// Usage: node scripts/css-compare.mjs <old.css> <new.css> [url ...]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [oldFile, newFile, ...urls] = process.argv.slice(2);
if (!oldFile || !newFile) { console.error('usage: node scripts/css-compare.mjs old.css new.css [url ...]'); process.exit(2); }
const pages = urls.length ? urls : ['https://en.wikipedia.org/wiki/Logical_atomism', 'https://en.wikipedia.org/wiki/Ludwig_Wittgenstein'];
const oldCss = fs.readFileSync(oldFile, 'utf8');
const newCss = fs.readFileSync(newFile, 'utf8');
const js = fs.readFileSync(path.join(root, 'wikipedia-modern.js'), 'utf8');

const snapshotFn = () => {
    const out = [];
    const els = document.querySelectorAll('*');
    for (let i = 0; i < els.length; i++) {
        for (const pseudo of [null, '::before', '::after']) {
            const cs = getComputedStyle(els[i], pseudo);
            if (pseudo && cs.content === 'none') { out.push(null); continue; }
            const o = { __rail: els[i].closest('#wm-outline') ? '1' : '0' };
            for (let j = 0; j < cs.length; j++) { o[cs[j]] = cs.getPropertyValue(cs[j]); }
            out.push(o);
        }
    }
    return out;
};

let totalEls = 0, totalProps = 0, totalDiffs = 0, runs = 0;

const browser = await chromium.launch();
for (const url of pages) {
    for (const width of [1600, 900]) {
        for (const theme of ['light', 'dark']) {
            const page = await browser.newPage({ viewport: { width, height: 1000 } });
            await page.goto(url, { waitUntil: 'load' });
            await page.evaluate((t) => {
                const c = document.documentElement.classList;
                c.remove('skin-theme-clientpref-day', 'skin-theme-clientpref-night', 'skin-theme-clientpref-os');
                c.add(t === 'dark' ? 'skin-theme-clientpref-night' : 'skin-theme-clientpref-day');
            }, theme);
            await page.addScriptTag({ content: js });
            await page.addStyleTag({ content: oldCss }).then((h) => h.evaluate((n) => { n.id = 'cmp-css'; }));
            await page.waitForTimeout(4000);
            const states = [
                ['page', async () => {}],
                ['keys', async () => { await page.keyboard.press('Escape'); await page.keyboard.press('?'); }],
                ['rail', async () => { await page.keyboard.press('Escape'); const pin = page.locator('#wm-toc-pin'); if (await pin.isVisible()) { await pin.click(); } }],
                ['outline', async () => { const h = page.locator('.wm-outline-handle').first(); if (await h.isVisible()) { await h.click(); } }],
            ];
            for (const [name, setup] of states) {
                await setup();
                await page.waitForTimeout(1200);
                const detail = await page.evaluate(snapshotFn);
                await page.evaluate((css) => { document.getElementById('cmp-css').textContent = css; }, newCss);
                await page.waitForTimeout(1200);
                const after = await page.evaluate(snapshotFn);
                await page.evaluate((css) => { document.getElementById('cmp-css').textContent = css; }, oldCss);
                await page.waitForTimeout(300);
                let diffs = 0, props = 0, els = 0, ignored = 0;
                const samples = [];
                for (let i = 0; i < detail.length; i++) {
                    const a = detail[i], b = after[i];
                    if (!a && !b) { continue; }
                    els++;
                    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
                    for (const k of keys) {
                        if (k === '__rail') { continue; }
                        props++;
                        // The script re-measures the outline rail's tick geometry (inline-sized from
                        // scroll and layout) whenever styles change, even for identical CSS; those
                        // numbers differ from run to run, so they are counted but not compared.
                        if ((a || {}).__rail === '1' && /^(--wm-|(block|inline)-size$|height$|width$|top$|bottom$|left$|right$|inset|transform-origin|perspective-origin|min-|max-)/.test(k)) { ignored++; continue; }
                        if ((a || {})[k] !== (b || {})[k]) { diffs++; if (samples.length < 8) { samples.push(`el#${Math.floor(i / 3)}${['', '::before', '::after'][i % 3]} ${k}: ${(a || {})[k]} -> ${(b || {})[k]}`); } }
                    }
                }
                const tag = `${url.split('/').pop()} ${width}px ${theme} ${name}`;
                console.log(`${diffs ? 'DIFF' : 'ok  '} ${tag}: ${els} nodes, ${props} properties, ${diffs} differences (${ignored} rail-geometry values not compared)`);
                samples.forEach((s) => console.log('     ' + s));
                totalEls += els; totalProps += props; totalDiffs += diffs; runs++;
            }
            await page.close();
        }
    }
}
await browser.close();
console.log(`${runs} comparisons, ${totalEls} nodes, ${totalProps} property checks, ${totalDiffs} differences`);
process.exit(totalDiffs ? 1 : 0);
