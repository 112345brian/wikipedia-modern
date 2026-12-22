import { describe, expect, it } from 'vitest';
import {
    clampPanelWidth, decidePin, fragmentId, gutterPx, labelRoom, lastReachedId, needsOverlay, panelWidthPx,
    pinFits, remString, resizeKeyTarget, shouldUseRoomyToc, showLabels, strictFragmentId, tipTop
} from '../src/core/outlinePanel';

describe('roomy layout and pin fit', () => {
    it('roomy from 53.125rem', () => {
        expect(shouldUseRoomyToc(53.0625)).toBe(false);
        expect(shouldUseRoomyToc(53.125)).toBe(true);
    });
    it('gutter is the window minus 30rem of text and the panel margins', () => {
        expect(gutterPx(1600, 16)).toBe(1600 - 480 - 8 - 32);
    });
    it('panel width falls back to the default for a missing variable', () => {
        expect(panelWidthPx(NaN, 16)).toBe(14 * 16);
        expect(panelWidthPx(20, 10)).toBe(200);
    });
    it('fits when not wider than the gutter', () => {
        expect(pinFits(200, 200)).toBe(true);
        expect(pinFits(201, 200)).toBe(false);
    });
});

describe('decidePin', () => {
    it('needs the preference and the room', () => {
        expect(decidePin({ pref: true, fits: true, resizing: false, wasPinned: false })).toEqual({ pinned: true, fits: true });
        expect(decidePin({ pref: false, fits: true, resizing: false, wasPinned: false }).pinned).toBe(false);
        expect(decidePin({ pref: true, fits: false, resizing: false, wasPinned: true })).toEqual({ pinned: false, fits: false });
    });
    it('keeps a pinned panel pinned while it is dragged wider', () => {
        expect(decidePin({ pref: true, fits: false, resizing: true, wasPinned: true })).toEqual({ pinned: true, fits: true });
        expect(decidePin({ pref: true, fits: false, resizing: true, wasPinned: false }).pinned).toBe(false);
    });
});

describe('labels', () => {
    it('room is the gutter left of the column; none without a column', () => {
        expect(labelRoom(300, 16)).toBe(300 - 8 - 40 - 16);
        expect(labelRoom(null, 16)).toBe(0);
    });
    it('shown only when roomy, unpinned and wide enough', () => {
        expect(showLabels(true, false, 90, 16)).toBe(true);
        expect(showLabels(true, false, 89, 16)).toBe(false);
        expect(showLabels(true, true, 500, 16)).toBe(false);
        expect(showLabels(false, false, 500, 16)).toBe(false);
    });
});

describe('width', () => {
    it('clamps to 140..440, and to the gutter when pinned (never below 140)', () => {
        expect(clampPanelWidth(50, false, 9999, 16)).toBe(140);
        expect(clampPanelWidth(50, false, 9999, 20)).toBe(175);
        expect(clampPanelWidth(9999, false, 9999, 20)).toBe(550);
        expect(clampPanelWidth(900, false, 9999, 16)).toBe(440);
        expect(clampPanelWidth(400, true, 300, 16)).toBe(300);
        expect(clampPanelWidth(400, true, 50, 16)).toBe(140);
    });
    it('formats rem with two decimals', () => {
        expect(remString(200, 16)).toBe('12.50rem');
    });
    it('maps keys to widths', () => {
        expect(resizeKeyTarget('ArrowLeft', false, 200, 16)).toBe(184);
        expect(resizeKeyTarget('ArrowRight', true, 200, 16)).toBe(248);
        expect(resizeKeyTarget('Home', false, 200, 16)).toBe(224);
        expect(resizeKeyTarget('End', false, 200, 16)).toBe(440);
        expect(resizeKeyTarget('a', false, 200, 16)).toBeNull();
    });
});

describe('overlay and tip', () => {
    it('floats only when open, unpinned and reaching the column', () => {
        expect(needsOverlay(true, false, 285, 300, 16)).toBe(true);
        expect(needsOverlay(true, false, 284, 300, 16)).toBe(false);
        expect(needsOverlay(false, false, 999, 300, 16)).toBe(false);
        expect(needsOverlay(true, true, 999, 300, 16)).toBe(false);
        expect(needsOverlay(true, false, 999, null, 16)).toBe(false);
    });
    it('keeps the tip inside the window', () => {
        expect(tipTop(0, 10, 800)).toBe(56);
        expect(tipTop(790, 10, 800)).toBe(760);
        expect(tipTop(300, 100, 800)).toBe(298);
    });
});

describe('TOC fragments', () => {
    it('decodes fragment links', () => {
        expect(fragmentId('#Caf%C3%A9')).toBe('Café');
        expect(fragmentId('/wiki/X')).toBe('');
    });
    it('undecodable fragments stay raw, or are dropped when strict', () => {
        expect(fragmentId('#100%')).toBe('100%');
        expect(strictFragmentId('#100%')).toBe('');
        expect(strictFragmentId('#a_b')).toBe('a_b');
    });
    it('last reached heading in document order', () => {
        expect(lastReachedId(['a', 'b', 'c'], { a: true, b: true, c: false })).toBe('b');
        expect(lastReachedId(['a', 'b'], { b: true, a: false })).toBe('b');
        expect(lastReachedId(['a'], {})).toBeNull();
    });
});
