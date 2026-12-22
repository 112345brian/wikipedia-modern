// References: each footnote becomes a compact card (linked title, then authors · publication ·
// year, then the source domain and identifier chips). The original <li> content is left
// untouched (hidden, one click away via "Full citation"), so anchors, back-links and Wikipedia's
// own reference previews keep working. References that aren't CS1 (plain text, notes with nested
// content) just keep their own text.
import {
    parseCoins,
    refCardModel,
    refChips,
    refTranslation,
    refUrl,
} from '../core/references';
import { wikipedia } from './wikipedia/profile';
import { targetNoteId, unbracketCitation } from '../core/shortCite';
import { el } from './referencesDom';
import { groupShortCites } from './shortCites';

export { refHost } from '../core/references';

export function buildRefCard(li: Element, text: Element): HTMLElement | null {
    const cites = text.querySelectorAll('cite.citation');
    const cite = cites.length === 1 ? cites[0] : undefined;
    const coins = text.querySelectorAll('span.Z3988');

    // only CS1 citations have the data a card needs; hand-typed ones keep their own text
    if (!cite || coins.length !== 1) {
        return null;
    }

    const data = parseCoins((coins[0] as Element).getAttribute('title') || '');

    const source: Element = cite;
    const externals = Array.from(source.querySelectorAll<HTMLAnchorElement>('a.external'));
    const url = refUrl(data, externals[0] ? externals[0].href : '');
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

    refChips(externals.map((a) => a.href), url, wikipedia.identifierLinks).forEach((chip) => {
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
    return card;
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

    // compared, not put in a selector: the address bar can hold anything, newlines included
    const chip = Array.from(document.querySelectorAll('.wm-ref-pg[data-wm-note]'))
        .find((e) => e.getAttribute('data-wm-note') === id);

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
