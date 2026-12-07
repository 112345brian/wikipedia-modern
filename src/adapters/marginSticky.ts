// Marginalia mode's sticky source card: the last-pointed citation keeps its source in the margin.
import { type StickyCardView } from '../app/margin';
import { MARGIN_CARD_MIN_WIDTH } from '../core/margin';
import { hooks, isMarginalia, setStyle, toRect } from './marginDom';
import { cards } from './marginCards';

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

    hooks.stickyHide = hide;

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
