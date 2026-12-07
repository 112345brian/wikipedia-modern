// The outline's model and maths, as pure functions over plain numbers.
// Ported from the legacy script's collectSections/layoutOutline/updateOutline/
// layoutRailSlots/stepSection, with the DOM reads and writes removed: the adapter
// measures the page and passes numbers in, and applies the numbers that come out.

export const SCROLL_OFFSET_PX = 72;
export const RAIL_STEP = 18;
export const RAIL_DIVIDER_GAP = 12;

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

/** Scroll position that puts a section just under the sticky header; the very top for section 0. */
export function scrollTop(y0: number, isTop: boolean): number {
    return isTop ? 0 : Math.max(0, y0 - SCROLL_OFFSET_PX);
}

/* ── The rail ─────────────────────────────────────────────────────────────── */

export interface RailSection {
    y0: number;
    y1: number;
    subs: Bounds[];
    /** Rendered height of this section's title, 0 when it has none. */
    labelH: number;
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
    /** Subsection index within `section`, or null for the section itself. */
    sub: number | null;
    y0: number;
    y1: number;
    len: number;
    labeled: boolean;
    top: number;
    h: number;
    /** Title lines that fit in the node's own height. Undefined for back-matter nodes. */
    lines?: number;
}

export interface RailLayout {
    nodes: RailNode[];
    /** Index of the section opened out into its subsections, or -1. */
    expanded: number;
    /** Top of the divider above the back matter, when there is any. */
    groupTop: number | null;
}

/**
 * Share the rail's height out. The article block is sized by section length; the
 * back matter is its own small block of equal slots. Titles are kept for the section
 * being read, then its neighbours, then the longest ones, as far as space allows.
 */
export function layoutRail(input: RailInput): RailLayout {
    const { sections, currentIndex, labelsOn, lineH, metaFrom } = input;
    const hasMeta = metaFrom > 0 && metaFrom < sections.length;
    const articleCount = hasMeta ? metaFrom : sections.length;
    const labelHeight = (s: RailSection): number => Math.max(RAIL_STEP, s.labelH);

    let metaBlock = 0;

    if (hasMeta) {
        metaBlock = RAIL_DIVIDER_GAP * 2;

        for (let m = metaFrom; m < sections.length; m++) {
            metaBlock += labelHeight(sections[m] as RailSection) + 2;
        }
    }

    const articleH = Math.max(RAIL_STEP * 3, input.height - metaBlock);
    const articleEnd = hasMeta ? (sections[metaFrom] as RailSection).y0 : input.total;
    const nodes: RailNode[] = [];
    let expanded = -1;

    for (let i = 0; i < articleCount; i++) {
        const section = sections[i] as RailSection;
        const secEnd = i + 1 < articleCount ? (sections[i + 1] as RailSection).y0 : articleEnd;
        const open = i === currentIndex && section.subs.length > 0;

        if (open) {
            expanded = i;
            nodes.push({ section: i, sub: null, y0: section.y0, y1: Math.max(section.y0, (section.subs[0] as Bounds).y0), len: 0, labeled: false, top: 0, h: 0 });
            section.subs.forEach((sub, k) => {
                nodes.push({ section: i, sub: k, y0: sub.y0, y1: sub.y1, len: 0, labeled: false, top: 0, h: 0 });
            });
        } else {
            nodes.push({ section: i, sub: null, y0: section.y0, y1: secEnd, len: 0, labeled: false, top: 0, h: 0 });
        }
    }

    const n = nodes.length;
    const tickMin = Math.max(1, Math.min(5, Math.floor(articleH / Math.max(1, n))));
    const minH = Math.ceil(lineH) + 2;
    let remaining = articleH - n * tickMin;

    nodes.forEach((node) => {
        node.len = Math.max(0, node.y1 - node.y0);
    });

    if (labelsOn) {
        const distance = (node: RailNode): number => {
            const d = Math.abs(node.section - currentIndex);

            return d === 0 ? 0 : (d === 1 ? 1 : 2);
        };

        nodes.slice().sort((a, b) => distance(a) - distance(b) || b.len - a.len).forEach((node) => {
            if (minH - tickMin <= remaining) {
                node.labeled = true;
                remaining -= minH - tickMin;
            }
        });
    }

    let base = 0;
    let sumLen = 0;

    nodes.forEach((node) => {
        base += node.labeled ? minH : tickMin;
        sumLen += node.len;
    });

    const leftover = Math.max(0, articleH - base);
    let y = 0;

    nodes.forEach((node) => {
        const h = (node.labeled ? minH : tickMin) + (sumLen > 0 ? leftover * node.len / sumLen : leftover / Math.max(1, n));

        node.top = y;
        node.h = h;
        node.lines = Math.max(1, Math.floor(h / lineH));
        y += h;
    });

    let groupTop: number | null = null;

    if (hasMeta) {
        let my = articleH + RAIL_DIVIDER_GAP;

        groupTop = my;
        my += RAIL_DIVIDER_GAP;

        for (let k = metaFrom; k < sections.length; k++) {
            const meta = sections[k] as RailSection;
            const mh = labelHeight(meta);

            nodes.push({ section: k, sub: null, y0: meta.y0, y1: meta.y1, len: Math.max(0, meta.y1 - meta.y0), labeled: true, top: my, h: mh });
            my += mh + 2;
        }
    }

    return { nodes, expanded, groupTop };
}
