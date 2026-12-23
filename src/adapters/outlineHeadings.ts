// Heading helpers the outline needs (ids and printable titles), read from the page.

export function getHeadingId(heading: Element): string {
    if (heading.id) {
        return heading.id;
    }

    const childWithId = heading.querySelector('[id]');

    return childWithId ? childWithId.id : '';
}
