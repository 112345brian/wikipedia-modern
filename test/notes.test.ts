import { describe, expect, it } from 'vitest';
import { isNoteMarker, markerText, noteLabel } from '../src/core/notes';
import { acme } from './helpers/acmeProfile';

const n = acme.notes;

describe('notes', () => {
    it('strips brackets and spacing', () => {
        expect(markerText(' [aside\u00a01] ')).toBe('aside 1');
        expect(markerText('')).toBe('');
    });
    it('lets a named group decide', () => {
        expect(isNoteMarker('[7]', 'asides', n)).toBe(true);
        expect(isNoteMarker('[*]', 'sources', n)).toBe(false);
    });
    it('judges the marker when no group is named', () => {
        expect(isNoteMarker('[**]', null, n)).toBe(true);
        expect(isNoteMarker('[aside 2]', '  ', n)).toBe(true);
        expect(isNoteMarker('[12]', null, n)).toBe(false);
        expect(isNoteMarker('', null, n)).toBe(false);
    });
    it('labels by the marker without repeating the group word', () => {
        expect(noteLabel('[*]', n)).toBe('Note *');
        expect(noteLabel('[aside 3]', n)).toBe('Note 3');
        expect(noteLabel('[aside]', n)).toBe('Note aside');
        expect(noteLabel('[]', n)).toBe('Note');
    });
});
