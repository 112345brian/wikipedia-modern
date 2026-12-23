// The outline's model: the article's sections and the panel's state. DOM-free; the page is
// reached through the OutlinePort.
import { scrollTop, stepOnward } from '../core/outline';
import type { OutlineHandlers, OutlinePort } from './outlinePort';

export const STORAGE_TOC_W = 'wm-toc-w';
export const STORAGE_TOC_PIN = 'wm-toc-pin';

export abstract class OutlineModel implements OutlineHandlers {
    /** Section ids in page order; the first ('') is everything above the first heading. */
    sections: string[] = [];
    open = false;
    pinned = false;
    pinPref: boolean;
    resizing = false;
    roomy = false;
    /** The section the last [ or ] went to. */
    private stepped: number | null = null;
    protected listenersAdded = false;

    constructor(protected readonly port: OutlinePort) {
        this.pinPref = port.storageGet(STORAGE_TOC_PIN) !== '0';
    }

    /** The object the page calls back into (the finished controller). */
    protected abstract readonly handlers: OutlineHandlers;

    abstract setOutlineOpen(open: boolean, options?: { focus?: boolean; restoreFocus?: boolean }): void;

    handleClick(): void {
        this.setOutlineOpen(!this.open, { focus: true });
    }

    build(root: unknown): void {
        if (this.port.alreadyBuilt()) {
            return;
        }

        const ids = this.port.collect(root);

        if (ids.length < 2) {
            this.sections = [];
            return;
        }

        this.sections = ids;
        this.port.mount(this.handlers);
    }

    // Measured when asked for: nothing on screen has to follow the headings around
    private tops(): number[] {
        return this.port.measureTops().map((top, i) => (i === 0 ? 0 : Math.max(0, top)));
    }

    goToSection(index: number, options?: { focus?: boolean }): void {
        const id = this.sections[index];

        if (id === undefined) {
            return;
        }

        this.port.pushSectionHistory(index === 0 ? null : id);
        this.port.scrollToY(scrollTop(this.tops()[index] as number, index === 0));

        if (options && options.focus) {
            this.port.focusHeading(index);
        }
    }

    stepSection(direction: 1 | -1): void {
        if (!this.sections.length) {
            return;
        }

        const target = stepOnward(this.tops(), this.port.viewport(), direction, this.stepped);

        if (target >= 0) {
            this.stepped = target;
            this.goToSection(target, { focus: true });
        }
    }
}
