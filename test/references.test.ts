import { describe, expect, it } from 'vitest';
import {
    coinsFirst, joinAuthors, parseCoins, refAuthors, refCardModel, refChips, refHost, refTranslation, refUrl
} from '../src/core/references';
import { acme } from './helpers/acmeProfile';
import { parsePlainRef, refCleanTitle, refSurnames, type PlainRefInput, type PlainRefLink, type PlainRefNode } from '../src/core/plainRef';
import { shortCiteLabel, shortCiteRange, shortCiteRuns, targetNoteId, unbracketCitation } from '../src/core/shortCite';

const i = (pos: number, text: string, end = pos): PlainRefNode => ({ kind: 'i', pos, end, text });
const a = (pos: number, text: string, href: string, italic: PlainRefNode | null = null): PlainRefLink =>
    ({ kind: 'a', pos, end: pos, text, href, italic });
const input = (o: Partial<PlainRefInput> & { text: string }): PlainRefInput =>
    ({ blocked: false, hasIsbn: false, links: [], italics: [], ...o });

describe('COinS', () => {
    it('parses, decodes and drops empty/malformed pairs', () => {
        const d = parseCoins('rft.atitle=Hello+W%C3%B6rld&rft.au=A%2C+B&rft.au=C&empty=&=x&bad=%E0%A4%A&rft_id=info%3Adoi%2F10.1%2Fx');
        expect(d['rft.atitle']).toEqual(['Hello Wörld']);
        expect(d['rft.au']).toEqual(['A, B', 'C']);
        expect(d['empty']).toBeUndefined();
        expect(d['bad']).toBeUndefined();
        expect(d['rft_id']).toEqual(['info:doi/10.1/x']);
        expect(parseCoins('')).toEqual({});
    });
    it('coinsFirst picks the first present key', () => {
        expect(coinsFirst({ b: ['2'] }, ['a', 'b'])).toBe('2');
        expect(coinsFirst({}, ['a'])).toBe('');
    });
    it('authors: first + rest, de-duped, institution fallback, et al.', () => {
        expect(refAuthors({ 'rft.aulast': ['Smith'], 'rft.au': ['Smith, J', 'Jones, K'] })).toBe('Smith & Jones');
        expect(refAuthors({ 'rft.aulast': ['A'], 'rft.au': ['B, x', 'C, y', 'D, z'] })).toBe('A et al.');
        expect(refAuthors({ 'rft.aulast': ['A'], 'rft.au': ['B', 'C'] })).toBe('A, B & C');
        expect(refAuthors({ 'rft.inst': ['WHO', 'Other'] })).toBe('WHO');
        expect(refAuthors({})).toBe('');
        expect(joinAuthors([])).toBe('');
    });
    it('url: http id, else doi, else first external link', () => {
        expect(refUrl({ rft_id: ['info:doi/10.1/x', 'https://a.test/p'] }, 'https://e.test')).toBe('https://a.test/p');
        expect(refUrl({ rft_id: ['info:doi/10.1/x'] }, 'https://e.test')).toBe('https://doi.org/10.1/x');
        expect(refUrl({}, 'https://e.test')).toBe('https://e.test');
    });
    it('host strips www and survives junk', () => {
        expect(refHost('https://www.example.org/x')).toBe('example.org');
        expect(refHost('nope')).toBe('');
        expect(refHost('')).toBe('');
    });
    it('chips: one per label, skip the title link', () => {
        expect(refChips(['https://ids.test/10.1/x', 'https://ids.test/10.1/y', 'https://web.vault.test/x', 'https://e.test', 'https://www.papers.test/abs/1'], 'https://www.papers.test/abs/1', acme.identifierLinks))
            .toEqual([
                { href: 'https://ids.test/10.1/x', label: 'id' },
                { href: 'https://web.vault.test/x', label: 'archive' }
            ]);
    });
    it('translation line', () => {
        expect(refTranslation(true, 'Der Titel [The title] (in German). Press', 'Der Titel')).toEqual({ text: 'The title · German', tooltip: 'Translated title, language: German' });
        expect(refTranslation(true, 'T (in French)', 'T')).toEqual({ text: 'French', tooltip: 'Language: French' });
        expect(refTranslation(false, 'T [x y z] (in French)', 'T')).toBeNull();
        expect(refTranslation(true, 'plain', 'plain')).toBeNull();
    });
});

