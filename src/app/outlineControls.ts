// What the small features need from the outline. The outline feature supplies the real one;
// until it is wired in, the no-op below makes t / [ / ] / Home do nothing (and not swallow the key).

export interface OutlineControls {
    /** Open/close/focus the contents. Returns false when unavailable (key is left alone). */
    toggle(): boolean;
    /** Previous (-1) or next (1) section. Returns false when there are no sections. */
    step(direction: 1 | -1): boolean;
    /** Scroll to the top of the article. Returns false when there are no sections. */
    goHome(): boolean;
    /** True when the article has outline sections (the end-of-article block needs this). */
    hasSections(): boolean;
}

export const noOutlineControls: OutlineControls = {
    toggle: () => false,
    step: () => false,
    goHome: () => false,
    hasSections: () => false
};
