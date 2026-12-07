// Which sections are "after the article" (references, notes, external links...).
// Pure: takes section ids, returns an index. No DOM.

const STRONG = /^(see_also|notes?|footnotes?|references?|citations?|bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|external_links|external_resources|external_sources|web_links|weblinks|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|explanatory_notes|general_references|reference_list|endnotes|notes_and_references|references_and_notes|footnotes_and_references|notes_and_sources|sources_and_notes|bibliography_and_sources|related_(articles|pages))$/i;
const WEAK = /^(works|publications|discography|filmography|further_information|links|resources)$/i;

export function normalizeSectionId(id: string | null | undefined): string {
    return String(id || '').replace(/[\s-]+/g, '_');
}

export function isStrongBackMatterId(id: string): boolean {
    return STRONG.test(normalizeSectionId(id));
}

export function isBackMatterId(id: string): boolean {
    return isStrongBackMatterId(id) || WEAK.test(normalizeSectionId(id));
}

/**
 * Index of the first back-matter entry in a list of ids, or -1. From the first
 * strong name on, everything is back matter; weak names just before it join it.
 */
export function backMatterStart(ids: readonly string[]): number {
    let start = ids.length;

    for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        if (id && isStrongBackMatterId(id)) {
            start = i;
            break;
        }
    }

    while (start > 0) {
        const prev = ids[start - 1];
        if (!prev || !isBackMatterId(prev)) {
            break;
        }
        start--;
    }

    return start < ids.length ? start : -1;
}
