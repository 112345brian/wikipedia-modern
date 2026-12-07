// Compares what the legacy script and the built TypeScript bundle do to the same live article:
// counts of every wm-* class and wm-* id, then lists differences.
// Usage: npm run parity -- <old.js> <new.js> [article-url]   (diffs two builds of the script)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [legacy, built, url = 'https://en.wikipedia.org/wiki/Logical_atomism'] = process.argv.slice(2);
const css = fs.readFileSync(path.join(root, 'wikipedia-modern.css'), 'utf8');

async function snapshot(file) {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    await page.goto(url, { waitUntil: 'load' });
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: fs.readFileSync(file, 'utf8') });
    await page.waitForTimeout(4000);
    const out = await page.evaluate(() => {
        const counts = {};
        document.querySelectorAll('[class*="wm-"], [id*="wm-"]').forEach((el) => {
            [...el.classList].filter((c) => c.startsWith('wm-')).forEach((c) => { counts['.' + c] = (counts['.' + c] || 0) + 1; });
            if (el.id.startsWith('wm-')) { counts['#' + el.id] = (counts['#' + el.id] || 0) + 1; }
        });
        return counts;
    });
    await browser.close();
    return out;
}

const a = await snapshot(legacy);
const b = await snapshot(built);
const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
const diffs = keys.filter((k) => a[k] !== b[k]);

console.log(`legacy: ${Object.keys(a).length} wm-* names, built: ${Object.keys(b).length}`);
diffs.forEach((k) => console.log(`DIFF ${k}: legacy ${a[k] ?? 0}, built ${b[k] ?? 0}`));
console.log(diffs.length ? `${diffs.length} differences` : 'identical wm-* footprint');
