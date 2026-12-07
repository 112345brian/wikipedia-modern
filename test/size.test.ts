import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Keep every source module sensibly sized. Split by responsibility before raising this.
const MAX_LINES = 500;

const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []
    );

describe('module size', () => {
    it(`no source file exceeds ${MAX_LINES} lines`, () => {
        const tooLong = files('src')
            .map((f) => [f, readFileSync(f, 'utf8').split('\n').length] as const)
            .filter(([, n]) => n > MAX_LINES)
            .map(([f, n]) => `${f}: ${n}`);

        expect(tooLong).toEqual([]);
    });
});
