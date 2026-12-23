import { describe, expect, it } from 'vitest';
import { scrollTop, stepOnward, stepTarget } from '../src/core/outline';

describe('stepping and scrolling', () => {
    const y0s = [0, 500, 1200, 3000];
    it('next goes to the first section below, none at the end', () => {
        expect(stepTarget(y0s, 0, 1)).toBe(1);
        expect(stepTarget(y0s, 1200, 1)).toBe(3);
        expect(stepTarget(y0s, 3000, 1)).toBe(-1);
    });
    it('previous first returns to the start of the current section', () => {
        expect(stepTarget(y0s, 1300, -1)).toBe(2);
        expect(stepTarget(y0s, 1200 - 72 - 4, -1)).toBe(1);
        expect(stepTarget(y0s, 0, -1)).toBe(0);
    });
    it('empty list has no target', () => {
        expect(stepTarget([], 0, 1)).toBe(-1);
        expect(stepTarget([], 0, -1)).toBe(-1);
    });
    it('scrolls under the header, or to the very top', () => {
        expect(scrollTop(1000, false)).toBe(928);
        expect(scrollTop(10, false)).toBe(0);
        expect(scrollTop(1000, true)).toBe(0);
    });
});

describe('stepOnward', () => {
    const y0s = [0, 1000, 1900, 1950];
    const end = { scrollY: 1200, height: 800, scrollHeight: 2000 };

    it('moves past sections the page cannot bring to the top', () => {
        const first = stepOnward(y0s, end, 1, null);

        expect(first).toBe(2);
        expect(stepOnward(y0s, end, 1, first)).toBe(3);
        expect(stepOnward(y0s, end, 1, 3)).toBe(-1);
    });
    it('is stepTarget everywhere else', () => {
        expect(stepOnward(y0s, { ...end, scrollY: 0 }, 1, 2)).toBe(1);
        expect(stepOnward(y0s, end, -1, 3)).toBe(1);
    });
});
