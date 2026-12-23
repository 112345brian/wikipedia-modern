// What the outline controller needs from the page. Implemented in adapters/outlineDom.ts;
// the controller (app/outline.ts) never sees an element, only these numbers and callbacks.

export interface ViewportInfo {
    scrollY: number;
    height: number;
    scrollHeight: number;
}

export interface OutlineHandlers {
    /** The Contents button was pressed. */
    handleClick(): void;
}

export interface PanelHandlers {
    closeBackdrop(): void;
    /** Escape pressed: true when the outline was open and is now closing. */
    escape(): boolean;
    /** A pointer went down outside both the panel and the rail. */
    pointerOutside(): void;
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
    /** Section ids, the first ('') standing for the top of the page. */
    collect(root: unknown): string[];
    /** Add the Contents button. */
    mount(handlers: OutlineHandlers): void;
    /** Absolute top of each section's heading (index 0 ignored). */
    measureTops(): number[];
    viewport(): ViewportInfo;
    contentLeft(): number | null;

    /* navigation */
    scrollToY(top: number): void;
    pushSectionHistory(id: string | null): void;
    focusHeading(section: number): void;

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
    /** The window's width in rem, as media queries count it. */
    viewportRem(): number;
    rem(): number;
    storageGet(key: string): string | null;
    storageSet(key: string, value: string): void;
    after(ms: number, callback: () => void): number;
}
