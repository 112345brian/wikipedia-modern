// DOI enrichment, browser side: Wikipedia's same-origin Citoid service (so the page's CSP
// allows it, no cookies sent), localStorage cache, and the card upgrade. Only the DOI is sent.
// The JSON is untrusted: everything goes in through textContent.
import { createDoiService, type DoiFetchOutcome } from '../app/references';
import { DOI_CACHE_KEY, cellInsertIndex, classifyDoiStatus, doiRecord, doiUrl, isTrackableDoi, planDoiApply, type DoiRecord } from '../core/doi';
import { storageGet, storageSet } from './platform';

function decodeHtml(html: string): string {
    return new DOMParser().parseFromString(html, 'text/html').body.textContent || '';
}

async function fetchDoi(doi: string): Promise<DoiFetchOutcome> {
    if (typeof fetch !== 'function') {
        return { rec: null, missing: false, off: true };
    }

    // a network error rejects: the service treats it as offline/blocked and stops asking
    const r = await fetch(doiUrl(doi), { credentials: 'omit', headers: { Accept: 'application/json' } });
    const kind = classifyDoiStatus(r.status);

    if (kind === 'retry') {
        return { rec: null, missing: false, retry: true };
    }

    if (kind === 'missing') {
        return { rec: null, missing: true };
    }

    return { rec: doiRecord(await r.json(), decodeHtml), missing: true };
}

function doiCell(card: HTMLElement, name: string, text: string): void {
    let meta = card.querySelector<HTMLElement>(':scope > .wm-ref-meta');

    if (!text) {
        return;
    }

    if (!meta) {
        meta = document.createElement('span');
        meta.className = 'wm-ref-meta';
        card.insertBefore(meta, card.querySelector(':scope > .wm-ref-foot'));
    }

    let cell = meta.querySelector<HTMLElement>(':scope > .wm-ref-' + name);

    if (!cell) {
        cell = document.createElement('span');
        cell.className = 'wm-ref-' + name;

        const kids = Array.from(meta.children);
        const at = cellInsertIndex(kids.map((c) => c.className.replace('wm-ref-', '')), name);

        meta.insertBefore(cell, at < 0 ? null : kids[at] ?? null);
    }

    cell.textContent = text;
    cell.title = text;

    if (name === 'au') {
        meta.classList.remove('wm-no-au');
    }
}

function applyDoi(card: HTMLElement, rec: DoiRecord): void {
    const head = card.querySelector<HTMLElement>(':scope > .wm-ref-title');
    const before = card.textContent;
    const pubCell = card.querySelector(':scope > .wm-ref-meta > .wm-ref-pub');
    const plan = planDoiApply(
        {
            pubText: pubCell ? pubCell.textContent || '' : null,
            titleText: head ? head.textContent || '' : null,
            hasPages: !!card.querySelector(':scope > .wm-ref-meta > .wm-ref-pp')
        },
        rec
    );

    if (plan.same) {
        card.setAttribute('data-wm-doi-state', 'same');
        return;
    }

    if (plan.title && head) {
        head.textContent = plan.title.text;
        head.title = plan.title.tooltip;
    }

    plan.cells.forEach((c) => doiCell(card, c.name, c.text));
    card.setAttribute('data-wm-doi-state', card.textContent === before ? 'same' : 'enriched');
}

const service = createDoiService<HTMLElement>({
    now: () => Date.now(),
    setTimer: (fn, ms) => {
        window.setTimeout(fn, ms);
    },
    fetchDoi,
    readCache: () => storageGet(DOI_CACHE_KEY),
    writeCache: (raw) => storageSet(DOI_CACHE_KEY, raw),
    apply: applyDoi
});

let observer: IntersectionObserver | null = null;

// Upgrade `card` from its DOI's record once it is near the screen (immediately when already cached).
export function trackDoi(card: HTMLElement, doi: string): void {
    if (!isTrackableDoi(doi)) {
        return;
    }

    card.setAttribute('data-wm-doi', doi);

    if (service.isCached(doi)) {
        service.want(card, doi);
        return;
    }

    if (typeof IntersectionObserver === 'undefined') {
        return;
    }

    const io =
        observer ||
        (observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        io.unobserve(entry.target);
                        service.want(entry.target as HTMLElement, entry.target.getAttribute('data-wm-doi') || '');
                    }
                });
            },
            { rootMargin: '400px 0px' }
        ));

    io.observe(card);
}
