import { describe, expect, it } from 'vitest';
import { excerpt, repeats, splitMargin, stackSidenotes } from '../src/core/sidenotes';

const box = (anchor: number, height = 50) => ({ anchor, height });

describe('stackSidenotes', () => {
    it('leaves notes with room level with their lines', () => {
        expect(stackSidenotes([box(0), box(200)], [], 8)).toEqual([0, 200]);
    });
    it('pushes down notes that would overlap, including same-line ones, in order', () => {
        expect(stackSidenotes([box(100), box(100), box(110)], [], 8)).toEqual([100, 158, 216]);
    });
    it('orders by anchor, keeping the input order of the result', () => {
        expect(stackSidenotes([box(300), box(0)], [], 8)).toEqual([300, 0]);
    });
    it('starts below an obstacle it would cover, and the ones after follow', () => {
        const figure = { top: 120, bottom: 400 };
        expect(stackSidenotes([box(0), box(90), box(100)], [figure], 8)).toEqual([0, 408, 466]);
    });
    it('clears several obstacles, given in any order', () => {
        const obstacles = [{ top: 130, bottom: 200 }, { top: 0, bottom: 100 }];
        expect(stackSidenotes([box(10)], obstacles, 8)).toEqual([208]);
    });
    it('handles nothing to place and zero heights', () => {
        expect(stackSidenotes([], [], 8)).toEqual([]);
        expect(stackSidenotes([box(5, 0), box(5, 0)], [], 0)).toEqual([5, 5]);
    });
    it('stays fast and free of overlap with many notes', () => {
        const boxes = Array.from({ length: 1000 }, (_, i) => box(i * 3, 20));
        const tops = stackSidenotes(boxes, [], 4);
        expect(tops.every((t, i) => i === 0 || t >= (tops[i - 1] as number) + 24)).toBe(true);
    });
});

describe('column and repeats', () => {
    it('splits the column between figures and sidenotes, right of where it starts', () => {
        // room = 1600 - 8 - 1096 - 12 = 484 -> figures 13rem (cap), notes the rest
        expect(splitMargin(1096, 1600, 16)).toEqual({ figureRem: 13, left: 1316, width: 276 });
        // room = 300 -> figures at the 9rem floor
        expect(splitMargin(940, 1260, 16)).toEqual({ figureRem: 9, left: 1096, width: 156 });
        expect(splitMargin(100, 2000, 16)?.width).toBe(352);
    });
    it('does not split a column too thin for both', () => {
        expect(splitMargin(980, 1265, 16)).toBeNull();
        expect(splitMargin(2000, 1000, 16)).toBeNull();
    });
    it('marks later citations of the same target', () => {
        expect(repeats(['a', 'b', 'a', 'a'])).toEqual([false, false, true, true]);
    });
    it('shortens a source', () => {
        expect(excerpt('  Smith,\n  A Book ', 40)).toBe('Smith, A Book');
        expect(excerpt('abcdef ghij', 7)).toBe('abcdef…');
        expect(excerpt('', 7)).toBe('');
    });
});
