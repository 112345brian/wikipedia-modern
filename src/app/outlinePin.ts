// Pinning the panel beside the text, its width (drag, keys, stored), and its placement.
import {
    clampPanelWidth, decidePin, gutterPx as gutterOf, needsOverlay, panelWidthPx as panelWidthOf,
    pinFits as pinFitsOf, remString
} from '../core/outlinePanel';
import type { ResizerHandlers } from './outlinePort';
import { PanelOpen } from './outlineOpen';
import { STORAGE_TOC_PIN, STORAGE_TOC_W } from './outlineRail';

export const pinListeners: Array<() => void> = [];

export abstract class PinResize extends PanelOpen implements ResizerHandlers {
    /* ── pinning, width, placement ─────────────────────────────────────── */

    protected panelWidthPx(): number {
        return panelWidthOf(parseFloat(this.port.tocWidthVar()), this.port.rem());
    }

    protected gutterPx(): number {
        return gutterOf(this.port.viewportWidth(), this.port.rem());
    }

    pinFits(): boolean {
        return pinFitsOf(this.panelWidthPx(), this.gutterPx());
    }

    outlineVisible(): boolean {
        return this.open || this.pinned;
    }

    protected updatePinButton(): void {
        this.port.updatePinButton(this.pinned);
        this.updateHandleLabel();
    }

    protected setPinned(pin: boolean): void {
        this.pinPref = pin;
        this.port.storageSet(STORAGE_TOC_PIN, pin ? '1' : '0');
        this.positionTocElements();
        pinListeners.forEach((listener) => listener());

        if (!pin && this.port.hasHandle()) {
            this.port.focusHandle();
        }
    }

    // ResizerHandlers
    setWidthPx(px: number, persist: boolean): void {
        const clamped = clampPanelWidth(px, this.pinned, this.gutterPx(), this.port.rem());

        this.port.applyTocWidth(remString(clamped, this.port.rem()));
        this.positionTocElements();
        pinListeners.forEach((listener) => listener()); // the room beside the text changed

        if (persist) {
            this.port.storageSet(STORAGE_TOC_W, this.port.tocWidthVar());
        }
    }

    dragStart(): void {
        this.resizing = true;
        this.port.setResizingClass(true);
    }

    dragEnd(): void {
        this.resizing = false;
        this.port.setResizingClass(false);
        pinListeners.forEach((listener) => listener()); // measure once more, at rest

        const val = this.port.tocWidthVar();

        if (val) {
            this.port.storageSet(STORAGE_TOC_W, val);
        }
    }

    // The text column is centered and never moves; if the open panel would reach
    // it, the panel floats above the text on a backdrop instead.
    positionTocElements(): void {
        if (!this.port.panelPresent() || !this.roomy) {
            this.port.clearPinClasses();
            this.pinned = false;
            return;
        }

        // Pinning needs room beside the text; the width the panel would have is
        // known from its CSS variable even while it is hidden.
        const decision = decidePin({ pref: this.pinPref, fits: this.pinFits(), resizing: this.resizing, wasPinned: this.pinned });

        if (decision.pinned !== this.pinned) {
            this.pinned = decision.pinned;
            this.port.setPinClasses(decision.pinned, decision.fits);

            if (decision.pinned && this.open) {
                this.setOutlineOpen(false);
            }

            if (decision.pinned) {
                this.port.centerActiveItem();
            }
        }

        this.port.setPinClasses(this.pinned, decision.fits);
        this.updatePinButton();
        this.placeLabels();

        const rect = this.port.panelRect();

        this.port.setOverlay(!!rect && needsOverlay(this.open, this.pinned, rect.right, this.port.contentLeft(), this.port.rem()));

        if (rect) {
            this.port.setResizerValue(Math.round(rect.width));
        }
    }

}
