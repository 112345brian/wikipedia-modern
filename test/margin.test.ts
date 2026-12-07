import { describe, expect, it } from 'vitest';
import {
    cardAction, cardDoesNotFit, cardWidth, figureCovered, figureFloorRem, hoverCardTop, inMargin, leaderPath,
    lineGap, marginFigureRem, marginLeft, pickAnchorRect, anchorOutOfPlace, type Rect
} from '../src/core/margin';

const rect = (left: number, top: number, w: number, h: number): Rect => ({
    left, top, right: left + w, bottom: top + h, width: w, height: h
});

describe('figure width', () => {
    it('steps by window width', () => {
        expect(figureFloorRem(1039)).toBe(13);
        expect(figureFloorRem(1200)).toBe(17);
        expect(figureFloorRem(1500)).toBe(20);
    });
    it('is null below the margin breakpoint or with no article', () => {
        expect(marginFigureRem(1039, 1024, 700, 16)).toBeNull();
        expect(marginFigureRem(1300, 1285, null, 16)).toBeNull();
    });
    it('uses the free room within floor and 26rem, in quarters', () => {
        // left = 800-176 = 624; room = (1285-24-624)/16 = 39.8 -> capped 26
        expect(marginFigureRem(1300, 1285, 800, 16)).toBe(26);
        // room = (1100-24-624)/16 = 28.25 -> 26 ; narrower: viewport 900 floor
        expect(marginFigureRem(1100, 1085, 800, 16)).toBe(26);
        expect(marginFigureRem(1100, 700, 800, 16)).toBe(13);
        // room = (1000-24-624)/16 = 22 exactly
        expect(marginFigureRem(1300, 1000, 800, 16)).toBe(22);
    });
});

describe('card placement', () => {
    it('margin starts 11rem inside the article edge', () => {
        expect(marginLeft(800, 16)).toBe(624);
    });
    it('citation width follows figures (default 17rem); preview takes the margin up to 40rem', () => {
        expect(cardWidth(true, 0, 16, 1300, 624)).toBe(272);
        expect(cardWidth(true, 13, 16, 1300, 624)).toBe(208);
        expect(cardWidth(false, 0, 16, 1200, 624)).toBe(1200 - 24 - 624);
        expect(cardWidth(false, 0, 16, 2400, 624)).toBe(640);
    });
    it('does not fit when narrow, preview too thin, or past the edge', () => {
        expect(cardDoesNotFit(true, 200, 600, 16, 1039, 1024)).toBe(true);
        expect(cardDoesNotFit(false, 271, 600, 16, 1300, 1285)).toBe(true);
        expect(cardDoesNotFit(true, 200, 600, 16, 1300, 1285)).toBe(false);
        expect(cardDoesNotFit(true, 700, 600, 16, 1300, 1285)).toBe(true);
    });
    it('picks the line box under the pointer, else the first, ignoring empty rects', () => {
        const a = rect(0, 0, 50, 20), b = rect(0, 22, 50, 20);
        expect(pickAnchorRect([a, b], 30)).toBe(b);
        expect(pickAnchorRect([a, b], 500)).toBe(a);
        expect(pickAnchorRect([a, b], null)).toBe(a);
        expect(pickAnchorRect([rect(0, 0, 0, 20)], null)).toBeNull();
        expect(pickAnchorRect([], null)).toBeNull();
    });
    it('gap is under the line, never above the rect bottom + 2', () => {
        expect(lineGap(100, 24, 105)).toBe(112);
        expect(lineGap(100, 4, 120)).toBe(122);
    });
    it('keeps the card inside the window', () => {
        expect(hoverCardTop(300, 100, 800)).toBe(278);
        expect(hoverCardTop(10, 100, 800)).toBe(8);
        expect(hoverCardTop(790, 100, 800)).toBe(692);
        expect(hoverCardTop(300, 2000, 800)).toBe(8);
    });
    it('detects an anchor out of place', () => {
        expect(anchorOutOfPlace(rect(100, 10, 50, 10), 624, 800)).toBe(false);
        expect(anchorOutOfPlace(rect(600, 10, 25, 10), 624, 800)).toBe(true);
        expect(anchorOutOfPlace(rect(100, -30, 50, 10), 624, 800)).toBe(true);
        expect(anchorOutOfPlace(rect(100, 801, 50, 10), 624, 800)).toBe(true);
    });
});

describe('leader path', () => {
    const base = { left: 624, top: 100, height: 80, gapY: 140, anchorRect: rect(200, 120, 40, 18) };
    it('starts at the centre of a numeral, at the pointer for a link (clamped)', () => {
        expect(leaderPath({ ...base, pointerX: null }).dotX).toBe(220 - 624 - 1);
        expect(leaderPath({ ...base, pointerX: 500 }).dotX).toBe(237 - 624 - 1);
        expect(leaderPath({ ...base, pointerX: 0 }).dotX).toBe(203 - 624 - 1);
    });
    it('draws down, along, down/up the gutter, into the card', () => {
        const l = leaderPath({ ...base, pointerX: null });
        expect(l.d).toBe('M-405 37 V39 H-6 V39 H0');
        expect(l.dotY).toBe(37);
    });
    it('clamps the attach point into the card', () => {
        expect(leaderPath({ ...base, gapY: 10, pointerX: null }).d.endsWith('V15 H0')).toBe(true);
        expect(leaderPath({ ...base, gapY: 999, pointerX: null }).d.endsWith('V63 H0')).toBe(true);
    });
});

describe('figures and card decisions', () => {
    it('covered only when overlapping on both axes', () => {
        expect(figureCovered(rect(700, 150, 100, 50), 100, 100, 650, 300)).toBe(true);
        expect(figureCovered(rect(700, 250, 100, 50), 100, 100, 650, 300)).toBe(false);
        expect(figureCovered(rect(100, 150, 100, 50), 100, 100, 650, 300)).toBe(false);
    });
    it('in margin needs size and to be right of the gutter', () => {
        expect(inMargin(rect(700, 0, 10, 10), 650)).toBe(true);
        expect(inMargin(rect(600, 0, 10, 10), 650)).toBe(false);
        expect(inMargin(rect(700, 0, 0, 10), 650)).toBe(false);
    });
    it('card action', () => {
        expect(cardAction(true, 1300, false, false)).toBe('ignore');
        expect(cardAction(true, 1000, false, false)).toBe('place');
        expect(cardAction(false, 1300, true, false)).toBe('restore');
        expect(cardAction(false, 1300, false, true)).toBe('restore');
        expect(cardAction(false, 1300, false, false)).toBe('place');
    });
});
