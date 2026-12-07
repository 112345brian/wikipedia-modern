import { readingMinutes } from '../core/readingTime';

const EXCLUDED_TEXT_SELECTOR = [
    'table', 'figure', '.infobox', '.navbox', '.vertical-navbox', '.metadata',
    '.noprint', '.reflist', '.references', '.reference', '.mw-editsection', '.catlinks'
].join(',');

function getArticleText(root: Element): string {
    return Array.from(root.querySelectorAll('p, li'))
        .filter((node) => !node.closest(EXCLUDED_TEXT_SELECTOR))
        .map((node) => node.textContent || '')
        .join(' ');
}

/** Adds "N min read" to the byline (or under the title). Returns the minutes (0 = too short). */
export function initReadingTime(root: Element): number {
    const minutes = readingMinutes(getArticleText(root));

    if (!minutes || document.getElementById('wm-reading-time')) {
        return minutes;
    }

    const byline = document.querySelector('#siteSub');
    const readingTime = document.createElement('span');

    readingTime.id = 'wm-reading-time';
    readingTime.textContent = minutes + ' min read';

    if (byline) {
        byline.appendChild(document.createTextNode(' · '));
        byline.appendChild(readingTime);
        return minutes;
    }

    const heading = document.querySelector('#firstHeading');

    if (heading) {
        readingTime.style.display = 'block';
        heading.insertAdjacentElement('afterend', readingTime);
    }

    return minutes;
}
