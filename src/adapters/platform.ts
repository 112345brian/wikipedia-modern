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
