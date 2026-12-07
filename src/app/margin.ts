// Orchestration of the right-margin cards and figures. No DOM here: the page is reached
// through the ports below, implemented by src/adapters/margin*.ts.
import {
    anchorOutOfPlace, cardAction, cardDoesNotFit, cardWidth, figureCovered, hoverCardTop, leaderPath,
    marginLeft, planRoom, RESTORE_DELAY_MS, shouldRestoreFigures, stickyCardTop, stickyCardWidth,
    stickyShouldHide, type CardAction, type Leader, type Rect
} from '../core/margin';

export interface PageMetrics {
    rem(): number;
    /** documentElement.clientWidth */
    viewportWidth(): number;
    /** window.innerWidth */
    innerWidth(): number;
    innerHeight(): number;
    /** Right edge of the article column, or null when there is none. */
    rootRight(): number | null;
    /** The current --wm-margin-fig in rem, or 0 when unset. */
    figureRem(): number;
}

/** A figure in the margin that cards must not cover. `shift` is the px it is moved down now. */
export interface FigureView {
    rect(): Rect;
    shift(): number;
}

export interface FigurePort {
    /** Margin figures from `left` rightwards (outermost only, not inside a card). */
    figures(left: number): FigureView[];
    setShift(figure: FigureView, px: number): void;
    setCovered(figure: FigureView, covered: boolean): void;
    /** Put every covered/shifted figure back where the article left it. */
    clearAll(): void;
}

export interface Timers {
    set(fn: () => void, ms: number): number;
    clear(id: number): void;
}

export interface AnchorInfo {
    /** null when the anchor has no visible line box. */
    rect: Rect | null;
    /** The gap just under the anchor's line of text. */
    gapY(): number;
    /** Where the pointer rested on the anchor's line, or null (keyboard focus, a raised numeral). */
    pointerX: number | null;
    /** Identity of the anchor, so the same leader isn't redrawn. */
    id: string;
}

export interface CardView {
    readonly citation: boolean;
    /** null when the card has no anchor, or the anchor lies inside a card. */
    anchor(): AnchorInfo | null;
    height(): number;
    /** Mark as placed in the margin and set its width. */
    enter(width: number): void;
    /** Land at viewport (left, top), whatever the card's offset parent is. */
    moveTo(left: number, top: number): void;
    leaderKey(): string;
    setLeader(leader: Leader, key: string): void;
    /** Undo everything `enter`/`moveTo`/`setLeader` did. */
    leave(): void;
}

export interface StickyCardView {
    /** Current rect of the marked citation, or null if it left the document. */
    markerRect(): Rect | null;
    setWidth(px: number): void;
    height(): number;
    show(): void;
    moveTo(left: number, top: number): void;
}

export class MarginCards {
    private restoreTimer = 0;
    private cardLive: () => boolean = () => false;
    private stickyUp = false;

    constructor(
        private readonly page: PageMetrics,
        private readonly figs: FigurePort,
        private readonly timers: Timers,
        private readonly isMarginalia: () => boolean
    ) {}

    /** Figures stay out of the way for as long as any margin card is up. */
    setCardLive(fn: () => boolean): void {
        this.cardLive = fn;
    }

    setStickyUp(up: boolean): void {
        this.stickyUp = up;
    }

    // Marginalia mode: figures the card would cover move down; otherwise they fade back.
    makeRoom(cardTop: number, cardH: number, left: number, width: number): void {
        this.timers.clear(this.restoreTimer);
        const list = this.figs.figures(left);
        const shifts = planRoom(
            list.map((f) => {
                const r = f.rect();

                return { top: r.top - f.shift(), height: r.height, left: r.left, right: r.right };
            }),
            cardTop, cardH, left, width, this.page.rem()
        );

        shifts.forEach((shift, i) => {
            if (shift !== null && list[i]) {
                this.figs.setShift(list[i], shift);
            }
        });
    }

    dimFigures(cardTop: number, cardH: number, left: number, width: number): void {
        this.timers.clear(this.restoreTimer);

        if (this.isMarginalia()) {
            return this.makeRoom(cardTop, cardH, left, width);
        }

        this.figs.figures(left).forEach((f) => {
            this.figs.setCovered(f, figureCovered(f.rect(), cardTop, cardH, left, width));
        });
    }

    restoreFigures(): void {
        this.timers.clear(this.restoreTimer);
        // a beat, so moving straight from one link to the next doesn't blink
        this.restoreTimer = this.timers.set(() => {
            if (shouldRestoreFigures(this.cardLive(), this.stickyUp)) {
                this.figs.clearAll();
            }
        }, RESTORE_DELAY_MS);
    }

    resetCard(card: CardView): void {
        card.leave();
        this.restoreFigures();
    }

    placeCard(card: CardView): void {
        const page = this.page;
        const rootRight = page.rootRight();
        const anchor = card.anchor();
        const rem = page.rem();
        const vw = page.viewportWidth();

        if (!anchor || rootRight === null) {
            return this.resetCard(card);
        }

        const left = marginLeft(rootRight, rem);
        const width = cardWidth(card.citation, page.figureRem(), rem, vw, left);

        if (cardDoesNotFit(card.citation, width, left, rem, page.innerWidth(), vw)) {
            return this.resetCard(card);
        }

        const rect = anchor.rect;

        if (!rect || anchorOutOfPlace(rect, left, page.innerHeight())) {
            return this.resetCard(card);
        }

        card.enter(width);

        const h = card.height();
        const gapY = anchor.gapY();
        // The card stays level with its link; margin figures under it make way instead
        const top = hoverCardTop(gapY, h, page.innerHeight());

        card.moveTo(left, top);
        this.dimFigures(top, h, left, width);

        const leader = leaderPath({ left, top, height: h, gapY, anchorRect: rect, pointerX: anchor.pointerX });
        const key = leader.d + '|' + anchor.id;

        if (card.leaderKey() !== key) {
            card.setLeader(leader, key);
        }
    }

    /** What to do when a card appeared or changed. */
    handle(card: CardView, dismissed: boolean, fading: boolean): CardAction {
        const action = cardAction(this.isMarginalia(), card.citation, this.page.innerWidth(), dismissed, fading);

        if (action === 'place') {
            this.placeCard(card);
        } else if (action === 'restore') {
            this.restoreFigures();
        }

        return action;
    }

    /**
     * Place the sticky source card level with its marker. Returns false when it should be hidden
     * (marker gone, out of sight, window too narrow, or the marker lies in the text column's gutter).
     */
    placeSticky(card: StickyCardView): boolean {
        const page = this.page;
        const rootRight = page.rootRight();
        const rect = card.markerRect();

        if (rootRight === null || !rect) {
            return false;
        }

        const rem = page.rem();
        const left = marginLeft(rootRight, rem);

        if (stickyShouldHide(rect, left, page.innerHeight(), page.innerWidth(), true)) {
            return false;
        }

        const width = stickyCardWidth(page.figureRem(), rem, page.viewportWidth(), left);

        card.show();
        card.setWidth(width);

        const h = card.height();
        const top = stickyCardTop(rect.top, h, page.innerHeight());

        card.moveTo(left, top);
        this.makeRoom(top, h, left, width);

        return true;
    }
}
