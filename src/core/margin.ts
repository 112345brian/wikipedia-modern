// Pure geometry and decisions for the right-margin cards and figures. Numbers and rect
// objects only; the page is measured and changed by src/adapters/margin*.ts.

export const MARGIN_CARD_MIN_WIDTH = 1040;
export const RESTORE_DELAY_MS = 40;
/** Narrowest window with room for a figure column beside the full text measure (matches toc.css). */
export const FIGURE_COLUMN_MIN_WIDTH = 1280;

export interface Rect {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
}

/** The margin begins 2.5rem inside the article's right edge (46.5rem article - 42rem text - 2rem gap). */
export function marginLeft(rootRight: number, rem: number): number {
    return rootRight - 2.5 * rem;
}

/** Narrowest the margin column may get at this window width (rem). */
export function figureFloorRem(innerWidth: number): number {
    return innerWidth >= 1500 ? 20 : innerWidth >= 1400 ? 17 : 13;
}

/**
 * The margin column takes the room the window really has: from where the figures start to the
 * right edge (less a gutter), never narrower than the step for this width, never wider than
 * 26rem. Returns rem rounded to a quarter, or null when there is no margin (leave the stylesheet's).
 */
export function marginFigureRem(
    innerWidth: number,
    viewportWidth: number,
    rootRight: number | null,
    rem: number
): number | null {
    if (rootRight === null || innerWidth < FIGURE_COLUMN_MIN_WIDTH) {
        return null;
    }

    const room = (viewportWidth - 1.5 * rem - marginLeft(rootRight, rem)) / rem;

    return Math.round(Math.min(26, Math.max(figureFloorRem(innerWidth), room)) * 4) / 4;
}

/** Card width: a citation lines up with the figures, a page preview takes all the margin. */
export function cardWidth(
    citation: boolean,
    figRem: number,
    rem: number,
    viewportWidth: number,
    left: number
): number {
    return citation ? (figRem || 17) * rem : Math.min(viewportWidth - 24 - left, 40 * rem);
}

/** True when a card of this width can't be shown in the margin at all. */
export function cardDoesNotFit(
    citation: boolean,
    width: number,
    left: number,
    rem: number,
    innerWidth: number,
    viewportWidth: number
): boolean {
    return innerWidth < MARGIN_CARD_MIN_WIDTH || width < (citation ? 0 : 17 * rem) || left + width > viewportWidth - 8;
}

/** Of an anchor's line boxes, the one the pointer is on (a wrapped link has several), else the first. */
export function pickAnchorRect(rects: Rect[], pointerY: number | null): Rect | null {
    const usable = rects.filter((r) => r.width > 0 && r.height > 0);

    if (!usable.length) {
        return null;
    }

    if (pointerY !== null) {
        const hit = usable.find((r) => pointerY >= r.top - 2 && pointerY <= r.bottom + 2);

        if (hit) {
            return hit;
        }
    }

    return usable[0] ?? null;
}

/** The gap just under the anchor's line of text, where the leader runs. */
export function lineGap(center: number, lineHeight: number, rectBottom: number): number {
    return Math.max(center + lineHeight / 2, rectBottom + 2);
}

/** Anchor is out of sight, or too far right to be left of the margin. */
export function anchorOutOfPlace(rect: Rect, left: number, innerHeight: number): boolean {
    return rect.right > left - 2 || rect.bottom < 0 || rect.top > innerHeight;
}

/** A hover card stays level with its link, kept inside the window. */
export function hoverCardTop(gapY: number, height: number, innerHeight: number): number {
    return Math.min(Math.max(gapY - 22, 8), Math.max(8, innerHeight - 8 - height));
}

/** The sticky source card stays level with the citation's marker. */
export function stickyCardTop(markerTop: number, height: number, innerHeight: number): number {
    return Math.min(Math.max(markerTop - 6, 8), Math.max(8, innerHeight - 8 - height));
}

export function stickyCardWidth(figRem: number, rem: number, viewportWidth: number, left: number): number {
    return Math.min((figRem || 17) * rem, viewportWidth - left - 12);
}

