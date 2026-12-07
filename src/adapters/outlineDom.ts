// The outline's page access: builds the rail, reads positions, writes classes and styles.
// Implements the OutlinePort the controller in app/outline.ts talks to.
import type {
    NodeRef, OutlineHandlers, OutlinePort, PanelHandlers, ResizerHandlers, SectionSeed
} from '../app/outlinePort';
import type { RailLayout } from '../core/outline';
import { resizeKeyTarget } from '../core/outlinePanel';
import { DEFAULT_TOC_REM, MAX_TOC_PX, MIN_TOC_PX } from '../core/tocWidth';
import { getHeadingId, getHeadingLabel } from './outlineHeadings';
import { centerActiveTocItem, improveTocTracking, markTocMeta, tocLevel1Ids } from './outlineToc';
import { getRem, getViewportWidth, prefersReducedMotion, storageGet, storageSet } from './platform';

const root = (): HTMLElement => document.documentElement;
const panelEl = (): HTMLElement | null => document.querySelector('.vector-column-start');
const round1 = (n: number): string => Math.round(n * 10) / 10 + 'px';

interface RailEls {
    tick: HTMLElement;
    label: HTMLElement;
}

export function createOutlinePort(): OutlinePort {
    // Headings behind the sections, in the order `collect` returned them
    let sectionEls: Element[] = [];
    let wrapEls: Element[] = [];
    let subEls: Element[][] = [];
    let subWrapEls: Element[][] = [];

    // Rail elements, by section and subsection
    let secRail: Array<RailEls | undefined> = [];
    let subRail: Array<Array<RailEls | undefined>> = [];
    let groupEl: HTMLElement | null = null;
    let nav: HTMLElement | null = null;
    let handle: HTMLButtonElement | null = null;
    let ticks: HTMLElement | null = null;
    let tip: HTMLElement | null = null;
    const refOf = new Map<Element, NodeRef>();
    const lastPct = new Map<Element, string>();

    const railOf = (ref: NodeRef): RailEls | undefined => {
        if (ref.sub === null) {
            return secRail[ref.section];
        }

        const subs = subRail[ref.section];

        return subs ? subs[ref.sub] : undefined;
    };

    const headingOf = (ref: NodeRef): Element | undefined => {
        if (ref.sub === null) {
            return sectionEls[ref.section];
        }

        const subs = subEls[ref.section];

        return subs ? subs[ref.sub] : undefined;
    };

    const absTop = (el: Element): number => el.getBoundingClientRect().top + window.scrollY;

    function tickRef(event: Event): NodeRef | null {
        const target = event.target as Element | null;
        const el = target && target.closest ? target.closest('.wm-tick, .wm-tick-label') : null;

        return (el && refOf.get(el)) || null;
    }

    const port: OutlinePort = {
        /* ── page model ───────────────────────────────────────────────── */

        alreadyBuilt: () => !!document.getElementById('wm-outline'),

        // Level-2 headings define the sections; section 0 is everything above the first.
        collect(articleRoot) {
            const base = articleRoot as Element;
            const title = document.querySelector('#firstHeading');
            const seeds: SectionSeed[] = [{ id: '', label: 'Top', subs: [] }];

            sectionEls = [title || base];
            wrapEls = [title || base];
            subEls = [[]];
            subWrapEls = [[]];

            let last = 0;

            base.querySelectorAll('h2, h3').forEach((heading) => {
                const id = getHeadingId(heading);
                const label = getHeadingLabel(heading);

                if (!id || !label) {
                    return;
                }

                const wrap = heading.closest('.mw-heading') || heading;

                if (heading.tagName === 'H2') {
                    seeds.push({ id, label, subs: [] });
                    sectionEls.push(heading);
                    wrapEls.push(wrap);
                    subEls.push([]);
                    subWrapEls.push([]);
                    last = seeds.length - 1;
                } else if (last) {
                    // A subsection: shown on the rail only while its section is the one being read
                    (seeds[last] as SectionSeed).subs.push({ id, label });
                    (subEls[last] as Element[]).push(heading);
                    (subWrapEls[last] as Element[]).push(wrap);
                }
            });

            return seeds;
        },

        mount(seeds, metaFrom, handlers: OutlineHandlers) {
            nav = document.createElement('nav');
            handle = document.createElement('button');
            ticks = document.createElement('div');
            tip = document.createElement('div');
            secRail = [];
            subRail = [];

            nav.id = 'wm-outline';
            nav.setAttribute('aria-label', 'Contents');

            handle.type = 'button';
            handle.className = 'wm-outline-handle';
            handle.setAttribute('aria-expanded', 'false');
            handle.setAttribute('aria-haspopup', 'true');

            if (document.getElementById('vector-toc')) {
                handle.setAttribute('aria-controls', 'vector-toc');
            }

            ticks.className = 'wm-ticks';
            ticks.setAttribute('aria-hidden', 'true');

            tip.id = 'wm-outline-tip';
            tip.setAttribute('aria-hidden', 'true');

            seeds.forEach((seed, index) => {
                const isMeta = metaFrom > 0 && index >= metaFrom;
                const tick = document.createElement('div');
                const label = document.createElement('div');

                tick.className = 'wm-tick';
                tick.dataset.index = String(index);
                tick.classList.toggle('is-meta', isMeta);
                tick.classList.toggle('is-meta-start', index === metaFrom);
                (ticks as HTMLElement).appendChild(tick);

                label.className = 'wm-tick-label';
                label.dataset.index = String(index);
                label.textContent = seed.label;
                label.classList.toggle('is-meta', isMeta);
                (ticks as HTMLElement).appendChild(label);

                secRail[index] = { tick, label };
                refOf.set(tick, { section: index, sub: null });
                refOf.set(label, { section: index, sub: null });
                subRail[index] = [];

                if (!isMeta) {
                    seed.subs.forEach((sub, k) => {
                        const subTick = document.createElement('div');
                        const subLabel = document.createElement('div');

                        subTick.className = 'wm-tick wm-sub wm-sub-hidden';
                        subLabel.className = 'wm-tick-label wm-sub wm-sub-hidden';
                        subLabel.textContent = sub.label;
                        (ticks as HTMLElement).appendChild(subTick);
                        (ticks as HTMLElement).appendChild(subLabel);
                        (subRail[index] as Array<RailEls | undefined>)[k] = { tick: subTick, label: subLabel };
                        refOf.set(subTick, { section: index, sub: k });
                        refOf.set(subLabel, { section: index, sub: k });
                    });
                }

                if (index === metaFrom) {
                    groupEl = document.createElement('div');
                    groupEl.className = 'wm-tick-group';
                    (ticks as HTMLElement).appendChild(groupEl);
                }
            });

            nav.appendChild(handle);
            nav.appendChild(ticks);
            document.body.appendChild(nav);
            document.body.appendChild(tip);

            ticks.addEventListener('mouseover', (event) => {
                const target = event.target as Element | null;

                handlers.tickOver(tickRef(event), !!target && !!target.closest && !!target.closest('.wm-tick-group'));
            });
            ticks.addEventListener('mouseleave', () => handlers.tickLeave());
            ticks.addEventListener('click', (event) => {
                const ref = tickRef(event);

                if (ref) {
                    handlers.tickClick(ref);
                }
            });

            handle.addEventListener('focus', () => handlers.handleFocus());
            handle.addEventListener('blur', () => handlers.handleBlur());
            handle.addEventListener('click', () => handlers.handleClick());
            handle.addEventListener('mouseenter', () => handlers.handleEnter());
            handle.addEventListener('mouseleave', () => handlers.handleLeave());

            window.addEventListener('resize', () => handlers.remeasure());
            window.addEventListener('load', () => handlers.remeasure());
            document.addEventListener('load', () => handlers.remeasure(), true); /* img load events don't bubble */

            if (typeof ResizeObserver !== 'undefined') {
                new ResizeObserver(() => handlers.remeasure()).observe(document.body);
            }

            let tickScheduled = false;

            window.addEventListener('scroll', () => {
                if (tickScheduled) {
                    return;
                }

                tickScheduled = true;
                window.requestAnimationFrame(() => {
                    tickScheduled = false;
                    handlers.scrolled();
                });
            }, { passive: true });
        },

        measurePage() {
            const content = document.getElementById('mw-content-text');
            const total = content ? content.getBoundingClientRect().bottom + window.scrollY : document.documentElement.scrollHeight;

            return {
                tops: wrapEls.map((el, i) => (i === 0 ? 0 : absTop(el))),
                subTops: subWrapEls.map((els) => els.map(absTop)),
                total
            };
        },

        measureRail() {
            const first = secRail[0];

            return {
                height: ticks ? ticks.clientHeight : 0,
                lineH: (first && parseFloat(getComputedStyle(first.label).lineHeight)) || 16,
                labelHeights: secRail.map((r) => (r ? r.label.offsetHeight : 0))
            };
        },

        viewport: () => ({
            scrollY: window.scrollY,
            height: window.innerHeight,
            scrollHeight: document.documentElement.scrollHeight
        }),

        contentLeft() {
            const content = document.querySelector('.mw-content-container');

            return content ? content.getBoundingClientRect().left : null;
        },

        /* ── rail ─────────────────────────────────────────────────────── */

        setLabelsOn(on, roomPx) {
            root().classList.toggle('wm-labels-on', on);

            if (on) {
                root().style.setProperty('--wm-label-w', roomPx + 'px');
            }
        },

        applyRail(layout: RailLayout) {
            secRail.forEach((_, i) => {
                (subRail[i] || []).forEach((r) => {
                    if (r) {
                        r.tick.classList.add('wm-sub-hidden');
                        r.label.classList.add('wm-sub-hidden');
                    }
                });
            });

            layout.nodes.forEach((node) => {
                const els = railOf({ section: node.section, sub: node.sub });

                if (!els) {
                    return;
                }

                if (node.lines !== undefined) {
                    // An article node: ticks share the height, titles keep what fits
                    if (node.sub !== null) {
                        els.tick.classList.remove('wm-sub-hidden');
                        els.label.classList.remove('wm-sub-hidden');
                    }

                    els.tick.style.top = round1(node.top);
                    els.tick.style.height = round1(node.h);
                    els.label.classList.toggle('wm-dropped', !node.labeled);
                    els.label.style.top = Math.round(node.top) + 'px';
                    els.label.style.setProperty('--wm-lines', String(node.lines));
                } else {
                    // A back-matter node: its own small block of equal slots
                    els.tick.style.top = Math.round(node.top) + 'px';
                    els.tick.style.height = node.h + 'px';
                    els.label.style.top = Math.round(node.top) + 'px';
                    els.label.classList.remove('wm-dropped');
                }
            });

            if (layout.groupTop !== null && groupEl) {
                groupEl.style.top = Math.round(layout.groupTop) + 'px';
            }
        },

        applyTicks(states, force) {
            states.forEach((state) => {
                const els = railOf(state.ref);

                if (!els) {
                    return;
                }

                if (force || lastPct.get(els.tick) !== state.pct) {
                    lastPct.set(els.tick, state.pct);
                    els.tick.style.setProperty('--p', state.pct);
                }

                els.tick.classList.toggle('is-current', state.current);
                els.label.classList.toggle('is-current', state.current);
            });
        },

        setHandleLabel(label, pinHint) {
            if (!handle) {
                return;
            }

            handle.setAttribute('aria-label', 'Contents. Now reading: ' + label);
            handle.title = 'Contents (t) · ' + label + (pinHint ? ' · click to pin the contents beside the text' : '');
        },

        showTip(text, top) {
            if (!tip) {
                return false;
            }

            tip.textContent = text;
            tip.style.display = 'block';
            tip.style.top = top + 'px';

            return true;
        },

        tickRect(ref) {
            const els = railOf(ref);

            if (!els) {
                return null;
            }

            const rect = els.tick.getBoundingClientRect();

            return { top: rect.top, height: rect.height };
        },

        hideTip() {
            if (tip) {
                tip.style.display = 'none';
            }
        },

        /* ── navigation ───────────────────────────────────────────────── */

        scrollToY(top) {
            window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        },

        replaceHash(id) {
            try {
                history.replaceState(null, '', id === null
                    ? window.location.pathname + window.location.search
                    : '#' + encodeURIComponent(id));
            } catch {
                /* history unavailable — the jump itself still works */
            }
        },

        focusHeading(ref) {
            const el = headingOf(ref) as HTMLElement | undefined;

            if (el && el.focus) {
                if (!el.hasAttribute('tabindex')) {
                    el.setAttribute('tabindex', '-1');
                }

                el.focus({ preventScroll: true });
            }
        },

        /* ── panel ────────────────────────────────────────────────────── */

        panelPresent: () => !!panelEl(),
        hasHandle: () => !!handle,

        focusInsideOutline() {
            const panel = panelEl();
            const active = document.activeElement;

            return !!active && ((!!panel && panel.contains(active)) || (!!nav && nav.contains(active)));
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
            if (handle) {
                handle.focus();
            }
        },

        setOpenState(open) {
            root().classList.toggle('wm-outline-open', open);

            if (handle) {
                handle.setAttribute('aria-expanded', open ? 'true' : 'false');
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

                if (!(panel && panel.contains(target)) && !(nav && nav.contains(target))) {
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

                    if (target && target.closest && target.closest('a.vector-toc-link')) {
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

        /* ── Vector TOC ───────────────────────────────────────────────── */

        hasVectorToc: () => !!document.getElementById('vector-toc'),

        placeVectorToc(roomy) {
            const toc = document.getElementById('vector-toc');
            const pinnedContainer = document.getElementById('vector-toc-pinned-container');
            const unpinnedContainer = document.getElementById('vector-page-titlebar-toc-unpinned-container') ||
                document.getElementById('vector-toc-unpinned-container');
            const target = roomy ? pinnedContainer : unpinnedContainer;

            root().classList.toggle('wm-roomy-vector-toc', roomy);

            if (toc && target && !target.contains(toc)) {
                target.appendChild(toc);
            }
        },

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
            grip.setAttribute('aria-valuemin', String(MIN_TOC_PX));
            grip.setAttribute('aria-valuemax', String(MAX_TOC_PX));
            grip.setAttribute('aria-valuenow', String(Math.round(DEFAULT_TOC_REM * getRem())));
            grip.setAttribute('tabindex', '0');
            panel.appendChild(grip);

            const currentPx = (): number => panel.getBoundingClientRect().width || DEFAULT_TOC_REM * getRem();

            grip.addEventListener('keydown', (e) => {
                const target = resizeKeyTarget(e.key, e.shiftKey, currentPx(), getRem());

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

                    handlers.setWidthPx(startPx + (ev.clientX - startX), false);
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

            const button = document.createElement('button');

            button.id = 'wm-toc-pin';
            button.type = 'button';
            button.addEventListener('click', () => handlers.pinClicked());
            header.appendChild(button);
            port.updatePinButton(false);
        },

        hasTocWidth: () => !!root().style.getPropertyValue('--wm-toc-width'),
        tocWidthVar: () => root().style.getPropertyValue('--wm-toc-width').trim(),
        applyTocWidth: (rem) => root().style.setProperty('--wm-toc-width', rem),
        tocLevel1Ids,
        markTocMeta,
        watchToc: improveTocTracking,

        onViewportResize(callback, visual) {
            window.addEventListener('resize', callback);

            if (visual && window.visualViewport) {
                window.visualViewport.addEventListener('resize', callback);
            }
        },

        /* ── environment ──────────────────────────────────────────────── */

        viewportWidth: getViewportWidth,
        rem: getRem,
        storageGet,
        storageSet,
        after: (ms, callback) => window.setTimeout(callback, ms),
        cancel: (timer) => window.clearTimeout(timer),
        frame: (callback) => { window.requestAnimationFrame(callback); }
    };

    return port;
}
