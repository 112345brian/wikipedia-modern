// Pure geometry and decisions for the right-margin cards and figures. Numbers and rect
// objects only; the page is measured and changed by src/adapters/margin*.ts.

/** Window widths are in rem, as the stylesheet's media queries count them. */
export const MARGIN_CARD_MIN_WIDTH = 65;
export const RESTORE_DELAY_MS = 40;
/** Narrowest window (rem) with room for a figure column beside the full text measure (matches toc.css). */
export const FIGURE_COLUMN_MIN_WIDTH = 80;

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
export function figureFloorRem(windowRem: number): number {
    return windowRem >= 93.75 ? 20 : windowRem >= 87.5 ? 17 : 13;
}

/**
 * The margin column takes the room the window really has: from where the figures start to the
 * right edge (less a gutter), never narrower than the step for this width, never wider than
 * 26rem. Returns rem rounded to a quarter, or null when there is no margin (leave the stylesheet's).
 */
export function marginFigureRem(
    windowRem: number,
    viewportWidth: number,
    rootRight: number | null,
    rem: number
): number | null {
    if (rootRight === null || windowRem < FIGURE_COLUMN_MIN_WIDTH) {
        return null;
    }

    const room = (viewportWidth - 1.5 * rem - marginLeft(rootRight, rem)) / rem;

    return Math.round(Math.min(26, Math.max(figureFloorRem(windowRem), room)) * 4) / 4;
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
    windowRem: number,
    viewportWidth: number
): boolean {
    return windowRem < MARGIN_CARD_MIN_WIDTH || width < (citation ? 0 : 17 * rem) || left + width > viewportWidth - 8;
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

/** A figure the card lies over fades back. */
export function figureCovered(r: Rect, cardTop: number, cardHeight: number, left: number, width: number): boolean {
    return r.right > left && r.left < left + width && r.bottom > cardTop && r.top < cardTop + cardHeight;
}

/** Only figures in the margin (not left of the card's column by more than a gutter) are considered. */
export function inMargin(r: Rect, left: number): boolean {
    return r.width > 0 && r.height > 0 && r.left > left - 24;
}

/** What a card's class/style change should do. */
export type CardAction = 'ignore' | 'place' | 'restore';

/** In marginalia mode the margin belongs to the sidenotes: no hover card is moved into it. */
export function cardAction(marginalia: boolean, windowRem: number, dismissed: boolean, fading: boolean): CardAction {
    if (marginalia && windowRem >= FIGURE_COLUMN_MIN_WIDTH) {
        return 'ignore';
    }

    return !dismissed && !fading ? 'place' : 'restore';
}
