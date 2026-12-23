// Section jumping, as pure functions over plain numbers. The adapter measures the page and passes
// numbers in, and applies the numbers that come out.

export const SCROLL_OFFSET_PX = 72;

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
