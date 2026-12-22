// Marginalia mode: every source and explanatory note stands in the right margin, level with its
// marker. Placement maths is in src/core/sidenotes.ts; this file builds, measures and places.
import { FIGURE_COLUMN_MIN_WIDTH, marginLeft } from '../core/margin';
import { isNoteMarker, markerText, noteLabel } from '../core/notes';
import { targetNoteId } from '../core/shortCite';
import { excerpt, repeats, stackSidenotes, type Placed, type Span } from '../core/sidenotes';
import { hooks, isMarginalia, MARGIN_OBSTACLES, page, setStyle, sidenotes } from './marginDom';
import { wikipedia } from './wikipedia/profile';

const GAP = 4;
// how far below its line a note may start before those above it are cut shorter
const DRIFT = 40;
// a note cut to one line, and each line more, in rem (see .wm-sn in margin-notes.css)
const ONE_LINE = 1.4;
const LINE = 1.1;
const COLUMN_REM = 22;

interface Source {
    marker: Element;
    target: string;
    label: string;
    node: Element;
    note: boolean;
}

interface Sidenote {
    marker: Element;
    el: HTMLElement;
}

function sourceOf(marker: Element): Source | null {
    const a = marker.querySelector('a[href^="#"]');

    if (!a) {
        return null;
    }

    const target = targetNoteId(a.getAttribute('href') as string);
    const li = document.getElementById(target);
    const node = li && li.querySelector('.reference-text');

    if (!node) {
        return null;
    }

    const { notes } = wikipedia;
    const label = (a.textContent || '').trim();
    const group = a.getAttribute(notes.groupAttribute) ?? li!.parentElement!.getAttribute(notes.groupAttribute);

    return { marker, target, label, node, note: isNoteMarker(label, group, notes) };
}

// The article's markers in order; a source cited only inside a note follows that note
function collect(root: Element): Source[] {
    const found: Source[] = [];
    const inText = Array.from(root.querySelectorAll('sup.reference')).filter((s) => !s.closest('ol.references'));
    const cited = new Set(inText.map((s) => s.querySelector('a')?.getAttribute('href')));

    inText.forEach((marker) => {
        const source = sourceOf(marker);

        if (!source) {
            return;
        }

        found.push(source);

        if (source.note) {
            source.node.querySelectorAll('sup.reference').forEach((inner) => {
                const nested = !cited.has(inner.querySelector('a')?.getAttribute('href')) && sourceOf(inner);

                if (nested) {
                    found.push({ ...nested, marker });
                }
            });
        }
    });

    return found;
}

function build(source: Source, again: boolean): HTMLElement {
    const el = document.createElement('div');
    const label = document.createElement('span');

    el.className = 'wm-sn' + (source.note ? ' wm-note-card' : '') + (again ? ' wm-sn-repeat' : '');
    label.className = 'wm-mg-n';
    label.textContent = source.note ? noteLabel(source.label, wikipedia.notes) : markerText(source.label);
    el.appendChild(label);

    const copy = source.node.cloneNode(true) as Element;

    copy.querySelectorAll(wikipedia.sourceCopySkipSelector).forEach((n) => n.remove());
    copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    copy.removeAttribute('id');

    if (again) {
        // a one-line reminder, linking to the full entry in the reference list
        const back = document.createElement('a');

        back.className = 'wm-sn-back';
        back.href = '#' + source.target;
        back.textContent = excerpt(copy.textContent || '', 60);
        el.appendChild(back);
    } else {
        if (source.note) {
            copy.classList.add('wm-note-body');
        }

        el.appendChild(copy);
    }

    return el;
}

// Things that reach into the column (floated figures, wide tables): notes go below them
function obstacles(root: Element, left: number): Span[] {
    const spans: Span[] = [];

    root.querySelectorAll(MARGIN_OBSTACLES + ', table, pre').forEach((el) => {
        const r = el.getBoundingClientRect();

        if (r.width > 0 && r.height > 0 && r.right > left + 4) {
            spans.push({ top: r.top + window.scrollY, bottom: r.bottom + window.scrollY });
        }
    });

    return spans;
}

