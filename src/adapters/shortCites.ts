import { shortCiteLabel, shortCiteRange, shortCiteRuns } from '../core/shortCite';
import { el } from './referencesDom';

// Short cites ("Sandle 1999, p. 209.", sfn-style) --------------------------
// A run of consecutive entries pointing at the same bibliography entry
// becomes ONE row: the source once, then a chip per page, in the original
// order, each chip keeping its own back-link(s). The other <li>s stay in the
// list as zero-height anchors (their ids, the list numbering and the
// reference previews keep working); the row's marker shows the range, e.g.
// "22–26", so the next row still carries the number the page's superscripts
// show.
interface ShortCite {
    li: Element;
    href: string;
    link: Element;
    label: string;
    back: Element;
    pageless: boolean;
}

function shortCite(li: Element): ShortCite | null {
    const text = li.querySelector(':scope > .reference-text');

    if (!text || li.classList.contains('wm-ref-enhanced') || li.classList.contains('wm-ref-merged')) {
        return null;
    }

    const link = text.firstElementChild;
    const back = li.querySelector(':scope > .mw-cite-backlink');

    if (
        !link ||
        link.tagName !== 'A' ||
        !/^#CITEREF/.test(link.getAttribute('href') || '') ||
        !back ||
        text.querySelector(':scope > :not(a:first-child):not([typeof~="mw:Entity"])')
    ) {
        return null;
    }

    const parsed = shortCiteLabel((text.textContent || '').replace(link.textContent || '', ''));

    return parsed ? { li, href: link.getAttribute('href') || '', link, label: parsed.label, back, pageless: parsed.pageless } : null;
}

export function groupShortCites(ol: HTMLOListElement): void {
    const items = Array.from(ol.children).filter((e) => e.tagName === 'LI');
    const cites = items.map(shortCite);
    const runs = shortCiteRuns(cites.map((c) => (c ? c.href : null)));

    runs.forEach((r) => buildShortCiteGroup(ol, cites.slice(r.start, r.start + r.length) as ShortCite[]));
}

function buildShortCiteGroup(ol: HTMLOListElement, run: ShortCite[]): void {
    const first = run[0] as ShortCite;
    const li = first.li;
    const card = el('span', 'wm-ref-card wm-ref-group');
    const source = el('a', 'wm-ref-title', first.link.textContent || '');
    const pages = el('span', 'wm-ref-pages');
    const firstNo = Number(li.getAttribute('data-mw-footnote-number')) || Array.prototype.indexOf.call(ol.children, li) + (ol.start || 1);

    source.href = first.href;
    card.appendChild(source);
    card.appendChild(pages);

    run.forEach((item, k) => {
        const chip = el('span', 'wm-ref-pg' + (item.pageless ? ' wm-ref-nopage' : ''));
        const label = el('a', 'wm-ref-pgl', item.label);
        const back = item.back.querySelector('a');

        chip.setAttribute('data-wm-note', item.li.id);
        label.href = back ? back.getAttribute('href') || '' : '#';
        label.title = 'Back to where this is cited in the text';
        chip.appendChild(label);

        // the original back-link(s), moved (not copied) so ids and hrefs stay as they were
        item.back.classList.add('wm-ref-pgback');
        chip.appendChild(item.back);
        pages.appendChild(chip);

        if (k) {
            item.li.classList.add('wm-ref-merged');
            item.li.setAttribute('aria-hidden', 'true');
        }
    });

    li.classList.add('wm-ref-enhanced', 'wm-ref-grouped');
    li.setAttribute('data-wm-range', shortCiteRange(firstNo, run.length));
    li.appendChild(card);
}

