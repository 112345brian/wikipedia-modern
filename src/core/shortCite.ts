// Short-cite grouping and small citation-marker helpers. Pure.

// Short cites ("Sandle 1999, p. 209.", sfn-style) ---------------------------------
// `rest` is the entry text with the leading CITEREF link's text removed.
export function shortCiteLabel(rest: string): { label: string; pageless: boolean } | null {
    const clean = rest.replace(/ /g, ' ');
    const m = /^[\s,]*(pp?)\.\s*(\S[^]{0,38}?)\s*\.?\s*$/.exec(clean);

    // "Gill 1998." with no page: still the same source, chip says so
    if (!m && /^[\s,.]*$/.test(clean)) {
        return { label: 'no page', pageless: true };
    }

    if (!m) {
        return null;
    }

    return { label: (m[1] ?? '') + '. ' + (m[2] ?? ''), pageless: false };
}

// Runs of consecutive entries pointing at the same source. `hrefs[i]` is entry i's
// CITEREF href, or null when it isn't a short cite.
export function shortCiteRuns(hrefs: Array<string | null>): Array<{ start: number; length: number }> {
    const runs: Array<{ start: number; length: number }> = [];
    let i = 0;

    while (i < hrefs.length) {
        const first = hrefs[i];
        let j = i + 1;

        if (first != null) {
            while (j < hrefs.length && hrefs[j] != null && hrefs[j] === first) {
                j++;
            }

            runs.push({ start: i, length: j - i });
        }

        i = Math.max(j, i + 1);
    }

    return runs;
}

export function shortCiteRange(firstNo: number, count: number): string {
    return count > 1 ? firstNo + '–' + (firstNo + count - 1) : String(firstNo);
}

// In-text citation markers: "[80]" -> "80"; null when there is nothing to strip.
export function unbracketCitation(text: string): string | null {
    const m = /^\[(.+)\]$/.exec(text);

    return m ? m[1] ?? null : null;
}

// Opening #cite_note-… of a merged row: the note id from a location hash ('' when none/undecodable).
export function targetNoteId(hash: string): string {
    try {
        return decodeURIComponent((hash || '').slice(1));
    } catch {
        return '';
    }
}
