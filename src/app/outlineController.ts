// Vector TOC placement and tracking, on top of the rail and the panel.
import { backMatterStart } from '../core/backMatter';
import { shouldUseRoomyToc } from '../core/outlinePanel';
import { validTocWidth } from '../core/tocWidth';
import { PinResize } from './outlinePin';
import { STORAGE_TOC_W } from './outlineRail';

export class Controller extends PinResize {
    protected readonly handlers = this;

    /* ── Vector TOC placement ──────────────────────────────────────────── */

    placeVectorToc(): void {
        const roomy = shouldUseRoomyToc(this.port.viewportWidth());

        this.roomy = roomy;
        this.port.placeVectorToc(roomy);

        if (roomy && this.port.hasVectorToc()) {
            this.initTocEnhancements();
        } else {
            // Outside the roomy layout there is no panel, and no resizer to focus or drag.
            if (this.open) {
                this.setOutlineOpen(false);
            }

            this.port.removeResizer();
            this.port.setOverlay(false);

            // Drop pinned state left over from the roomy layout (classes and the flag),
            // so a window shrunk below the breakpoint ends up exactly as a fresh load there
            this.positionTocElements();
        }
    }

    keepVectorTocRoomy(): void {
        if (!this.port.hasVectorToc()) {
            return;
        }

        this.placeVectorToc();
        this.port.onViewportResize(() => this.placeVectorToc(), true);
    }

    protected initTocEnhancements(): void {
        // Don't clobber a width the user is mid-drag on, or one already applied.
        if (!this.port.hasTocWidth()) {
            this.port.applyTocWidth(validTocWidth(this.port.storageGet(STORAGE_TOC_W), this.port.rem()));
        }

        this.port.createResizer(this);
        this.port.wireBackdrop(this);
        this.port.createPinButton(this);
        this.positionTocElements();

        if (!this.listenersAdded) {
            this.listenersAdded = true;
            this.port.onViewportResize(() => this.positionTocElements(), false);
        }
    }

    // Split Vector's own list: from the first back-matter entry on, mark the entries
    // and put a heading ahead of them. Safe to run again.
    markTocBackMatter(): void {
        const from = backMatterStart(this.port.tocLevel1Ids());

        if (from > 0) {
            this.port.markTocMeta(from);
        }
    }

    improveTocTracking(): void {
        this.port.watchToc(() => this.outlineVisible());
    }
}
