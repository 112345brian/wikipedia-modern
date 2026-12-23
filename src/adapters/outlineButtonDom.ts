// The Contents button, the section headings behind the outline, and jumping to them.
import type { OutlineHandlers, OutlinePort } from '../app/outlinePort';
import { dom } from './outlineDomState';
import { getHeadingId } from './outlineHeadings';
import { prefersReducedMotion } from './platform';

export function createButtonDom() {
    // Headings behind the sections, in the order `collect` returned them
    let headings: Element[] = [];
    let wraps: Element[] = [];

    const absTop = (el: Element): number => el.getBoundingClientRect().top + window.scrollY;

    let focusedHeading: HTMLElement | null = null;

    function focusDestination(heading: HTMLElement | null | undefined): void {
        if (!heading) {
            return;
        }

        if (!heading.hasAttribute('tabindex')) {
            heading.setAttribute('tabindex', '-1');
        }

        heading.focus({ preventScroll: true });
        focusedHeading = heading;
    }

    function restoreDestination(event: PopStateEvent): void {
        const id: unknown = event.state?.wmOutlineTarget;

        if (typeof id === 'string' || id === null) {
            const target = document.getElementById(id ?? 'firstHeading');

            focusDestination(target?.closest<HTMLElement>('h2, h3') ?? target);
        } else if (focusedHeading && document.activeElement === focusedHeading) {
            focusedHeading.blur();
        }
    }

    return {

        alreadyBuilt: () => !!document.getElementById('wm-outline'),

        // Level-2 headings define the sections; section 0 is everything above the first.
        collect(articleRoot) {
            const base = articleRoot as Element;
            const title = document.querySelector('#firstHeading');
            const ids = [''];

            headings = [title || base];
            wraps = [title || base];

            base.querySelectorAll('h2').forEach((heading) => {
                const id = getHeadingId(heading);

                if (!id) {
                    return;
                }

                ids.push(id);
                headings.push(heading);
                wraps.push(heading.closest('.mw-heading') || heading);
            });

            return ids;
        },

        mount(handlers: OutlineHandlers) {
            dom.nav = document.createElement('nav');
            dom.handle = document.createElement('button');

            dom.nav.id = 'wm-outline';
            dom.nav.setAttribute('aria-label', 'Contents');

            dom.handle.type = 'button';
            dom.handle.className = 'wm-outline-handle';
            dom.handle.setAttribute('aria-label', 'Contents');
            dom.handle.setAttribute('aria-expanded', 'false');
            dom.handle.title = WM_KEYBOARD_SHORTCUTS ? 'Contents (t)' : 'Contents';

            if (document.getElementById('vector-toc')) {
                dom.handle.setAttribute('aria-controls', 'vector-toc');
            }

            dom.nav.appendChild(dom.handle);
            document.body.appendChild(dom.nav);

            dom.handle.addEventListener('click', () => handlers.handleClick());
            window.addEventListener('popstate', restoreDestination);
        },

        measureTops: () => wraps.map((el, i) => (i === 0 ? 0 : absTop(el))),

        viewport: () => ({
            scrollY: window.scrollY,
            height: window.innerHeight,
            scrollHeight: document.documentElement.scrollHeight
        }),

        contentLeft() {
            const content = document.querySelector('.mw-content-container');

            return content ? content.getBoundingClientRect().left : null;
        },

        /* ── navigation ───────────────────────────────────────────────── */

        scrollToY(top) {
            window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        },

        pushSectionHistory(id) {
            const hash = id === null ? '' : '#' + encodeURIComponent(id);

            if (hash === window.location.hash) {
                return;
            }

            try {
                history.pushState({ wmOutlineTarget: id }, '', hash || window.location.pathname + window.location.search);
            } catch {
                /* history unavailable — the jump itself still works */
            }
        },

        focusHeading(section) {
            focusDestination(headings[section] as HTMLElement | undefined);
        }
    } satisfies Partial<OutlinePort>;
}
