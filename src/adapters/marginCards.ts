// The one controller shared by the hover cards and the sticky card.
import { MarginCards, type Timers } from '../app/margin';
import { figurePort } from './marginFigures';
import { isMarginalia, page } from './marginDom';

export const timers: Timers = {
    set: (fn, ms) => window.setTimeout(fn, ms),
    clear: (id) => window.clearTimeout(id)
};

export const cards = new MarginCards(page, figurePort, timers, isMarginalia);
