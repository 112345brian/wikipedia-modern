import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The dependency rule, enforced: core knows nothing of the DOM or outer layers;
// app knows nothing of the DOM or adapters. Only adapters/ and main.ts touch the page.
const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []
    );

const DOM = /\b(document|window|localStorage|navigator|getComputedStyle|HTMLElement|Element|Node|Event)\b/;
const code = (f: string): string =>
    readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

describe('layer boundaries', () => {
    it('core is pure: no DOM globals, no imports from app/adapters', () => {
        for (const f of files('src/core')) {
            expect(code(f), f).not.toMatch(DOM);
            expect(code(f), f).not.toMatch(/from\s+['"](\.\.\/(app|adapters)|\.\.\/main)/);
        }
    });
    it('app depends only on core: no DOM globals, no adapters', () => {
        for (const f of files('src/app')) {
            expect(code(f), f).not.toMatch(DOM);
            expect(code(f), f).not.toMatch(/from\s+['"](\.\.\/adapters|\.\.\/main)/);
        }
    });
    it('core and app hold no site-specific literals (those live in adapters/wikipedia)', () => {
        // Back-matter section names (core/backMatter.ts) are the known exception until they move into the profile.
        const SITE = /wikimedia|wikipedia\.org|donate|jstor|arxiv|pubmed|archive\.(org|today)|webcitation/i;
        const known = new Set(['src/core/backMatter.ts']);
        for (const f of [...files('src/core'), ...files('src/app')]) {
            if (known.has(f)) {
                continue;
            }
            expect(code(f), f).not.toMatch(SITE);
        }
    });
});
