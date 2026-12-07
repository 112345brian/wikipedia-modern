// The titled panel: focus, open state, backdrop and its listeners, pin classes and button.
import type { OutlinePort, PanelHandlers } from '../app/outlinePort';
import { dom, panelEl, rootEl } from './outlineDomState';
import { centerActiveTocItem } from './outlineTocExpandDom';

const root = rootEl;

export function createPanelDom() {
    return {

        /* ── panel ────────────────────────────────────────────────────── */

        panelPresent: () => !!panelEl(),
        hasHandle: () => !!dom.handle,

        focusInsideOutline() {
            const panel = panelEl();
            const active = document.activeElement;

            return !!active && ((!!panel && panel.contains(active)) || (!!dom.nav && dom.nav.contains(active)));
        },

        blurActive() {
            const active = document.activeElement as HTMLElement | null;

            if (active && active.blur) {
                active.blur();
            }
        },

        focusOutlinePanel() {
            const target = document.querySelector('#vector-toc .vector-toc-list-item-active > .vector-toc-link') ||
                document.querySelector('#vector-toc .vector-toc-link');

            if (target) {
                (target as HTMLElement).focus({ preventScroll: true });
            }
        },

        centerActiveItem: centerActiveTocItem,

        focusHandle() {
            if (dom.handle) {
                dom.handle.focus();
            }
        },

        setOpenState(open) {
            root().classList.toggle('wm-outline-open', open);

            if (dom.handle) {
                dom.handle.setAttribute('aria-expanded', open ? 'true' : 'false');
            }
        },

        wireBackdrop(handlers: PanelHandlers) {
            if (document.getElementById('wm-toc-backdrop')) {
                return;
            }

            const backdrop = document.createElement('div');

            backdrop.id = 'wm-toc-backdrop';
            backdrop.setAttribute('aria-hidden', 'true');
            backdrop.addEventListener('click', () => handlers.closeBackdrop());
            document.body.appendChild(backdrop);

            document.addEventListener('keydown', (event) => {
                if (event.key === 'Escape' && !event.defaultPrevented && handlers.escape()) {
                    event.preventDefault();
                }
            });

            document.addEventListener('pointerdown', (event) => {
                const panel = panelEl();
                const target = event.target as Node | null;

                if (!(panel && panel.contains(target)) && !(dom.nav && dom.nav.contains(target))) {
                    handlers.pointerOutside();
                }
            });

            const panel = panelEl();

            if (panel) {
                panel.addEventListener('mouseenter', () => handlers.panelEnter());
                panel.addEventListener('mouseleave', () => handlers.panelLeave());
                panel.addEventListener('focusout', () => handlers.panelFocusOut());
                panel.addEventListener('click', (event) => {
                    const target = event.target as Element | null;

                    if (target && target.closest && target.closest('a.vector-toc-link, a.wm-toc-swap')) {
                        handlers.panelLinkClick();
                    }
                });
            }
        },

        panelRect() {
            const panel = panelEl();

            if (!panel) {
                return null;
            }

            const rect = panel.getBoundingClientRect();

            return { right: rect.right, width: rect.width };
        },

        setPinClasses(pinned, fits) {
            root().classList.toggle('wm-outline-pinned', pinned);
            root().classList.toggle('wm-pin-fits', fits);
        },

        clearPinClasses() {
            root().classList.remove('wm-toc-overlay', 'wm-outline-pinned', 'wm-pin-fits');
        },

        setOverlay(on) {
            root().classList.toggle('wm-toc-overlay', on);
        },

        setResizerValue(px) {
            const resizer = document.getElementById('wm-toc-resizer');

            if (resizer) {
                resizer.setAttribute('aria-valuenow', String(px));
            }
        },

        setResizingClass(on) {
            root().classList.toggle('wm-toc-resizing', on);
        },

        updatePinButton(pinned) {
            const button = document.getElementById('wm-toc-pin');

            if (!button) {
                return;
            }

            button.setAttribute('aria-pressed', pinned ? 'true' : 'false');
            button.textContent = pinned ? '‹' : '›';
            button.title = pinned ? 'Unpin the contents (collapse to the rail)' : 'Pin the contents beside the text';
            button.setAttribute('aria-label', button.title);
        },
    } satisfies Partial<OutlinePort>;
}
