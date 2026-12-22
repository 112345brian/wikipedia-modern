// Marks the pictures that are main content; major-figures.css lays them across the text column.
import { isMajorPicture, largerThumb } from '../core/figures';

const CANDIDATES = 'figure[typeof*="mw:File"], .tmulti';
// a picture inside a box belongs to the box
const BOXED = 'table, .infobox, .infobox_v2, .infobox_v3, .sidebar, .mw-stack, ul.gallery';

// Side by side pictures count as one, as wide as their widest row
function stripSize(strip: Element): { width: number; height: number } {
    let width = 0;
    let height = 0;

    strip.querySelectorAll('.trow').forEach((row) => {
        let sum = 0;

        row.querySelectorAll('img').forEach((img) => {
            sum += Number(img.getAttribute('width'));
            height = Math.max(height, Number(img.getAttribute('height')));
        });
        width = Math.max(width, sum);
    });

    return { width, height };
}

export function initMajorFigures(root: Element): void {
    root.querySelectorAll<HTMLElement>(CANDIDATES).forEach((el) => {
        if (el.parentElement!.closest(BOXED)) {
            return;
        }

        const strip = el.matches('.tmulti');
        const img = el.querySelector('img');

        if (!img) {
            return;
        }

        const size = strip
            ? stripSize(el)
            : { width: Number(img.getAttribute('width')), height: Number(img.getAttribute('height')) };
        const inFlow = el.matches('.mw-halign-center, .mw-halign-none');

        if (!isMajorPicture({ ...size, inFlow })) {
            return;
        }

        el.classList.add('wm-figure-major');

        if (strip) {
            return;
        }

        const src = img.getAttribute('src') || '';
        const fileWidth = Number(img.getAttribute('data-file-width'));
        const larger = largerThumb(src, fileWidth);

        // never stretched past the file itself (a vector has no such limit), nor taller than the window
        el.style.setProperty('--wm-major-ratio', String(size.width / size.height));

        if (!/\.svg\//i.test(src) && fileWidth > 0) {
            el.style.setProperty('--wm-major-file', fileWidth + 'px');
        }

        if (larger) {
            img.removeAttribute('srcset');
            img.setAttribute('src', larger);
        }
    });
}
