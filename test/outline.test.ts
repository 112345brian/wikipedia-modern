import { describe, expect, it } from 'vitest';
import {
    currentSectionIndex, currentSubIndex, formatPercent, layoutRail, readingPoint, scrollTop,
    sectionBounds, STAND_IN, stepOnward, stepTarget, subBounds, tickProgress, type RailSection
} from '../src/core/outline';

describe('bounds', () => {
    it('section 0 starts at 0 and each ends where the next begins', () => {
        expect(sectionBounds([999, 100, 400], 1000)).toEqual([{ y0: 0, y1: 100 }, { y0: 100, y1: 400 }, { y0: 400, y1: 1000 }]);
    });
    it('clamps tops into [0, total]', () => {
        expect(sectionBounds([0, -50, 5000], 1000).map((b) => b.y0)).toEqual([0, 0, 1000]);
    });
    it('keeps subsections inside the parent', () => {
        expect(subBounds([50, 300, 900], { y0: 100, y1: 500 })).toEqual([
            { y0: 100, y1: 300 }, { y0: 300, y1: 500 }, { y0: 500, y1: 500 }
        ]);
    });
});

describe('reading position', () => {
    it('line is the top at page top and the bottom at the very end', () => {
        expect(readingPoint(0, 800, 2000).line).toBe(0);
        expect(readingPoint(2000, 800, 2000).line).toBe(2800);
    });
    it('does not sweep on a page that does not scroll', () => {
        expect(readingPoint(0, 800, 0)).toEqual({ line: 0, probe: 240 });
    });
    it('picks the last section above the probe, and the last once at the end', () => {
        expect(currentSectionIndex([0, 100, 400, 900], 450, 0, 2000)).toBe(2);
        expect(currentSectionIndex([0, 100, 400, 900], 50, 1999, 2000)).toBe(3);
        expect(currentSectionIndex([0, 100, 400, 900], 50, 1990, 2000)).toBe(0);
    });
    it('sub index is -1 before the first sub', () => {
        expect(currentSubIndex([200, 300], 100)).toBe(-1);
        expect(currentSubIndex([200, 300], 250)).toBe(0);
    });
    it('tick progress clamps, and handles empty spans', () => {
        expect(tickProgress(50, 0, 100)).toBe(0.5);
        expect(tickProgress(-10, 0, 100)).toBe(0);
        expect(tickProgress(500, 0, 100)).toBe(1);
        expect(tickProgress(10, 20, 20)).toBe(0);
        expect(tickProgress(30, 20, 20)).toBe(1);
        expect(formatPercent(0.3751)).toBe('37.5%');
    });
});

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

const sec = (y0: number, y1: number, extra: Partial<RailSection> = {}): RailSection => ({ y0, y1, subs: [], ...extra });

describe('layoutRail', () => {
    const sections = [sec(0, 100), sec(100, 400), sec(400, 1000)];
    const base = { sections, height: 300, total: 1000, currentIndex: 0, labelsOn: false, lineH: 16, metaFrom: -1 };

    it('fills the rail exactly, in order, sized by section length', () => {
        const { nodes } = layoutRail(base);
        expect(nodes).toHaveLength(3);
        expect(nodes[0]!.top).toBe(0);
        const sum = nodes.reduce((s, n) => s + n.h, 0);
        expect(sum).toBeCloseTo(300);
        expect(nodes[2]!.h).toBeGreaterThan(nodes[1]!.h);
        expect(nodes[1]!.h).toBeGreaterThan(nodes[0]!.h);
        nodes.forEach((n, i) => { if (i) expect(n.top).toBeCloseTo(nodes[i - 1]!.top + nodes[i - 1]!.h); });
    });
    it('opens the current section into its subsections', () => {
        const s = [sec(0, 100), sec(100, 1000, { subs: [{ y0: 200, y1: 600 }, { y0: 600, y1: 1000 }] })];
        const { nodes, expanded } = layoutRail({ ...base, sections: s, currentIndex: 1 });
        expect(expanded).toBe(1);
        expect(nodes.map((n) => [n.section, n.sub])).toEqual([[0, null], [1, null], [1, 0], [1, 1]]);
        expect(nodes[1]!.y1).toBe(200);
    });
    it('gives titles to the current section first when space is short', () => {
        const many = Array.from({ length: 12 }, (_, i) => sec(i * 100, (i + 1) * 100));
        const { nodes } = layoutRail({ ...base, sections: many, height: 130, total: 1200, currentIndex: 5, labelsOn: true });
        const labeled = nodes.filter((n) => n.labeled).map((n) => n.section);
        expect(labeled).toContain(5);
        expect(labeled.length).toBeLessThan(12);
        expect(layoutRail({ ...base, sections: many, height: 130, total: 1200, currentIndex: 5 }).nodes.some((n) => n.labeled)).toBe(false);
    });
    const split = [sec(0, 100), sec(100, 900), sec(900, 950), sec(950, 1000)];
    const withMeta = { ...base, sections: split, total: 1000, metaFrom: 2, height: 400 };

    it('shows the article with the back matter as one line under a divider', () => {
        const { nodes, groupTop } = layoutRail({ ...withMeta, currentIndex: 1 });
        expect(nodes.map((n) => [n.section, n.sub])).toEqual([[0, null], [1, null], [2, STAND_IN]]);
        const [a, b, line] = nodes;
        expect(a!.h + b!.h).toBeCloseTo(400 - (24 + 18));
        expect(b!.y1).toBe(900);
        expect(groupTop).toBeGreaterThan(b!.top + b!.h - 1);
        expect(line!.top).toBeGreaterThan(groupTop!);
        expect(line!.top + line!.h).toBeCloseTo(400);
    });
    it('in the back matter, gives it the rail and folds the article into one line above', () => {
        const { nodes, groupTop } = layoutRail({ ...withMeta, currentIndex: 3 });
        expect(nodes.map((n) => [n.section, n.sub])).toEqual([[0, STAND_IN], [2, null], [3, null]]);
        const [line, a, b] = nodes;
        expect(line).toMatchObject({ top: 0, y0: 0, y1: 900, labeled: true });
        expect(groupTop).toBeGreaterThan(line!.h - 1);
        expect(a!.top).toBeGreaterThan(groupTop!);
        expect(b!.top + b!.h).toBeCloseTo(400);
    });
    it('survives degenerate input', () => {
        expect(layoutRail({ ...base, sections: [] }).nodes).toEqual([]);
        expect(layoutRail({ ...base, sections: [sec(0, 0)], total: 0 }).nodes).toHaveLength(1);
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
