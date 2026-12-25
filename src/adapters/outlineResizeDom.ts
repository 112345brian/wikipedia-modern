// The panel's resize handle, a triangle drawn by CSS (drag and keys), and its pin button.
import type { OutlinePort, PanelHandlers, ResizerHandlers } from '../app/outlinePort';
import { resizeKeyTarget } from '../core/outlinePanel';
import { DEFAULT_TOC_REM, MAX_TOC_REM, MIN_TOC_REM } from '../core/tocWidth';
import { panelEl } from './outlineDomState';
import { getRem } from './platform';

export function createResizeDom(updatePinButton: (pinned: boolean) => void) {
    return {
        removeResizer() {
            const stale = document.getElementById('wm-toc-resizer');

            if (stale) {
                stale.remove();
            }
        },

        createResizer(handlers: ResizerHandlers) {
            const panel = panelEl();

            if (!panel || document.getElementById('wm-toc-resizer')) {
                return;
            }

            const grip = document.createElement('div');

            grip.id = 'wm-toc-resizer';
            grip.setAttribute('role', 'separator');
            grip.setAttribute('aria-orientation', 'vertical');
            grip.setAttribute('aria-label', 'Resize contents');
            grip.setAttribute('aria-valuemin', String(Math.round(MIN_TOC_REM * getRem())));
            grip.setAttribute('aria-valuemax', String(Math.round(MAX_TOC_REM * getRem())));
            grip.setAttribute('aria-valuenow', String(Math.round(DEFAULT_TOC_REM * getRem())));
            grip.setAttribute('tabindex', '0');
            panel.appendChild(grip);

            const currentPx = (): number => panel.getBoundingClientRect().width || DEFAULT_TOC_REM * getRem();

            // -1 while the handle is on the panel's left edge: moving it left widens the panel
            const direction = (): 1 | -1 => (document.documentElement.classList.contains('wm-toc-hugging') ? -1 : 1);
            const mirrored: Record<string, string> = { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };

            grip.addEventListener('keydown', (e) => {
                const key = direction() < 0 ? (mirrored[e.key] ?? e.key) : e.key;
                const target = resizeKeyTarget(key, e.shiftKey, currentPx(), getRem());

                if (target === null) {
                    return;
                }

                handlers.setWidthPx(target, true);
                e.preventDefault();
                e.stopPropagation();
            });

            grip.addEventListener('dblclick', () => {
                handlers.setWidthPx(DEFAULT_TOC_REM * getRem(), true);
            });

            grip.addEventListener('pointerdown', (e) => {
                if (e.button !== 0 || !e.isPrimary) {
                    return;
                }

                e.preventDefault();

                const pointerId = e.pointerId;
                const startX = e.clientX;
                const startPx = currentPx();
                const sign = direction();

                try {
                    grip.setPointerCapture(pointerId);
                } catch {
                    /* capture unsupported — events still arrive while over the handle */
                }

                handlers.dragStart();

                const onMove = (ev: PointerEvent): void => {
                    if (ev.pointerId !== pointerId) {
                        return;
                    }

                    handlers.setWidthPx(startPx + sign * (ev.clientX - startX), false);
                };

                const onEnd = (ev: PointerEvent): void => {
                    if (ev.pointerId !== pointerId) {
                        return;
                    }

                    // Detach first so a storage failure can never leave the drag stuck.
                    grip.removeEventListener('pointermove', onMove);
                    grip.removeEventListener('pointerup', onEnd);
                    grip.removeEventListener('pointercancel', onEnd);

                    try {
                        grip.releasePointerCapture(pointerId);
                    } catch {
                        /* already released */
                    }

                    handlers.dragEnd();
                };

                grip.addEventListener('pointermove', onMove);
                grip.addEventListener('pointerup', onEnd);
                grip.addEventListener('pointercancel', onEnd);
            });
        },

        createPinButton(handlers: PanelHandlers) {
            const header = document.querySelector('#vector-toc .vector-pinnable-header');

            if (!header || document.getElementById('wm-toc-pin')) {
                return;
            }

            const actions = document.createElement('div');
            const button = document.createElement('button');

            actions.className = 'wm-toc-actions';
            button.id = 'wm-toc-pin';
            button.type = 'button';
            button.addEventListener('click', () => handlers.pinClicked());
            actions.appendChild(button);
            header.appendChild(actions);
            updatePinButton(false);

            const close = document.createElement('button');

            close.type = 'button';
            close.id = 'wm-toc-close';
            close.textContent = '×';
            close.title = 'Close contents';
            close.setAttribute('aria-label', 'Close contents');
            close.addEventListener('click', () => handlers.closeBackdrop());
            actions.appendChild(close);
        },
    } satisfies Partial<OutlinePort>;
}
