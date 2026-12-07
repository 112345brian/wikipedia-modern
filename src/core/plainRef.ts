// Hand-typed citation parsing (regex tables, names, dates, publisher/journal heuristics). Pure.
import { refHost, type CoinsData } from './references';
import type { IdentifierLinkRules } from './siteProfile';

// Hand-typed citations (no CS1 markup, so no COinS) ----------------------------
// Reads the same fields out of the text. It only answers when the part before the
// title looks like names and something citation-like follows; prose, quotations
// and notes return null and keep their own text.
const REF_MONTHS =
    '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const REF_DATE_RE = new RegExp('\\b(?:\\d{1,2}\\s+)?' + REF_MONTHS + '\\.?(?:\\s+\\d{1,2},?)?\\s+\\d{4}\\b', 'g');
const REF_CITIES =
    /^(New York|London|Oxford|Cambridge|Boston|Chicago|Moscow|Paris|Berlin|Toronto|Stanford|Princeton|Washington|Basingstoke|Abingdon)$/;
const REF_PARTICLES = /^(van|von|de|der|den|da|di|du|la|le|del|della|bin|ibn|al|el|ter|ten|zu|y|st\.)$/i;

export function refCleanTitle(s: string): string {
    return s
        .replace(/^[\s"“'‘]+/, '')
        .replace(/[\s"”'’.,;:]+$/, '')
        .replace(/\s+/g, ' ');
}

// Surnames out of the text before a title; null when it doesn't look like a list of names.
export function refSurnames(head: string): string[] | null {
    const h = head
        .replace(REF_DATE_RE, ' ')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\(?\b(?:1[5-9]|20)\d\d[a-z]?\b\)?/g, ' ')
        .replace(/^[\s.,;:()"“\[\]]+|[\s.,;:()"“\[\]]+$/g, '')
        .replace(/\s+/g, ' ');
    let ok = true;

    if (!h) {
        return [];
    }

    if (h.length > 90 || /[\d"“”]/.test(h)) {
        return null;
    }

    const parts = h
        .split(/\s*(?:;|,?\s+and\s+|\s+&\s+)\s*/)
        .map((p) => p.replace(/^[\s,.]+|[\s,]+$/g, ''))
        .filter(Boolean);

    parts.forEach((p) => {
        p.split(/[\s,]+/).forEach((token) => {
            if (token && !/^[\p{Lu}]/u.test(token) && !REF_PARTICLES.test(token)) {
                ok = false;
            }
        });
    });

    if (!ok || !parts.length || parts.length > 8) {
        return null;
    }

    return parts
        .map((p) => {
            const name =
                p.indexOf(',') > 0
                    ? p.split(',')[0] ?? ''
                    : p.replace(/(?:,?\s+(?:Jr|Sr|II|III)\.?)$/, '').split(' ').pop() ?? '';

            return name.trim();
        })
        .filter(Boolean);
}

// A node of the citation, flattened by the adapter: `pos` is its document-order index and `end`
// the last descendant's, so "A comes before B" and "A contains B" are plain number comparisons.
export interface PlainRefNode {
    kind: 'a' | 'i';
    pos: number;
    end: number;
    text: string;
}

export interface PlainRefLink extends PlainRefNode {
    href: string;
    italic: PlainRefNode | null; // the link's closest <i> ancestor
}

export interface PlainRefInput {
    text: string; // textContent of the .reference-text
    blocked: boolean; // has ul/ol/dl/table/blockquote/cite/span.Z3988 inside
    hasIsbn: boolean; // links to Special:BookSources
    links: PlainRefLink[]; // every a.external, in document order
    italics: PlainRefNode[]; // outermost <i> runs not inside a link, in document order
}

export interface PlainRef {
    data: CoinsData;
    url: string;
}

export function parsePlainRef(input: PlainRefInput, identifierLinks: IdentifierLinkRules): PlainRef | null {
    const plain = input.text.replace(/\s+/g, ' ').trim();
    const isbnLink = input.hasIsbn;
    const italics = input.italics;
    let kind: 'book' | 'article';
    let title: string;
    let start: number;
    let end: number;
    let head: string;
    let tail: string;
    let names: string[] | null;
    let container = '';
    let publisher = '';
    let volume = '';
    let m: RegExpExecArray | null;

    if (plain.length > 420 || input.blocked) {
        return null;
    }

    const ext = input.links.filter((a) => {
        const label = a.text.trim();

        return !/^archived?$/i.test(label) && !/^10\.\d{4,}\//.test(label) && !identifierLinks.some((rule) => rule[0].test(refHost(a.href)));
    });

    // the title: a quoted string, an external link, or the first italic run - whichever comes first
    let link: PlainRefLink | null = ext[0] ?? null;
    let node: PlainRefNode | null = link;

    if (link && link.italic) {
        node = link.italic;
    }

    const firstItalic = italics[0];

    if (firstItalic && (!node || (!(firstItalic.pos > node.pos) && node.pos !== firstItalic.pos))) {
        node = firstItalic;
        link = null;
    }

    if (!node) {
        return null;
    }

    const contains = (n: PlainRefNode, a: PlainRefNode): boolean => n.pos <= a.pos && a.pos <= n.end;

    title = refCleanTitle(node.text);

    if (node.kind === 'i') {
        kind = 'book';
        link = ext.filter((a) => contains(node as PlainRefNode, a))[0] || link;
    } else {
        kind = 'article';
    }

    if (!title || title.length > 200) {
        return null;
    }

    start = plain.indexOf(title);
    end = start + title.length;

    // an unlinked quoted title that starts before the italic run ("Name, "Title." <i>Paper</i> …")
    if (kind === 'book' && !(link && contains(node, link))) {
        const q = /(^|[.,:)\]]\s+|^\s*)["“]([^"”]{3,200}?)[.,]?["”]/.exec(plain);
        const qi = q ? q.index + (q[1] ?? '').length : -1;

        if (q && qi < start) {
            title = refCleanTitle(q[2] ?? '');
            start = qi;
            end = qi + q[0].length - (q[1] ?? '').length;
            kind = 'article';
            link = null;
            container = refCleanTitle(node.text);
        }
    }

    if (start < 0) {
        return null;
    }

    head = plain.slice(0, start);
    tail = plain.slice(end);

    // <i>Title</i>: "a long quotation ..." is prose quoting a book, not a citation
    if (/^\s*[:,]?\s*["“]/.test(tail) && kind === 'book') {
        return null;
    }

    names = refSurnames(head);

    // "Title Archived date at the Wayback Machine by Author, 1999."
    if ((!names || !names.length) && (m = /Wayback Machine by ([^,.]+?)(?:,\s*(\d{4}))?\.?$/.exec(tail))) {
        names = refSurnames(m[1] ?? '');
        head += ' ' + (m[2] || '');
    }

    if (names === null) {
        return null;
    }

    let year = (head.replace(/\[[^\]]*\]/g, ' ').match(/\b(?:1[5-9]|20)\d\d\b/) || [])[0];

    tail = tail.replace(/\bRetrieved\b.*$/, '').replace(/\bArchived\b.*$/, '');

    if (!year) {
        year = (tail.replace(/\[[^\]]*\]/g, ' ').match(/\b(?:1[5-9]|20)\d\d\b/) || [])[0];
    }

    m = /\bpp?\.\s*(\d+(?:\s*[–-]\s*\d+)?)/.exec(tail);

    let pages = m ? (m[1] ?? '').replace(/\s+/g, '') : '';

    // journal: <i>Paper</i> 12.4 (2011): 391–411.
    if (kind === 'article') {
        let after = tail;

        if (container) {
            after = plain
                .slice(plain.indexOf(container, Math.max(0, end - 1)) + container.length)
                .replace(/\bRetrieved\b.*$/, '');
        } else {
            const self = node;
            const cn = italics.filter((el) => el.pos !== self.pos && !contains(self, el))[0];

            if (cn) {
                container = refCleanTitle(cn.text);
                after = plain.slice(plain.indexOf(container, end) + container.length).replace(/\bRetrieved\b.*$/, '');
            }
        }

        m = /^\s*(\d+(?:[.(]\d+\)?)?)\s*(?:\(\d{4}\))?\s*:\s*(\d+\s*[–-]\s*\d+)/.exec(after);

        if (m) {
            volume = m[1] ?? '';
            pages = pages || (m[2] ?? '').replace(/\s+/g, '');
        }
    }

    // publisher / site: the first plain chunk of what is left once identifiers, dates and asides are gone
    let left = tail
        .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
        .replace(REF_DATE_RE, ' ')
        .replace(/ISBN\s*[\dXx\- ]+/g, ' ')
        .replace(/\bdoi\s*:\s*\S+/gi, ' ')
        .replace(/\bpp?\.\s*[\d–\-, ]+/g, ' ')
        .replace(/\b(?:1[5-9]|20)\d\d\b/g, ' ')
        .replace(/\bIn\b[^.]*\./, ' ');

    ext.forEach((a) => {
        left = left.replace(a.text.trim(), ' ');
    });

    if (!container || kind === 'book') {
        left.split(/\s*[.;]\s+|\s*[.;]$|,\s+|:\s+(?=[A-Z])/).some((raw) => {
            const chunk = raw.replace(/^[\s,.:"“”]+|[\s,.:"“”]+$/g, '');

            if (
                chunk.length < 2 ||
                chunk.length > 60 ||
                REF_CITIES.test(chunk) ||
                /^(\d|ed\b|vol|ISBN|and\b|by\b)/i.test(chunk) ||
                !/[A-Za-z]/.test(chunk)
            ) {
                return false;
            }

            if (kind === 'article') {
                container = chunk;
            } else {
                publisher = chunk;
            }

            return true;
        });
    }

    // "Cambridge: Cambridge University Press" came through the colon rule; anything with a stray colon is not a name
    if (!names.length && !year && !publisher && !container && !isbnLink && !pages && !/^[\s.,;]*$/.test(tail)) {
        return null;
    }

    if (kind === 'book' && !year && !publisher && !isbnLink && !pages && !/^[\s.,;]*$/.test(tail)) {
        return null;
    }

    const data: CoinsData = {};

    if (kind === 'article') {
        data['rft.atitle'] = [title];
        data['rft.jtitle'] = container ? [container] : [];
        data['rft.volume'] = volume ? [volume] : [];
    } else {
        data['rft.btitle'] = [title];
        data['rft.pub'] = publisher ? [publisher] : [];
    }

    data['rft.aulast'] = names.slice(0, 1);
    data['rft.au'] = names.slice(1);
    data['rft.date'] = year ? [year] : [];
    data['rft.pages'] = pages ? [pages] : [];

    Object.keys(data).forEach((k) => {
        if (!(data[k] ?? []).length) {
            delete data[k];
        }
    });

    return { data, url: link ? link.href : ext[0] ? ext[0].href : '' };
}
