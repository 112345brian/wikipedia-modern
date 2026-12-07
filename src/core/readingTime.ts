// Reading-time estimate from plain article text. No DOM.

/** Estimated minutes, or 0 for articles too short to bother. */
export function readingMinutes(text: string): number {
    const matches = text.match(/\b[\w'-]+\b/g);
    const words = matches ? matches.length : 0;

    return words < 250 ? 0 : Math.max(1, Math.round(words / 230));
}
