// Classification rules for bibliography-style and external-link lists. No DOM.

export const BIB_SKIP_RE = /^(see_also|related_(articles|pages))$/i;
export const BIB_LIST_RE =
    /^(bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|general_references|bibliography_and_sources)$/i;
export const EXT_ID_RE = /^(external_links|external_resources|external_sources|web_links|weblinks)$/i;
export const ARCHIVE_HOST_RE =
    /(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|archive\.md|webcitation\.org|perma\.cc|archive-it\.org)$/;

export const BIB_SKIP_CLOSEST =
    'table, .side-box, .sistersitebox, .navbox, .infobox, .sidebar, .reflist, ol.references, .hlist, figure, .mw-references-wrap';
export const BIB_BATCH = 30;

export interface SectionKind {
    skip: boolean;
    strict: boolean;
    ext: boolean;
}

/** `normalizedId` is a back-matter section id already passed through normalizeSectionId. */
export function classifySection(normalizedId: string): SectionKind {
    return {
        skip: BIB_SKIP_RE.test(normalizedId),
        strict: BIB_LIST_RE.test(normalizedId),
        ext: EXT_ID_RE.test(normalizedId)
    };
}

/** Heading level from a block's class ("mw-heading3") or tag name ("H3"); 0 if neither. */
export function headingLevel(className: string, tagName: string): number {
    const m = /mw-heading(\d)/.exec(className) || /^H(\d)$/.exec(tagName);

    return m ? Number(m[1]) : 0;
}

export function hostOf(href: string): string {
    try {
        return new URL(href).hostname.replace(/^www\./, '');
    } catch {
        return '';
    }
}

export function isArchiveHost(host: string): boolean {
    return ARCHIVE_HOST_RE.test(host);
}

/** Text between citation punctuation only? (a plain-list item holding just one citation) */
export function isCitationFiller(text: string): boolean {
    return !/[^\s.,;: ]/.test(text);
}

export function isArchiveLabel(label: string): boolean {
    return /^archived?$/i.test(label);
}

export function isOriginalLabel(label: string): boolean {
    return /^(archive|original)$/i.test(label);
}

/** "…<date> at the" text between an "Archived" link and the service link → the date, or null. */
export function archiveDateFromText(text: string): string | null {
    const m = /^\s*(.+?)\s+at the\s*$/.exec(text);

    return m && m[1] !== undefined ? m[1] : null;
}

export function trimLeadingPunctuation(text: string): string {
    return text.replace(/^[\s (\[–—\-:;,.|]+/, '');
}

export function trimTrailingPunctuation(text: string): string {
    return text.replace(/[\s )\]–—\-:;,.|]+$/, '');
}

export function hasMoreClosersThanOpeners(text: string): boolean {
    return (text.match(/\)/g) || []).length > (text.match(/\(/g) || []).length;
}

export function dropTrailingCloser(text: string): string {
    return text.replace(/\)\s*$/, '');
}

export const EXT_CLAMP_LENGTH = 130;

export function archiveChipLabel(date: string): string {
    return 'archived' + (date ? ' ' + date : '');
}
