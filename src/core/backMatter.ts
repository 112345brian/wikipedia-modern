// Which sections are "after the article" (references, notes, external links...).
// Pure: takes section ids and the site's names for them, returns an index. No DOM.
import type { BackMatterNames } from './siteProfile';

export function normalizeSectionId(id: string | null | undefined): string {
    return String(id || '').replace(/[\s-]+/g, '_');
}

export function isStrongBackMatterId(id: string, names: BackMatterNames): boolean {
    return names.strong.test(normalizeSectionId(id));
}

export function isBackMatterId(id: string, names: BackMatterNames): boolean {
    return isStrongBackMatterId(id, names) || names.weak.test(normalizeSectionId(id));
}

/**
 * Index of the first back-matter entry in a list of ids, or -1. From the first
 * strong name on, everything is back matter; weak names just before it join it.
 */
export function backMatterStart(ids: readonly string[], names: BackMatterNames): number {
    let start = ids.length;

    for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        if (id && isStrongBackMatterId(id, names)) {
            start = i;
            break;
        }
    }

    while (start > 0) {
        const prev = ids[start - 1];
        if (!prev || !isBackMatterId(prev, names)) {
            break;
        }
        start--;
    }

    return start < ids.length ? start : -1;
}
