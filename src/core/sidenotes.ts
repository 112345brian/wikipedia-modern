// Pure placement for marginalia mode's sidenotes: numbers only, measured and applied by
// src/adapters/marginSidenotes.ts. Coordinates are document pixels.

export interface Span {
    top: number;
    bottom: number;
}

export interface SidenoteBox {
    /** Where the note would sit: level with its marker. */
    anchor: number;
    /** Height it would like. */
    height: number;
}

export interface Fit {
    gap: number;
    /** Height of a note cut to one line. */
    min: number;
    /** Height of each further line; cut notes show whole lines. */
    line: number;
    /** How far below its line a note may start before the ones above it are cut shorter. */
    drift: number;
}

export interface Placed {
    top: number;
    height: number;
}

/**
 * Each note as near its line as it can be: never above it, below every note before it (by
 * anchor, ties in the order given), below any obstacle it would cover. Where notes are crowded,
 * earlier ones are cut shorter (never under one line) so later ones start within `drift` of
 * their lines; only when even one-line notes don't fit does a note start further down.
 * Returns one placement per input box.
 */
export function stackSidenotes(boxes: SidenoteBox[], obstacles: Span[], fit: Fit): Placed[] {
    const { gap, min, line, drift } = fit;
    const blocks = [...obstacles].sort((a, b) => a.top - b.top);
    const order = boxes.map((box, i) => ({ box, i })).sort((a, b) => a.box.anchor - b.box.anchor || a.i - b.i);

    // latest[k]: where note k must start for it and everyone after it to stay within drift
    const latest: number[] = order.map(() => Infinity);

    for (let k = order.length - 1, next = Infinity; k >= 0; k--) {
        next = Math.min((order[k] as (typeof order)[number]).box.anchor + drift, next - min - gap);
        latest[k] = next;
    }

    const placed: Placed[] = boxes.map(() => ({ top: 0, height: 0 }));
    let floor = -Infinity;

    order.forEach(({ box, i }, k) => {
        const least = Math.min(box.height, min);
        let top = Math.max(box.anchor, floor);
        let ceiling = Infinity;

        for (const o of blocks) {
            if (top < o.bottom + gap && top + least + gap > o.top) {
                top = o.bottom + gap;
            } else if (o.top >= top) {
                ceiling = Math.min(ceiling, o.top - gap);
            }
        }

        const room = Math.min((latest[k + 1] ?? Infinity) - gap, ceiling) - top;
        let height = box.height;

        if (height > room) {
            height = Math.min(height, min + Math.max(0, Math.floor((room - min) / line)) * line);
        }

        placed[i] = { top, height };
        floor = top + height + gap;
    });

    return placed;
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
