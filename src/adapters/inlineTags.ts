import { endsWithWordJoiner, tagKind, tagLabel, WORD_JOINER } from '../core/inlineTags';

export function initInlineTags(root: Element): void {
    root.querySelectorAll<HTMLElement>('sup.Inline-Template').forEach((sup) => {
        const label = tagLabel(sup.textContent);
        const prev = sup.previousSibling;

        if (!label || sup.dataset.wmTag) {
            return;
        }

        sup.dataset.wmTag = label;
        sup.dataset.wmKind = tagKind(label);
        sup.setAttribute('role', 'note');

        if (!sup.querySelector('a[href]')) {
            sup.tabIndex = 0;
            sup.setAttribute('aria-label', label);
        }

        // word joiner: no line break between the word and the badge
        if (!prev || prev.nodeType !== 3 || !endsWithWordJoiner(prev.nodeValue || '')) {
            sup.parentNode?.insertBefore(document.createTextNode(WORD_JOINER), sup);
        }
    });
}
