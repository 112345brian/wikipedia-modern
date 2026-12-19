// The rail: collecting headings, building the ticks, measuring, laying out, tips, navigation.
import type { NodeRef, OutlineHandlers, OutlinePort, SectionSeed } from '../app/outlinePort';
import { STAND_IN, standInLabel, type RailLayout } from '../core/outline';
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
    let standIns: Record<number, RailEls> = {};
    let groupEl: HTMLElement | null = null;
    let ticks: HTMLElement | null = null;
    let tip: HTMLElement | null = null;
    const refOf = new Map<Element, NodeRef>();
    const lastPct = new Map<Element, string>();

    const allRails = (): RailEls[] =>
        [...secRail, ...subRail.flat(), ...Object.values(standIns)].filter((r): r is RailEls => !!r);

    const railOf = (ref: NodeRef): RailEls | undefined => {
        if (ref.sub === STAND_IN) {
            return standIns[ref.section];
        }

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
            standIns = {};

            dom.nav.id = 'wm-outline';
            dom.nav.setAttribute('aria-label', 'Contents');

            dom.handle.type = 'button';
            dom.handle.className = 'wm-outline-handle';
            dom.handle.setAttribute('aria-expanded', 'false');

            if (document.getElementById('vector-toc')) {
                dom.handle.setAttribute('aria-controls', 'vector-toc');
            }

            ticks.className = 'wm-ticks';

            tip.id = 'wm-outline-tip';
            tip.setAttribute('aria-hidden', 'true');

            const addRail = (ref: NodeRef, text: string, id: string, extra = ''): RailEls => {
                const tick = document.createElement('a');
                const label = document.createElement('a');

                tick.href = label.href = '#' + encodeURIComponent(id);
                tick.setAttribute('aria-label', text);
                label.setAttribute('aria-hidden', 'true');
                label.tabIndex = -1;

                tick.className = 'wm-tick' + extra;
                label.className = 'wm-tick-label' + extra;
                label.textContent = text;
                (ticks as HTMLElement).appendChild(tick);
                (ticks as HTMLElement).appendChild(label);
                refOf.set(tick, ref);
                refOf.set(label, ref);

                return { tick, label };
            };

            seeds.forEach((seed, index) => {
                secRail[index] = addRail({ section: index, sub: null }, seed.label, seed.id);
                (secRail[index] as RailEls).tick.dataset.index = String(index);
                (secRail[index] as RailEls).label.dataset.index = String(index);
                subRail[index] = seed.subs.map((sub, k) => addRail({ section: index, sub: k }, sub.label, sub.id, ' wm-sub wm-off'));
            });

            if (metaFrom > 0) {
                [0, metaFrom].forEach((section) => {
                    standIns[section] = addRail({ section, sub: STAND_IN }, standInLabel(section), seeds[section]!.id, ' wm-stand-in wm-off');
                });
                groupEl = document.createElement('div');
                groupEl.className = 'wm-tick-group';
                ticks.appendChild(groupEl);
            }

            dom.nav.appendChild(dom.handle);
            dom.nav.appendChild(ticks);
            document.body.appendChild(dom.nav);
            document.body.appendChild(tip);

            ticks.addEventListener('mouseover', (event) => handlers.tickOver(tickRef(event)));
            ticks.addEventListener('mouseleave', () => handlers.tickLeave());
            ticks.addEventListener('focusin', (event) => handlers.tickOver(tickRef(event)));
            ticks.addEventListener('focusout', () => handlers.tickLeave());
            ticks.addEventListener('click', (event) => {
                const ref = tickRef(event);

                if (ref && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                    event.preventDefault();
                    handlers.tickClick(ref);
                }
            });

            dom.handle.addEventListener('focus', () => handlers.handleFocus());
            dom.handle.addEventListener('blur', () => handlers.handleBlur());
            dom.handle.addEventListener('click', () => handlers.handleClick());

            window.addEventListener('popstate', restoreDestination);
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
                lineH: (first && parseFloat(getComputedStyle(first.label).lineHeight)) || 16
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
            // Only what the layout names is on the rail: the other group and closed subsections are off
            allRails().forEach((r) => {
                r.tick.classList.add('wm-off');
                r.label.classList.add('wm-off');
            });

            layout.nodes.forEach((node) => {
                const els = railOf({ section: node.section, sub: node.sub });

                if (!els) {
                    return;
                }

                els.tick.classList.remove('wm-off');
                els.label.classList.remove('wm-off');
                els.tick.style.top = round1(node.top);
                els.tick.style.height = round1(node.h);
                els.label.classList.toggle('wm-dropped', !node.labeled);
                els.label.style.top = Math.round(node.top) + 'px';
                els.label.style.setProperty('--wm-lines', String(node.lines));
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

                if (state.current) {
                    els.tick.setAttribute('aria-current', 'location');
                } else {
                    els.tick.removeAttribute('aria-current');
                }

                els.tick.classList.toggle('is-current', state.current);
                els.label.classList.toggle('is-current', state.current);
            });
        },

        setHandleLabel(label) {
            if (!dom.handle) {
                return;
            }

            dom.handle.setAttribute('aria-label', 'Contents. Now reading: ' + label);
            dom.handle.title = 'Contents (t) · ' + label;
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

        focusHeading(ref) {
            focusDestination(headingOf(ref) as HTMLElement | undefined);
        }
    } satisfies Partial<OutlinePort>;
}
