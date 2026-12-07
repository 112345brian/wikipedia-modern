import { bannerTextMatches, isCallToAction, isRootStopTag } from '../core/banner';
import { wikipedia } from './wikipedia/profile';

const DONATE_LINK = 'a[href*="' + wikipedia.banner.callToActionHref + '"]';

function inArticleBody(el: Element): boolean {
    return !!(el.closest && el.closest('.mw-parser-output, #mw-panel, .vector-header-container, .vector-page-toolbar'));
}

function looksLikeBanner(el: Element): boolean {
    return bannerTextMatches(el.textContent || '', !!el.querySelector(DONATE_LINK), wikipedia.banner);
}

function holdsPageContent(el: Element): boolean {
    return (
        el.matches('#content, #bodyContent, #mw-content-text, .mw-body, .mw-body-content, .mw-page-container, .mw-page-container-inner, #mw-page-base, .vector-column-start, .vector-column-end') ||
        !!el.querySelector('#firstHeading, .mw-parser-output, #mw-content-text, h1')
    );
}

function climb(from: Element): Element {
    let top = from;

    while (
        top.parentElement &&
        !isRootStopTag(top.parentElement.tagName) &&
        !holdsPageContent(top.parentElement) &&
        looksLikeBanner(top.parentElement)
    ) {
        top = top.parentElement;
    }

    return top;
}

function killBanner(el: Node): void {
    if (el.nodeType !== 1) {
        return;
    }

    const start = el as Element;

    if (start.hasAttribute('data-wm-banner')) {
        return;
    }

    // Only act on the node itself or something it contains that is not article content.
    if (start.closest && start.closest('[data-wm-banner]')) {
        return;
    }

    const targets: Element[] = [];

    if (!inArticleBody(start) && looksLikeBanner(start)) {
        targets.push(start);
    } else if (!start.closest || !start.closest('.mw-parser-output')) {
        const anchors = start.querySelectorAll ? start.querySelectorAll<HTMLAnchorElement>(DONATE_LINK + ', button, a') : [];

        for (let i = 0; i < anchors.length; i++) {
            const a = anchors[i] as HTMLAnchorElement;

            if (!isCallToAction(a.textContent || '', a.href || '', wikipedia.banner)) {
                continue;
            }
            if (inArticleBody(a)) {
                continue;
            }
            targets.push(a);
            break;
        }
    }

    targets.forEach((t) => {
        // Climb to the outermost ancestor that is still just the banner.
        let top = climb(t);

        if (top === t && !looksLikeBanner(t) && t.parentElement) {
            // Anchor only: lift to the nearest enclosing card that reads like the banner.
            let p: Element | null = t.parentElement;

            while (p && !isRootStopTag(p.tagName) && !holdsPageContent(p) && !looksLikeBanner(p)) {
                p = p.parentElement;
            }
            if (!p || isRootStopTag(p.tagName) || holdsPageContent(p)) {
                return;
            }
            top = climb(p);
        }

        if (holdsPageContent(top) || isRootStopTag(top.tagName)) {
            return;
        }

        top.setAttribute('data-wm-banner', '');
        (top as HTMLElement).hidden = true;
    });
}

function sweepTop(): void {
    // Catch a banner that was already in the DOM before the observer started.
    Array.from(document.body.children).forEach(killBanner);

    const inner = document.querySelector('.mw-page-container-inner, #content, .mw-body');

    if (inner) {
        Array.from(inner.children).forEach((c) => {
            if (!c.matches('.mw-body-content, #bodyContent')) {
                killBanner(c);
            }
        });
    }
}

let watching = false;

/** Wikipedia injects the donation card late: watch for it from the start, and sweep once ready. */
export function initBannerKiller(): void {
    if (watching) {
        return;
    }

    watching = true;

    let pending = false;
    const queue: Node[] = [];

    function flush(): void {
        pending = false;
        queue.splice(0).forEach((n) => {
            if (n.isConnected) {
                killBanner(n);
            }
        });
    }

    new MutationObserver((muts) => {
        muts.forEach((m) => {
            m.addedNodes.forEach((n) => {
                if (n.nodeType === 1) {
                    queue.push(n);
                }
            });
            if (m.type === 'characterData' && m.target.parentElement) {
                queue.push(m.target.parentElement);
            }
        });

        if (queue.length && !pending) {
            pending = true;
            (window.requestAnimationFrame || setTimeout)(flush);
        }
    }).observe(document, { childList: true, subtree: true });

    if (document.body) {
        killBanner(document.body);
        sweepTop();
    }
}

/** For the late sweep legacy ran on DOM ready. */
export function sweepBannerTop(): void {
    if (document.body) {
        sweepTop();
    }
}
