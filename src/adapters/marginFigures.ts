// Margin figures: moving them aside or dimming them for a card, and sizing the column.
import { type FigurePort, type FigureView } from '../app/margin';
import { inMargin, marginFigureRem, type Rect } from '../core/margin';
import { getRem } from './platform';
import { CARD_SELECTOR, MARGIN_OBSTACLES, page, setStyle, toRect } from './marginDom';

// A figure's applied shift, kept apart from the page so it survives re-measuring
const shifts = new WeakMap<Element, number>();

class ElFigure implements FigureView {
    constructor(readonly el: HTMLElement) {}
    rect(): Rect { return toRect(this.el.getBoundingClientRect()); }
    shift(): number { return shifts.get(this.el) || 0; }
}

export function unshift(el: HTMLElement): void {
    shifts.set(el, 0);
    el.style.setProperty('--wm-shift', '0px');
    el.classList.remove('wm-margin-shifted');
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
    setShift(figure, px) {
        const el = (figure as ElFigure).el;

        shifts.set(el, px);
        setStyle(el, '--wm-shift', px + 'px');

        if (px) {
            el.classList.add('wm-margin-shifted');
        }
    },
    setCovered(figure, covered) {
        const el = (figure as ElFigure).el;

        if (el.classList.contains('wm-margin-covered') !== covered) {
            el.classList.toggle('wm-margin-covered', covered);
        }
    },
    clearAll() {
        document.querySelectorAll<HTMLElement>('.wm-margin-covered').forEach((el) => el.classList.remove('wm-margin-covered'));
        document.querySelectorAll<HTMLElement>('.wm-margin-shifted').forEach(unshift);
    }
};

// ----- margin figure column -----

/** The margin column takes the room the window really has. Also called by the outline on pin and width changes. */
export function fitMarginFigures(): void {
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
}
