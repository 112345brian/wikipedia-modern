// The rail: collecting headings, building the ticks, measuring, laying out, tips, navigation.
import type { NodeRef, OutlineHandlers, OutlinePort, SectionSeed } from '../app/outlinePort';
import type { RailLayout } from '../core/outline';
import { dom, rootEl } from './outlineDomState';
import { getHeadingId, getHeadingLabel } from './outlineHeadings';
import { prefersReducedMotion } from './platform';

const root = rootEl;
const round1 = (n: number): string => Math.round(n * 10) / 10 + 'px';

interface RailEls {
    tick: HTMLElement;
    label: HTMLElement;
}

export function createRailDom() {
    // Headings behind the sections, in the order `collect` returned them
    let sectionEls: Element[] = [];
    let wrapEls: Element[] = [];
    let subEls: Element[][] = [];
    let subWrapEls: Element[][] = [];

    // Rail elements, by section and subsection
    let secRail: Array<RailEls | undefined> = [];
    let subRail: Array<Array<RailEls | undefined>> = [];
    let groupEl: HTMLElement | null = null;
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

    return {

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
            dom.nav = document.createElement('nav');
            dom.handle = document.createElement('button');
            ticks = document.createElement('div');
            tip = document.createElement('div');
            secRail = [];
            subRail = [];

            dom.nav.id = 'wm-outline';
            dom.nav.setAttribute('aria-label', 'Contents');

            dom.handle.type = 'button';
            dom.handle.className = 'wm-outline-handle';
            dom.handle.setAttribute('aria-expanded', 'false');
            dom.handle.setAttribute('aria-haspopup', 'true');

            if (document.getElementById('vector-toc')) {
                dom.handle.setAttribute('aria-controls', 'vector-toc');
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

            dom.nav.appendChild(dom.handle);
            dom.nav.appendChild(ticks);
            document.body.appendChild(dom.nav);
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

            dom.handle.addEventListener('focus', () => handlers.handleFocus());
            dom.handle.addEventListener('blur', () => handlers.handleBlur());
            dom.handle.addEventListener('click', () => handlers.handleClick());
            dom.handle.addEventListener('mouseenter', () => handlers.handleEnter());
            dom.handle.addEventListener('mouseleave', () => handlers.handleLeave());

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
            if (!dom.handle) {
                return;
            }

            dom.handle.setAttribute('aria-label', 'Contents. Now reading: ' + label);
            dom.handle.title = 'Contents (t) · ' + label + (pinHint ? ' · click to pin the contents beside the text' : '');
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
        }
    } satisfies Partial<OutlinePort>;
}
