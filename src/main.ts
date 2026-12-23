// Composition root: the only file that knows every feature and wires them together.
// Order matches the legacy script's init().
import { initArticleEnd } from './adapters/articleEnd';
import { initBibliographies } from './adapters/bibliography';
import { initFitWide } from './adapters/fitWide';
import { initHeadingCopyLinks } from './adapters/headingLinks';
import { initInlineTags } from './adapters/inlineTags';
import { initKeyboardShortcuts } from './adapters/keyboard';
import { initMajorFigures } from './adapters/majorFigures';
import { fitMarginFigures, initMarginaliaToggle, initMarginFigures, initMarginHoverCards, initSidenotes } from './adapters/margin';
import { createOutlinePort } from './adapters/outlineDom';
import { getArticleRoot, onContentReplaced, onReady } from './adapters/platform';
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

/** What is added to the article's own content, and so has to be added again when it is replaced. */
function decorate(root: Element): void {
    initHeadingCopyLinks(root);
    initReferences(root); // references + hashchange/target page
    initBibliographies(root, (li) => buildRefCard(li, li));
    initQuietCitations(root);
    initMajorFigures(root);
    initFitWide(root);
}

function init(): void {
    const root = getArticleRoot();

    if (!root || document.documentElement.dataset[ROOT_FLAG]) {
        return;
    }

    document.documentElement.dataset[ROOT_FLAG] = 'true';

    const minutes = initReadingTime(root);

    initVectorSideMenus();
    initMarginaliaToggle();
    decorate(root);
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

    // the outline and margin notes keep what they built: those want a reload
    onContentReplaced(root, (next) => {
        decorate(next);
        initInlineTags(next);
    });
}

onReady(init);
