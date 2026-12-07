import { describe, expect, it, vi } from 'vitest';
import { createDoiService, type DoiFetchOutcome } from '../src/app/references';
import {
    DOI_FAIL_TTL_MS, DOI_TTL_MS, cardDoi, cellInsertIndex, classifyDoiStatus, doiCacheEntry, doiName, doiRecord, doiRetryDelay,
    doiSameTitle, doiUrl, isTrackableDoi, loadDoiCache, nextDoiStart, planDoiApply, plainText, type DoiRecord
} from '../src/core/doi';

const decode = (s: string): string => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&');
const rec = (o: Partial<DoiRecord> = {}): DoiRecord => ({ title: 'T', au: [], cont: '', pub: '', vol: '', iss: '', yr: '', pg: '', art: true, ...o });

describe('validation and extraction', () => {
    it('isTrackableDoi', () => {
        expect(isTrackableDoi('10.1234/abc.def')).toBe(true);
        expect(isTrackableDoi('10.123/abc')).toBe(false);
        expect(isTrackableDoi('10.1234/a b')).toBe(false);
        expect(isTrackableDoi('')).toBe(false);
        expect(isTrackableDoi('10.1234/' + 'x'.repeat(200))).toBe(false);
    });
    it('doiUrl encodes', () => {
        expect(doiUrl('10.1/a b#c')).toBe('/api/rest_v1/data/citation/mediawiki/10.1%2Fa%20b%23c');
    });
    it('cardDoi: COinS id, then first doi.org link, decoded', () => {
        expect(cardDoi({ rft_id: ['info:doi/10.1/x'] }, ['https://doi.org/10.2/y'])).toBe('10.1/x');
        expect(cardDoi({}, ['https://e.test', 'https://www.doi.org/10.2%2Fy'])).toBe('10.2/y');
        expect(cardDoi({}, ['https://e.test'])).toBe('');
        expect(cardDoi({}, ['https://doi.org/%E0%A4%A'])).toBe('');
    });
});

describe('record normalisation', () => {
    it('doiName', () => {
        expect(doiName('WHEATCROFT')).toBe('Wheatcroft');
        expect(doiName("O'NEIL-SMITH")).toBe("O'Neil-Smith");
        expect(doiName('McCoy')).toBe('McCoy');
        expect(doiName('WHO')).toBe('WHO');
        expect(doiName('1234')).toBe('1234');
    });
    it('plainText strips markup via the injected decoder', () => {
        expect(plainText('A <i>b</i> &amp;  c ;', decode)).toBe('A b & c;');
        expect(plainText(5, decode)).toBe('');
        expect(plainText('a  b', () => 'NOPE')).toBe('a b');
    });
    it('doiRecord maps a Citoid item', () => {
        const r = doiRecord([{
            itemType: 'journalArticle', title: 'On <i>Things</i>', date: '2011-05-01',
            author: [['A', 'SMITH'], ['B', 'jones'], ['Inst'], 'junk', ['C', 'D'], ['E', 'F']],
            publicationTitle: 'Nature', volume: '5', issue: '2', pages: '10 - 20', publisher: 'NPG'
        }], decode)!;
        expect(r).toEqual({ title: 'On Things', au: ['Smith', 'jones', 'Inst', 'D'], cont: 'Nature', pub: 'NPG', vol: '5', iss: '2', yr: '2011', pg: '10–20', art: true });
    });
    it('doiRecord: editors fallback, book type, bad year, empties', () => {
        const r = doiRecord([{ itemType: 'book', title: 'B', editor: [['x', 'Ed']], date: '0999' }], decode)!;
        expect(r.au).toEqual(['Ed']);
        expect(r.art).toBe(false);
        expect(r.yr).toBe('');
        expect(doiRecord([{ itemType: 'book' }], decode)).toBeNull();
        expect(doiRecord([], decode)).toBeNull();
        expect(doiRecord({}, decode)).toBeNull();
        expect(doiRecord([null], decode)).toBeNull();
        expect(doiRecord([{ title: 'x' }], decode)).toBeNull();
        expect(doiRecord([{ itemType: 'book', title: 'B', pages: 5, date: 5 }], decode)!.pg).toBe('');
    });
    it('doiSameTitle', () => {
        expect(doiSameTitle('The Big Title', 'the big  title!')).toBe(true);
        expect(doiSameTitle('The Big Title: and a subtitle', 'The Big Title')).toBe(true);
        expect(doiSameTitle('Short', 'Short title here too')).toBe(false);
        expect(doiSameTitle('abc', 'abcd')).toBe(false);
        expect(doiSameTitle('Other', 'Different')).toBe(false);
    });
});

