// Margin figures: dimming them under a hover card, and sizing the column.
import { type FigurePort, type FigureView } from '../app/margin';
import { inMargin, marginFigureRem, type Rect } from '../core/margin';
import { getArticleRoot, getRem } from './platform';
import { CARD_SELECTOR, MARGIN_OBSTACLES, page, setStyle, toRect } from './marginDom';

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

let figureFrame = 0;

/** Fit after Vector and the outline have both applied their layout for this frame. */
export function fitMarginFigures(): void {
    if (!figureFrame) {
        figureFrame = window.requestAnimationFrame(() => {
            figureFrame = 0;
            measureFigureColumn();
        });
    }
}

function measureFigureColumn(): void {
    const style = document.documentElement.style;
    const rem = marginFigureRem(window.innerWidth, document.documentElement.clientWidth, page.rootRight(), getRem());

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
    const article = getArticleRoot();

    if (article && typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(fitMarginFigures).observe(article);
    }
}
