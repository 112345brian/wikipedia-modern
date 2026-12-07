// What the outline controller needs from the page. Implemented in adapters/outlineDom.ts;
// the controller (app/outline.ts) never sees an element, only these numbers and callbacks.

export interface SectionSeed {
    id: string;
    label: string;
    subs: { id: string; label: string }[];
}

/** A tick on the rail: a section (`sub` null) or one of its subsections. */
export interface NodeRef {
    section: number;
    sub: number | null;
}

export interface PageMeasure {
    /** Absolute top of each section's heading (index 0 ignored). */
    tops: number[];
    /** Absolute top of each section's subsection headings. */
    subTops: number[][];
    total: number;
}

export interface RailMeasure {
    height: number;
    lineH: number;
    /** Rendered height of each section's title (0 when it has none). */
    labelHeights: number[];
}

export interface ViewportInfo {
    scrollY: number;
    height: number;
    scrollHeight: number;
}

export interface TickState {
    ref: NodeRef;
    pct: string;
    current: boolean;
}

export interface OutlineHandlers {
    remeasure(): void;
    scrolled(): void;
    tickOver(ref: NodeRef | null, onMetaGroup: boolean): void;
    tickLeave(): void;
    tickClick(ref: NodeRef): void;
    handleFocus(): void;
    handleBlur(): void;
    handleClick(): void;
    handleEnter(): void;
    handleLeave(): void;
}

export interface PanelHandlers {
    closeBackdrop(): void;
    /** Escape pressed: true when the outline was open and is now closing. */
    escape(): boolean;
    /** A pointer went down outside both the panel and the rail. */
    pointerOutside(): void;
    panelEnter(): void;
    panelLeave(): void;
    panelFocusOut(): void;
    panelLinkClick(): void;
    pinClicked(): void;
}

export interface ResizerHandlers {
    setWidthPx(px: number, persist: boolean): void;
    dragStart(): void;
    dragEnd(): void;
}

export interface OutlinePort {
    /* page model */
    alreadyBuilt(): boolean;
    collect(root: unknown): SectionSeed[];
    mount(seeds: readonly SectionSeed[], metaFrom: number, handlers: OutlineHandlers): void;
    measurePage(): PageMeasure;
    measureRail(): RailMeasure;
    viewport(): ViewportInfo;
    contentLeft(): number | null;

    /* rail */
    setLabelsOn(on: boolean, roomPx: number): void;
    applyRail(layout: import('../core/outline').RailLayout): void;
    applyTicks(states: readonly TickState[], force: boolean): void;
    setHandleLabel(label: string, pinHint: boolean): void;
    showTip(text: string, top: number, ref: NodeRef): boolean;
    tickRect(ref: NodeRef): { top: number; height: number } | null;
    hideTip(): void;

    /* navigation */
    scrollToY(top: number): void;
    replaceHash(id: string | null): void;
    focusHeading(ref: NodeRef): void;

    /* panel */
    panelPresent(): boolean;
    hasHandle(): boolean;
    focusInsideOutline(): boolean;
    blurActive(): void;
    focusOutlinePanel(): void;
    centerActiveItem(): void;
    focusHandle(): void;
    setOpenState(open: boolean): void;
    wireBackdrop(handlers: PanelHandlers): void;
    panelRect(): { right: number; width: number } | null;
    setPinClasses(pinned: boolean, fits: boolean): void;
    clearPinClasses(): void;
    setOverlay(on: boolean): void;
    setResizerValue(px: number): void;
    setResizingClass(on: boolean): void;
    updatePinButton(pinned: boolean): void;

    /* vector toc */
    hasVectorToc(): boolean;
    placeVectorToc(roomy: boolean): void;
    removeResizer(): void;
    createResizer(handlers: ResizerHandlers): void;
    createPinButton(handlers: PanelHandlers): void;
    hasTocWidth(): boolean;
    tocWidthVar(): string;
    applyTocWidth(rem: string): void;
    tocLevel1Ids(): string[];
    /** Index of the first back-matter entry among section ids, or -1 (the site decides which names count). */
    backMatterStart(ids: readonly string[]): number;
    markTocMeta(from: number): void;
    watchToc(isVisible: () => boolean): void;
    /** Window resize, and (with `visual`) the visual viewport's resize too. */
    onViewportResize(callback: () => void, visual: boolean): void;

    /* environment */
    viewportWidth(): number;
    rem(): number;
    storageGet(key: string): string | null;
    storageSet(key: string, value: string): void;
    after(ms: number, callback: () => void): number;
    frame(callback: () => void): void;
    cancel(timer: number): void;
}
