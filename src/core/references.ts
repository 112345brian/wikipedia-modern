// Reference-card parsing: COinS metadata, hand-typed citations, URL helpers and the
// card's content model. Pure functions over strings/plain objects (no DOM).

export type CoinsData = Record<string, string[]>;

// Identifier chips shown in a card's footer, keyed by the link's host.
export const REF_ID_LINKS: ReadonlyArray<readonly [RegExp, string]> = [
    [/(^|\.)doi\.org$/, 'doi'],
    [/(^|\.)jstor\.org$/, 'JSTOR'],
    [/(^|\.)(pubmed\.ncbi\.nlm\.nih\.gov|ncbi\.nlm\.nih\.gov|europepmc\.org)$/, 'PubMed'],
    [/(^|\.)arxiv\.org$/, 'arXiv'],
    [/(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|webcitation\.org)$/, 'archive']
];

export function parseCoins(raw: string): CoinsData {
    const data: CoinsData = {};

    raw.split('&').forEach((pair) => {
        const i = pair.indexOf('=');

        if (i < 1) {
            return;
        }

        let key: string;
        let value: string;

        try {
            key = decodeURIComponent(pair.slice(0, i).replace(/\+/g, ' '));
            value = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' ')).trim();
        } catch {
            return;
        }

        if (value) {
            (data[key] = data[key] || []).push(value);
        }
    });

    return data;
}

export function coinsFirst(data: CoinsData, keys: string[]): string {
    for (const key of keys) {
        const values = data[key];

        if (values) {
            return values[0] ?? '';
        }
    }

    return '';
}

// "A", "A & B", "A, B & C", "A et al." — shared by COinS cards and DOI records.
export function joinAuthors(names: string[]): string {
    if (names.length > 3) {
        return names[0] + ' et al.';
    }

    if (names.length > 1) {
        return names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1];
    }

    return names[0] || '';
}

export function refAuthors(data: CoinsData): string {
    // COinS puts the first author in aulast/aufirst and the rest in au.
    let names = (data['rft.aulast'] || [])
        .slice(0, 1)
        .concat((data['rft.au'] || []).map((name) => (name.split(',')[0] ?? '').trim()))
        .filter((name, i, all) => name && all.indexOf(name) === i);

    if (!names.length) {
        names = (data['rft.inst'] || []).slice(0, 1);
    }

    return joinAuthors(names);
}

// `firstExternalHref` is the first a.external inside the citation (absolute), if any.
export function refUrl(data: CoinsData, firstExternalHref: string): string {
    const ids = data['rft_id'] || [];
    const urls = ids.filter((id) => /^https?:\/\//i.test(id));
    const doi = ids.filter((id) => /^info:doi\//i.test(id))[0];

    if (urls.length) {
        return urls[0] ?? '';
    }

    // Cites without a url= have no web address of their own: fall back to the
    // DOI, or to the first outbound link.
    if (doi) {
        return 'https://doi.org/' + doi.slice(9);
    }

    return firstExternalHref;
}

export function refHost(url: string): string {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return '';
    }
}

export function refIdLabel(href: string): string {
    const host = refHost(href);

    for (const [re, label] of REF_ID_LINKS) {
        if (re.test(host)) {
            return label;
        }
    }

    return '';
}

// Footer identifier chips for a citation's external links: one per label, never the title's own link.
export function refChips(hrefs: string[], titleUrl: string): Array<{ href: string; label: string }> {
    const seen: Record<string, boolean> = {};
    const chips: Array<{ href: string; label: string }> = [];

    hrefs.forEach((href) => {
        if (href === titleUrl) {
            return;
        }

        const label = refIdLabel(href);

        if (!label || seen[label]) {
            return;
        }

        seen[label] = true;
        chips.push({ href, label });
    });

    return chips;
}

// "Title [Translated title] (in German)" -> one quiet line, or null.
export function refTranslation(
    foreign: boolean,
    textContent: string,
    title: string
): { text: string; tooltip: string } | null {
    const full = textContent.replace(/\s+/g, ' ');
    const at = full.indexOf(title);
    const rest = at < 0 ? full : full.slice(at + title.length);
    const trans = foreign ? (/^[\s"”’']*\[([^\]]{3,})\]/.exec(rest) || [])[1] : '';
    const lang = foreign ? (/\(in ([A-Z][^()]{1,60})\)/.exec(rest) || [])[1] : '';
    const parts: string[] = [];

    if (trans) {
        parts.push(trans.trim());
    }

    if (lang) {
        parts.push(lang);
    }

    if (!parts.length) {
        return null;
    }

    return {
        text: parts.join(' · '),
        tooltip: trans ? 'Translated title' + (lang ? ', language: ' + lang : '') : 'Language: ' + lang
    };
}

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

export function parsePlainRef(input: PlainRefInput): PlainRef | null {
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

        return !/^archived?$/i.test(label) && !/^10\.\d{4,}\//.test(label) && !REF_ID_LINKS.some((rule) => rule[0].test(refHost(a.href)));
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

// The card's content ------------------------------------------------------------
export interface RefCardCell {
    name: 'au' | 'pub' | 'yr' | 'pp';
    text: string;
}

export interface RefCardModel {
    title: string;
    url: string;
    host: string;
    cells: RefCardCell[];
    noAuthor: boolean;
}

export function refCardModel(data: CoinsData, url: string): RefCardModel | null {
    let title = coinsFirst(data, ['rft.atitle', 'rft.btitle', 'rft.title']);

    if (!title) {
        return null;
    }

    // A stray closing bracket the editor typed ("...Assembly)") isn't part of the title
    if (/\)$/.test(title) && title.indexOf('(') < 0) {
        title = title.replace(/\s*\)+$/, '');
    }

    let container = data['rft.atitle'] ? coinsFirst(data, ['rft.jtitle', 'rft.btitle']) : coinsFirst(data, ['rft.jtitle', 'rft.pub']);

    if (container === title) {
        container = '';
    }

    // A website name that is just the domain: the footer already says it once
    if (
        container &&
        /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(container) &&
        container.replace(/^www\./i, '').toLowerCase() === refHost(url).toLowerCase()
    ) {
        container = '';
    }

    const volume = data['rft.volume'];
    const issue = data['rft.issue'];

    if (container && data['rft.atitle'] && volume) {
        container += ' ' + volume[0] + (issue ? '(' + issue[0] + ')' : '');
    }

    const year = (coinsFirst(data, ['rft.date']).match(/\d{4}/) || [''])[0];
    const spage = data['rft.spage'];
    const epage = data['rft.epage'];
    const pagesField = data['rft.pages'];
    const pages = pagesField ? pagesField[0] ?? '' : spage ? spage[0] + (epage ? '–' + epage[0] : '') : '';
    const authors = refAuthors(data);
    const all: RefCardCell[] = [
        { name: 'au', text: authors },
        { name: 'pub', text: container },
        { name: 'yr', text: year },
        { name: 'pp', text: pages ? (/[–-]/.test(pages) ? 'pp. ' : 'p. ') + pages : '' }
    ];

    return { title, url, host: refHost(url), cells: all.filter((c) => c.text), noAuthor: !authors };
}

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
