import { runBatched } from '../app/batch';
import { wikipedia } from './wikipedia/profile';
import type { RefCardBuilder } from '../app/ports';
import { isBackMatterId, normalizeSectionId } from '../core/backMatter';
import {
    archiveChipLabel, archiveDateFromText, BIB_BATCH, classifySection, dropTrailingCloser,
    EXT_CLAMP_LENGTH, hasMoreClosersThanOpeners, headingLevel, hostOf, isArchiveHost, isArchiveLabel,
    isCitationFiller, isOriginalLabel, trimLeadingPunctuation, trimTrailingPunctuation
} from '../core/bibliography';

/** Builds the reference card for an item (the references feature). Null: leave the item as it is. */
export type RefCardFactory = RefCardBuilder<HTMLElement, Element>;

const noCards: RefCardFactory = () => null;

function whenIdle(fn: () => void): void {
    if (window.requestIdleCallback) {
        window.requestIdleCallback(fn, { timeout: 2000 });
    } else {
        window.setTimeout(fn, 60);
    }
}

// Plain-list <li> whose only content is one citation (plus punctuation and
// template plumbing). Anything else is prose and stays as it is.
function isCitationOnlyItem(li: Element): boolean {
    let cites = 0;

    if (li.querySelector('ul, ol, dl, table, blockquote') || li.querySelectorAll('cite.citation').length !== 1) {
        return false;
    }

    for (const node of Array.from(li.childNodes)) {
        if (node.nodeType === 3) {
            if (!isCitationFiller(node.nodeValue || '')) {
                return false;
            }
        } else if (node.nodeType === 1) {
            const el = node as Element;

            if (el.matches('cite.citation')) {
                cites++;
            } else if (!el.matches('span.Z3988, link, style')) {
                return false;
            }
        }
    }

    return cites === 1;
}

function enhanceBibItem(li: HTMLElement, buildCard: RefCardFactory): boolean {
    if (li.classList.contains('wm-bib-enhanced') || !isCitationOnlyItem(li)) {
        return false;
    }

    let card: Element | null;

    try {
        card = buildCard(li);
    } catch {
        card = null;
    }

    if (!card) {
        return false;
    }

    const src = document.createElement('span');

    src.className = 'wm-bib-src';

    while (li.firstChild) {
        src.appendChild(li.firstChild);
    }

    li.appendChild(src);
    li.appendChild(card);
    li.classList.add('wm-bib-enhanced');

    return true;
}

function leadingExternalLink(li: Element): HTMLAnchorElement | null {
    for (const node of Array.from(li.childNodes)) {
        if (node.nodeType === 3 && !/\S/.test(node.nodeValue || '')) {
            continue;
        }

        if (node.nodeType === 1 && (node as Element).matches('link, style')) {
            continue;
        }

        return node.nodeType === 1 && (node as Element).matches('a.external') && /\S/.test(node.textContent || '')
            ? (node as HTMLAnchorElement)
            : null;
    }

    return null;
}

function isExtItem(li: Element): boolean {
    return !li.querySelector('ul, ol, dl, table, blockquote, cite.citation') && !!leadingExternalLink(li);
}

function trimEdge(box: Element, atStart: boolean): void {
    for (;;) {
        const node = atStart ? box.firstChild : box.lastChild;

        if (!node || node.nodeType !== 3) {
            return;
        }

        const text = node.nodeValue || '';
        const next = atStart ? trimLeadingPunctuation(text) : trimTrailingPunctuation(text);

        if (next) {
            node.nodeValue = next;
            return;
        }

        box.removeChild(node);
    }
}

