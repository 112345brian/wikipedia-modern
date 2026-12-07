// References: each footnote becomes a compact card (linked title, then authors · publication ·
// year, then the source domain and identifier chips). The original <li> content is left
// untouched (hidden, one click away via "Full citation"), so anchors, back-links and Wikipedia's
// own reference previews keep working. References that aren't CS1 (plain text, notes with nested
// content) just keep their own text.
import { cardDoi } from '../core/doi';
import {
    parseCoins,
    parsePlainRef,
    refCardModel,
    refChips,
    refTranslation,
    refUrl,
    shortCiteLabel,
    shortCiteRange,
    shortCiteRuns,
    targetNoteId,
    unbracketCitation,
    type CoinsData,
    type PlainRef,
    type PlainRefInput,
    type PlainRefLink,
    type PlainRefNode
} from '../core/references';
import { trackDoi } from './referencesDoi';

export { refHost } from '../core/references';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);

    node.className = className;

    if (text !== undefined) {
        node.textContent = text;
    }

    return node;
}

// Flatten a hand-typed citation into plain data for core's parsePlainRef.
function plainRefInput(text: Element): PlainRefInput {
    const all = Array.from(text.querySelectorAll('a.external, i'));
    const nodes = new Map<Element, PlainRefNode>();

    all.forEach((node, pos) => {
        let end = pos;

        all.forEach((other, i) => {
            if (i > pos && node.contains(other)) {
                end = i;
            }
        });
        nodes.set(node, { kind: node.tagName === 'I' ? 'i' : 'a', pos, end, text: node.textContent || '' });
    });

    const links: PlainRefLink[] = Array.from(text.querySelectorAll<HTMLAnchorElement>('a.external')).map((a) => {
        const closest = a.closest('i');

        return { ...(nodes.get(a) as PlainRefNode), href: a.href, italic: closest ? nodes.get(closest) ?? null : null };
    });
    const italics: PlainRefNode[] = [];

    text.querySelectorAll('i').forEach((i) => {
        const parent = i.parentNode as Element | null;

        if (!i.closest('a') && !(parent && parent.closest && parent.closest('i'))) {
            italics.push(nodes.get(i) as PlainRefNode);
        }
    });

    return {
        text: text.textContent || '',
        blocked: !!text.querySelector('ul, ol, dl, table, blockquote, cite, span.Z3988'),
        hasIsbn: !!text.querySelector('a[href*="Special:BookSources"]'),
        links,
        italics
    };
}

