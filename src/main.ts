// Composition root: the only file that knows every feature. Each feature exposes
// `init<Name>(root)`; add one import and one call per feature below.
// The legacy wikipedia-modern.js is the behavioral reference until every feature is ported.
import { noOutlineControls } from './app/outlineControls';
import { initArticleEnd } from './adapters/articleEnd';
import { initBannerKiller, sweepBannerTop } from './adapters/banner';
import { initBibliographies } from './adapters/bibliography';
import { initHeadingCopyLinks } from './adapters/headingLinks';
import { initInlineTags } from './adapters/inlineTags';
import { initKeyboardShortcuts } from './adapters/keyboard';
import { initMarginaliaCards, initMarginaliaToggle, initMarginFigures, initMarginHoverCards } from './adapters/margin';
import { getArticleRoot, onReady } from './adapters/platform';
import { initReadingTime } from './adapters/readingTime';
import { initQuietCitations, initReferences } from './adapters/references';
import { createOutlinePort } from './adapters/outlineDom';
import { getArticleRoot, onReady } from './adapters/platform';
import { initOutline, initVectorToc } from './app/outline';

const ROOT_FLAG = 'wikipediaModernJs';

// TODO(merge): replace with the outline feature's OutlineControls.
const outline = noOutlineControls;

function init(): void {
    const root = getArticleRoot();

    if (!root || document.documentElement.dataset[ROOT_FLAG]) {
        return;
    }

    document.documentElement.dataset[ROOT_FLAG] = 'true';

    const minutes = initReadingTime(root);

    initHeadingCopyLinks(root);
    initBibliographies(root); // TODO(merge): pass the references feature's card builder
    initInlineTags(root);
    initArticleEnd(root, minutes, outline);
    initKeyboardShortcuts(outline);
    initMarginaliaToggle();
    initMarginHoverCards(root);
    initMarginaliaCards(root);
    initMarginFigures();

    // FEATURES — keep in the legacy init() order:
    // reading time, marginalia toggle, heading copy links, references, hashchange/target page,
    // bibliographies, quiet citations, margin hover cards, marginalia cards, margin figures,
    // inline tags, outline, article end, keyboard shortcuts, Vector TOC (roomy/back matter/tracking), banner killer.
    initReferences(root); // references + hashchange/target page
    // bibliographies go here, then:
    initQuietCitations(root);
    initOutline(root, createOutlinePort());
    // (article end, keyboard shortcuts go here; they use outlineApi from app/outline)
    initVectorToc();
}

// The banner killer starts at once (legacy ran it at load, before the article exists)
// and sweeps again on DOM ready.
initBannerKiller();
onReady(() => {
    sweepBannerTop();
    init();
});
