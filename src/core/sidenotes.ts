// Pure placement for marginalia mode's sidenotes: numbers only, measured and applied by
// src/adapters/marginSidenotes.ts. Coordinates are document pixels.

export interface Span {
    top: number;
    bottom: number;
}

export interface SidenoteBox {
    /** Where the note would sit: level with its marker. */
    anchor: number;
    height: number;
}

/**
 * Each note as near its line as it can be: never above it, below every note before it (by
 * anchor, ties in the order given), and below any obstacle it would otherwise cover.
 * Returns one top per input box.
 */
export function stackSidenotes(boxes: SidenoteBox[], obstacles: Span[], gap: number): number[] {
    const blocks = [...obstacles].sort((a, b) => a.top - b.top);
    const tops: number[] = boxes.map(() => 0);
    let floor = -Infinity;

    boxes
        .map((box, i) => ({ box, i }))
        .sort((a, b) => a.box.anchor - b.box.anchor || a.i - b.i)
        .forEach(({ box, i }) => {
            let top = Math.max(box.anchor, floor);

            for (const o of blocks) {
                if (top < o.bottom + gap && top + box.height + gap > o.top) {
                    top = o.bottom + gap;
                }
            }

            tops[i] = top;
            floor = top + box.height + gap;
        });

    return tops;
}

export interface MarginSplit {
    /** Width for the figures' share of the right column, in rem (quarters). */
    figureRem: number;
    left: number;
    width: number;
}

/**
 * The right column, from `left` to the window edge, shared: figures narrowed on its inner side,
 * sidenotes beside them. Nothing here reaches left of `left`, so the body text is untouched.
 * Null when there is not room for both.
 */
export function splitMargin(left: number, viewportWidth: number, rem: number): MarginSplit | null {
    const gap = 0.75 * rem;
    const room = viewportWidth - 8 - left - gap;

    if (room < 18 * rem) {
        return null;
    }

    const figureRem = Math.floor((Math.min(13, Math.max(9, (room * 0.45) / rem))) * 4) / 4;
    const noteLeft = left + figureRem * rem + gap;

    return { figureRem, left: noteLeft, width: Math.min(22 * rem, viewportWidth - 8 - noteLeft) };
}

/** For each target in order: has it been shown already? */
export function repeats(targets: string[]): boolean[] {
    const seen = new Set<string>();

    return targets.map((t) => {
        const again = seen.has(t);

        seen.add(t);

        return again;
    });
}

/** The opening of a source, for the one-line reminder when it is cited again. */
export function excerpt(text: string, max: number): string {
    const flat = text.replace(/\s+/g, ' ').trim();

    return flat.length <= max ? flat : flat.slice(0, max).trimEnd() + '…';
}
