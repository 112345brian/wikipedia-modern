// DOI records as the source of truth: validation, Citoid-record normalisation, the
// 30-day cache rules and the plan for upgrading a card. Pure; no DOM, no I/O.
import { refHost, joinAuthors, type CoinsData } from './references';

export const DOI_CACHE_KEY = 'wm-doi-cache';
export const DOI_TTL_MS = 30 * 24 * 3600 * 1000;
export const DOI_FAIL_TTL_MS = 24 * 3600 * 1000;
export const DOI_MAX_ACTIVE = 4;
export const DOI_START_GAP_MS = 220;
export const DOI_RETRY_BASE_MS = 2500;
export const DOI_MAX_TRIES = 3;

const DOI_RE = /^10\.\d{4,9}\/\S+$/;

export interface DoiRecord {
    title: string;
    au: string[];
    cont: string;
    pub: string;
    vol: string;
    iss: string;
    yr: string;
    pg: string;
    art: boolean;
}

export interface DoiCacheEntry {
    t: number;
    v: DoiRecord | null;
}

export type DoiCache = Record<string, DoiCacheEntry>;

export function isTrackableDoi(doi: string): boolean {
    return DOI_RE.test(doi) && doi.length <= 200;
}

export function doiUrl(doi: string): string {
    return '/api/rest_v1/data/citation/mediawiki/' + encodeURIComponent(doi);
}

// The DOI a citation carries: COinS rft_id first, else the first doi.org link.
export function cardDoi(data: CoinsData, hrefs: string[]): string {
    const id = (data['rft_id'] || []).filter((v) => /^info:doi\//i.test(v))[0];

    if (id) {
        return id.slice(9);
    }

    const link = hrefs.find((href) => /(^|\.)doi\.org$/.test(refHost(href)));

    if (link) {
        try {
            return decodeURIComponent(new URL(link).pathname.slice(1));
        } catch {
            return '';
        }
    }

    return '';
}

// "WHEATCROFT" -> "Wheatcroft"
export function doiName(name: string): string {
    return name.length > 3 && name === name.toUpperCase() && /[A-Z]/.test(name)
        ? name.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase())
        : name;
}

// Record titles can carry <i>, MathML ...: keep only the text. `decode` turns markup/entities into text
// (injected; the browser's HTML parser lives in an adapter).
export function plainText(value: unknown, decode: (html: string) => string): string {
    let s = typeof value === 'string' ? value : '';

    if (s.indexOf('<') >= 0 || s.indexOf('&') >= 0) {
        s = decode(s);
    }

    return s.replace(/\s+/g, ' ').replace(/\s+([:;,?!])/g, '$1').trim();
}

type Json = Record<string, unknown>;

function list(v: unknown): unknown[] {
    return Array.isArray(v) ? v : [];
}

// A Citoid response (JSON array of one Zotero-style item) -> the fields a card shows, or null.
export function doiRecord(json: unknown, decode: (html: string) => string): DoiRecord | null {
    const m = Array.isArray(json) ? (json[0] as Json | null | undefined) : null;

    if (!m || typeof m !== 'object' || typeof m['itemType'] !== 'string') {
        return null;
    }

    const text = (v: unknown): string => plainText(v, decode);

    // creators are [first, last] pairs (a single-element pair is an institution)
    const people = (list(m['author']).length ? list(m['author']) : list(m['editor']))
        .map((p) => (Array.isArray(p) ? doiName(text(p[1] || p[0])) : ''))
        .filter(Boolean);
    const date = m['date'];
    const year = typeof date === 'string' ? (/\b(\d{4})\b/.exec(date) || [])[1] ?? '' : '';
    const rec: DoiRecord = {
        title: text(m['title']),
        au: people.slice(0, 4),
        cont: text(m['publicationTitle'] || m['bookTitle'] || m['proceedingsTitle'] || m['encyclopediaTitle'] || m['websiteTitle']),
        pub: text(m['publisher']),
        vol: text(m['volume']),
        iss: text(m['issue']),
        yr: year && Number(year) > 1000 && Number(year) < 3000 ? year : '',
        pg: typeof m['pages'] === 'string' ? text(m['pages']).replace(/\s*-\s*/g, '–') : '',
        art: /^(journalArticle|conferencePaper|bookSection|encyclopediaArticle|magazineArticle|newspaperArticle)$/.test(
            m['itemType'] as string
        )
    };

    return rec.title || rec.au.length || rec.cont || rec.pub ? rec : null;
}

export function doiSameTitle(page: string, record: string): boolean {
    const key = (t: string): string => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

    return key(page) === key(record) || (key(record).length > 8 && key(page).indexOf(key(record)) === 0);
}

