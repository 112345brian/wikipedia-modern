// The rail's model: sections, their measured extents, the laid-out ticks, and which
// section is being read. DOM-free; the page is reached through the OutlinePort.
import { backMatterStart } from '../core/backMatter';
import {
    currentSectionIndex, currentSubIndex, formatPercent, layoutRail, readingPoint, scrollTop,
    sectionBounds, stepTarget, subBounds, tickProgress, type RailLayout, type RailNode, type RailSection
} from '../core/outline';
import { labelRoom, showLabels } from '../core/outlinePanel';
import type { NodeRef, OutlineHandlers, OutlinePort, SectionSeed } from './outlinePort';

export const STORAGE_TOC_W = 'wm-toc-w';
export const STORAGE_TOC_PIN = 'wm-toc-pin';


export interface SubModel {
    id: string;
    label: string;
    y0: number;
    y1: number;
}

export interface SectionModel {
    id: string;
    label: string;
    y0: number;
    y1: number;
    subs: SubModel[];
    meta: boolean;
}


export abstract class RailModel {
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
    protected hoverTimer = 0;
    protected overMeta = false;
    protected scheduled = false;
    protected listenersAdded = false;
    protected built = false;

    constructor(protected readonly port: OutlinePort) {
        this.pinPref = port.storageGet(STORAGE_TOC_PIN) !== '0';
    }

    /** Whether the titled panel would fit pinned beside the text (decided with the panel's width). */
    abstract pinFits(): boolean;

    /** The object the page calls back into (the finished controller). */
    protected abstract readonly handlers: OutlineHandlers;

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
        this.port.mount(seeds, this.metaFrom, this.handlers);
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
    protected placeLabels(): void {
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

    protected layoutRailSlots(): void {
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

    protected updateHandleLabel(): void {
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

    protected goToSub(ref: NodeRef): void {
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

}