export function stickyShouldHide(
    rect: Rect,
    left: number,
    innerHeight: number,
    innerWidth: number,
    attached: boolean
): boolean {
    return !attached || rect.bottom < 0 || rect.top > innerHeight || innerWidth < MARGIN_CARD_MIN_WIDTH || rect.right > left - 2;
}

export interface LeaderInput {
    left: number;
    top: number;
    height: number;
    gapY: number;
    anchorRect: Rect;
    /** Pointer x on the anchor's line, when the leader should start where it rested (not for a raised numeral). */
    pointerX: number | null;
}

export interface Leader {
    d: string;
    dotX: number;
    dotY: number;
}

/**
 * Leader: down from the link into the gap under its line, along the gap to the gutter beside the
 * text, down or up the gutter to the card's height, into the card. Coordinates relative to the card.
 */
export function leaderPath(i: LeaderInput): Leader {
    const attachY = Math.min(Math.max(i.gapY, i.top + 16), i.top + i.height - 16);
    const elbowX = i.left - 5;
    const r = i.anchorRect;
    const sx = i.pointerX === null ? r.left + r.width / 2 : Math.min(Math.max(i.pointerX, r.left + 3), r.right - 3);
    const sy = r.bottom;
    const dotX = sx - i.left - 1;
    const dotY = sy - i.top - 1;
    const d =
        'M' + dotX + ' ' + dotY +
        ' V' + (i.gapY - i.top - 1) +
        ' H' + (elbowX - i.left - 1) +
        ' V' + (attachY - i.top - 1) +
        ' H0';

    return { d, dotX, dotY };
}

export interface Figure {
    /** Resting top (less any shift now applied), so the result doesn't depend on mid-transition position. */
    top: number;
    height: number;
    left: number;
    right: number;
}

/**
 * Marginalia mode: figures the card would cover move down, in order, until none touches it or
 * another. Returns one shift (px, rounded) per input figure, or null for a figure the card's
 * column doesn't reach (left untouched).
 */
export function planRoom(
    figures: Figure[],
    cardTop: number,
    cardHeight: number,
    left: number,
    width: number,
    gap: number
): (number | null)[] {
    const cardEnd = cardTop + cardHeight + gap;
    const result: (number | null)[] = figures.map(() => null);
    const order = figures
        .map((f, i) => ({ f, i }))
        .filter(({ f }) => f.right > left && f.left < left + width)
        .sort((a, b) => a.f.top - b.f.top);
    let floor = -Infinity;

    for (const { f, i } of order) {
        const hits = f.top < cardEnd && f.top + f.height > cardTop - gap;
        let shift = 0;

        if (hits) {
            shift = cardEnd - f.top;
        } else if (f.top < floor) {
            shift = floor - f.top;
        }

        if (shift > 0) {
            floor = f.top + shift + f.height + gap;
        }

        result[i] = Math.round(shift);
    }

    return result;
}

/** Non-marginalia: a figure the card lies over fades back. */
export function figureCovered(r: Rect, cardTop: number, cardHeight: number, left: number, width: number): boolean {
    return r.right > left && r.left < left + width && r.bottom > cardTop && r.top < cardTop + cardHeight;
}

/** Only figures in the margin (not left of the card's column by more than a gutter) are considered. */
export function inMargin(r: Rect, left: number): boolean {
    return r.width > 0 && r.height > 0 && r.left > left - 24;
}

/** A citation card is left to the sticky source card in marginalia mode. */
export function sidelinedBySticky(marginalia: boolean, citation: boolean, innerWidth: number): boolean {
    return marginalia && citation && innerWidth >= MARGIN_CARD_MIN_WIDTH;
}

/** What a card's class/style change should do. */
export type CardAction = 'ignore' | 'place' | 'restore';

export function cardAction(
    marginalia: boolean,
    citation: boolean,
    innerWidth: number,
    dismissed: boolean,
    fading: boolean
): CardAction {
    if (sidelinedBySticky(marginalia, citation, innerWidth)) {
        return 'ignore';
    }

    return !dismissed && !fading ? 'place' : 'restore';
}

/** After the beat, figures go back only when no card is live and no sticky card is up. */
export function shouldRestoreFigures(cardLive: boolean, stickyUp: boolean): boolean {
    return !cardLive && !stickyUp;
}
