// The page side of marginalia mode, the hover cards in the right margin, the sticky source
// card and the margin figure column. Decisions live in src/core/margin.ts; orchestration in
// src/app/margin.ts; this file measures and changes the page.
import { MarginCards, type AnchorInfo, type CardView, type FigurePort, type FigureView, type PageMetrics, type StickyCardView, type Timers } from '../app/margin';
import { inMargin, lineGap, marginFigureRem, MARGIN_CARD_MIN_WIDTH, pickAnchorRect, type Leader, type Rect } from '../core/margin';
import { getArticleRoot, getRem, storageGet, storageSet } from './platform';

const STORAGE_MARGINALIA = 'wm-marginalia';
const CARD_SELECTOR = '.rt-tooltip, .mwe-popups';
const SVG_NS = 'http://www.w3.org/2000/svg';
const MARGIN_OBSTACLES = [
    '.infobox', '.infobox_v2', '.infobox_v3', '.sidebar', '.sistersitebox', '.sister-box',
    '.side-box-right',
    'figure[typeof~="mw:File/Thumb"]', 'figure[typeof~="mw:File/Frame"]',
    '.thumb.tright', '.tmulti.tright', '.floatright'
].join(',');

type JQueryLike = ((el: Element) => { data(key: string): any; trigger(name: string): void });

function jq(): JQueryLike | undefined {
    return (window as unknown as { jQuery?: JQueryLike }).jQuery;
}

function isMarginalia(): boolean {
    return document.documentElement.classList.contains('wm-marginalia');
}

function setStyle(el: HTMLElement, prop: string, value: string): void {
    if (el.style.getPropertyValue(prop) !== value) {
        el.style.setProperty(prop, value);
    }
}

function toRect(r: DOMRect): Rect {
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
}

// ----- shared page state -----

let lastLink: Element | null = null;
let lastPoint: { x: number; y: number } | null = null;
let stickyHide: () => void = () => {};

const page: PageMetrics = {
    rem: getRem,
    viewportWidth: () => document.documentElement.clientWidth,
    innerWidth: () => window.innerWidth,
    innerHeight: () => window.innerHeight,
    rootRight: () => {
        const root = getArticleRoot();

        return root ? root.getBoundingClientRect().right : null;
    },
    figureRem: () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--wm-margin-fig')) || 0
};

// A figure's applied shift, kept apart from the page so it survives re-measuring
const shifts = new WeakMap<Element, number>();

class ElFigure implements FigureView {
    constructor(readonly el: HTMLElement) {}
    rect(): Rect { return toRect(this.el.getBoundingClientRect()); }
    shift(): number { return shifts.get(this.el) || 0; }
}

function unshift(el: HTMLElement): void {
    shifts.set(el, 0);
    el.style.setProperty('--wm-shift', '0px');
    el.classList.remove('wm-margin-shifted');
}