export function buildRefCard(li: Element, text: Element): HTMLElement | null {
    const cites = text.querySelectorAll('cite.citation');
    let cite: Element | null = cites.length === 1 ? (cites[0] ?? null) : null;
    const coins = text.querySelectorAll('span.Z3988');
    let plain: PlainRef | null = null;
    let data: CoinsData;

    if (!cite && !coins.length) {
        plain = parsePlainRef(plainRefInput(text));
    }

    if (plain) {
        cite = text;
        data = plain.data;
    } else if (!cite || coins.length !== 1) {
        return null;
    } else {
        data = parseCoins((coins[0] as Element).getAttribute('title') || '');
    }

    const source: Element = cite;
    const externals = Array.from(source.querySelectorAll<HTMLAnchorElement>('a.external'));
    const url = plain ? plain.url : refUrl(data, externals[0] ? externals[0].href : '');
    const model = refCardModel(data, url);

    if (!model) {
        return null;
    }

    const card = el('span', 'wm-ref-card');
    const head = el(url ? 'a' : 'span', 'wm-ref-title', model.title);

    if (model.title.length > 80) {
        head.title = model.title;
    }

    if (url) {
        (head as HTMLAnchorElement).href = url;
        (head as HTMLAnchorElement).rel = 'nofollow';
    }

    card.appendChild(head);

    // Foreign-language sources: keep the translated title and the language as
    // a quiet second line instead of dropping them with the rest of the cite.
    const second = refTranslation(/cs1-prop-foreign-lang-source/.test(source.className), source.textContent || '', model.title);

    if (second) {
        const line = el('span', 'wm-ref-trans', second.text);

        line.title = second.tooltip;
        card.appendChild(line);
    }

    if (source.querySelector('.id-lock-subscription, .id-lock-registration')) {
        card.appendChild(el('span', 'wm-ref-flag', source.querySelector('.id-lock-subscription') ? 'paid' : 'login'));
    }

    // Fixed columns, always all four, so entries line up and can be skimmed.
    const detail = el('span', 'wm-ref-meta');

    model.cells.forEach((cell) => {
        const item = el('span', 'wm-ref-' + cell.name, cell.text);

        item.title = cell.text;
        detail.appendChild(item);
    });

    if (model.noAuthor) {
        detail.classList.add('wm-no-au');
    }

    if (detail.children.length) {
        card.appendChild(detail);
    }

    const foot = el('span', 'wm-ref-foot');

    if (model.host) {
        foot.appendChild(el('span', 'wm-ref-domain', model.host));
    }

    refChips(externals.map((a) => a.href), url).forEach((chip) => {
        const link = el('a', 'wm-ref-chip', chip.label);

        link.href = chip.href;
        link.rel = 'nofollow';
        foot.appendChild(link);
    });

    const isbn = source.querySelector<HTMLAnchorElement>('a[href*="Special:BookSources"]');

    if (isbn) {
        const chip = el('a', 'wm-ref-chip', 'ISBN');

        chip.href = isbn.href;
        chip.title = 'ISBN ' + (isbn.textContent || '').trim();
        foot.appendChild(chip);
    }

    const toggle = el('button', 'wm-ref-more', 'Full citation');

    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
        const open = li.classList.toggle('wm-ref-open');

        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    foot.appendChild(toggle);

    card.appendChild(foot);
    trackDoi(card, cardDoi(data, externals.map((a) => a.href)));

    return card;
}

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

function groupShortCites(ol: HTMLOListElement): void {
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

function enhanceReferences(root: Element): void {
    root.querySelectorAll('ol.references > li').forEach((li) => {
        const text = li.querySelector('.reference-text');

        if (!text || li.classList.contains('wm-ref-enhanced')) {
            return;
        }

        let card: HTMLElement | null;

        try {
            card = buildRefCard(li, text);
        } catch {
            card = null;
        }

        if (!card) {
            return;
        }

        li.classList.add('wm-ref-enhanced');
        li.appendChild(card);
    });

    root.querySelectorAll<HTMLOListElement>('ol.references').forEach(groupShortCites);
}

// Opening #cite_note-… of a merged row (an in-text number clicked, or a link
// to it): light up the page chip that stands for it.
function markTargetedPage(): void {
    const id = targetNoteId(location.hash);

    document.querySelectorAll('.wm-ref-pg.wm-ref-hit').forEach((e) => e.classList.remove('wm-ref-hit'));

    if (!id) {
        return;
    }

    const chip = document.querySelector('.wm-ref-pg[data-wm-note="' + id.replace(/["\\]/g, '\\$&') + '"]');

    if (chip) {
        chip.classList.add('wm-ref-hit');
        chip.scrollIntoView({ block: 'center' });
    }
}

// Reference cards, merged short-cite rows, and the lit-up chip for a #cite_note-… target.
export function initReferences(root: Element): void {
    enhanceReferences(root);
    window.addEventListener('hashchange', markTargetedPage);
    markTargetedPage();
}

// In-text citation markers: "[80][77][81]" is visual static, so drop the
// brackets (the link, id and href are untouched); CSS separates runs.
export function initQuietCitations(root: Element): void {
    root.querySelectorAll('sup.reference > a').forEach((a) => {
        const stripped = unbracketCitation(a.textContent || '');

        if (stripped !== null && !a.children.length) {
            a.textContent = stripped;
        }
    });
}
