// Validation of the remembered outline width. No storage, no DOM: the caller
// supplies the raw stored string and the current rem size in px.

export const DEFAULT_TOC_REM = 14;
export const MIN_TOC_PX = 140;
export const MAX_TOC_PX = 440;

/** A validated "<n>rem" string; the default when missing, malformed, or out of range. */
export function validTocWidth(raw: string | null, remPx: number): string {
    const fallback = DEFAULT_TOC_REM + 'rem';
    const match = raw && /^\s*(\d+(?:\.\d+)?)rem\s*$/.exec(raw);

    if (!match || !match[1]) {
        return fallback;
    }

    const rem = parseFloat(match[1]);
    const px = rem * remPx;

    if (!isFinite(px) || px < MIN_TOC_PX || px > MAX_TOC_PX) {
        return fallback;
    }

    return rem + 'rem';
}