// What the service answered, as a decision about the response ---------------------
export type DoiResponseClass = 'retry' | 'missing' | 'ok';

export function classifyDoiStatus(status: number): DoiResponseClass {
    if (status === 429 || (status >= 500 && status !== 520)) {
        return 'retry';
    }

    // 404 / 520: no record; remember that for a day
    return status === 200 ? 'ok' : 'missing';
}

// Cache -------------------------------------------------------------------------
// Entries older than the TTL are dropped; the rest are kept as stored.
export function loadDoiCache(raw: string | null, now: number): DoiCache {
    let saved: unknown;

    try {
        saved = JSON.parse(raw || '{}');
    } catch {
        saved = {};
    }

    const store: DoiCache = {};

    if (saved && typeof saved === 'object') {
        const entries = saved as Record<string, DoiCacheEntry | null>;

        Object.keys(entries).forEach((doi) => {
            const e = entries[doi];

            if (e && typeof e.t === 'number' && now - e.t < DOI_TTL_MS) {
                store[doi] = e;
            }
        });
    }

    return store;
}

// A failure is remembered for a day only: stamp it as already (TTL - 1 day) old.
export function doiCacheEntry(rec: DoiRecord | null, now: number): DoiCacheEntry {
    return { t: now - (rec ? 0 : DOI_TTL_MS - DOI_FAIL_TTL_MS), v: rec };
}

// Queue / concurrency policy: may another request start, and if not, when to look again.
export function nextDoiStart(
    state: { active: number; queued: number; off: boolean; lastStart: number },
    now: number
): 'idle' | { waitMs: number } | 'start' {
    if (state.active >= DOI_MAX_ACTIVE || !state.queued || state.off) {
        return 'idle';
    }

    // The citation service may throttle bursts: start requests a little apart
    const wait = state.lastStart + DOI_START_GAP_MS - now;

    return wait > 0 ? { waitMs: wait } : 'start';
}

export function doiRetryDelay(tries: number): number | null {
    return tries < DOI_MAX_TRIES ? DOI_RETRY_BASE_MS * tries : null;
}

// Upgrading a card ----------------------------------------------------------------
export interface DoiCardView {
    pubText: string | null; // text of the card's publication cell, if it has one
    titleText: string | null; // text of the card's title, if it has one
    hasPages: boolean; // the card already shows a pages cell
}

export interface DoiCell {
    name: 'au' | 'pub' | 'yr' | 'pp';
    text: string;
}

export type DoiPlan = { same: true } | { same?: false; title: { text: string; tooltip: string } | null; cells: DoiCell[] };

export function planDoiApply(view: DoiCardView, rec: DoiRecord): DoiPlan {
    const names = rec.au;
    const container = rec.art ? rec.cont || rec.pub : rec.pub || rec.cont;
    const cells: DoiCell[] = [];

    // A chapter's DOI can resolve to the whole book: the record is then the page's container, not the cited item
    if (view.pubText !== null && rec.title && (doiSameTitle(view.pubText, rec.title) || doiSameTitle(rec.title, view.pubText))) {
        return { same: true };
    }

    // The record wins unless it is the same title with other casing, or the page's title with
    // its subtitle cut off
    const title =
        rec.title && view.titleText !== null && !doiSameTitle(view.titleText, rec.title)
            ? { text: rec.title, tooltip: rec.title.length > 80 ? rec.title : '' }
            : null;

    if (names.length) {
        cells.push({ name: 'au', text: joinAuthors(names) });
    }

    if (container) {
        cells.push({
            name: 'pub',
            text: container + (rec.art && rec.cont && rec.vol ? ' ' + rec.vol + (rec.iss ? '(' + rec.iss + ')' : '') : '')
        });
    }

    if (rec.yr) {
        cells.push({ name: 'yr', text: rec.yr });
    }

    // Cited pages ("p. 5") belong to the citation, not to the work: only an article's own range replaces them,
    // and never with a bare first page when the page already shows a range
    if (rec.pg && rec.art && (/[–-]/.test(rec.pg) || !view.hasPages)) {
        cells.push({ name: 'pp', text: (/[–-]/.test(rec.pg) ? 'pp. ' : 'p. ') + rec.pg });
    }

    return { title, cells };
}

// Where a cell goes among the card's cells (au, pub, yr, pp): the index of the first existing cell
// that sorts after it, or -1 to append.
const CELL_ORDER = ['au', 'pub', 'yr', 'pp'];

export function cellInsertIndex(existing: string[], name: string): number {
    const rank = CELL_ORDER.indexOf(name);

    return existing.findIndex((c) => CELL_ORDER.indexOf(c) > rank);
}