export function initSidenotes(root: Element): () => void {
    let layer: HTMLElement | null = null;
    let items: Sidenote[] = [];
    let hot: Element[] = [];
    let frame = 0;

    function light(elements: Element[]): void {
        hot.forEach((el) => el.classList.remove('wm-sn-hot', 'wm-mg-active'));
        hot = elements;
        hot.forEach((el) => el.classList.add(el.matches('sup') ? 'wm-mg-active' : 'wm-sn-hot'));
    }

    function remove(): void {
        light([]);
        items.forEach(({ marker }) => sidenotes.delete(marker));
        layer?.remove();
        layer = null;
        items = [];
    }

    function create(): void {
        const sources = collect(root);
        const again = repeats(sources.map((s) => s.target));
        const box = document.createElement('aside');

        box.className = 'wm-sn-layer';
        box.setAttribute('aria-label', 'Sources and notes');
        items = sources.map((s, i) => ({ marker: s.marker, el: build(s, again[i] as boolean) }));
        items.forEach(({ marker, el }) => {
            const group = sidenotes.get(marker);

            if (group) {
                group.push(el);
            } else {
                sidenotes.set(marker, [el]);
            }

            box.appendChild(el);
        });
        // pictures and formulas inside a note change its height
        box.addEventListener('load', schedule, true);
        document.body.appendChild(box);
        layer = box;
    }

    // All reads, then all writes, so a long article lays out once rather than per note
    function layout(): void {
        frame = 0;

        const rootRight = page.rootRight();

        if (!isMarginalia() || page.windowRem() < FIGURE_COLUMN_MIN_WIDTH || rootRight === null) {
            return remove();
        }

        if (!layer) {
            create();
        }

        const rem = page.rem();
        const left = marginLeft(rootRight, rem);
        const width = Math.min(COLUMN_REM * rem, page.viewportWidth() - 8 - left);
        const box = layer as HTMLElement;

        setStyle(box, '--wm-sn-width', width + 'px');

        const origin = box.getBoundingClientRect();
        const anchors = items.map((item) => {
            // no line box: the marker is in a collapsed block, so its note is put away too
            const r = item.marker.getClientRects()[0];

            return r ? r.top + window.scrollY - 4 : null;
        });

        items.forEach((item, i) => { item.el.hidden = anchors[i] === null; });

        const shown = items.filter((_, i) => anchors[i] !== null);

        // widths and full heights first (a write), then every height is read at once
        shown.forEach((item) => {
            item.el.style.removeProperty('height');
            item.el.classList.remove('wm-sn-cut');
            setStyle(item.el, 'left', left - origin.left + 'px');
        });

        const heights = shown.map((item) => item.el.offsetHeight);
        const placed = stackSidenotes(
            anchors.filter((a): a is number => a !== null).map((anchor, i) => ({ anchor, height: heights[i] as number })),
            obstacles(root, left),
            { gap: GAP, min: ONE_LINE * rem, line: LINE * rem, drift: DRIFT }
        );

        shown.forEach((item, i) => {
            const { top, height } = placed[i] as Placed;

            setStyle(item.el, 'top', top - (origin.top + window.scrollY) + 'px');

            if (height < (heights[i] as number)) {
                setStyle(item.el, 'height', height + 'px');
                item.el.classList.add('wm-sn-cut');
            }
        });
    }

    function schedule(): void {
        if (!frame) {
            frame = window.requestAnimationFrame(layout);
        }
    }

    function point(e: Event): void {
        const t = e.target as Element;

        if (!layer || !t.closest) {
            return;
        }

        const card = t.closest('.wm-sn');
        const marker = card ? items.find((i) => i.el === card)?.marker : t.closest('sup.reference');
        const mine = (marker && sidenotes.get(marker)) || [];

        light(mine.length ? [marker as Element, ...mine] : []);
    }

    document.addEventListener('mouseover', point);
    document.addEventListener('focusin', point);
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    root.addEventListener('load', schedule, true);
    document.fonts?.ready.then(schedule);

    // collapsible blocks, late images and the mode's own reflow all change the article's size
    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(schedule).observe(root);
    }

    hooks.marginaliaChanged = schedule;
    schedule();

    return schedule;
}
