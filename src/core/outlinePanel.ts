// Decisions about the titled outline panel (Vector's TOC as an overlay or pinned
// column), as pure functions over numbers. The adapter measures; these decide.
import { DEFAULT_TOC_REM, MAX_TOC_PX, MIN_TOC_PX } from './tocWidth';

export const ROOMY_TOC_MIN_WIDTH = 850;
export const OVERLAY_GAP_PX = 16;
export const HOVER_OPEN_MS = 220;
export const HOVER_CLOSE_MS = 380;
/** Least text column worth reading, in rem; a pinned panel may not eat into it. */
export const MIN_TEXT_COLUMN_REM = 30;
/** Narrowest gutter, in px, in which tick titles are worth printing. */
export const MIN_LABEL_ROOM_PX = 90;

export const shouldUseRoomyToc = (viewportW: number): boolean => viewportW >= ROOMY_TOC_MIN_WIDTH;

/** How wide a pinned panel may be: the window minus the text column and the panel's margins. */
export function gutterPx(viewportW: number, remPx: number): number {
    return viewportW - MIN_TEXT_COLUMN_REM * remPx - 8 - 2 * remPx;
}

/** The width the panel has (or would have) from its CSS variable, which holds a rem number. */
export function panelWidthPx(remValue: number, remPx: number): number {
    return (isFinite(remValue) ? remValue : DEFAULT_TOC_REM) * remPx;
}

export const pinFits = (panelPx: number, gutter: number): boolean => panelPx <= gutter;

export interface PinInput {
    /** The remembered preference. */
    pref: boolean;
    fits: boolean;
    resizing: boolean;
    wasPinned: boolean;
}

/** Whether the panel is pinned beside the text now, and whether pinning fits. A pinned panel being dragged wider stays pinned. */
export function decidePin(input: PinInput): { pinned: boolean; fits: boolean } {
    if (input.resizing && input.wasPinned) {
        return { pinned: true, fits: true };
    }

    return { pinned: input.pref && input.fits, fits: input.fits };
}

/** Space left of the text column for tick titles; 0 with no column. */
export function labelRoom(contentLeft: number | null): number {
    return contentLeft === null ? 0 : contentLeft - 8 - 40 - OVERLAY_GAP_PX;
}

export function showLabels(roomy: boolean, pinned: boolean, room: number): boolean {
    return roomy && !pinned && room >= MIN_LABEL_ROOM_PX;
}

/** Clamp a dragged width. A pinned panel can't grow into the text. */
export function clampPanelWidth(px: number, pinned: boolean, gutter: number): number {
    const max = pinned ? Math.max(MIN_TOC_PX, Math.min(MAX_TOC_PX, gutter)) : MAX_TOC_PX;

    return Math.max(MIN_TOC_PX, Math.min(max, px));
}

/** "12.50rem" for a px width. */
export const remString = (px: number, remPx: number): string => (px / remPx).toFixed(2) + 'rem';

/** The width a key on the resize handle asks for, or null for keys it ignores. */
export function resizeKeyTarget(key: string, shift: boolean, currentPx: number, remPx: number): number | null {
    const step = shift ? 48 : 16;

    switch (key) {
        case 'ArrowLeft': return currentPx - step;
        case 'ArrowRight': return currentPx + step;
        case 'Home': return DEFAULT_TOC_REM * remPx;
        case 'End': return MAX_TOC_PX;
        default: return null;
    }
}

/** The open panel floats over the text (on a backdrop) when it would reach the column. */
export function needsOverlay(open: boolean, pinned: boolean, panelRight: number, contentLeft: number | null): boolean {
    return open && !pinned && contentLeft !== null && panelRight + OVERLAY_GAP_PX > contentLeft;
}

/** Top of the hover title for a tick, kept inside the window. */
export function tipTop(rectTop: number, rectHeight: number, innerHeight: number): number {
    return Math.max(56, Math.min(innerHeight - 40, rectTop + Math.min(rectHeight, 24) / 2 - 14));
}

/** The fragment id a TOC link points at ('' when it isn't a fragment link); undecodable fragments stay raw. */
export function fragmentId(href: string): string {
    if (href.charAt(0) !== '#') {
        return '';
    }

    try {
        return decodeURIComponent(href.slice(1));
    } catch {
        return href.slice(1);
    }
}

/** Like fragmentId, but an undecodable fragment is '' (used when marking back matter). */
export function strictFragmentId(href: string): string {
    if (href.charAt(0) !== '#') {
        return '';
    }

    try {
        return decodeURIComponent(href.slice(1));
    } catch {
        return '';
    }
}

/** The last heading (in document order) that has been reached, or null. */
export function lastReachedId(ids: readonly string[], reached: Readonly<Record<string, boolean>>): string | null {
    let id: string | null = null;

    ids.forEach((candidate) => {
        if (reached[candidate]) {
            id = candidate;
        }
    });

    return id;
}
