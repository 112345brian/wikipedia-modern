import { describe, expect, it } from 'vitest';
import { wikipedia } from '../src/adapters/wikipedia/profile';
import { bannerTextMatches, isCallToAction } from '../src/core/banner';
import { backMatterStart } from '../src/core/backMatter';
import { classifySection, isArchiveHost } from '../src/core/bibliography';
import { isNoteMarker, noteLabel } from '../src/core/notes';
import { refChips } from '../src/core/references';

// The real Wikipedia data. Core's own tests use an invented site; these pin what we ship.
describe('wikipedia profile', () => {
    it('recognises the fundraising banner', () => {
        const b = wikipedia.banner;
        expect(bannerTextMatches('Please donate now to Wikimedia Foundation', false, b)).toBe(true);
        expect(bannerTextMatches('Maybe later', false, b)).toBe(false);
        expect(bannerTextMatches('Maybe later', true, b)).toBe(true);
        expect(bannerTextMatches('Wikipedia readers: give $3 and donate', false, b)).toBe(true);
        expect(bannerTextMatches('donate now wikimedia foundation ' + 'x'.repeat(4000), true, b)).toBe(false);
        expect(isCallToAction('  Donate now', '', b)).toBe(true);
        expect(isCallToAction('Help', 'https://donate.wikimedia.org/x', b)).toBe(true);
        expect(isCallToAction('Donate nowhere', '', b)).toBe(false);
    });
    it('classifies Wikipedia section names', () => {
        const s = wikipedia.bibliography;
        expect(classifySection('Further_reading', s)).toEqual({ skip: false, strict: true, ext: false });
        expect(classifySection('External_links', s)).toEqual({ skip: false, strict: false, ext: true });
        expect(classifySection('See_also', s).skip).toBe(true);
        expect(classifySection('Related_pages', s).skip).toBe(true);
        expect(classifySection('Notes', s)).toEqual({ skip: false, strict: false, ext: false });
    });
    it('knows the web archives', () => {
        expect(isArchiveHost('web.archive.org', wikipedia.archiveHosts)).toBe(true);
        expect(isArchiveHost('archive.org', wikipedia.archiveHosts)).toBe(true);
        expect(isArchiveHost('notarchive.org', wikipedia.archiveHosts)).toBe(false);
    });
    it('labels identifier links', () => {
        expect(refChips(
            ['https://doi.org/10.1/x', 'https://doi.org/10.1/y', 'https://www.jstor.org/stable/1', 'https://e.test', 'https://web.archive.org/x', 'https://arxiv.org/abs/1'],
            'https://arxiv.org/abs/1', wikipedia.identifierLinks
        )).toEqual([
            { href: 'https://doi.org/10.1/x', label: 'doi' },
            { href: 'https://www.jstor.org/stable/1', label: 'JSTOR' },
            { href: 'https://web.archive.org/x', label: 'archive' }
        ]);
    });
    it('tells explanatory notes from citations', () => {
        const n = wikipedia.notes;
        expect(isNoteMarker('[a]', 'lower-alpha', n)).toBe(true);
        expect(isNoteMarker('[aa]', null, n)).toBe(true);
        expect(isNoteMarker('[iv]', null, n)).toBe(true);
        expect(isNoteMarker('[note 1]', null, n)).toBe(true);
        expect(isNoteMarker('[nb 2]', 'nb', n)).toBe(true);
        expect(isNoteMarker('[12]', null, n)).toBe(false);
        expect(isNoteMarker('[web 1]', 'web', n)).toBe(false);
        expect(noteLabel('[a]', n)).toBe('Note a');
        expect(noteLabel('[n]', n)).toBe('Note n');
        expect(noteLabel('[note 1]', n)).toBe('Note 1');
        expect(noteLabel('[nb 2]', n)).toBe('Note 2');
        expect(wikipedia.sourceCopySkipSelector).toContain('.cs1-maint');
    });
    it('finds Wikipedia back matter', () => {
        const names = wikipedia.backMatter;
        expect(backMatterStart(['', 'History', 'See_also', 'References'], names)).toBe(2);
        expect(backMatterStart(['History', 'Works', 'References'], names)).toBe(1);
        expect(backMatterStart(['History', 'Resources', 'Legacy', 'References'], names)).toBe(3);
        expect(backMatterStart(['History', 'Legacy'], names)).toBe(-1);
        expect(backMatterStart(['A', 'External links'], names)).toBe(1);
    });
});