function enhanceExtItem(li: HTMLElement): boolean {
    const title = leadingExternalLink(li);

    if (li.classList.contains('wm-ext-enhanced') || !title || !isExtItem(li)) {
        return false;
    }

    const titleHost = hostOf(title.href);
    let archive: HTMLAnchorElement | null = null;
    let original: HTMLAnchorElement | null = null;
    let date = '';

    Array.from(li.querySelectorAll('a'))
        .filter((a) => a !== title)
        .forEach((a) => {
            const label = (a.textContent || '').trim();
            const after = a.nextSibling;

            if (!archive && isArchiveLabel(label) && isArchiveHost(hostOf(a.href), wikipedia.archiveHosts) && !isArchiveHost(titleHost, wikipedia.archiveHosts)) {
                archive = a;

                // "Archived <date> at the Wayback Machine": fold date and service into the chip
                if (after) {
                    const found = archiveDateFromText(after.textContent || '');
                    const next = after.nextSibling;

                    if (found && next && next.nodeType === 1 && (next as Element).tagName === 'A' && !(next as Element).classList.contains('external')) {
                        date = found;
                        after.parentNode?.removeChild(after);
                        next.parentNode?.removeChild(next);
                    }
                }
            } else if (!original && isArchiveHost(titleHost, wikipedia.archiveHosts) && isOriginalLabel(label) && !isArchiveHost(hostOf(a.href), wikipedia.archiveHosts)) {
                original = a;
            }
        });

    const archiveLink = archive as HTMLAnchorElement | null;
    const originalLink = original as HTMLAnchorElement | null;

    archiveLink?.parentNode?.removeChild(archiveLink);
    originalLink?.parentNode?.removeChild(originalLink);

    // whatever is left (besides the title and markers) is the description
    const desc = document.createElement('span');

    desc.className = 'wm-ext-desc';

    Array.from(li.childNodes).forEach((node) => {
        if (node === title || (node.nodeType === 1 && (node as Element).matches('link, style'))) {
            return;
        }

        if (node.nodeType === 1 && (node as Element).matches('small')) {
            while (node.firstChild) {
                desc.appendChild(node.firstChild);
            }
            node.parentNode?.removeChild(node);
            return;
        }

        desc.appendChild(node);
    });

    desc.normalize();
    trimEdge(desc, true);
    trimEdge(desc, false);

    if (hasMoreClosersThanOpeners(desc.textContent || '')) {
        const last = desc.lastChild;

        if (last && last.nodeType === 3) {
            last.nodeValue = dropTrailingCloser(last.nodeValue || '');
        }
    }

    const card = document.createElement('span');

    card.className = 'wm-ref-card wm-ext-card';
    title.classList.add('wm-ref-title');
    card.appendChild(title);

    const meta = document.createElement('span');

    meta.className = 'wm-ref-foot';
    const host = hostOf(originalLink ? originalLink.href : title.href);

    if (host) {
        const domain = document.createElement('span');

        domain.className = 'wm-ref-domain';
        domain.textContent = host;
        meta.appendChild(domain);
    }

    const chips: Array<[HTMLAnchorElement | null, string, string]> = [
        [archiveLink, archiveChipLabel(date), 'Archived copy'],
        [originalLink, 'original', 'Original page']
    ];

    chips.forEach(([source, text, tip]) => {
        if (!source) {
            return;
        }

        const chip = document.createElement('a');

        chip.className = 'wm-ref-chip';
        chip.href = source.href;
        chip.rel = source.rel || 'nofollow';

        if (source.target) {
            chip.target = source.target;
        }

        chip.textContent = text;
        chip.title = tip;
        meta.appendChild(chip);
    });

    card.appendChild(meta);

    if ((desc.textContent || '').trim()) {
        card.appendChild(desc);

        if ((desc.textContent || '').length > EXT_CLAMP_LENGTH) {
            const more = document.createElement('button');

            desc.classList.add('wm-ext-clamp');
            more.type = 'button';
            more.className = 'wm-ext-more';
            more.textContent = 'More';
            more.setAttribute('aria-expanded', 'false');
            more.addEventListener('click', () => {
                const open = desc.classList.toggle('wm-ext-clamp') === false;

                more.textContent = open ? 'Less' : 'More';
                more.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
            card.appendChild(more);
        }
    }

    li.insertBefore(card, li.firstChild);
    li.classList.add('wm-ext-enhanced');

    return true;
}

interface ListEntry {
    list: Element;
    strict: boolean;
    ext: boolean;
}

export function initBibliographies(root: Element, buildCard: RefCardFactory = noCards): void {
    const lists: ListEntry[] = [];
    const seen = new Set<Element>();

    root.querySelectorAll('.mw-heading, h2, h3, h4').forEach((block) => {
        const head = block.matches('.mw-heading') ? block.querySelector('h1, h2, h3, h4, h5, h6') : block;
        const id = head && head.id;
        const level = headingLevel(block.className, block.tagName);

        if (!head || !id || !level || (block.parentNode as Element | null)?.closest('.mw-heading')) {
            return;
        }

        const kind = classifySection(normalizeSectionId(id), wikipedia.bibliography);

        if (!isBackMatterId(id, wikipedia.backMatter) || kind.skip) {
            return;
        }

        for (let sib = block.nextElementSibling; sib; sib = sib.nextElementSibling) {
            if (sib.matches('.mw-heading, h1, h2, h3, h4, h5, h6') && headingLevel(sib.className, sib.tagName) <= level) {
                break;
            }

            (sib.matches('ul, ol') ? [sib] : Array.from(sib.querySelectorAll('ul, ol'))).forEach((list) => {
                if (!seen.has(list) && !list.closest(wikipedia.bibliographySkipSelector) && !list.matches('.references')) {
                    seen.add(list);
                    lists.push({ list, strict: kind.strict, ext: kind.ext });
                }
            });
        }
    });

    // Lists are claimed up front (cheap); cards are built a few at a time when
    // the browser is idle, so very citation-heavy articles stay responsive.
    const queue: Array<{ li: HTMLElement; ext: boolean }> = [];

    lists.forEach((entry) => {
        const items = (Array.from(entry.list.children) as HTMLElement[]).filter((el) => el.tagName === 'LI');
        const cited = items.some((li) => isCitationOnlyItem(li) || (entry.ext && isExtItem(li)));

        if (!cited && !entry.strict) {
            return;
        }

        entry.list.classList.add('wm-bib-list');

        const holder = entry.list.closest('.div-col, .refbegin');

        if (holder) {
            holder.classList.add('wm-bib-holder');
        }

        items.forEach((li) => {
            li.classList.add('wm-bib-item');
            queue.push({ li, ext: entry.ext });
        });
    });

    runBatched(
        queue,
        BIB_BATCH,
        (job) => {
            if (!enhanceBibItem(job.li, buildCard) && job.ext) {
                enhanceExtItem(job.li);
            }
        },
        whenIdle
    );
}
