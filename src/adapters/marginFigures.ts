// Margin figures: dimming them under a hover card, and sizing the column.
import { type FigurePort, type FigureView } from '../app/margin';
import { inMargin, marginFigureRem, marginLeft, type Rect } from '../core/margin';
import { splitMargin } from '../core/sidenotes';
import { getRem } from './platform';
import { CARD_SELECTOR, MARGIN_OBSTACLES, isMarginalia, page, setStyle, toRect } from './marginDom';

class ElFigure implements FigureView {
    constructor(readonly el: HTMLElement) {}
    rect(): Rect { return toRect(this.el.getBoundingClientRect()); }
}

export const figurePort: FigurePort = {
    // Margin figures (infobox, sidebar, pictures, sister-project box) not inside a card or each other
    figures(left) {
        const all = Array.from(document.querySelectorAll<HTMLElement>(MARGIN_OBSTACLES));

        return all
            .filter((el) => !el.closest(CARD_SELECTOR) && !all.some((other) => other !== el && other.contains(el)))
            .filter((el) => inMargin(toRect(el.getBoundingClientRect()), left))
            .map((el) => new ElFigure(el));
    },
    setCovered(figure, covered) {
        const el = (figure as ElFigure).el;

        if (el.classList.contains('wm-margin-covered') !== covered) {
            el.classList.toggle('wm-margin-covered', covered);
        }
    },
    clearAll() {
        document.querySelectorAll<HTMLElement>('.wm-margin-covered').forEach((el) => el.classList.remove('wm-margin-covered'));
    }
};

// ----- margin figure column -----

/** Where the right column really begins: the figures' own left edge, which their width doesn't move. */
export function columnStart(rootRight: number): number {
    const figure = Array.from(document.querySelectorAll<HTMLElement>(MARGIN_OBSTACLES))
        .find((el) => el.getClientRects().length > 0 && getComputedStyle(el).float === 'right' && !el.closest('table table'));
    const start = marginLeft(rootRight, getRem());

    return figure ? Math.max(start, figure.getBoundingClientRect().left) : start;
}

/** The margin column takes the room the window really has. Also called by the outline on pin changes. */
export function fitMarginFigures(): void {
    const style = document.documentElement.style;
    const rootRight = page.rootRight();
    const viewport = document.documentElement.clientWidth;
    let rem = marginFigureRem(window.innerWidth, viewport, rootRight, getRem());

    // marginalia mode: the figures keep to their share of the column, the sidenotes beside them
    if (rem !== null && rootRight !== null && isMarginalia()) {
        rem = splitMargin(columnStart(rootRight), viewport, getRem())?.figureRem ?? rem;
    }

    if (rem === null) {
        style.removeProperty('--wm-margin-fig');
        return;
    }

    if (style.getPropertyValue('--wm-margin-fig') !== rem + 'rem') {
        style.setProperty('--wm-margin-fig', rem + 'rem');
    }
}

export function initMarginFigures(): void {
    fitMarginFigures();
    window.addEventListener('load', fitMarginFigures);
}
