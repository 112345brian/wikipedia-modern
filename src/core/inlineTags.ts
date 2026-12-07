// Inline maintenance tags ("[citation needed]" and friends). No DOM.

export type TagKind = 'warn' | 'page' | 'cite' | 'other';

export function tagKind(text: string): TagKind {
    if (/dubious|disputed|failed|unreliable|original research|neutrality|promotional/i.test(text)) {
        return 'warn';
    }
    if (/page|volume|issue|pages|specify/i.test(text)) {
        return 'page';
    }
    if (/citation|source|verification|attribution|full citation/i.test(text)) {
        return 'cite';
    }
    return 'other';
}

export function tagLabel(text: string | null | undefined): string {
    return (text || '').replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim();
}

export const WORD_JOINER = '⁠';

export function endsWithWordJoiner(text: string): boolean {
    return /⁠$/.test(text);
}
