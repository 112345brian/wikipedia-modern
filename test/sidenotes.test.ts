import { describe, expect, it } from 'vitest';
import { excerpt, repeats, stackSidenotes, type Span } from '../src/core/sidenotes';

const box = (anchor: number, height = 50) => ({ anchor, height });
const fit = { gap: 8, min: 20, line: 15, drift: 60 };
const tops = (boxes: ReturnType<typeof box>[], obstacles: Span[] = []) =>
    stackSidenotes(boxes, obstacles, fit).map((p) => p.top);
const heights = (boxes: ReturnType<typeof box>[], obstacles: Span[] = []) =>
    stackSidenotes(boxes, obstacles, fit).map((p) => p.height);

describe('stackSidenotes', () => {
    it('leaves notes with room level with their lines and whole', () => {
        expect(stackSidenotes([box(0), box(200)], [], fit)).toEqual([{ top: 0, height: 50 }, { top: 200, height: 50 }]);
    });
    it('pushes down a note that would overlap, without cutting while it stays near its line', () => {
        expect(tops([box(100), box(100)])).toEqual([100, 158]);
        expect(heights([box(100), box(100)])).toEqual([50, 50]);
    });
    it('cuts earlier notes to whole lines so later ones stay within drift', () => {
        const boxes = [box(0, 200), box(10, 200)];
        // the second must start by 70, so the first gets 20 + 2 lines
        expect(heights(boxes)).toEqual([50, 200]);
        expect(tops(boxes)).toEqual([0, 58]);
    });
    it('keeps every crowded note near its line while one-line notes can fit', () => {
        const boxes = Array.from({ length: 12 }, (_, i) => box(Math.floor(i / 2) * 60, 140));
        const placed = stackSidenotes(boxes, [], fit);
        expect(placed.every((p, i) => p.top - (boxes[i] as { anchor: number }).anchor <= 60)).toBe(true);
        expect(placed.every((p, i) => i === 0 || p.top >= (placed[i - 1] as { top: number }).top + (placed[i - 1] as { height: number }).height + 8)).toBe(true);
        expect(placed.every((p) => p.height >= 20)).toBe(true);
    });
    it('goes past drift, one line each, when even those do not fit', () => {
        const boxes = Array.from({ length: 6 }, () => box(0, 100));
        expect(heights(boxes).slice(0, 5)).toEqual([20, 20, 20, 20, 20]);
        expect(tops(boxes)).toEqual([0, 28, 56, 84, 112, 140]);
    });
    it('orders by anchor, keeping the input order of the result', () => {
        expect(tops([box(300), box(0)])).toEqual([300, 0]);
    });
    it('starts below an obstacle it would cover', () => {
        const figure = { top: 120, bottom: 400 };
        expect(tops([box(0), box(110)], [figure])).toEqual([0, 408]);
        expect(tops([box(10)], [{ top: 30, bottom: 200 }, { top: 0, bottom: 20 }])).toEqual([208]);
    });
    it('is cut short rather than run into an obstacle below', () => {
        expect(stackSidenotes([box(0, 200)], [{ top: 70, bottom: 400 }], fit)).toEqual([{ top: 0, height: 50 }]);
    });
    it('handles nothing to place, and notes smaller than a line', () => {
        expect(stackSidenotes([], [], fit)).toEqual([]);
        expect(heights([box(5, 0), box(5, 12)])).toEqual([0, 12]);
    });
});

describe('column and repeats', () => {
    it('marks later citations of the same target', () => {
        expect(repeats(['a', 'b', 'a', 'a'])).toEqual([false, false, true, true]);
    });
    it('shortens a source', () => {
        expect(excerpt('  Smith,\n  A Book ', 40)).toBe('Smith, A Book');
        expect(excerpt('abcdef ghij', 7)).toBe('abcdef…');
        expect(excerpt('', 7)).toBe('');
    });
});
