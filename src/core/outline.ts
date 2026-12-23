// The outline's model and maths, as pure functions over plain numbers.
// Ported from the legacy script's collectSections/layoutOutline/updateOutline/
// layoutRailSlots/stepSection, with the DOM reads and writes removed: the adapter
// measures the page and passes numbers in, and applies the numbers that come out.

export const SCROLL_OFFSET_PX = 72;
export const RAIL_STEP = 18;
export const RAIL_DIVIDER_GAP = 12;
/** `sub` of the one line standing in for the group (article or back matter) that is not on show. */
export const STAND_IN = -1;
/** Its title, by the section it jumps to: the page top, or where the back matter starts. */
export const standInLabel = (section: number): string => (section === 0 ? 'Back to article top' : 'Jump to references and related material');

export interface Bounds {
    y0: number;
    y1: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Section extents in document coordinates. `tops[0]` (the page top) is ignored: section 0 starts at 0. */
export function sectionBounds(tops: readonly number[], total: number): Bounds[] {
    const y0 = tops.map((top, i) => (i === 0 ? 0 : Math.min(total, Math.max(0, top))));

    return y0.map((start, i) => ({ y0: start, y1: i + 1 < y0.length ? (y0[i + 1] as number) : total }));
}

/** Subsection extents, kept inside their parent section. */
export function subBounds(tops: readonly number[], parent: Bounds): Bounds[] {
    const y0 = tops.map((top) => Math.min(parent.y1, Math.max(parent.y0, top)));

    return y0.map((start, k) => ({ y0: start, y1: k + 1 < y0.length ? (y0[k + 1] as number) : parent.y1 }));
}

export interface ReadingPoint {
    /** Sweeps from the top of the viewport (page top) to its bottom (page end), so the rail is empty at the top and full at the end. */
    line: number;
    /** The y that decides which section is "being read". */
    probe: number;
}

export function readingPoint(scrollY: number, viewportH: number, maxScroll: number): ReadingPoint {
    const f = maxScroll > 0 ? clamp(scrollY / maxScroll, 0, 1) : 0;

    return { line: scrollY + viewportH * f, probe: scrollY + viewportH * 0.3 };
}

/** Index of the section being read: the last one starting at or above the probe; the last section once scrolled to the very end. */
export function currentSectionIndex(y0s: readonly number[], probe: number, scrollY: number, maxScroll: number): number {
    let index = 0;

    y0s.forEach((y0, i) => {
        if (y0 <= probe) {
            index = i;
        }
    });

    if (maxScroll > 0 && scrollY >= maxScroll - 2) {
        index = Math.max(0, y0s.length - 1);
    }

    return index;
}

/** Index of the subsection being read inside the current section, or -1. */
export function currentSubIndex(subY0s: readonly number[], probe: number): number {
    let cur = -1;

    subY0s.forEach((y0, k) => {
        if (y0 <= probe) {
            cur = k;
        }
    });

    return cur;
}

/** How far the reading line has got through a tick's span, 0..1. */
export function tickProgress(line: number, y0: number, y1: number): number {
    const span = y1 - y0;

    return span > 0 ? clamp((line - y0) / span, 0, 1) : (line >= y0 ? 1 : 0);
}

/** "37.5%" — rounded to a tenth of a percent, as the tick's --p custom property. */
export function formatPercent(p: number): string {
    return Math.round(p * 1000) / 10 + '%';
}

/** The section to jump to for [ / ], or -1. "Previous" first returns to the start of the current section. */
export function stepTarget(y0s: readonly number[], scrollY: number, direction: 1 | -1): number {
    if (!y0s.length) {
        return -1;
    }

    const probe = scrollY + SCROLL_OFFSET_PX + 4;
    let target: number;

    if (direction > 0) {
        for (target = 0; target < y0s.length && (y0s[target] as number) <= probe; target++) { /* first section below */ }
    } else {
        for (target = y0s.length - 1; target > 0 && (y0s[target] as number) >= probe - 8; target--) { /* last section above */ }
    }

    return target >= 0 && target < y0s.length ? target : -1;
}

/**
 * `stepTarget`, but able to get past a section too close to the end of the page to reach the top:
 * once the page can scroll no further, count on from the section the last press went to.
 */
export function stepOnward(
    y0s: readonly number[],
    view: { scrollY: number; height: number; scrollHeight: number },
    direction: 1 | -1,
    last: number | null
): number {
    const target = stepTarget(y0s, view.scrollY, direction);
    const atEnd = view.scrollY + view.height >= view.scrollHeight - 2;

    if (direction !== 1 || !atEnd || last === null || target > last) {
        return target;
    }

    return last + 1 < y0s.length ? last + 1 : -1;
}

/** Scroll position that puts a section just under the sticky header; the very top for section 0. */
export function scrollTop(y0: number, isTop: boolean): number {
    return isTop ? 0 : Math.max(0, y0 - SCROLL_OFFSET_PX);
}

/* ── The rail ─────────────────────────────────────────────────────────────── */

export interface RailSection {
    y0: number;
    y1: number;
    subs: Bounds[];
}

export interface RailInput {
    sections: RailSection[];
    /** Height of the rail in px. */
    height: number;
    /** Total document height the rail represents. */
    total: number;
    currentIndex: number;
    /** Titles are shown beside the ticks (enough gutter, panel not pinned). */
    labelsOn: boolean;
    /** Line height of a title in px. */
    lineH: number;
    /** Index where the back matter starts, or <= 0 when there is none. */
    metaFrom: number;
}

export interface RailNode {
    section: number;
    /** Subsection index within `section`, null for the section itself, or STAND_IN. */
    sub: number | null;
    y0: number;
    y1: number;
    len: number;
    labeled: boolean;
    top: number;
    h: number;
    /** Title lines that fit in the node's own height. */
    lines: number;
}

export interface RailLayout {
    nodes: RailNode[];
    /** Index of the section opened out into its subsections, or -1. */
    expanded: number;
    /** Top of the divider between the group on show and the stand-in, when there is back matter. */
    groupTop: number | null;
}

/**
 * Share the rail's height out among one group: the article, or (while reading it) the back
 * matter, sized by section length. The other group is a single stand-in line past a divider.
 * Titles are kept for the section being read, then its neighbours, then the longest ones.
 */
export function layoutRail(input: RailInput): RailLayout {
    const { sections, currentIndex, labelsOn, lineH, metaFrom } = input;
    const hasMeta = metaFrom > 0 && metaFrom < sections.length;
    const inBack = hasMeta && currentIndex >= metaFrom;
    const from = inBack ? metaFrom : 0;
    const to = hasMeta && !inBack ? metaFrom : sections.length;
    const minH = Math.ceil(lineH) + 2;
    const slot = Math.max(RAIL_STEP, minH);
    const standInBlock = hasMeta ? slot + RAIL_DIVIDER_GAP * 2 : 0;
    const blockH = Math.max(RAIL_STEP * 3, input.height - standInBlock);
    const blockTop = inBack ? standInBlock : 0;
    const blockEnd = to < sections.length ? (sections[to] as RailSection).y0 : input.total;
    const node = (section: number, sub: number | null, y0: number, y1: number): RailNode =>
        ({ section, sub, y0, y1, len: Math.max(0, y1 - y0), labeled: false, top: 0, h: 0, lines: 1 });
    const nodes: RailNode[] = [];
    let expanded = -1;

    for (let i = from; i < to; i++) {
        const section = sections[i] as RailSection;
        const secEnd = i + 1 < to ? (sections[i + 1] as RailSection).y0 : blockEnd;

        if (i === currentIndex && section.subs.length > 0) {
            expanded = i;
            nodes.push(node(i, null, section.y0, Math.max(section.y0, (section.subs[0] as Bounds).y0)));
            section.subs.forEach((sub, k) => {
                nodes.push(node(i, k, sub.y0, sub.y1));
            });
        } else {
            nodes.push(node(i, null, section.y0, secEnd));
        }
    }

    const n = nodes.length;
    const tickMin = Math.max(1, Math.min(5, Math.floor(blockH / Math.max(1, n))));
    let remaining = blockH - n * tickMin;

    if (labelsOn) {
        const distance = (candidate: RailNode): number => {
            const d = Math.abs(candidate.section - currentIndex);

            return d === 0 ? 0 : (d === 1 ? 1 : 2);
        };

        nodes.slice().sort((a, b) => distance(a) - distance(b) || b.len - a.len).forEach((candidate) => {
            if (minH - tickMin <= remaining) {
                candidate.labeled = true;
                remaining -= minH - tickMin;
            }
        });
    }

    let base = 0;
    let sumLen = 0;

    nodes.forEach((item) => {
        base += item.labeled ? minH : tickMin;
        sumLen += item.len;
    });

    const leftover = Math.max(0, blockH - base);
    let y = blockTop;

    nodes.forEach((item) => {
        const h = (item.labeled ? minH : tickMin) + (sumLen > 0 ? leftover * item.len / sumLen : leftover / Math.max(1, n));

        item.top = y;
        item.h = h;
        item.lines = Math.max(1, Math.floor(h / lineH));
        y += h;
    });

    let groupTop: number | null = null;

    if (hasMeta) {
        const metaY = (sections[metaFrom] as RailSection).y0;
        const standIn = inBack ? node(0, STAND_IN, 0, metaY) : node(metaFrom, STAND_IN, metaY, input.total);

        standIn.labeled = true;
        standIn.h = slot;
        standIn.top = inBack ? 0 : blockH + RAIL_DIVIDER_GAP * 2;
        groupTop = inBack ? slot + RAIL_DIVIDER_GAP : blockH + RAIL_DIVIDER_GAP;
        nodes.splice(inBack ? 0 : nodes.length, 0, standIn);
    }

    return { nodes, expanded, groupTop };
}
