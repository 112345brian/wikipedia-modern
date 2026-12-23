// Section copy-link text rules. No DOM.

/** Collapse whitespace the way the heading label is shown to assistive tech. */
export function normalizeHeadingLabel(text: string | null | undefined): string {
    return (text || '').replace(/\s+/g, ' ').trim();
}

export function copyButtonAriaLabel(label: string): string {
    return label ? 'Copy link to section: ' + label : 'Copy section link';
}

/** `search` is kept: index.php views (old revisions, previews) name the page in it. */
export function sectionUrl(origin: string, pathname: string, search: string, id: string): string {
    return origin + pathname + search + '#' + encodeURIComponent(id);
}
