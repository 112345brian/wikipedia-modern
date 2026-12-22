// Shared page/browser access. The only place features should reach for these globals.

export const ARTICLE_SELECTOR = '#mw-content-text .mw-parser-output';

export function onReady(callback: () => void): void {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', callback, { once: true });
        return;
    }

    callback();
}

export function getArticleRoot(): Element | null {
    return document.querySelector(ARTICLE_SELECTOR);
}

export function getRem(): number {
    return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

export function prefersReducedMotion(): boolean {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/**
 * The window's width in rem as media queries count it (the browser's own font size, not the page's),
 * so the script and the stylesheet's breakpoints always agree. Found by asking the same question
 * a media query asks.
 */
export function getViewportRem(): number {
    let lo = 0;
    let hi = 1024;

    for (let i = 0; i < 16; i++) {
        const mid = (lo + hi) / 2;

        if (window.matchMedia('(min-width: ' + mid + 'rem)').matches) {
            lo = mid;
        } else {
            hi = mid;
        }
    }

    return lo;
}

export function getViewportWidth(): number {
    return document.documentElement.clientWidth || window.innerWidth || 0;
}

export function storageGet(key: string): string | null {
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
}

export function storageSet(key: string, value: string): void {
    try {
        window.localStorage.setItem(key, value);
    } catch {
        /* storage blocked or full — the preference simply isn't persisted */
    }
}

export function isEditableElement(element: Element | null): boolean {
    if (!element) {
        return false;
    }

    const tag = element.tagName;

    return (element as HTMLElement).isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}
