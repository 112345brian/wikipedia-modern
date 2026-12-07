// Composition root: the only file that knows every feature. Each feature exposes
// `init<Name>(root)`; add one import and one call per feature below.
// The legacy wikipedia-modern.js is the behavioral reference until every feature is ported.
import { createOutlinePort } from './adapters/outlineDom';
import { getArticleRoot, onReady } from './adapters/platform';
import { initOutline, initVectorToc } from './app/outline';

const ROOT_FLAG = 'wikipediaModernJs';

function init(): void {
    const root = getArticleRoot();

    if (!root || document.documentElement.dataset[ROOT_FLAG]) {
        return;
    }

    document.documentElement.dataset[ROOT_FLAG] = 'true';

    // FEATURES — keep in the legacy init() order:
    // reading time, marginalia toggle, heading copy links, references, hashchange/target page,
    // bibliographies, quiet citations, margin hover cards, marginalia cards, margin figures,
    // inline tags, outline, article end, keyboard shortcuts, Vector TOC (roomy/back matter/tracking), banner killer.
    initOutline(root, createOutlinePort());
    // (article end, keyboard shortcuts go here; they use outlineApi from app/outline)
    initVectorToc();
}

onReady(init);
