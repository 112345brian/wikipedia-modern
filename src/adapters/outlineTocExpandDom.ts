// Applies core/tocExpansion to Vector's contents list: measures whether everything fits,
// opens and closes sections, remembers chevron clicks, and keeps the current entry in view.
import { openBranches, tocView } from '../core/tocExpansion';

const EXPANDED = 'vector-toc-list-item-expanded';
const ITEM = 'li.vector-toc-list-item';

/** The reader's chevron choices, by entry id; they last as long as the page. */
const manual: Record<string, boolean> = {};
// Measured when the panel changes size, not on scroll: the bold current entry can wrap
// differently from section to section, and that must not flip the whole list open and shut.
let fitsAll = false;

const getToc = (): HTMLElement | null => document.getElementById('vector-toc');

/** Only the sidebar has a height to fill; the narrow-window dropdown is left to Vector. */
const inSidebar = (): boolean => document.documentElement.classList.contains('wm-roomy-vector-toc');

/** The entries with a chevron (Vector gives one to top-level sections with subsections). */
const branchItems = (toc: Element): HTMLElement[] =>
    Array.from(toc.querySelectorAll<HTMLElement>(ITEM)).filter((li) => !!li.querySelector(':scope > .vector-toc-toggle'));

function setOpen(li: Element, open: boolean): boolean {
    if (li.classList.contains(EXPANDED) === open) {
        return false;
    }

    li.classList.toggle(EXPANDED, open);

    const toggle = li.querySelector(':scope > .vector-toc-toggle');

    if (toggle) {
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    return true;
}

/** The active entry and its ancestors, deepest first. */
function activeChain(toc: Element): Element[] {
    const active = toc.querySelectorAll('.vector-toc-list-item-active');
    const chain: Element[] = [];
    let li: Element | null | undefined = active[active.length - 1];

    while (li) {
        chain.push(li);
        li = li.parentElement && li.parentElement.closest(ITEM);
    }

    return chain;
}

function measureFits(toc: HTMLElement, branches: readonly HTMLElement[]): void {
    // A hidden panel has no height: keep the last answer until it is shown
    if (!toc.clientHeight) {
        return;
    }

    const closed = branches.filter((li) => setOpen(li, true));

    fitsAll = toc.scrollHeight <= toc.clientHeight + 1;
    closed.forEach((li) => setOpen(li, false));
}

/** Show the article's contents or the back matter (CSS hides the other); true when the view swapped. */
function applyView(toc: HTMLElement, top: Element | undefined): boolean {
    const back = Array.from(toc.querySelectorAll('.wm-toc-meta'), (li) => li.id);
    const view = tocView(top ? top.id : null, back);

    if (toc.dataset.wmView === view) {
        return false;
    }

    toc.dataset.wmView = view;
    toc.scrollTop = 0;

    return true;
}

/** Open and close sections for the current entry; true when something changed. `resized` re-measures first. */
export function applyTocExpansion(resized: boolean): boolean {
    const toc = getToc();

    if (!toc) {
        return false;
    }

    const chain = activeChain(toc);
    let changed = false;

    if (!inSidebar()) {
        // Just never hide the current entry inside a closed section
        chain.slice(1).forEach((li) => {
            changed = setOpen(li, manual[li.id] ?? true) || changed;
        });

        return changed;
    }

    const branches = branchItems(toc);
    const top = chain[chain.length - 1];
    const swapped = applyView(toc, top);

    // Each view has its own length, so a swap is measured again like a resize
    if (resized || swapped) {
        measureFits(toc, branches);
    }

    const open = new Set(openBranches({
        branches: branches.map((li) => li.id),
        fitsAll,
        current: top ? top.id : null,
        manual
    }));

    branches.forEach((li) => {
        changed = setOpen(li, open.has(li.id)) || changed;
    });

    return changed || swapped;
}

/** Scroll the current entry (or, if the reader closed its section, the section) into view. */
export function centerActiveTocItem(): void {
    const toc = getToc();

    if (!toc) {
        return;
    }

    for (const li of activeChain(toc)) {
        const link = li.querySelector(':scope > .vector-toc-link');

        if (link && link.getClientRects().length && typeof link.scrollIntoView === 'function') {
            link.scrollIntoView({ block: 'nearest' });
            return;
        }
    }
}

/** Remember chevron clicks, and decide again whenever the panel changes size (window, width, shown). */
export function watchTocExpansion(afterWrite: () => void, isVisible: () => boolean): void {
    const toc = getToc();

    if (!toc) {
        return;
    }

    const update = (resized: boolean): void => {
        const changed = applyTocExpansion(resized);

        afterWrite();

        if ((resized || changed) && isVisible()) {
            centerActiveTocItem();
        }
    };

    // Capture: runs before Vector's own handler, so the class still shows the old state
    toc.addEventListener('click', (event) => {
        const target = event.target as Element | null;
        const toggle = target && target.closest && target.closest('.vector-toc-toggle');
        const li = toggle && toggle.parentElement;

        if (li && li.id) {
            manual[li.id] = !li.classList.contains(EXPANDED);
            // After Vector's handler, if it is there at all
            window.setTimeout(() => {
                applyTocExpansion(false);
                afterWrite();
            }, 0);
        }
    }, true);

    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => update(true)).observe(toc);
    }

    if (document.fonts) {
        void document.fonts.ready.then(() => update(true));
    }

    update(true);
}
