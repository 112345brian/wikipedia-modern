// Composition root: the only file that knows every feature and wires them together.
// Order matches the legacy script's init().
import { initArticleEnd } from './adapters/articleEnd';
import { initBannerKiller, sweepBannerTop } from './adapters/banner';
import { initBibliographies } from './adapters/bibliography';
import { initHeadingCopyLinks } from './adapters/headingLinks';
import { initInlineTags } from './adapters/inlineTags';
import { initKeyboardShortcuts } from './adapters/keyboard';
import { fitMarginFigures, initMarginaliaToggle, initMarginFigures, initMarginHoverCards, initSidenotes } from './adapters/margin';
import { createOutlinePort } from './adapters/outlineDom';
import { getArticleRoot, onReady } from './adapters/platform';
import { initReadingTime } from './adapters/readingTime';
import { initVectorSideMenus } from './adapters/vectorSideMenus';
import { buildRefCard, initQuietCitations, initReferences } from './adapters/references';
import type { OutlineControls } from './app/outlineControls';
import { initOutline, initVectorToc, outlineApi } from './app/outline';

const ROOT_FLAG = 'wikipediaModernJs';

// What the keyboard shortcuts and the end-of-article block need from the outline.
const outline: OutlineControls = {
    toggle: () => outlineApi.toggle(),
    step: (direction) => {
        if (!outlineApi.hasSections()) {
            return false;
        }

        outlineApi.step(direction);
        return true;
    },
    goHome: () => {
        if (!outlineApi.hasSections()) {
            return false;
        }

        outlineApi.goTo(0, { focus: false });
        return true;
    },
    hasSections: () => outlineApi.hasSections()
};

function init(): void {
    const root = getArticleRoot();

    if (!root || document.documentElement.dataset[ROOT_FLAG]) {
        return;
    }

    document.documentElement.dataset[ROOT_FLAG] = 'true';

    const minutes = initReadingTime(root);

    initVectorSideMenus();
    initMarginaliaToggle();
    initHeadingCopyLinks(root);
    initReferences(root); // references + hashchange/target page
    initBibliographies(root, (li) => buildRefCard(li, li));
    initQuietCitations(root);
    initMarginHoverCards(root);
    initMarginFigures();

    const placeSidenotes = initSidenotes(root);

    outlineApi.onPinChange(() => {
        fitMarginFigures();
        placeSidenotes();
    });
    initInlineTags(root);
    initOutline(root, createOutlinePort());
    initArticleEnd(root, minutes, outline);
    initKeyboardShortcuts(outline);
    initVectorToc();
}

// The banner killer starts at once (legacy ran it at load, before the article exists)
// and sweeps again on DOM ready.
initBannerKiller();
onReady(() => {
    sweepBannerTop();
    init();
});
