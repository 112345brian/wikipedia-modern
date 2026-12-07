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