describe('card model', () => {
    it('builds cells in fixed order and formats pages', () => {
        const m = refCardModel({
            'rft.atitle': ['A paper'], 'rft.jtitle': ['Nature'], 'rft.volume': ['5'], 'rft.issue': ['2'],
            'rft.aulast': ['Smith'], 'rft.date': ['2011-03-04'], 'rft.spage': ['10'], 'rft.epage': ['20']
        }, 'https://www.x.org/p')!;
        expect(m.cells).toEqual([
            { name: 'au', text: 'Smith' }, { name: 'pub', text: 'Nature 5(2)' }, { name: 'yr', text: '2011' }, { name: 'pp', text: 'pp. 10–20' }
        ]);
        expect(m.host).toBe('x.org');
        expect(m.noAuthor).toBe(false);
    });
    it('drops stray bracket, container equal to title or to host, flags no author', () => {
        expect(refCardModel({ 'rft.btitle': ['Assembly)'] }, '')!.title).toBe('Assembly');
        expect(refCardModel({ 'rft.btitle': ['Keep (x)'] }, '')!.title).toBe('Keep (x)');
        expect(refCardModel({ 'rft.btitle': ['T'], 'rft.pub': ['T'] }, '')!.cells).toEqual([]);
        const m = refCardModel({ 'rft.atitle': ['T'], 'rft.jtitle': ['www.Example.org'], 'rft.pages': ['7'] }, 'https://example.org/a')!;
        expect(m.cells).toEqual([{ name: 'pp', text: 'p. 7' }]);
        expect(m.noAuthor).toBe(true);
    });
    it('null without a title', () => {
        expect(refCardModel({}, '')).toBeNull();
    });
});

describe('plain-text citations', () => {
    it('cleans titles', () => {
        expect(refCleanTitle('  “Hello   world.” ')).toBe('Hello world');
    });
    it('surnames', () => {
        expect(refSurnames('Smith, John. 2007. ')).toEqual(['Smith']);
        expect(refSurnames('John Smith and Mary van der Berg')).toEqual(['Smith', 'Berg']);
        expect(refSurnames('Smith, J.; Jones, K. (1999)')).toEqual(['Smith', 'Jones']);
        expect(refSurnames('Martin Luther King Jr.')).toEqual(['King']);
        expect(refSurnames('')).toEqual([]);
        expect(refSurnames('see the 3 things')).toBeNull();
        expect(refSurnames('as noted in the report')).toBeNull();
        expect(refSurnames('A. B. C. D. E. F. G. H. I.; J; K; L; M; N; O; P; Q')).toBeNull();
        expect(refSurnames('"Quoted"')).toEqual(['Quoted']); // edge quotes are trimmed, as in the legacy code
        expect(refSurnames('Said "Quoted" Name')).toBeNull();
    });
    it('italic book: Author. 2007. Title. Publisher. p. 4.', () => {
        const text = 'Smith, John. 2007. The Big Book. Oxford University Press. pp. 4–9.';
        const r = parsePlainRef(input({ text, italics: [i(0, 'The Big Book')] }), acme.identifierLinks)!;
        expect(r.data).toEqual({
            'rft.btitle': ['The Big Book'], 'rft.pub': ['Oxford University Press'], 'rft.aulast': ['Smith'],
            'rft.date': ['2007'], 'rft.pages': ['4–9']
        });
        expect(r.url).toBe('');
    });
    it('linked article with italic journal, volume and pages', () => {
        const text = 'Jones, A. (2011). "On things". Journal of Stuff 12.4 (2011): 391–411.';
        const link = a(0, 'On things', 'https://s.test/x');
        const r = parsePlainRef(input({ text, links: [link], italics: [i(1, 'Journal of Stuff')] }), acme.identifierLinks)!;
        expect(r.data['rft.atitle']).toEqual(['On things']);
        expect(r.data['rft.jtitle']).toEqual(['Journal of Stuff']);
        expect(r.data['rft.volume']).toEqual(['12.4']);
        expect(r.data['rft.pages']).toEqual(['391–411']);
        expect(r.data['rft.aulast']).toEqual(['Jones']);
        expect(r.url).toBe('https://s.test/x');
    });
    it('italic earlier than link wins; italic wrapping the link keeps the link', () => {
        const wrap = i(0, 'Book Title', 1);
        const r = parsePlainRef(input({ text: 'Doe. 1981. Book Title. Penguin.', links: [a(1, 'Book Title', 'https://b.test', wrap)], italics: [wrap] }), acme.identifierLinks)!;
        expect(r.url).toBe('https://b.test');
        expect(r.data['rft.btitle']).toEqual(['Book Title']);
        const early = parsePlainRef(input({ text: 'Doe. 1981. Book Title. Penguin. Link text', links: [a(5, 'Link text', 'https://l.test')], italics: [i(0, 'Book Title')] }), acme.identifierLinks)!;
        expect(early.data['rft.btitle']).toEqual(['Book Title']);
        expect(early.url).toBe('https://l.test');
    });
    it('unlinked quoted title before an italic container', () => {
        const r = parsePlainRef(input({ text: 'Smith, J. "Quoted Title." Some Journal 5 (2001): 1–9.', italics: [i(0, 'Some Journal')] }), acme.identifierLinks)!;
        expect(r.data['rft.atitle']).toEqual(['Quoted Title']);
        expect(r.data['rft.jtitle']).toEqual(['Some Journal']);
    });
    it('wayback author fallback and ISBN keeps weak entries', () => {
        const r = parsePlainRef(input({ text: 'Big Title Archived 2010 at the Wayback Machine by Jane Roe, 1999.', italics: [i(0, 'Big Title')] }), acme.identifierLinks);
        expect(r?.data['rft.aulast']).toEqual(['Roe']);
        expect(r?.data['rft.date']).toEqual(['1999']);
        expect(parsePlainRef(input({ text: 'Just Title and words xyz abc', italics: [i(0, 'Just Title')] }), acme.identifierLinks)).toBeNull();
        expect(parsePlainRef(input({ text: 'Just Title', italics: [i(0, 'Just Title')] }), acme.identifierLinks)).not.toBeNull();
    });
    it('rejects prose, notes, blockers, long text and quotations', () => {
        expect(parsePlainRef(input({ text: 'x'.repeat(430), italics: [i(0, 'x')] }), acme.identifierLinks)).toBeNull();
        expect(parsePlainRef(input({ text: 'Smith 2000 Title', blocked: true, italics: [i(0, 'Title')] }), acme.identifierLinks)).toBeNull();
        expect(parsePlainRef(input({ text: 'Nothing to see' }), acme.identifierLinks)).toBeNull();
        expect(parsePlainRef(input({ text: 'Smith. Title: "a long quotation about it".', italics: [i(0, 'Title')] }), acme.identifierLinks)).toBeNull();
        expect(parsePlainRef(input({ text: 'As the 3 authors said, Title', italics: [i(0, 'Title')] }), acme.identifierLinks)).toBeNull();
        expect(parsePlainRef(input({ text: 'Smith. 2000. Title.', italics: [i(0, '')] }), acme.identifierLinks)).toBeNull();
    });
    it('ignores archive/doi/id links as title candidates', () => {
        const r = parsePlainRef(input({
            text: 'Roe. 2003. Title. Press. archived',
            links: [a(0, 'archived', 'https://web.vault.test/x'), a(1, '10.1234/abc', 'https://x.test'), a(2, 'pdf', 'https://ids.test/10.1/x')],
            italics: [i(3, 'Title')]
        }), acme.identifierLinks)!;
        expect(r.url).toBe('');
        expect(r.data['rft.btitle']).toEqual(['Title']);
    });
});