const figurePort: FigurePort = {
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

const timers: Timers = {
    set: (fn, ms) => window.setTimeout(fn, ms),
    clear: (id) => window.clearTimeout(id)
};

const cards = new MarginCards(page, figurePort, timers, isMarginalia);

// ----- anchors -----

function isCitationCard(card: Element): boolean {
    return card.classList.contains('rt-tooltip');
}

// The element a card belongs to: the citation or the link the pointer/focus last rested on
function cardAnchor(card: HTMLElement): Element | null {
    if (isCitationCard(card)) {
        const data = jq()?.(card).data('tooltip');
        let el: Element | null | undefined = data && data.te && data.te.$element && data.te.$element[0];

        if (!el && card.id) {
            el = document.getElementById(card.id.replace(/^rt-/, ''));
        }

        return el || null;
    }

    return lastLink && document.contains(lastLink) ? lastLink : null;
}

// The gap just under the anchor's line of text, where the leader runs
function lineGapY(anchor: Element, rect: Rect): number {
    const style = getComputedStyle(anchor.parentElement as Element);
    const fontSize = parseFloat(style.fontSize) || 16;
    const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.5;
    let center = rect.top + rect.height / 2;
    let prev = anchor.previousSibling;

    if (anchor.tagName === 'SUP') {
        // a raised numeral: take the line from the text beside it
        center += fontSize * 0.25;

        while (prev && prev.nodeType === 3 && !prev.nodeValue) {
            prev = prev.previousSibling;
        }

        if (prev && prev.nodeType === 3) {
            const text = prev.nodeValue || '';
            const range = document.createRange();

            range.setStart(prev, Math.max(0, text.length - 1));
            range.setEnd(prev, text.length);
            const rects = range.getClientRects();

            const last = rects[rects.length - 1];

            if (last) {
                center = last.top + last.height / 2;
            }
        }
    }

    return lineGap(center, lineHeight, rect.bottom);
}

function measureAnchor(card: HTMLElement): AnchorInfo | null {
    const anchor = cardAnchor(card);

    if (!anchor || anchor.closest(CARD_SELECTOR)) {
        return null;
    }

    const pointed = !!lastPoint && anchor === lastLink;
    const rect = pickAnchorRect(Array.from(anchor.getClientRects(), toRect), pointed ? lastPoint!.y : null);

    return {
        rect,
        gapY: () => lineGapY(anchor, rect as Rect),
        pointerX: anchor.tagName === 'SUP' || !pointed ? null : lastPoint!.x,
        id: (anchor as HTMLElement).id || anchor.getAttribute('href') || ''
    };
}

// ----- hover cards -----

class ElCard implements CardView {
    readonly citation: boolean;
    private key = '';

    constructor(readonly el: HTMLElement) {
        this.citation = isCitationCard(el);
    }

    anchor(): AnchorInfo | null { return measureAnchor(this.el); }
    height(): number { return this.el.offsetHeight; }

    enter(width: number): void {
        if (!this.el.classList.contains('wm-card-margin')) {
            this.el.classList.add('wm-card-margin');
        }

        setStyle(this.el, 'width', width + 'px');
    }

    moveTo(left: number, top: number): void {
        const el = this.el;

        setStyle(el, 'left', left + window.pageXOffset + 'px');
        setStyle(el, 'top', top + window.pageYOffset + 'px');
        setStyle(el, 'right', 'auto');
        setStyle(el, 'bottom', 'auto');

        // Land exactly where intended whatever the card's offset parent is
        const box = el.getBoundingClientRect();

        if (Math.abs(box.left - left) > 0.5 || Math.abs(box.top - top) > 0.5) {
            setStyle(el, 'left', parseFloat(el.style.left) + (left - box.left) + 'px');
            setStyle(el, 'top', parseFloat(el.style.top) + (top - box.top) + 'px');
        }
    }

    leaderKey(): string {
        return this.el.querySelector(':scope > .wm-rt-leader') ? this.key : '';
    }

    setLeader(leader: Leader, key: string): void {
        const old = this.el.querySelector(':scope > .wm-rt-leader');
        const svg = document.createElementNS(SVG_NS, 'svg');

        if (old) {
            old.remove();
        }

        svg.setAttribute('class', 'wm-rt-leader');
        svg.setAttribute('aria-hidden', 'true');
        svg.innerHTML =
            '<path class="wm-rt-hit" d="' + leader.d + '"/>' +
            '<path class="wm-rt-line" pathLength="1" d="' + leader.d + '"/>' +
            '<circle class="wm-rt-dot" r="2" cx="' + leader.dotX + '" cy="' + leader.dotY + '"/>';
        this.el.appendChild(svg);
        this.key = key;
    }

    leave(): void {
        const el = this.el;
        const leader = el.querySelector(':scope > .wm-rt-leader');

        if (el.classList.contains('wm-card-margin')) {
            el.classList.remove('wm-card-margin');
        }

        if (el.style.width) {
            el.style.removeProperty('width');
        }

        if (leader) {
            leader.remove();
        }

        this.key = '';
    }
}

const views = new WeakMap<HTMLElement, ElCard>();

function viewOf(el: HTMLElement): ElCard {
    let v = views.get(el);

    if (!v) {
        v = new ElCard(el);
        views.set(el, v);
    }

    return v;
}

function isFading(card: Element): boolean {
    return /(rt-|mwe-popups-)fade-out/.test(card.className);
}

export function initMarginHoverCards(root: Element): void {
    const watched: HTMLElement[] = [];
    const observers = new WeakMap<HTMLElement, { obs: MutationObserver; size: ResizeObserver | null }>();

    function handle(card: HTMLElement): void {
        cards.handle(viewOf(card), card.classList.contains('wm-card-dismissed'), isFading(card));
    }

    cards.setCardLive(() => watched.some((card) =>
        card.classList.contains('wm-card-margin') && !isFading(card) && !card.classList.contains('wm-card-dismissed')));

    function track(card: HTMLElement): void {
        if (observers.has(card)) {
            return;
        }

        // Re-place whenever the gadget moves or re-classes it; drop our own records
        const obs = new MutationObserver(() => {
            handle(card);
            obs.takeRecords();
        });
        let size: ResizeObserver | null = null;

        obs.observe(card, { attributes: true, attributeFilter: ['class', 'style'] });

        // A picture arriving late changes the card's height: place it again
        if (typeof ResizeObserver !== 'undefined') {
            size = new ResizeObserver(() => {
                handle(card);
                obs.takeRecords();
            });
            size.observe(card);
        }

        observers.set(card, { obs, size });
        watched.push(card);
        handle(card);
        obs.takeRecords();
    }

    function untrack(card: HTMLElement): void {
        const o = observers.get(card);

        if (o) {
            o.obs.disconnect();
            o.size?.disconnect();
            observers.delete(card);
            watched.splice(watched.indexOf(card), 1);
        }

        cards.resetCard(viewOf(card));
        card.classList.remove('wm-card-dismissed');
    }

    function scan(records: MutationRecord[]): void {
        records.forEach((rec) => {
            rec.addedNodes.forEach((node) => {
                if (node.nodeType === 1 && (node as Element).matches(CARD_SELECTOR)) {
                    (node as HTMLElement).classList.remove('wm-card-dismissed');
                    track(node as HTMLElement);
                }
            });
            rec.removedNodes.forEach((node) => {
                if (node.nodeType === 1 && (node as Element).matches(CARD_SELECTOR)) {
                    untrack(node as HTMLElement);
                }
            });
        });
    }

    function leave(card: HTMLElement): void {
        const anchor = cardAnchor(card);

        if (!anchor) {
            return;
        }

        if (isCitationCard(card)) {
            jq()?.(anchor).trigger('mouseleave');
        } else {
            anchor.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
            anchor.dispatchEvent(new FocusEvent('blur'));
        }
    }

    if (typeof MutationObserver === 'undefined') {
        return;
    }

    // Page previews are added to <body>; citation cards to the gadget's overlay
    // (created the first time it's needed, so look for it too)
    const watchedOverlays = new WeakSet<Element>();

    new MutationObserver((records) => {
        const overlay = document.querySelector('.rt-overlay');

        scan(records);

        if (overlay && !watchedOverlays.has(overlay)) {
            watchedOverlays.add(overlay);
            new MutationObserver(scan).observe(overlay, { childList: true });
            overlay.querySelectorAll<HTMLElement>('.rt-tooltip').forEach(track);
        }
    }).observe(document.body, { childList: true });

    // What the pointer or keyboard focus last rested on in the article: a page preview
    // belongs to it, and the leader starts at it
    document.addEventListener('mouseover', (e) => {
        const a = (e.target as Element).closest && (e.target as Element).closest('a[href]');

        watched.forEach((card) => card.classList.remove('wm-card-dismissed'));

        if (a && !a.closest(CARD_SELECTOR) && root.contains(a)) {
            lastLink = a;
            lastPoint = { x: e.clientX, y: e.clientY };
        }
    }, true);
    document.addEventListener('focusin', (e) => {
        const target = e.target as Element;
        const a = target.closest && target.closest('a[href]');
        const sup = target.closest && target.closest('sup.reference');

        if (a && !a.closest(CARD_SELECTOR) && root.contains(a)) {
            lastLink = a;
            lastPoint = null;
        }

        // The citation gadget doesn't open on keyboard focus by itself
        if (sup && target.matches(':focus-visible')) {
            jq()?.(sup).trigger('mouseenter');
        }
    });
    document.addEventListener('focusout', (e) => {
        const target = e.target as Element;
        const sup = target.closest && target.closest('sup.reference');
        const next = (e as FocusEvent).relatedTarget as Element | null;

        if (sup && !(next && next.closest && next.closest('.rt-tooltip'))) {
            jq()?.(sup).trigger('mouseleave');
        }
    });

    // Escape dismisses the open card
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') {
            return;
        }

        watched.slice().forEach((card) => {
            if (!isFading(card) && !card.classList.contains('wm-card-dismissed') &&
                    card.classList.contains('wm-card-margin')) {
                card.classList.add('wm-card-dismissed');
                leave(card);
            }
        });
    }, true);
    window.addEventListener('resize', () => {
        fitMarginFigures();
        watched.forEach(handle);
    });
}

