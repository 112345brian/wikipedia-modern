// Vector's own TOC: marking its back matter and keeping its active entry honest.
// DOM only; what counts as "reached" is decided in core/outlinePanel.
import { backMatterStart } from '../core/backMatter';
import { wikipedia } from './wikipedia/profile';
import { fragmentId, lastReachedId, strictFragmentId } from '../core/outlinePanel';
import { ARTICLE_SELECTOR } from './platform';
import { getHeadingId } from './outlineHeadings';
import { applyTocExpansion, centerActiveTocItem, watchTocExpansion } from './outlineTocExpandDom';

const FALLBACK_WAIT_MS = 700;

const getToc = (): HTMLElement | null => document.getElementById('vector-toc');

/* ── back matter in Vector's list ─────────────────────────────────────────── */

function level1Items(toc: HTMLElement): HTMLElement[] {
    return Array.prototype.slice.call(toc.querySelectorAll('li.vector-toc-level-1')) as HTMLElement[];
}

/** Ids of the TOC's top-level entries; empty when there is no TOC or it is already marked. */
export function tocLevel1Ids(): string[] {
    const toc = getToc();

    if (!toc || toc.querySelector('.wm-toc-group')) {
        return [];
    }

    return level1Items(toc).map((li) => {
        const link = li.querySelector('a.vector-toc-link');

        return strictFragmentId(link ? (link.getAttribute('href') || '') : '');
    });
}

function swapLink(className: string, text: string, href: string): HTMLAnchorElement {
    const link = document.createElement('a');

    link.className = 'wm-toc-swap ' + className;
    link.href = href;
    link.textContent = text;

    return link;
}

export function markTocMeta(from: number): void {
    const toc = getToc();

    if (!toc || toc.querySelector('.wm-toc-group')) {
        return;
    }

    const items = level1Items(toc);
    const first = items[from];

    if (!first || !first.parentNode) {
        return;
    }

    const group = document.createElement('li');

    group.className = 'wm-toc-group';
    // The one-line stand-ins for the view not on show (see toc view in outline-panel.css)
    const firstLink = first.querySelector('a.vector-toc-link');

    group.append(
        swapLink('wm-toc-to-content', 'Content', '#'),
        swapLink('wm-toc-to-back', 'Metacontent', (firstLink && firstLink.getAttribute('href')) || '#')
    );
    first.parentNode.insertBefore(group, first);

    for (let i = from; i < items.length; i++) {
        (items[i] as HTMLElement).classList.add('wm-toc-meta');
    }
}

// Kept so a caller can see the decision without the DOM: ids → first back-matter index.
export const backMatterIndexOfToc = (): number => backMatterStart(tocLevel1Ids(), wikipedia.backMatter);

/** The port's `backMatterStart`: Wikipedia's section names applied to a list of ids. */
export const wikipediaBackMatterStart = (ids: readonly string[]): number => backMatterStart(ids, wikipedia.backMatter);

/* ── active entry ─────────────────────────────────────────────────────────── */

let tocObserver: MutationObserver | null = null;
let tocFallbackOn = false;
let tocForeignChanges = 0;
let tocActiveId: string | null | undefined;

// Our own writes are not evidence that MediaWiki tracks the scroll
function forgetOwnWrites(): void {
    if (tocObserver) {
        tocObserver.takeRecords();
    }
}

// Which entry is marked active, to tell tracking apart from sections opening and closing
const activeKey = (toc: Element): string =>
    Array.from(toc.querySelectorAll('.vector-toc-list-item-active'), (li) => li.id).join(' ');
let seenActive = '';

function tocLinkFor(id: string): HTMLElement | null {
    const links = document.querySelectorAll('#vector-toc a.vector-toc-link');

    for (let i = 0; i < links.length; i++) {
        const link = links[i] as HTMLElement;

        if (fragmentId(link.getAttribute('href') || '') === id) {
            return link;
        }
    }

    return null;
}

