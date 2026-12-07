// Everything this script knows about Wikipedia itself. Core takes these as parameters.
import type { SiteProfile } from '../../core/siteProfile';

export const wikipedia: SiteProfile = {
    notes: {
        groupAttribute: 'data-mw-group',
        groups: /^(lower-alpha|upper-alpha|lower-roman|upper-roman|lower-greek|notes?|nb|n)$/i,
        marker: /^([a-z]{1,2}|[ivxl]+|[α-ω]|(note|nb|n) ?\d+)$/i,
        prefix: /^(notes?|nb|n)(?![a-z]) ?/i
    },
    sourceCopySkipSelector: '.mw-cite-backlink, style, link, .cs1-maint, .cs1-hidden-error',
    backMatter: {
        strong: /^(see_also|notes?|footnotes?|references?|citations?|bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|external_links|external_resources|external_sources|web_links|weblinks|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|explanatory_notes|general_references|reference_list|endnotes|notes_and_references|references_and_notes|footnotes_and_references|notes_and_sources|sources_and_notes|bibliography_and_sources|related_(articles|pages))$/i,
        weak: /^(works|publications|discography|filmography|further_information|links|resources)$/i
    },
    banner: {
        text: /donate now|maybe later|already donated|give \$[\d.,]+|contribute now/i,
        organisation: /wikimedia foundation|donate\.wikimedia\.org|\bwikipedia\b.*\b(donat|reader|attempts to reach)/i,
        callToActionLabel: /^\s*donate now\b/i,
        callToActionHref: 'donate.wikimedia.org',
        maxTextLength: 4000
    },
    bibliography: {
        skip: /^(see_also|related_(articles|pages))$/i,
        works: /^(bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|general_references|bibliography_and_sources)$/i,
        externalLinks: /^(external_links|external_resources|external_sources|web_links|weblinks)$/i
    },
    archiveHosts: /(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|archive\.md|webcitation\.org|perma\.cc|archive-it\.org)$/,
    identifierLinks: [
        [/(^|\.)doi\.org$/, 'doi'],
        [/(^|\.)jstor\.org$/, 'JSTOR'],
        [/(^|\.)(pubmed\.ncbi\.nlm\.nih\.gov|ncbi\.nlm\.nih\.gov|europepmc\.org)$/, 'PubMed'],
        [/(^|\.)arxiv\.org$/, 'arXiv'],
        [/(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|webcitation\.org)$/, 'archive']
    ],
    bibliographySkipSelector:
        'table, .side-box, .sistersitebox, .navbox, .infobox, .sidebar, .reflist, ol.references, .hlist, figure, .mw-references-wrap'
};