describe('cache and queue policy', () => {
    it('classifyDoiStatus', () => {
        expect(classifyDoiStatus(200)).toBe('ok');
        expect(classifyDoiStatus(429)).toBe('retry');
        expect(classifyDoiStatus(503)).toBe('retry');
        expect(classifyDoiStatus(520)).toBe('missing');
        expect(classifyDoiStatus(404)).toBe('missing');
    });
    it('loadDoiCache drops expired, malformed, and survives junk', () => {
        const now = 1e12;
        const raw = JSON.stringify({
            fresh: { t: now - 1000, v: null }, old: { t: now - DOI_TTL_MS, v: null }, bad: { t: 'x' }, nul: null
        });
        expect(Object.keys(loadDoiCache(raw, now))).toEqual(['fresh']);
        expect(loadDoiCache('{nope', now)).toEqual({});
        expect(loadDoiCache(null, now)).toEqual({});
        expect(loadDoiCache('5', now)).toEqual({});
        expect(loadDoiCache('null', now)).toEqual({});
    });
    it('failures live exactly a day', () => {
        const now = 1e12;
        const fail = doiCacheEntry(null, now);
        expect(now + DOI_FAIL_TTL_MS - 1 - fail.t < DOI_TTL_MS).toBe(true);
        expect(Object.keys(loadDoiCache(JSON.stringify({ d: fail }), now + DOI_FAIL_TTL_MS - 1))).toEqual(['d']);
        expect(loadDoiCache(JSON.stringify({ d: fail }), now + DOI_FAIL_TTL_MS)).toEqual({});
        expect(doiCacheEntry(rec(), now).t).toBe(now);
    });
    it('nextDoiStart', () => {
        const s = { active: 0, queued: 1, off: false, lastStart: 0 };
        expect(nextDoiStart(s, 1000)).toBe('start');
        expect(nextDoiStart({ ...s, active: 4 }, 1000)).toBe('idle');
        expect(nextDoiStart({ ...s, queued: 0 }, 1000)).toBe('idle');
        expect(nextDoiStart({ ...s, off: true }, 1000)).toBe('idle');
        expect(nextDoiStart({ ...s, lastStart: 900 }, 1000)).toEqual({ waitMs: 120 });
    });
    it('retry delay: 2.5s, 5s, then give up', () => {
        expect(doiRetryDelay(1)).toBe(2500);
        expect(doiRetryDelay(2)).toBe(5000);
        expect(doiRetryDelay(3)).toBeNull();
    });
});

describe('planDoiApply', () => {
    const view = { pubText: null, titleText: 'T', hasPages: false };
    it('same when the record is the card container (book DOI on a chapter)', () => {
        expect(planDoiApply({ ...view, pubText: 'Handbook of Things' }, rec({ title: 'Handbook of Things' }))).toEqual({ same: true });
    });
    it('title replaced unless same; long titles get a tooltip', () => {
        expect((planDoiApply(view, rec({ title: 'Other' })) as any).title).toEqual({ text: 'Other', tooltip: '' });
        expect((planDoiApply(view, rec({ title: 't' })) as any).title).toBeNull();
        const long = 'L'.repeat(81);
        expect((planDoiApply(view, rec({ title: long })) as any).title.tooltip).toBe(long);
        expect((planDoiApply({ ...view, titleText: null }, rec({ title: 'Other' })) as any).title).toBeNull();
    });
    it('cells: journal vs book containers, volume/issue, authors', () => {
        const p = planDoiApply(view, rec({ au: ['A', 'B'], cont: 'Nature', pub: 'NPG', vol: '5', iss: '2', yr: '2011' })) as any;
        expect(p.cells).toEqual([{ name: 'au', text: 'A & B' }, { name: 'pub', text: 'Nature 5(2)' }, { name: 'yr', text: '2011' }]);
        const b = planDoiApply(view, rec({ art: false, cont: 'Series', pub: 'Press', vol: '5' })) as any;
        expect(b.cells).toEqual([{ name: 'pub', text: 'Press' }]);
        expect((planDoiApply(view, rec({ cont: '', pub: 'NPG' })) as any).cells).toEqual([{ name: 'pub', text: 'NPG' }]);
    });
    it('pages: article ranges replace; bare first page only when none shown; books never', () => {
        expect((planDoiApply(view, rec({ pg: '10–20' })) as any).cells).toEqual([{ name: 'pp', text: 'pp. 10–20' }]);
        expect((planDoiApply(view, rec({ pg: '10' })) as any).cells).toEqual([{ name: 'pp', text: 'p. 10' }]);
        expect((planDoiApply({ ...view, hasPages: true }, rec({ pg: '10' })) as any).cells).toEqual([]);
        expect((planDoiApply({ ...view, hasPages: true }, rec({ pg: '10-20' })) as any).cells).toHaveLength(1);
        expect((planDoiApply(view, rec({ pg: '10–20', art: false })) as any).cells).toEqual([]);
    });
    it('cellInsertIndex keeps au, pub, yr, pp order', () => {
        expect(cellInsertIndex(['pub', 'pp'], 'au')).toBe(0);
        expect(cellInsertIndex(['au', 'pp'], 'yr')).toBe(1);
        expect(cellInsertIndex(['au', 'pub'], 'pp')).toBe(-1);
        expect(cellInsertIndex([], 'au')).toBe(-1);
    });
});

