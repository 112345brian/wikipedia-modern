import { describe, expect, it } from 'vitest';
import { backMatterStart } from '../src/core/backMatter';
import { acme } from './helpers/acmeProfile';
import { readingMinutes } from '../src/core/readingTime';
import { validTocWidth } from '../src/core/tocWidth';

describe('backMatterStart', () => {
    const names = acme.backMatter;
    it('finds the first strong name', () => {
        expect(backMatterStart(['', 'History', 'More_links', 'Endnotes'], names)).toBe(2);
    });
    it('pulls weak names just before it in', () => {
        expect(backMatterStart(['History', 'Extras', 'Endnotes'], names)).toBe(1);
    });
    it('ignores a weak name in the middle', () => {
        expect(backMatterStart(['History', 'Goodies', 'Legacy', 'Endnotes'], names)).toBe(3);
    });
    it('returns -1 with no back matter and on empty input', () => {
        expect(backMatterStart(['History', 'Legacy'], names)).toBe(-1);
        expect(backMatterStart([], names)).toBe(-1);
    });
    it('treats spaces and hyphens like underscores', () => {
        expect(backMatterStart(['A', 'More links'], names)).toBe(1);
    });
    it('does not know another site\'s names', () => {
        expect(backMatterStart(['History', 'References'], names)).toBe(-1);
    });
});

describe('readingMinutes', () => {
    it('is 0 for short text', () => {
        expect(readingMinutes('too short')).toBe(0);
        expect(readingMinutes('')).toBe(0);
    });
    it('is at least 1 and scales at 230 wpm', () => {
        expect(readingMinutes('word '.repeat(250))).toBe(1);
        expect(readingMinutes('word '.repeat(2300))).toBe(10);
    });
});

describe('validTocWidth', () => {
    it('falls back on null, junk, and out-of-range', () => {
        expect(validTocWidth(null, 16)).toBe('14rem');
        expect(validTocWidth('wide', 16)).toBe('14rem');
        expect(validTocWidth('5rem', 16)).toBe('14rem');
        expect(validTocWidth('40rem', 16)).toBe('14rem');
    });
    it('keeps a valid value', () => {
        expect(validTocWidth(' 18rem ', 16)).toBe('18rem');
    });
});

describe('readingMinutes beyond ASCII', () => {
    it('counts words in any alphabet, accented ones once', () => {
        expect(readingMinutes('слово '.repeat(2300))).toBe(10);
        expect(readingMinutes('Müller '.repeat(2300))).toBe(10);
    });
    it('counts Chinese and Japanese by the character', () => {
        expect(readingMinutes('哲学は'.repeat(1000))).toBe(6);
    });
});
