// Small shared page helpers and pointer state for the margin adapters.
import { type PageMetrics } from '../app/margin';
import { type Rect } from '../core/margin';
import { getArticleRoot, getRem, getViewportRem } from './platform';

export const CARD_SELECTOR = '.rt-tooltip, .mwe-popups';
export const SVG_NS = 'http://www.w3.org/2000/svg';
export const MARGIN_OBSTACLES = [
    '.infobox', '.infobox_v2', '.infobox_v3', '.sidebar', '.sistersitebox', '.sister-box',
    '.side-box-right',
    'figure[typeof~="mw:File/Thumb"]', 'figure[typeof~="mw:File/Frame"]',
    '.thumb.tright', '.tmulti.tright', '.floatright'
].join(',');


export type JQueryLike = ((el: Element) => { data(key: string): any; trigger(name: string): void });

export function jq(): JQueryLike | undefined {
    return (window as unknown as { jQuery?: JQueryLike }).jQuery;
}

export function isMarginalia(): boolean {
    return document.documentElement.classList.contains('wm-marginalia');
}

export function setStyle(el: HTMLElement, prop: string, value: string): void {
    if (el.style.getPropertyValue(prop) !== value) {
        el.style.setProperty(prop, value);
    }
}

export function toRect(r: DOMRect): Rect {
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
}
// What the pointer or keyboard focus last rested on in the article, and the mode-change hook
export const pointer: { link: Element | null; point: { x: number; y: number } | null } = { link: null, point: null };
export const hooks: { marginaliaChanged: () => void } = { marginaliaChanged: () => {} };

export const sidenotes = new WeakMap<Element, HTMLElement[]>();

export const page: PageMetrics = {
    rem: getRem,
    viewportWidth: () => document.documentElement.clientWidth,
    windowRem: getViewportRem,
    innerHeight: () => window.innerHeight,
    rootRight: () => {
        const root = getArticleRoot();

        return root ? root.getBoundingClientRect().right : null;
    },
    figureRem: () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--wm-margin-fig')) || 0
};