describe('short cites', () => {
    it('labels', () => {
        expect(shortCiteLabel(', p. 209.')).toEqual({ label: 'p. 209', pageless: false });
        expect(shortCiteLabel(', pp. 22–26')).toEqual({ label: 'pp. 22–26', pageless: false });
        expect(shortCiteLabel(' see also.')).toBeNull();
        expect(shortCiteLabel(' . ')).toEqual({ label: 'no page', pageless: true });
        expect(shortCiteLabel(', p. ' + 'x'.repeat(50))).toBeNull();
    });
    it('runs', () => {
        expect(shortCiteRuns(['#a', '#a', null, '#a', '#b', '#b', '#b', null])).toEqual([
            { start: 0, length: 2 }, { start: 3, length: 1 }, { start: 4, length: 3 }
        ]);
        expect(shortCiteRuns([])).toEqual([]);
        expect(shortCiteRuns([null, null])).toEqual([]);
    });
    it('range', () => {
        expect(shortCiteRange(22, 5)).toBe('22–26');
        expect(shortCiteRange(7, 1)).toBe('7');
    });
});

describe('small helpers', () => {
    it('unbracketCitation', () => {
        expect(unbracketCitation('[80]')).toBe('80');
        expect(unbracketCitation('[note 1]')).toBe('note 1');
        expect(unbracketCitation('80')).toBeNull();
        expect(unbracketCitation('[]')).toBeNull();
    });
    it('targetNoteId', () => {
        expect(targetNoteId('#cite_note-a%20b')).toBe('cite_note-a b');
        expect(targetNoteId('')).toBe('');
        expect(targetNoteId('#%E0%A4%A')).toBe('');
    });
});
