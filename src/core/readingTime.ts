// Reading-time estimate from plain article text. No DOM.

/** Estimated minutes, or 0 for articles too short to bother. */
export function readingMinutes(text: string): number {
    // Chinese and Japanese are not spaced into words: about 2.2 characters are read in a word's time
    const unspaced = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u30fc]/gu;
    const characters = (text.match(unspaced) || []).length;
    const spaced = text.replace(unspaced, ' ').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'\u2019-]*/gu);
    const words = (spaced ? spaced.length : 0) + Math.round(characters / 2.2);

    return words < 250 ? 0 : Math.max(1, Math.round(words / 230));
}
