// The outline feature's public face: `initOutline`/`initVectorToc` for main.ts and
// `outlineApi` for the features that need its state (keyboard shortcuts, margin figures).
// The work is in outlineModel / outlineOpen / outlinePin / outlineController.
import { Controller } from './outlineController';
import { pinListeners } from './outlinePin';
import type { OutlinePort } from './outlinePort';

export { STORAGE_TOC_PIN, STORAGE_TOC_W } from './outlineModel';

/** What other features (keyboard shortcuts, margin figures) need from the outline. */
export interface OutlineApi {
    /** Whether the outline has sections to navigate (gates `[`, `]` and Home). */
    hasSections(): boolean;
    /**
     * `t`: pinned → focus into or out of the panel; open → close; else open with focus.
     * Returns false (key not handled, don't preventDefault) outside the roomy layout or without a Contents button.
     */
    toggle(): boolean;
    /** `[` / `]`. */
    step(direction: 1 | -1): void;
    /** Home: jump to a section (0 = the top). */
    goTo(index: number, options?: { focus?: boolean }): void;
    isPinned(): boolean;
    isOpen(): boolean;
    /** Close the open overlay (Escape); false when it was not open. */
    close(): boolean;
    /** Called after the pinned preference is toggled, e.g. to refit margin figures. */
    onPinChange(listener: () => void): void;
}

let controller: Controller | null = null;

export const outlineApi: OutlineApi = {
    hasSections: () => !!controller && controller.sections.length > 0,
    toggle: () => (controller ? controller.toggleByKey() : false),
    step: (d) => { if (controller) { controller.stepSection(d); } },
    goTo: (i, o) => { if (controller) { controller.goToSection(i, o); } },
    isPinned: () => !!controller && controller.pinned,
    isOpen: () => !!controller && controller.open,
    close: () => (controller ? controller.closeOutline() : false),
    onPinChange: (listener) => { pinListeners.push(listener); }
};


/* ── entry points, in the legacy init() order ──────────────────────────── */

/** Build the outline from the article's headings (legacy `buildOutline`). */
export function initOutline(root: unknown, port: OutlinePort): void {
    // A second run on an already-built page keeps the live controller (the page guard is the DOM itself)
    if (!controller || !port.alreadyBuilt()) {
        controller = new Controller(port);
    }

    controller.build(root);
}

/** Legacy `keepVectorTocRoomy`, `markTocBackMatter`, `improveTocTracking`; call after the keyboard shortcuts. */
export function initVectorToc(): void {
    if (!controller) {
        return;
    }

    controller.keepVectorTocRoomy();
    controller.markTocBackMatter();
    controller.improveTocTracking();
}
