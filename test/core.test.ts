import { describe, expect, it } from 'vitest';
import { backMatterStart } from '../src/core/backMatter';
import { readingMinutes } from '../src/core/readingTime';
import { validTocWidth } from '../src/core/tocWidth';

describe('backMatterStart', () => {
    it('finds the first strong name', () => {
        expect(backMatterStart(['', 'History', 'See_also', 'References'])).toBe(2);
    });
    it('pulls weak names just before it in', () => {
        expect(backMatterStart(['History', 'Works', 'References'])).toBe(1);
    });
    it('ignores a weak name in the middle', () => {
        expect(backMatterStart(['History', 'Resources', 'Legacy', 'References'])).toBe(3);
    });
    it('returns -1 with no back matter and on empty input', () => {
        expect(backMatterStart(['History', 'Legacy'])).toBe(-1);
        expect(backMatterStart([])).toBe(-1);
    });
    it('treats spaces and hyphens like underscores', () => {
        expect(backMatterStart(['A', 'External links'])).toBe(1);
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
