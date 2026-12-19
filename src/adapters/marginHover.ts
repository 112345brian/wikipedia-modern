// Hover cards (citation card and page preview) re-placed beside the paragraph, tied to their link by a leader.
import { type AnchorInfo, type CardView } from '../app/margin';
import { lineGap, pickAnchorRect, type Leader, type Rect } from '../core/margin';
import { CARD_SELECTOR, SVG_NS, isMarginalia, jq, pointer, setStyle, sidenotes, toRect } from './marginDom';
import { cards } from './marginCards';
import { fitMarginFigures } from './marginFigures';

function isCitationCard(card: Element): boolean {
    return card.classList.contains('rt-tooltip');
}

function isReferencePreview(card: Element): boolean {
    return isCitationCard(card) || card.classList.contains('mwe-popups-type-reference');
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

    return pointer.link && document.contains(pointer.link) ? pointer.link : null;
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

    const pointed = !!pointer.point && anchor === pointer.link;
    const rect = pickAnchorRect(Array.from(anchor.getClientRects(), toRect), pointed ? pointer.point!.y : null);

    return {
        rect,
        gapY: () => lineGapY(anchor, rect as Rect),
        pointerX: anchor.tagName === 'SUP' || !pointed ? null : pointer.point!.x,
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
        const marker = isMarginalia() && isReferencePreview(card) && cardAnchor(card)?.closest('sup.reference');
        const notes = marker ? sidenotes.get(marker) : undefined;
        const alreadyVisible = !!notes?.length && notes.every((note) => {
            const rect = note.getBoundingClientRect();

            return !note.hidden && rect.height > 0 && rect.top >= 56 && rect.bottom <= window.innerHeight &&
                rect.right <= document.documentElement.clientWidth;
        });

        card.classList.toggle('wm-card-redundant', alreadyVisible);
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
        card.classList.remove('wm-card-dismissed', 'wm-card-redundant');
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
            pointer.link = a;
            pointer.point = { x: e.clientX, y: e.clientY };
        }
    }, true);
    document.addEventListener('focusin', (e) => {
        const target = e.target as Element;
        const a = target.closest && target.closest('a[href]');
        const sup = target.closest && target.closest('sup.reference');

        if (a && !a.closest(CARD_SELECTOR) && root.contains(a)) {
            pointer.link = a;
            pointer.point = null;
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
            const dismissible = card.classList.contains('wm-card-margin') ||
                (isMarginalia() && isReferencePreview(card) && card.getClientRects().length > 0);

            if (dismissible && !isFading(card) && !card.classList.contains('wm-card-dismissed')) {
                card.classList.add('wm-card-dismissed');
                leave(card);
            }
        });
    }, true);
    window.addEventListener('scroll', () => {
        if (isMarginalia()) {
            watched.forEach(handle);
        }
    }, { passive: true });
    window.addEventListener('resize', () => {
        fitMarginFigures();
        watched.forEach(handle);
    });
}
