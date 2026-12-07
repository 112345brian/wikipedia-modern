// The outline feature: a rail of ticks (the section model), Vector's titled TOC as an
// overlay or pinned column, and the placement/tracking of Vector's own TOC.
// All page access goes through the OutlinePort; nothing here touches the DOM.
import { backMatterStart } from '../core/backMatter';
import {
    currentSectionIndex, currentSubIndex, formatPercent, layoutRail, readingPoint, scrollTop,
    sectionBounds, stepTarget, subBounds, tickProgress, type RailLayout, type RailNode, type RailSection
} from '../core/outline';
import {
    clampPanelWidth, decidePin, gutterPx as gutterOf, HOVER_CLOSE_MS, HOVER_OPEN_MS, labelRoom, needsOverlay,
    panelWidthPx as panelWidthOf, pinFits as pinFitsOf, remString, shouldUseRoomyToc, showLabels, tipTop
} from '../core/outlinePanel';
import { validTocWidth } from '../core/tocWidth';
import type {
    NodeRef, OutlineHandlers, OutlinePort, PanelHandlers, ResizerHandlers, SectionSeed
} from './outlinePort';

export const STORAGE_TOC_W = 'wm-toc-w';
export const STORAGE_TOC_PIN = 'wm-toc-pin';

interface SubModel {
    id: string;
    label: string;
    y0: number;
    y1: number;
}

interface SectionModel {
    id: string;
    label: string;
    y0: number;
    y1: number;
    subs: SubModel[];
    meta: boolean;
}

/** What other features (keyboard shortcuts, article end, margin figures) need from the outline. */
export interface OutlineApi {
    /** Whether the outline has sections to navigate (gates `[`, `]`, Home and the article-end block). */
    hasSections(): boolean;
    /**
     * `t`: pinned → focus into or out of the panel; open → close; else open with focus.
     * Returns false (key not handled, don't preventDefault) outside the roomy layout or without a rail.
     */
    toggle(): boolean;
    /** `[` / `]`. */
    step(direction: 1 | -1): void;
    /** Home / "Back to top": jump to a section (0 = the top). */
    goTo(index: number, options?: { focus?: boolean }): void;
    isPinned(): boolean;
    isOpen(): boolean;
    /** Close the open overlay (Escape); false when it was not open. */
    close(): boolean;
    /** Remeasure the rail now (call after something else changes the page's height). */
    relayout(): void;
    /** Called after the pinned preference is toggled, e.g. to refit margin figures. */
    onPinChange(listener: () => void): void;
}

const pinListeners: Array<() => void> = [];
let controller: Controller | null = null;

export const outlineApi: OutlineApi = {
    hasSections: () => !!controller && controller.sections.length > 0,
    toggle: () => (controller ? controller.toggleByKey() : false),
    step: (d) => { if (controller) { controller.stepSection(d); } },
    goTo: (i, o) => { if (controller) { controller.goToSection(i, o); } },
    isPinned: () => !!controller && controller.pinned,
    isOpen: () => !!controller && controller.open,
    close: () => (controller ? controller.closeOutline() : false),
    relayout: () => { if (controller) { controller.layoutOutline(); } },
    onPinChange: (listener) => { pinListeners.push(listener); }
};

class Controller implements OutlineHandlers, PanelHandlers, ResizerHandlers {
    sections: SectionModel[] = [];
    metaFrom = -1;
    total = 0;
    layout: RailLayout | null = null;
    currentIndex = 0;
    open = false;
    pinned = false;
    pinPref: boolean;
    hover = false;
    resizing = false;
    roomy = false;
    labelsOn = false;
    private hoverTimer = 0;
    private overMeta = false;
    private scheduled = false;
    private listenersAdded = false;
    private built = false;

    constructor(readonly port: OutlinePort) {
        this.pinPref = port.storageGet(STORAGE_TOC_PIN) !== '0';
    }

    /* ── section model ─────────────────────────────────────────────────── */

    build(root: unknown): void {
        if (this.port.alreadyBuilt()) {
            return;
        }

        const seeds = this.port.collect(root);

        if (seeds.length < 2) {
            this.sections = [];
            return;
        }

        const metaFrom = backMatterStart(seeds.map((s) => s.id));

        this.metaFrom = metaFrom > 0 ? metaFrom : -1;
        this.sections = seeds.map((s: SectionSeed, i) => ({
            id: s.id,
            label: s.label,
            y0: 0,
            y1: 0,
            subs: s.subs.map((sub) => ({ id: sub.id, label: sub.label, y0: 0, y1: 0 })),
            meta: metaFrom > 0 && i >= metaFrom
        }));
        this.port.mount(seeds, this.metaFrom, this);
        this.built = true;
        this.layoutOutline();
    }

    layoutOutline(): void {
        if (!this.sections.length || !this.built) {
            return;
        }

        const m = this.port.measurePage();
        const total = Math.max(1, m.total);
        const bounds = sectionBounds(m.tops, total);

        this.sections.forEach((section, i) => {
            const b = bounds[i] as { y0: number; y1: number };

            section.y0 = b.y0;
            section.y1 = b.y1;
        });
        this.sections.forEach((section, i) => {
            const sb = subBounds(m.subTops[i] || [], section);

            section.subs.forEach((sub, k) => {
                const b = sb[k] as { y0: number; y1: number };

                sub.y0 = b.y0;
                sub.y1 = b.y1;
            });
        });

        this.total = total;
        this.placeLabels();
        this.layoutRailSlots();
        this.updateOutline(true);
    }

