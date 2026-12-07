// Assembles the OutlinePort the controller in app/outline.ts talks to, from the
// rail, panel, resize and Vector-TOC parts.
import type { OutlinePort } from '../app/outlinePort';
import { createPanelDom } from './outlinePanelDom';
import { createRailDom } from './outlineRailDom';
import { createResizeDom } from './outlineResizeDom';
import { createVectorDom } from './outlineVectorDom';

export function createOutlinePort(): OutlinePort {
    const panel = createPanelDom();

    return {
        ...createRailDom(),
        ...panel,
        ...createResizeDom(panel.updatePinButton),
        ...createVectorDom()
    };
}