// ----- margin figure column -----

/** The margin column takes the room the window really has. Also called by the outline on pin changes. */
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

// ----- sticky source card (marginalia mode) -----

// The citation you last pointed at (or tabbed to) keeps its source in the right margin,
// level with it, until you point at another, press Escape, or scroll it out of sight.
export function initMarginaliaCards(root: Element): void {
    let card: HTMLElement | null = null;
    let current: HTMLElement | null = null;
    let frame = 0;

    function refText(sup: Element): { label: string; node: Element } | null {
        const a = sup.querySelector('a[href^="#"]');
        const li = a && document.getElementById(decodeURIComponent((a.getAttribute('href') as string).slice(1)));
        const text = li && li.querySelector(':scope > .reference-text, .reference-text');

        return text ? { label: (a!.textContent || '').trim(), node: text } : null;
    }

    function hide(): void {
        if (current) {
            current.classList.remove('wm-mg-active');
        }

        current = null;
        cards.setStickyUp(false);

        if (card) {
            card.hidden = true;
        }

        cards.restoreFigures();
    }

    const view: StickyCardView = {
        markerRect: () => (current && document.contains(current) ? toRect(current.getBoundingClientRect()) : null),
        setWidth: (w) => setStyle(card as HTMLElement, 'width', w + 'px'),
        height: () => (card as HTMLElement).offsetHeight,
        show: () => { (card as HTMLElement).hidden = false; },
        moveTo: (left, top) => {
            setStyle(card as HTMLElement, 'left', left + 'px');
            setStyle(card as HTMLElement, 'top', top + 'px');
        }
    };

    function place(): void {
        frame = 0;

        if (current && !cards.placeSticky(view)) {
            hide();
        }
    }

    function schedule(): void {
        if (current && !frame) {
            frame = window.requestAnimationFrame(place);
        }
    }

    function show(sup: HTMLElement): void {
        if (!isMarginalia() || window.innerWidth < MARGIN_CARD_MIN_WIDTH || sup === current) {
            return;
        }

        const ref = refText(sup);

        if (!ref) {
            return;
        }

        if (!card) {
            card = document.createElement('aside');
            card.className = 'wm-mg-card';
            card.setAttribute('aria-label', 'Source');
            card.hidden = true;
            document.body.appendChild(card);
        }

        if (current) {
            current.classList.remove('wm-mg-active');
        }

        current = sup;
        sup.classList.add('wm-mg-active');
        cards.setStickyUp(true);
        card.textContent = '';

        const n = document.createElement('span');
        const body = ref.node.cloneNode(true) as Element;

        n.className = 'wm-mg-n';
        n.textContent = 'Source ' + ref.label;
        body.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
        card.appendChild(n);
        card.appendChild(body);
        card.scrollTop = 0;
        place();
    }

    stickyHide = hide;

    const pointAt = (e: Event): void => {
        const t = e.target as Element;
        const sup = t.closest && t.closest('sup.reference');

        if (sup && root.contains(sup)) {
            show(sup as HTMLElement);
        }
    };

    document.addEventListener('mouseover', pointAt);
    document.addEventListener('focusin', pointAt);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && current) {
            hide();
        }
    });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
}