function markTocActive(id: string | null, isVisible: () => boolean): void {
    const toc = getToc();
    // Above the first heading the active entry is the first one, "(Top)"
    const link = id ? tocLinkFor(id) : (toc && toc.querySelector('a.vector-toc-link'));

    if (!toc) {
        return;
    }

    toc.querySelectorAll('.vector-toc-list-item-active, .vector-toc-level-1-active').forEach((li) => {
        li.classList.remove('vector-toc-list-item-active', 'vector-toc-level-1-active');
    });

    const item = link && link.closest('li');

    if (item) {
        item.classList.add('vector-toc-list-item-active');

        let top: Element = item;

        while (top.parentElement && top.parentElement.closest('li.vector-toc-list-item')) {
            top = top.parentElement.closest('li.vector-toc-list-item') as Element;
        }

        top.classList.add('vector-toc-level-1-active');
    }

    applyTocExpansion(false);
    seenActive = activeKey(toc);
    forgetOwnWrites();

    if (isVisible()) {
        centerActiveTocItem();
    }
}

function watchSectionsForToc(isVisible: () => boolean): void {
    if (typeof IntersectionObserver === 'undefined' || !getToc()) {
        return;
    }

    const headings: Array<{ id: string; el: Element }> = [];
    const reached: Record<string, boolean> = {};
    let enableTimer = 0;

    document.querySelectorAll(ARTICLE_SELECTOR + ' h2, ' + ARTICLE_SELECTOR + ' h3, ' + ARTICLE_SELECTOR + ' h4').forEach((heading) => {
        const id = getHeadingId(heading);

        if (id && tocLinkFor(id)) {
            headings.push({ id, el: heading });
        }
    });

    if (!headings.length) {
        return;
    }

    const ids = headings.map((h) => h.id);

    function evaluate(): void {
        const id = lastReachedId(ids, reached);

        if (id === tocActiveId) {
            return;
        }

        tocActiveId = id;

        if (tocFallbackOn) {
            markTocActive(id, isVisible);
            return;
        }

        if (!enableTimer) {
            // Count only what MediaWiki does from here on, not its setup at load
            tocForeignChanges = 0;
            enableTimer = window.setTimeout(() => {
                enableTimer = 0;

                if (!tocForeignChanges) {
                    tocFallbackOn = true;
                    markTocActive(tocActiveId === undefined ? null : tocActiveId, isVisible);
                }
            }, FALLBACK_WAIT_MS);
        }
    }

    const byElement = new Map<Element, string>();

    const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            const bounds = entry.rootBounds;
            const line = bounds ? bounds.bottom : window.innerHeight * 0.3;
            const id = byElement.get(entry.target) as string;

            // The root reaches far above the viewport, so a heading is "intersecting" from the
            // moment it comes up into the top 30% and stays so after it scrolls away; a jump
            // across several headings therefore still reports each of them.
            // Reached = its top is above the lower edge of that band
            reached[id] = entry.boundingClientRect.top < line;
        });

        evaluate();
    }, { rootMargin: '1000000px 0px -70% 0px', threshold: [0, 1] });

    headings.forEach((h) => {
        byElement.set(h.el, h.id);
        io.observe(h.el);
    });
}

// MediaWiki normally marks the TOC entry for the section being read. Where it does
// not (no scrollspy, blocked module, saved page), an IntersectionObserver takes over:
// it is switched on only after the reader has moved through a section and MediaWiki
// has changed nothing, and switched off again if MediaWiki's own marking appears.
export function improveTocTracking(isVisible: () => boolean): void {
    const toc = getToc();

    if (!toc || typeof MutationObserver === 'undefined') {
        return;
    }

    let scheduled = false;

    tocObserver = new MutationObserver(() => {
        // Anything reaching here was not written by us (we flush our own records), but
        // only a change of active entry is tracking: chevrons and link clicks also land here
        if (activeKey(toc) !== seenActive) {
            tocForeignChanges++;

            if (tocFallbackOn) {
                // MediaWiki is tracking after all: step aside
                tocFallbackOn = false;
            }
        }

        if (scheduled) {
            return;
        }

        scheduled = true;
        window.requestAnimationFrame(() => {
            const moved = activeKey(toc) !== seenActive;
            const changed = applyTocExpansion(false);

            seenActive = activeKey(toc);
            forgetOwnWrites();

            if ((moved || changed) && isVisible()) {
                centerActiveTocItem();
            }

            scheduled = false;
        });
    });

    tocObserver.observe(toc, { attributes: true, attributeFilter: ['class'], subtree: true });

    seenActive = activeKey(toc);
    watchTocExpansion(forgetOwnWrites, isVisible);
    watchSectionsForToc(isVisible);
}
