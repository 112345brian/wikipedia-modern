// Wide tables, formulas and code are shrunk to the text column, each with a button that shows it
// at its true size. Long unbreakable runs of text are allowed to break.
import { fitScale } from '../core/fit';
import { getRem } from './platform';

// .noresize: hand-positioned maps, which cannot narrow
// Formulas come as MathJax boxes, images or MathML, depending on the reader's settings
const WIDE = 'table, pre, mjx-container, img[class*="mwe-math-fallback"], .mwe-math-element, .timeline-wrapper, '
    + '.floatright.noresize, .floatleft.noresize, .ib-element-periodic-table';
// drawn at a fixed size inside an infobox: shrunk although the box it is in has its own rules
const DRAWN = '.ib-element-periodic-table';
// the MathML kept for screen readers beside the formula on show: never measured or shrunk
const SPOKEN = '.mwe-math-mathml-a11y';
// sized by their own rules
const BOXED = '.infobox, .infobox_v2, .infobox_v3, .sidebar';
const TEXT = 'p, li, dd, h2, h3, h4, figcaption';

// the inline properties fitting overrides, and so has to give back
const OURS = ['zoom', 'max-width', 'width', 'overflow-x'];

interface Fitted {
    el: HTMLElement;
    bar: HTMLElement | null;
    /** The article's own inline values: [property, value, priority]. */
    own: [string, string, string][];
}

function restore(el: HTMLElement, own: Fitted['own']): void {
    own.forEach(([name, value, priority]) => {
        if (value) {
            el.style.setProperty(name, value, priority);
        } else {
            el.style.removeProperty(name);
        }
    });
}

function textRoom(root: Element, el: Element): number {
    const measure = parseFloat(getComputedStyle(root).getPropertyValue('--wm-measure')) || 42;
    const column = root.getBoundingClientRect();
    const right = Math.min(column.right, column.left + measure * getRem());
    let parent = el.parentElement!;

    // an inline wrapper is only as wide as what is in it
    while (parent !== root && /^(inline|contents)$/.test(getComputedStyle(parent).display)) {
        parent = parent.parentElement!;
    }
    // the parent's inside edge: a scrollbar's gutter is not room
    const inside = parent.clientWidth
        ? parent.getBoundingClientRect().left + parent.clientLeft + parent.clientWidth
            - parseFloat(getComputedStyle(parent).paddingRight || '0')
        : parent.getBoundingClientRect().right;

    return Math.min(right, inside) - el.getBoundingClientRect().left;
}

function showFull({ el, own }: Fitted): void {
    const dialog = document.createElement('dialog');
    const close = document.createElement('button');
    const frame = document.createElement('div');
    const content = document.createElement('div');
    const copy = el.cloneNode(true) as HTMLElement;

    dialog.className = 'wm-full';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', 'Full size view');
    close.type = 'button';
    close.className = 'wm-full-close';
    close.textContent = 'Close';
    frame.className = 'wm-full-frame mw-body-content';
    content.className = 'mw-parser-output';
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    restore(copy, own);
    content.appendChild(copy);
    frame.appendChild(content);
    dialog.append(close, frame);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => dialog.remove());
    document.body.appendChild(dialog);
    dialog.showModal();
}

function button(item: Fitted): HTMLElement {
    const { el } = item;
    const bar = document.createElement('div');
    const open = document.createElement('button');

    bar.className = 'wm-fit-bar';
    open.type = 'button';
    open.textContent = 'View full size';
    open.addEventListener('click', () => showFull(item));
    bar.appendChild(open);

    // above the block, never over it
    const block = el.closest('dl, p') || el;

    block.parentElement!.insertBefore(bar, block);
    return bar;
}

