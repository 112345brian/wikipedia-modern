// Heading helpers the outline needs (ids and printable titles), read from the page.

export function getHeadingId(heading: Element): string {
    if (heading.id) {
        return heading.id;
    }

    const childWithId = heading.querySelector('[id]');

    return childWithId ? childWithId.id : '';
}

/** The heading's text without the edit link and our copy-link button. */
export function getHeadingLabel(heading: Element): string {
    const clone = heading.cloneNode(true) as Element;

    clone.querySelectorAll('.mw-editsection, .wm-copy-heading-link').forEach((node) => node.remove());

    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
}
