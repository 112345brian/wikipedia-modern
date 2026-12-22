import { describe, expect, it } from 'vitest';
import {
    coinsFirst, joinAuthors, parseCoins, refAuthors, refCardModel, refChips, refHost, refTranslation, refUrl
} from '../src/core/references';
import { acme } from './helpers/acmeProfile';
import { shortCiteLabel, shortCiteRange, shortCiteRuns, targetNoteId, unbracketCitation } from '../src/core/shortCite';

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
    });
    // <ref name="50%"> gives MediaWiki links with a bare % in them
    it('targetNoteId keeps what is not an escape, and never throws', () => {
        expect(targetNoteId('#cite_note-50%-2')).toBe('cite_note-50%-2');
        expect(targetNoteId('#cite_note-100%_sure-1')).toBe('cite_note-100%_sure-1');
        expect(targetNoteId('#cite_note-100%_%2541-3')).toBe('cite_note-100%_%41-3');
        expect(targetNoteId('#cite_note-50%_Caf%C3%A9-1')).toBe('cite_note-50%_Café-1');
        expect(targetNoteId('#%E0%A4%A')).toBe('%E0%A4%A');
        expect(targetNoteId('#')).toBe('');
    });
});