function fit(root: Element, item: Fitted): void {
    const { el } = item;

    restore(el, item.own);
    el.classList.remove('wm-fit-flow');

    let style = getComputedStyle(el);
    // a float with more in it than its column holds comes into the text instead
    const floated = style.cssFloat !== 'none';

    const column = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--wm-margin-fig')) * getRem();

    if (floated && el.scrollWidth <= el.clientWidth + 1 && !(el.getBoundingClientRect().width > column + 2)) {
        return drop(item);
    }

    if (floated) {
        el.classList.add('wm-fit-flow');
        style = getComputedStyle(el);
    }

    const room = textRoom(root, el);

    if (!el.getClientRects().length || room <= 0) {
        return drop(item);
    }

    // first let it wrap, then shrink what still does not fit
    el.style.setProperty('max-width', room + 'px', 'important');

    let natural = Math.ceil(Math.max(el.getBoundingClientRect().width, el.scrollWidth));

    if (fitScale(room, natural) === 1) {
        // labels hung outside a fixed box: make the box as wide as what is in it
        if (el.scrollWidth > el.clientWidth + 1) {
            el.style.setProperty('width', natural + 'px', 'important');
        }

        return drop(item);
    }

    // inside the zoom, lengths are in the element's own units: keep the width that was measured
    el.style.setProperty('max-width', 'none', 'important');
    el.style.setProperty('width', natural + 'px', 'important');
    el.style.setProperty('zoom', String(fitScale(room, natural)));

    // a table will not go under its own minimum, and zoomed text can set a new one: look again
    const spills = (): boolean => el.getBoundingClientRect().width > room + 1
        || (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1);

    for (let pass = 0; pass < 4 && spills(); pass++) {
        // what spilled is added twice over: zoom rounds, and a border may not count towards the width
        natural = Math.max(natural + 1, Math.ceil(natural * (el.getBoundingClientRect().width / room)),
            el.scrollWidth + 2 * Math.max(0, el.scrollWidth - el.clientWidth));
        el.style.setProperty('width', natural + 'px', 'important');
        el.style.setProperty('zoom', String(fitScale(room, natural)));
    }

    // a few pixels of border that no width will take in: not something to scroll to
    if (el.scrollWidth - el.clientWidth <= 6) {
        el.style.setProperty('overflow-x', 'clip', 'important');
    }

    item.bar = item.bar || button(item);
}

function drop(item: Fitted): void {
    item.bar?.remove();
    item.bar = null;
}

function wrapText(root: Element): void {
    root.querySelectorAll<HTMLElement>(TEXT).forEach((el) => {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1 && !el.closest('table')) {
            el.classList.add('wm-wrap');
        }
    });
}

export function initFitWide(root: Element): void {
    const items = new Map<HTMLElement, Fitted>();
    let frame = 0;

    // formulas are drawn as the reader scrolls to them, so look again each time
    function collect(): void {
        root.querySelectorAll<HTMLElement>(WIDE).forEach((el) => {
            // the outermost one only, and not what a box already sizes
            const inside = el.matches(DRAWN) ? null : el.parentElement!.closest(WIDE) || el.closest(BOXED);

            if (items.has(el) || inside || el.closest(SPOKEN)) {
                return;
            }

            items.set(el, {
                el,
                bar: null,
                own: OURS.map((name) => [name, el.style.getPropertyValue(name), el.style.getPropertyPriority(name)])
            });
        });
    }

    function run(): void {
        frame = 0;
        collect();
        items.forEach((item) => fit(root, item));
        wrapText(root);
    }

    function schedule(): void {
        if (!frame) {
            frame = window.requestAnimationFrame(run);
        }
    }

    run();
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    root.addEventListener('load', schedule, true);
    document.fonts?.ready.then(schedule);

    // a formula drawn inside a table that was already shrunk changes what has to fit, not the table's box
    new MutationObserver((changes) => {
        if (changes.some((change) => Array.from(change.addedNodes).some((node) =>
            !(node as Element).classList?.contains('wm-fit-bar')))) {
            schedule();
        }
    }).observe(root, { childList: true, subtree: true });

    // opening a collapsed table changes the article's size
    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(schedule).observe(root);
    }
}
