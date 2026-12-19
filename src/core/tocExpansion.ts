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
