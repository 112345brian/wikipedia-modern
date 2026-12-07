// Section copy-link text rules. No DOM.

/** Collapse whitespace the way the heading label is shown to assistive tech. */
export function normalizeHeadingLabel(text: string | null | undefined): string {
    return (text || '').replace(/\s+/g, ' ').trim();
}

export function copyButtonAriaLabel(label: string): string {
    return label ? 'Copy link to section: ' + label : 'Copy section link';
}

export function sectionUrl(origin: string, pathname: string, id: string): string {
    return origin + pathname + '#' + encodeURIComponent(id);
}
