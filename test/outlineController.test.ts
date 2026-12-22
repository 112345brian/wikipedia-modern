import { beforeEach, describe, expect, it } from 'vitest';
import { initOutline, initVectorToc, outlineApi } from '../src/app/outline';
import { backMatterStart } from '../src/core/backMatter';
import { STAND_IN } from '../src/core/outline';
import { acme } from './helpers/acmeProfile';
import type { OutlineHandlers, OutlinePort, PanelHandlers, ResizerHandlers } from '../src/app/outlinePort';

interface Fake {
    port: OutlinePort;
    log: string[];
    store: Record<string, string>;
    timers: Array<() => void>;
    state: { scrollY: number; viewportW: number; widthVar: string; panel: boolean; focusInside: boolean };
    handlers?: OutlineHandlers;
    panelHandlers?: PanelHandlers;
    resizer?: ResizerHandlers;
}

function makeFake(ids: string[]): Fake {
    const f = { log: [], store: {}, timers: [], state: { scrollY: 0, viewportW: 1600, widthVar: '', panel: true, focusInside: false } } as unknown as Fake;
    const noop = (): void => { /* */ };
    const port: Partial<OutlinePort> = {
        alreadyBuilt: () => false,
        collect: () => ids.map((id) => ({ id, label: id || 'Top', subs: [] })),
        mount: (_s, _m, h) => { f.handlers = h; },
        measurePage: () => ({ tops: ids.map((_, i) => i * 1000), subTops: ids.map(() => []), total: ids.length * 1000 }),
        measureRail: () => ({ height: 600, lineH: 16 }),
        viewport: () => ({ scrollY: f.state.scrollY, height: 800, scrollHeight: ids.length * 1000 }),
        contentLeft: () => 260,
        setLabelsOn: noop, applyRail: noop, applyTicks: noop,
        setHandleLabel: (l) => f.log.push('label:' + l),
        showTip: () => true, tickRect: () => ({ top: 0, height: 10 }), hideTip: noop,
        scrollToY: (y) => f.log.push('scroll:' + y),
        pushSectionHistory: (id) => f.log.push('hash:' + id),
        focusHeading: (r) => f.log.push('focus:' + r.section),
        panelPresent: () => f.state.panel, hasHandle: () => true,
        focusInsideOutline: () => f.state.focusInside, blurActive: () => f.log.push('blur'),
        focusOutlinePanel: () => f.log.push('focusPanel'), centerActiveItem: noop,
        focusHandle: () => f.log.push('focusHandle'),
        setOpenState: (o) => f.log.push('open:' + o),
        wireBackdrop: (h) => { f.panelHandlers = h; },
        panelRect: () => ({ right: 250, width: 224 }),
        setPinClasses: (p, fits) => f.log.push('pin:' + p + ':' + fits),
        clearPinClasses: () => f.log.push('clearPin'),
        setOverlay: (o) => f.log.push('overlay:' + o),
        setResizerValue: noop, setResizingClass: noop, updatePinButton: noop,
        hasVectorToc: () => true,
        placeVectorToc: (r) => f.log.push('place:' + r),
        removeResizer: noop,
        createResizer: (h) => { f.resizer = h; },
        createPinButton: (h) => { f.panelHandlers = h; },
        hasTocWidth: () => !!f.state.widthVar,
        tocWidthVar: () => f.state.widthVar,
        applyTocWidth: (r) => { f.state.widthVar = r; },
        tocLevel1Ids: () => ids.slice(1), backMatterStart: (xs) => backMatterStart(xs, acme.backMatter), markTocMeta: (n) => f.log.push('meta:' + n),
        watchToc: noop, onViewportResize: noop,
        viewportWidth: () => f.state.viewportW, viewportRem: () => f.state.viewportW / 16, rem: () => 16,
        storageGet: (k) => f.store[k] ?? null, storageSet: (k, v) => { f.store[k] = v; },
        after: (_ms, cb) => f.timers.push(cb), frame: (cb) => { cb(); }
    };

    f.port = port as OutlinePort;
    return f;
}

