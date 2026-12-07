// The rail's pointer and focus events: tips, hover-to-open, click-to-jump, remeasuring.
import type { RailNode } from '../core/outline';
import { HOVER_OPEN_MS, tipTop } from '../core/outlinePanel';
import type { NodeRef, OutlineHandlers } from './outlinePort';
import { RailModel, type SectionModel, type SubModel } from './outlineRail';

export abstract class RailEvents extends RailModel implements OutlineHandlers {
    abstract setOutlineOpen(open: boolean, options?: { focus?: boolean; restoreFocus?: boolean }): void;
    protected abstract scheduleOutlineClose(): void;
    protected abstract setPinned(pin: boolean): void;

    /* ── the rail's events ─────────────────────────────────────────────── */

    // Positions change with the window, with images loading and with anything that
    // grows or shrinks the page; remeasure on each, coalesced to one frame.
    remeasure(): void {
        if (this.scheduled) {
            return;
        }

        this.scheduled = true;
        this.port.frame(() => {
            this.scheduled = false;
            this.layoutOutline();
        });
    }

    scrolled(): void {
        this.updateOutline(false);
    }

    protected nodeFor(ref: NodeRef): RailNode | null {
        const nodes = this.layout ? this.layout.nodes : [];

        return nodes.find((n) => n.section === ref.section && n.sub === ref.sub) || null;
    }

    // The hover title for a tick. Not needed where its title is already printed beside it.
    protected showTip(ref: NodeRef | null): void {
        if (!ref) {
            return;
        }

        const node = this.nodeFor(ref);
        const rect = this.port.tickRect(ref);

        if (!node || !rect) {
            return;
        }

        if (this.labelsOn && node.labeled) {
            return;
        }

        const section = this.sections[ref.section] as SectionModel;
        const text = ref.sub !== null ? (section.subs[ref.sub] as SubModel).label : section.label;

        this.port.showTip(text, tipTop(rect.top, rect.height, this.port.viewport().height), ref);
    }

    tickOver(ref: NodeRef | null, onMetaGroup: boolean): void {
        const onMeta = (!!ref && (this.sections[ref.section] as SectionModel).meta) || onMetaGroup;

        this.showTip(ref);
        this.setOverMeta(onMeta);
    }

    tickLeave(): void {
        this.port.hideTip();
        this.setOverMeta(false);
    }

    tickClick(ref: NodeRef): void {
        if (ref.sub !== null) {
            this.goToSub(ref);
        } else {
            this.goToSection(ref.section);
        }
    }

    // Moving onto the back-matter block expands it into the full outline
    protected setOverMeta(over: boolean): void {
        if (over === this.overMeta) {
            return;
        }

        this.overMeta = over;
        this.hover = over;
        this.port.cancel(this.hoverTimer);

        if (over) {
            this.hoverTimer = this.port.after(HOVER_OPEN_MS, () => this.setOutlineOpen(true));
        } else {
            this.scheduleOutlineClose();
        }
    }

    handleFocus(): void {
        this.showTip({ section: this.currentIndex, sub: null });
    }

    handleBlur(): void {
        this.port.hideTip();
    }

    // Where the outline fits beside the text, the button pins it; otherwise it
    // opens and closes the overlay.
    handleClick(): void {
        if (this.pinFits()) {
            this.port.cancel(this.hoverTimer);
            this.setPinned(true);
            this.port.focusOutlinePanel();
        } else {
            this.setOutlineOpen(!this.open, { focus: true });
        }
    }

    handleEnter(): void {
        this.hover = true;
        this.port.cancel(this.hoverTimer);
        this.hoverTimer = this.port.after(HOVER_OPEN_MS, () => this.setOutlineOpen(true));
    }

    handleLeave(): void {
        this.hover = false;
        this.port.cancel(this.hoverTimer);
        this.scheduleOutlineClose();
    }

}
