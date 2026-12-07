// What core needs to know about a site, as types. The data itself (which words
// identify a fundraising banner, which section names are bibliographies, ...) is
// supplied by an adapter (src/adapters/wikipedia/profile.ts), so core holds the
// algorithms and not the site's volatile copy.

/** How to recognise a fundraising banner. */
export interface BannerSignature {
    /** Wording that appears in the banner's call to action. */
    text: RegExp;
    /** Wording that ties the banner to the site's organisation. */
    organisation: RegExp;
    /** A control whose own label is the call to action. */
    callToActionLabel: RegExp;
    /** A control that links to the donation host. */
    callToActionHref: string;
    /** Longer text than this is page content, not a banner. */
    maxTextLength: number;
}

/** Section-name conventions, matched against ids normalised by `normalizeSectionId`. */
export interface BibliographySections {
    /** Sections listed after the prose that are not bibliographies (e.g. "see also"). */
    skip: RegExp;
    /** Sections that are lists of works: items are citation-only. */
    works: RegExp;
    /** Sections that are lists of external links. */
    externalLinks: RegExp;
}

/** Hosts rule list: [host pattern, chip label]. */
export type IdentifierLinkRules = ReadonlyArray<readonly [RegExp, string]>;

/** Section names that mark "after the article" (references, notes, external links, ...), matched against normalised ids. */
export interface BackMatterNames {
    /** From the first of these on, everything is back matter. */
    strong: RegExp;
    /** Back matter only when directly before a strong one (e.g. "works"). */
    weak: RegExp;
}

/** How explanatory notes are told apart from citations. */
export interface NoteConventions {
    /** Attribute on a marker's link (or its list) naming the footnote group. */
    groupAttribute: string;
    /** Group names that hold notes. */
    groups: RegExp;
    /** Marker text (brackets removed) of a note, when no group is named. */
    marker: RegExp;
    /** Group word at the start of a marker's text, left out of the card's label. */
    prefix: RegExp;
}

export interface SiteProfile {
    notes: NoteConventions;
    /** Parts of a reference's text left out of its margin copy (back-links, hidden messages). */
    sourceCopySkipSelector: string;
    backMatter: BackMatterNames;
    banner: BannerSignature;
    bibliography: BibliographySections;
    /** Web-archive hosts, matched against a bare hostname. */
    archiveHosts: RegExp;
    identifierLinks: IdentifierLinkRules;
    /** Elements whose list items are never treated as bibliography items. */
    bibliographySkipSelector: string;
}
