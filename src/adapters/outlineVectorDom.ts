// Vector's TOC element: where it sits, its width variable, viewport listeners, and the environment.
import type { OutlinePort } from '../app/outlinePort';
import { rootEl } from './outlineDomState';
import { improveTocTracking, markTocMeta, tocLevel1Ids, wikipediaBackMatterStart } from './outlineToc';
import { getRem, getViewportWidth, storageGet, storageSet } from './platform';

const root = rootEl;

export function createVectorDom() {
    return {
        hasVectorToc: () => !!document.getElementById('vector-toc'),

        placeVectorToc(roomy) {
            const toc = document.getElementById('vector-toc');
            const pinnedContainer = document.getElementById('vector-toc-pinned-container');
            const unpinnedContainer = document.getElementById('vector-page-titlebar-toc-unpinned-container') ||
                document.getElementById('vector-toc-unpinned-container');
            const target = roomy ? pinnedContainer : unpinnedContainer;

            root().classList.toggle('wm-roomy-vector-toc', roomy);

            if (toc && target && !target.contains(toc)) {
                target.appendChild(toc);
            }
        },

        hasTocWidth: () => !!root().style.getPropertyValue('--wm-toc-width'),
        tocWidthVar: () => root().style.getPropertyValue('--wm-toc-width').trim(),
        applyTocWidth: (rem) => root().style.setProperty('--wm-toc-width', rem),
        tocLevel1Ids,
        backMatterStart: wikipediaBackMatterStart,
        markTocMeta,
        watchToc: improveTocTracking,

        onViewportResize(callback, visual) {
            window.addEventListener('resize', callback);

            if (visual && window.visualViewport) {
                window.visualViewport.addEventListener('resize', callback);
            }
        },

        /* ── environment ──────────────────────────────────────────────── */

        viewportWidth: getViewportWidth,
        rem: getRem,
        storageGet,
        storageSet,
        after: (ms, callback) => window.setTimeout(callback, ms),
        cancel: (timer) => window.clearTimeout(timer),
        frame: (callback) => { window.requestAnimationFrame(callback); }
    } satisfies Partial<OutlinePort>;
}
