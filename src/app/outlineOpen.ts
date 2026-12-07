// The titled panel opening and closing: overlay state, hover, focus, Escape, backdrop.
import { HOVER_CLOSE_MS } from '../core/outlinePanel';
import type { PanelHandlers } from './outlinePort';
import { RailEvents } from './outlineEvents';

export abstract class PanelOpen extends RailEvents implements PanelHandlers {
    abstract positionTocElements(): void;

    /* ── the titled panel ──────────────────────────────────────────────── */

    setOutlineOpen(open: boolean, options?: { focus?: boolean; restoreFocus?: boolean }): void {
        if (open && (!this.roomy || !this.port.panelPresent() || !this.port.hasHandle())) {
            return;
        }

        if (open === this.open) {
            if (open && options && options.focus) {
                this.port.focusOutlinePanel();
            }

            return;
        }

        this.open = open;
        this.port.setOpenState(open);
        this.port.hideTip();
        this.positionTocElements();

        if (open) {
            this.port.centerActiveItem();

            if (options && options.focus) {
                this.port.focusOutlinePanel();
            }
        } else if (this.port.focusInsideOutline() || (options && options.restoreFocus)) {
            this.port.focusHandle();
        }
    }

    protected scheduleOutlineClose(): void {
        this.port.cancel(this.hoverTimer);
        this.hoverTimer = this.port.after(HOVER_CLOSE_MS, () => {
            if (!this.open || this.hover || this.resizing || this.port.focusInsideOutline()) {
                return;
            }

            this.setOutlineOpen(false);
        });
    }

    closeOutline(): boolean {
        if (!this.open) {
            return false;
        }

        this.setOutlineOpen(false, { restoreFocus: this.port.focusInsideOutline() });
        return true;
    }

    toggleByKey(): boolean {
        if (!this.roomy || !this.port.hasHandle()) {
            return false;
        }

        if (this.pinned) {
            // Already beside the text: `t` moves focus into it, or back out
            if (this.port.focusInsideOutline()) {
                this.port.blurActive();
            } else {
                this.port.focusOutlinePanel();
            }
        } else if (this.open) {
            this.closeOutline();
        } else {
            this.setOutlineOpen(true, { focus: true });
        }

        return true;
    }

    // PanelHandlers
    closeBackdrop(): void {
        this.closeOutline();
    }

    escape(): boolean {
        return this.closeOutline();
    }

    pointerOutside(): void {
        if (this.open) {
            this.closeOutline();
        }
    }

    panelEnter(): void {
        this.hover = true;
        this.port.cancel(this.hoverTimer);
    }

    panelLeave(): void {
        this.hover = false;
        this.scheduleOutlineClose();
    }

    panelFocusOut(): void {
        this.port.after(0, () => {
            if (this.open && !this.port.focusInsideOutline() && !this.hover && !this.resizing) {
                this.setOutlineOpen(false);
            }
        });
    }

    // Jumping to a section from the panel puts it away
    panelLinkClick(): void {
        this.port.after(0, () => this.setOutlineOpen(false));
    }

    pinClicked(): void {
        this.setPinned(!this.pinned);
    }

}
