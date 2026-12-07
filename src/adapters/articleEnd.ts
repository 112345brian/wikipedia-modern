import type { OutlineControls } from '../app/outlineControls';

const MAX_RELATED = 6;

export function initArticleEnd(root: Element, minutes: number, outline: OutlineControls): void {
    const content = document.getElementById('mw-content-text');

    if (!content || document.getElementById('wm-article-end') || !outline.hasSections()) {
        return;
    }

    const block = document.createElement('aside');
    const line = document.createElement('p');
    const related: HTMLAnchorElement[] = [];

    block.id = 'wm-article-end';
    block.setAttribute('aria-label', 'End of article');

    line.className = 'wm-end-line';
    line.textContent = minutes ? 'Read in about ' + minutes + ' min.' : 'End of article.';
    block.appendChild(line);

    // "See also" entries are the editors' own answer to "what next"
    const seeAlso = root.querySelector('[id="See_also"]');
    const seeAlsoHeading = seeAlso ? seeAlso.closest('.mw-heading') || seeAlso.closest('h2') || seeAlso : null;
    let node = seeAlsoHeading ? seeAlsoHeading.nextElementSibling : null;

    while (node && !/^H[1-6]$/.test(node.tagName) && !(node.classList && node.classList.contains('mw-heading'))) {
        node.querySelectorAll<HTMLAnchorElement>('li > a[href]').forEach((a) => {
            if (related.length < MAX_RELATED && !a.classList.contains('new') && (a.textContent || '').trim()) {
                related.push(a);
            }
        });
        node = node.nextElementSibling;
    }

    if (related.length) {
        const label = document.createElement('p');
        const list = document.createElement('ul');

        label.className = 'wm-end-label';
        label.textContent = 'See also';
        related.forEach((a) => {
            const li = document.createElement('li');
            const copy = document.createElement('a');

            copy.href = a.getAttribute('href') || '';
            copy.textContent = a.textContent;
            li.appendChild(copy);
            list.appendChild(li);
        });
        block.appendChild(label);
        block.appendChild(list);
    }

    const top = document.createElement('button');
    const topWrap = document.createElement('p');

    top.type = 'button';
    top.className = 'wm-end-top';
    top.textContent = 'Back to top';
    top.addEventListener('click', () => {
        outline.goHome();
    });

    topWrap.className = 'wm-end-line';
    topWrap.style.marginTop = '0.9rem';
    topWrap.appendChild(top);
    block.appendChild(topWrap);

    content.insertAdjacentElement('afterend', block);
}