describe('DOI service (queue, cache, retries)', () => {
    function harness(fetchImpl: (doi: string) => Promise<DoiFetchOutcome>, saved: string | null = null) {
        const timers: Array<{ fn: () => void; at: number }> = [];
        let clock = 1e12;
        const writes: string[] = [];
        const applied: Array<[string, string]> = [];
        const svc = createDoiService<string>({
            now: () => clock,
            setTimer: (fn, ms) => { timers.push({ fn, at: clock + ms }); },
            fetchDoi: fetchImpl,
            readCache: () => saved,
            writeCache: (raw) => writes.push(raw),
            apply: (t, r) => applied.push([t, r.title])
        });
        const tick = async (ms: number) => {
            clock += ms;
            for (let n = 0; n < 5; n++) {
                await Promise.resolve();
            }
            timers.sort((x, y) => x.at - y.at);
            while (timers.length && (timers[0] as { at: number }).at <= clock) {
                (timers.shift() as { fn: () => void }).fn();
            }
            for (let n = 0; n < 5; n++) {
                await Promise.resolve();
            }
        };
        return { svc, writes, applied, tick, timers };
    }

    it('fetches once per DOI, applies to every waiting card, caches', async () => {
        const f = vi.fn(async () => ({ rec: rec({ title: 'Got' }), missing: true }));
        const h = harness(f);
        h.svc.want('c1', '10.1/a');
        h.svc.want('c2', '10.1/a');
        await h.tick(0);
        expect(f).toHaveBeenCalledTimes(1);
        expect(h.applied).toEqual([['c1', 'Got'], ['c2', 'Got']]);
        expect(JSON.parse(h.writes[0] as string)['10.1/a'].v.title).toBe('Got');
        h.svc.want('c3', '10.1/a');
        expect(f).toHaveBeenCalledTimes(1);
        expect(h.applied).toHaveLength(3);
    });
    it('uses the stored cache and does not fetch; cached failures apply nothing', async () => {
        const f = vi.fn(async () => ({ rec: null, missing: true }));
        const now = Date.now();
        const h = harness(f, JSON.stringify({ '10.1/a': { t: 9e15, v: rec({ title: 'Cached' }) }, '10.1/b': { t: 9e15, v: null } }));
        expect(h.svc.isCached('10.1/a')).toBe(true);
        h.svc.want('c', '10.1/a');
        h.svc.want('d', '10.1/b');
        await h.tick(0);
        expect(f).not.toHaveBeenCalled();
        expect(h.applied).toEqual([['c', 'Cached']]);
        expect(now).toBeGreaterThan(0);
    });
    it('remembers a missing record as a failure (no apply)', async () => {
        const h = harness(async () => ({ rec: null, missing: true }));
        h.svc.want('c', '10.1/a');
        await h.tick(0);
        expect(h.applied).toEqual([]);
        expect(JSON.parse(h.writes[0] as string)['10.1/a'].v).toBeNull();
        expect(h.svc.isCached('10.1/a')).toBe(true);
    });
    it('runs at most 4 at once, starting 220ms apart', async () => {
        let live = 0;
        let peak = 0;
        const starts: number[] = [];
        const release: Array<() => void> = [];
        const h = harness(() => {
            live++;
            peak = Math.max(peak, live);
            starts.push(starts.length);
            return new Promise<DoiFetchOutcome>((res) => release.push(() => { live--; res({ rec: null, missing: false }); }));
        });
        for (let n = 0; n < 6; n++) {
            h.svc.want('c' + n, '10.1/d' + n);
        }
        expect(starts.length).toBe(1);
        for (let n = 0; n < 8; n++) {
            await h.tick(221);
        }
        expect(starts.length).toBe(4);
        expect(peak).toBe(4);
        release.splice(0).forEach((r) => r());
        for (let n = 0; n < 4; n++) {
            await h.tick(221);
        }
        expect(starts.length).toBe(6);
    });
    it('retries throttled requests twice more, then gives up without caching', async () => {
        const f = vi.fn(async () => ({ rec: null, missing: false, retry: true }));
        const h = harness(f);
        h.svc.want('c', '10.1/a');
        await h.tick(0);
        expect(f).toHaveBeenCalledTimes(1);
        await h.tick(2500);
        expect(f).toHaveBeenCalledTimes(2);
        await h.tick(5000);
        expect(f).toHaveBeenCalledTimes(3);
        await h.tick(60000);
        expect(f).toHaveBeenCalledTimes(3);
        expect(h.writes).toEqual([]);
        expect(h.applied).toEqual([]);
    });
    it('goes off after a network failure or an off outcome, and stops asking', async () => {
        const f = vi.fn(async () => { throw new Error('offline'); });
        const h = harness(f);
        h.svc.want('c', '10.1/a');
        await h.tick(0);
        h.svc.want('d', '10.1/b');
        await h.tick(1000);
        expect(f).toHaveBeenCalledTimes(1);
        expect(h.writes).toEqual([]);
        const g = vi.fn(async () => ({ rec: null, missing: false, off: true }));
        const h2 = harness(g);
        h2.svc.want('c', '10.1/a');
        await h2.tick(0);
        h2.svc.want('d', '10.1/b');
        await h2.tick(1000);
        expect(g).toHaveBeenCalledTimes(1);
    });
});
