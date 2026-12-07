// Which sections of the contents list are open, as a pure decision.
// The adapter measures and applies; this decides.

export interface TocExpansionInput {
    /** Ids of the entries that can be opened and closed, in list order. */
    branches: readonly string[];
    /** The whole list, every branch open, fits without scrolling. */
    fitsAll: boolean;
    /** The branch holding the heading being read, or null (above the first heading, or in a section with no subsections). */
    current: string | null;
    /** What the reader chose with a chevron: true = open, false = closed. Always wins. */
    manual: Readonly<Record<string, boolean>>;
}

/** The branches to show open: all of them if they fit, else the current one; the reader's choices override both. */
export function openBranches(input: TocExpansionInput): string[] {
    const { branches, fitsAll, current, manual } = input;

    return branches.filter((id) => manual[id] ?? (fitsAll || id === current));
}

/** The list has two views that swap: the article's contents, and the back matter. */
export type TocView = 'article' | 'back';

/** Back matter while the reader is in one of its sections, whatever would fit. `current` as in openBranches. */
export function tocView(current: string | null, backMatter: readonly string[]): TocView {
    return current !== null && backMatter.includes(current) ? 'back' : 'article';
}