const ids = ['', 'History', 'Geography', 'Endnotes'];
let fake: Fake;

beforeEach(() => {
    fake = makeFake(ids);
    initOutline({}, fake.port);
});

describe('outline controller', () => {
    it('builds a model and reports sections', () => {
        expect(outlineApi.hasSections()).toBe(true);
        expect(fake.log).toContain('label:Top');
    });

    it('does nothing for fewer than two sections', () => {
        const small = makeFake(['']);
        initOutline({}, small.port);
        expect(outlineApi.hasSections()).toBe(false);
    });

    it('goTo scrolls under the sticky header, section 0 to the very top, and keeps the hash', () => {
        outlineApi.goTo(2, { focus: true });
        outlineApi.goTo(0);
        expect(fake.log).toEqual(expect.arrayContaining(['scroll:1928', 'hash:Geography', 'focus:2', 'scroll:0', 'hash:null']));
        const before = fake.log.length;
        outlineApi.goTo(99);
        expect(fake.log.length).toBe(before);
    });

    it('steps to the next and the previous section', () => {
        fake.state.scrollY = 1100;
        outlineApi.step(1);
        expect(fake.log).toContain('scroll:1928');
        outlineApi.step(-1);
        expect(fake.log).toContain('scroll:928');
    });

    it('`t` is not handled outside the roomy layout', () => {
        expect(outlineApi.toggle()).toBe(false);
    });

    it('in the roomy layout the panel pins when it fits, `t` then moves focus in and out', () => {
        initVectorToc();
        expect(fake.state.widthVar).toBe('14rem');
        expect(outlineApi.isPinned()).toBe(true);
        expect(outlineApi.toggle()).toBe(true);
        expect(fake.log).toContain('focusPanel');
        fake.state.focusInside = true;
        outlineApi.toggle();
        expect(fake.log).toContain('blur');
    });

    it('opens, floats over the text when it reaches the column, and closes on Escape', () => {
        initVectorToc();
        if (outlineApi.isPinned()) {
            fake.panelHandlers?.pinClicked();
        }
        expect(outlineApi.isPinned()).toBe(false);
        expect(fake.store['wm-toc-pin']).toBe('0');
        outlineApi.toggle();
        expect(outlineApi.isOpen()).toBe(true);
        expect(fake.log).toContain('overlay:true');
        expect(fake.panelHandlers?.escape()).toBe(true);
        expect(outlineApi.isOpen()).toBe(false);
        expect(fake.panelHandlers?.escape()).toBe(false);
    });

    it('opens the panel from the rail without changing the saved pin preference', () => {
        initVectorToc();
        fake.panelHandlers?.pinClicked();
        fake.handlers?.handleClick();
        expect(outlineApi.isOpen()).toBe(true);
        expect(outlineApi.isPinned()).toBe(false);
        expect(fake.store['wm-toc-pin']).toBe('0');
        expect(fake.log).toContain('focusPanel');
    });

    it('notifies pin listeners', () => {
        let n = 0;
        outlineApi.onPinChange(() => { n++; });
        initVectorToc();
        fake.panelHandlers?.pinClicked();
        expect(n).toBeGreaterThan(0);
    });

    it('marks back matter in Vector\'s list from the first back-matter entry', () => {
        initVectorToc();
        expect(fake.log).toContain('meta:2');
    });

    it('clicking a group stand-in on the rail jumps to that group', () => {
        fake.handlers?.tickClick({ section: 3, sub: STAND_IN });
        fake.handlers?.tickClick({ section: 0, sub: STAND_IN });
        expect(fake.log).toEqual(expect.arrayContaining(['hash:Endnotes', 'hash:null']));
    });

    it('persists a dragged width, clamped', () => {
        initVectorToc();
        fake.resizer?.setWidthPx(9999, true);
        expect(fake.store['wm-toc-w']).toBe('27.50rem');
    });
});