// ----- marginalia mode toggle -----

function setMarginalia(on: boolean): void {
    const button = document.getElementById('wm-marginalia-toggle');

    document.documentElement.classList.toggle('wm-marginalia', on);
    storageSet(STORAGE_MARGINALIA, on ? '1' : '0');

    if (button) {
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    if (!on) {
        stickyHide();
        // put every figure back where the article left it
        document.querySelectorAll<HTMLElement>('.wm-margin-shifted').forEach(unshift);
    }
}

export function initMarginaliaToggle(): void {
    const watch = document.querySelector('#p-views .mw-watchlink, #ca-watch, #ca-unwatch');
    const list = watch ? watch.parentElement : document.querySelector('#p-views .vector-menu-content-list');

    if (!list || document.getElementById('wm-marginalia-toggle')) {
        return;
    }

    const item = document.createElement('li');
    const button = document.createElement('button');

    item.className = 'wm-marginalia-item mw-list-item';
    button.id = 'wm-marginalia-toggle';
    button.type = 'button';
    button.textContent = 'Marginalia';
    button.title = 'Show each citation you point at in the right margin, moving pictures out of its way';
    item.appendChild(button);
    list.insertBefore(item, watch ? watch.nextSibling : null);
    button.addEventListener('click', () => setMarginalia(!isMarginalia()));
    setMarginalia(storageGet(STORAGE_MARGINALIA) === '1');
}
