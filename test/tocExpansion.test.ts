import { describe, expect, it } from 'vitest';
import { openBranches, tocView, type TocExpansionInput } from '../src/core/tocExpansion';

const base: TocExpansionInput = { branches: ['a', 'b', 'c'], fitsAll: false, current: 'b', manual: {} };

describe('openBranches', () => {
    it('opens everything when the whole list fits', () => {
        expect(openBranches({ ...base, fitsAll: true })).toEqual(['a', 'b', 'c']);
    });

    it('opens only the branch being read when it does not fit', () => {
        expect(openBranches(base)).toEqual(['b']);
    });

    it('opens nothing with no current branch, or one that cannot be opened', () => {
        expect(openBranches({ ...base, current: null })).toEqual([]);
        expect(openBranches({ ...base, current: 'leaf' })).toEqual([]);
        expect(openBranches({ ...base, branches: [], fitsAll: true })).toEqual([]);
    });

    it('keeps what the reader opened or closed, whatever is being read', () => {
        expect(openBranches({ ...base, manual: { a: true } })).toEqual(['a', 'b']);
        expect(openBranches({ ...base, manual: { b: false } })).toEqual([]);
        expect(openBranches({ ...base, fitsAll: true, manual: { c: false } })).toEqual(['a', 'b']);
    });
});

describe('tocView', () => {
    it('shows the back matter only while reading it', () => {
        expect(tocView('notes', ['notes', 'refs'])).toBe('back');
        expect(tocView('history', ['notes', 'refs'])).toBe('article');
        expect(tocView(null, ['notes'])).toBe('article');
        expect(tocView('notes', [])).toBe('article');
    });
});
