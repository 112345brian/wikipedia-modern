// Explanatory notes versus citations: both are footnote markers pointing into a reference
// list, told apart by the list's group name or, without one, by what the marker says.
import type { NoteConventions } from './siteProfile';

/** A marker's text without its brackets ("[a]" -> "a"). */
export function markerText(marker: string): string {
    return marker.replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim();
}

/** A named group decides; only an unnamed one is judged by the marker's text. */
export function isNoteMarker(marker: string, group: string | null, notes: NoteConventions): boolean {
    const name = (group || '').trim();

    return name ? notes.groups.test(name) : notes.marker.test(markerText(marker));
}

/** "Note a"; a marker that already carries the group word ("[note 1]") doesn't repeat it. */
export function noteLabel(marker: string, notes: NoteConventions): string {
    const text = markerText(marker);

    return ('Note ' + (text.replace(notes.prefix, '') || text)).trim();
}