    // Titles sit beside their ticks. They only show where the gutter is wide enough
    // to hold them (and the panel isn't pinned).
    private placeLabels(): void {
        if (!this.sections.length || !this.built) {
            return;
        }

        const room = labelRoom(this.port.contentLeft());
        const show = showLabels(this.roomy, this.pinned, room);

        this.labelsOn = show;
        this.port.setLabelsOn(show, Math.floor(room));

        if (!show || !this.total) {
            return;
        }

        this.layoutRailSlots();
    }

    private layoutRailSlots(): void {
        if (!this.sections.length || !this.built || !this.total) {
            return;
        }

        const rail = this.port.measureRail();
        const sections: RailSection[] = this.sections.map((s, i) => ({
            y0: s.y0,
            y1: s.y1,
            subs: s.subs.map((sub) => ({ y0: sub.y0, y1: sub.y1 })),
            labelH: rail.labelHeights[i] || 0
        }));

        this.layout = layoutRail({
            sections,
            height: rail.height,
            total: this.total,
            currentIndex: this.currentIndex,
            labelsOn: this.labelsOn,
            lineH: rail.lineH,
            metaFrom: this.metaFrom
        });
        this.port.applyRail(this.layout);
    }

    updateOutline(force: boolean): void {
        if (!this.sections.length || !this.total) {
            return;
        }

        const v = this.port.viewport();
        const maxScroll = v.scrollHeight - v.height;
        const { line, probe } = readingPoint(v.scrollY, v.height, maxScroll);
        const index = currentSectionIndex(this.sections.map((s) => s.y0), probe, v.scrollY, maxScroll);
        const changed = index !== this.currentIndex;

        if (changed || force) {
            this.currentIndex = index;
            this.updateHandleLabel();
        }

        // The section being read opens out into its subsections (and the rest shrink to fit)
        if (changed && this.layout) {
            this.layoutRailSlots();
        }

        const current = this.sections[index] as SectionModel;
        const curSub = currentSubIndex(current.subs.map((s) => s.y0), probe);
        const expanded = !!this.layout && this.layout.expanded === index;
        const nodes: RailNode[] = this.layout ? this.layout.nodes : [];

        this.port.applyTicks(nodes.map((node) => ({
            ref: { section: node.section, sub: node.sub },
            pct: formatPercent(tickProgress(line, node.y0, node.y1)),
            current: node.section === index && (node.sub !== null ? curSub === node.sub : (!expanded || curSub < 0))
        })), force);
    }

    private updateHandleLabel(): void {
        const section = this.sections[this.currentIndex];

        if (!section || !this.built) {
            return;
        }

        this.port.setHandleLabel(section.label, this.pinFits() && !this.pinned);
    }

    goToSection(index: number, options?: { focus?: boolean }): void {
        const section = this.sections[index];

        if (!section) {
            return;
        }

        this.port.scrollToY(scrollTop(section.y0, index === 0));
        this.port.replaceHash(index === 0 ? null : section.id);

        if (options && options.focus) {
            this.port.focusHeading({ section: index, sub: null });
        }
    }

    private goToSub(ref: NodeRef): void {
        const sub = (this.sections[ref.section] as SectionModel).subs[ref.sub as number] as SubModel;

        this.port.scrollToY(scrollTop(sub.y0, false));
        this.port.replaceHash(sub.id);
    }

    stepSection(direction: 1 | -1): void {
        if (!this.sections.length) {
            return;
        }

        const target = stepTarget(this.sections.map((s) => s.y0), this.port.viewport().scrollY, direction);

        if (target >= 0) {
            this.goToSection(target, { focus: true });
        }
    }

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

    private nodeFor(ref: NodeRef): RailNode | null {
        const nodes = this.layout ? this.layout.nodes : [];

        return nodes.find((n) => n.section === ref.section && n.sub === ref.sub) || null;
    }

    // The hover title for a tick. Not needed where its title is already printed beside it.
    private showTip(ref: NodeRef | null): void {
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
    private setOverMeta(over: boolean): void {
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

    private scheduleOutlineClose(): void {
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

    /* ── pinning, width, placement ─────────────────────────────────────── */

    private panelWidthPx(): number {
        return panelWidthOf(parseFloat(this.port.tocWidthVar()), this.port.rem());
    }

    private gutterPx(): number {
        return gutterOf(this.port.viewportWidth(), this.port.rem());
    }

    pinFits(): boolean {
        return pinFitsOf(this.panelWidthPx(), this.gutterPx());
    }

    outlineVisible(): boolean {
        return this.open || this.pinned;
    }

    private updatePinButton(): void {
        this.port.updatePinButton(this.pinned);
        this.updateHandleLabel();
    }

    private setPinned(pin: boolean): void {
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
        const clamped = clampPanelWidth(px, this.pinned, this.gutterPx());

        this.port.applyTocWidth(remString(clamped, this.port.rem()));
        this.positionTocElements();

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

        this.port.setOverlay(!!rect && needsOverlay(this.open, this.pinned, rect.right, this.port.contentLeft()));

        if (rect) {
            this.port.setResizerValue(Math.round(rect.width));
        }
    }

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

    private initTocEnhancements(): void {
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

/* ── entry points, in the legacy init() order ──────────────────────────── */

/** Build the rail from the article's headings (legacy `buildOutline`). */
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
