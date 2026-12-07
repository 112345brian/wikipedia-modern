(function () {
    'use strict';

    var STYLE_ID = 'wikipedia-modern-js-styles';
    var ROOT_FLAG = 'wikipediaModernJs';
    var ARTICLE_SELECTOR = '#mw-content-text .mw-parser-output';
    var ROOMY_TOC_MIN_WIDTH = 850;
    var EXCLUDED_TEXT_SELECTOR = [
        'table',
        'figure',
        '.infobox',
        '.navbox',
        '.vertical-navbox',
        '.metadata',
        '.noprint',
        '.reflist',
        '.references',
        '.reference',
        '.mw-editsection',
        '.catlinks'
    ].join(',');

    // Outline panel width (the only persisted preference)
    var STORAGE_TOC_W = 'wm-toc-w';
    var STORAGE_TOC_PIN = 'wm-toc-pin';
    var STORAGE_MARGINALIA = 'wm-marginalia';
    var DEFAULT_TOC_REM = 14;
    var MIN_TOC_PX = 140;
    var MAX_TOC_PX = 440;
    var OVERLAY_GAP_PX = 16;
    var SCROLL_OFFSET_PX = 72;
    var HOVER_OPEN_MS = 220;
    var HOVER_CLOSE_MS = 380;

    // Shared state for the outline (tick rail + full titled panel)
    var sections = [];
    var outline = { nav: null, handle: null, ticks: null, tip: null, total: 0 };
    var outlineOpen = false;
    // Pinned = the titled outline stays beside the text (when there is room for it).
    // The preference is remembered; whether it applies right now depends on the width.
    var outlinePinPref = storageGet(STORAGE_TOC_PIN) !== '0';
    var outlinePinned = false;
    var outlineHover = false;
    var outlineResizing = false;
    var currentIndex = 0;
    var hoverTimer = 0;

    function onReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
            return;
        }

        callback();
    }

    function isEditableElement(element) {
        if (!element) {
            return false;
        }

        var tagName = element.tagName;
        return element.isContentEditable ||
            tagName === 'INPUT' ||
            tagName === 'TEXTAREA' ||
            tagName === 'SELECT';
    }

    function getArticleRoot() {
        return document.querySelector(ARTICLE_SELECTOR);
    }

    function getRem() {
        return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    }

    function prefersReducedMotion() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function storageGet(key) {
        try {
            return window.localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }

    function storageSet(key, value) {
        try {
            window.localStorage.setItem(key, value);
        } catch (e) {
            /* storage blocked or full — preference simply isn't persisted */
        }
    }

    function getViewportWidth() {
        return document.documentElement.clientWidth || window.innerWidth || 0;
    }

    function shouldUseRoomyToc() {
        return getViewportWidth() >= ROOMY_TOC_MIN_WIDTH;
    }

    function isRoomy() {
        return document.documentElement.classList.contains('wm-roomy-vector-toc');
    }

    // Returns a validated "<n>rem" string; falls back to the default when the
    // stored value is missing, malformed, or outside MIN/MAX_TOC_PX.
    function tocWidthStored() {
        var fallback = DEFAULT_TOC_REM + 'rem';
        var raw = storageGet(STORAGE_TOC_W);
        var match = raw && /^\s*(\d+(?:\.\d+)?)rem\s*$/.exec(raw);

        if (!match) {
            return fallback;
        }

        var rem = parseFloat(match[1]);
        var px = rem * getRem();

        if (!isFinite(px) || px < MIN_TOC_PX || px > MAX_TOC_PX) {
            return fallback;
        }

        return rem + 'rem';
    }

    function applyTocWidth(remStr) {
        document.documentElement.style.setProperty('--wm-toc-width', remStr);
    }

    /* ── Styles ─────────────────────────────────────────────────────────────── */

    var FONT_STACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Lato, Helvetica, Arial, sans-serif';

    function injectStyles() {
        // Reuse an existing element (from an earlier paste of this script) and
        // overwrite its CSS, so an updated script's styles always win.
        var style = document.getElementById(STYLE_ID) || document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
/* Reading time lives in the byline */
#wm-reading-time {
    white-space: nowrap;
}

/* Section copy-link buttons */
.wm-heading-with-copy {
    cursor: pointer;
    position: relative;
}
.wm-heading-with-copy .mw-editsection {
    cursor: auto;
}
.wm-copy-heading-link {
    background: transparent;
    border: 0;
    border-radius: 4px;
    color: var(--color-subtle, #54595d);
    cursor: pointer;
    font: 600 0.8em/1 ${FONT_STACK};
    margin-left: 0.4rem;
    min-height: 24px;
    min-width: 24px;
    opacity: 0;
    padding: 0.15rem 0.3rem;
    transition: opacity 120ms ease, background-color 120ms ease, color 120ms ease;
    vertical-align: middle;
}
/* Hidden at rest; the heading itself is the target, the hint shows on hover/focus */
.wm-heading-with-copy:hover .wm-copy-heading-link,
.wm-heading-with-copy:focus-within .wm-copy-heading-link,
.wm-copy-heading-link:focus-visible {
    opacity: 0.8;
}
@media (hover: none) {
    .wm-copy-heading-link {
        opacity: 1;
    }
}
@media (pointer: coarse) {
    .wm-copy-heading-link {
        min-height: 44px;
        min-width: 44px;
    }
}
.wm-copy-heading-link:hover {
    background: var(--background-color-interactive-subtle, rgba(0, 24, 73, 0.027));
    color: var(--color-progressive, #36c);
}

/* Quieter active TOC item: left rule instead of a solid fill */
html .vector-toc .vector-toc-list-item-active > .vector-toc-link {
    background-color: transparent !important;
    box-shadow: inset 2px 0 0 var(--color-progressive, #36c);
}
/* Vector gives .vector-toc-text width:100% on top of the link's own padding,
   overflowing the link by its horizontal padding (8px) */
.vector-toc .vector-toc-text {
    box-sizing: border-box;
    min-width: 0;
    width: auto !important;
}

/* End-of-article closing block */
#wm-article-end {
    border-top: 1px solid var(--border-color-subtle, #eaecf0);
    color: var(--color-subtle, #54595d);
    font: 500 0.875rem/1.6 ${FONT_STACK};
    margin: 2.5rem 0 1rem;
    padding-top: 1rem;
}
#wm-article-end .wm-end-line {
    margin: 0 0 0.5rem;
}
#wm-article-end .wm-end-label {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    margin: 0.9rem 0 0.25rem;
    text-transform: uppercase;
}
#wm-article-end ul {
    list-style: none;
    margin: 0;
    padding: 0;
}
#wm-article-end li {
    display: inline;
}
#wm-article-end li + li::before {
    content: " · ";
}
#wm-article-end .wm-end-top {
    background: none;
    border: 0;
    color: var(--color-progressive, #36c);
    cursor: pointer;
    font: inherit;
    padding: 0.25rem 0;
}
#wm-article-end .wm-end-top:hover {
    text-decoration: underline;
}

/* The outline rail only exists in the roomy layout */
#wm-outline,
#wm-toc-backdrop {
    display: none;
}

/* "?" shortcut list */
#wm-keys {
    background: var(--background-color-base, #fff);
    border: 1px solid var(--border-color-subtle, #eaecf0);
    border-radius: 8px;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
    color: var(--color-base, #202122);
    display: none;
    font: 500 0.875rem/1.5 ${FONT_STACK};
    left: 50%;
    max-width: calc(100vw - 2rem);
    padding: 1rem 1.25rem;
    position: fixed;
    top: 50%;
    transform: translate(-50%, -50%);
    width: 20rem;
    z-index: 30;
}
#wm-keys.is-open {
    display: block;
}
html.skin-theme-clientpref-night #wm-keys {
    background: #1a1a1a;
    border-color: #343434;
}
#wm-keys .wm-keys-title {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    margin: 0 0 0.6rem;
    text-transform: uppercase;
}
#wm-keys dl {
    display: grid;
    gap: 0.35rem 1rem;
    grid-template-columns: 4.5rem 1fr;
    margin: 0;
}
#wm-keys dt,
#wm-keys dd {
    margin: 0;
}
#wm-keys kbd {
    background: var(--background-color-interactive-subtle, rgba(0, 24, 73, 0.05));
    border: 1px solid var(--border-color-base, #a2a9b1);
    border-radius: 4px;
    font: 600 0.8125rem/1 ${FONT_STACK};
    padding: 0.15rem 0.4rem;
}

/* ── Roomy layout (≥850 px) ──────────────────────────────────────────────────
   The text column is centered on the viewport and never moves. The outline is a
   thin rail of section ticks in the left gutter; opening it shows the titled
   outline as an overlay (with a backdrop when it would touch the text). */
@media (min-width: 850px) {
    html.wm-roomy-vector-toc #vector-page-titlebar-toc {
        display: none !important;
    }
    html.wm-roomy-vector-toc .mw-page-container-inner {
        column-gap: 0 !important;
        grid-template-columns: 0 minmax(0, 1fr) !important;
    }
    html.wm-roomy-vector-toc .vector-sitenotice-container {
        grid-column: 1 / -1 !important;
    }

    /* Text column and footer: one measure, centered on the viewport */
    html.wm-roomy-vector-toc .mw-content-container,
    html.wm-roomy-vector-toc .mw-footer-container {
        box-sizing: border-box;
        grid-column: 2 !important;
        /* Centered, but never closer to the left edge than the rail's titles need
           (11rem), so the section titles fit at every roomy width. */
        margin-left: max(calc((100% - min(48rem, 100% - 14.5rem)) / 2), 11rem) !important;
        margin-right: auto !important;
        max-width: 48rem !important;
        min-width: 0 !important;
        width: min(48rem, calc(100% - 14.5rem)) !important;
    }

    /* The titled outline (Vector's own TOC): hidden until opened */
    html.wm-roomy-vector-toc .vector-column-start {
        background: var(--background-color-base, #fff);
        border: 1px solid var(--border-color-subtle, #eaecf0);
        border-radius: 8px;
        box-shadow: 0 10px 32px rgba(0, 0, 0, 0.22);
        display: none !important;
        left: 0.5rem;
        margin: 0 !important;
        max-height: calc(100vh - 4.5rem);
        padding: 0 !important;
        position: fixed !important;
        top: 3.5rem;
        width: var(--wm-toc-width, 14rem) !important;
        z-index: 20;
    }
    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-column-start {
        background: #121212;
        border-color: #343434;
        box-shadow: 0 12px 36px rgba(0, 0, 0, 0.6);
    }
    html.wm-roomy-vector-toc.wm-outline-open .vector-column-start {
        animation: wm-outline-in 120ms ease-out;
        display: block !important;
    }
    /* Pinned: the text column slides over just far enough to leave room for the panel */
    html.wm-roomy-vector-toc.wm-outline-pinned .mw-content-container,
    html.wm-roomy-vector-toc.wm-outline-pinned .mw-footer-container {
        margin-left: max(calc((100% - min(48rem, 100% - 14.5rem)) / 2), calc(var(--wm-toc-width, 14rem) + 2rem)) !important;
        width: min(48rem, calc(100% - var(--wm-toc-width, 14rem) - 5.5rem)) !important;
    }
    /* Pinned: the panel stays up beside the text and the tick rail steps aside */
    html.wm-roomy-vector-toc.wm-outline-pinned .vector-column-start {
        display: block !important;
    }
    /* A sidebar, never a floating card (pinned or opened): flush left, full height, one hairline */
    html.wm-roomy-vector-toc .vector-column-start,
    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-column-start {
        border-width: 0 1px 0 0;
        border-radius: 0;
        bottom: 0;
        box-shadow: none;
        left: 0;
        max-height: none;
        top: 3.5rem;
    }
    html.wm-roomy-vector-toc.wm-outline-pinned #wm-outline {
        display: none;
    }
    /* Every section stays visible, quietly (grey, full opacity: 4.5:1+ on the page);
       the one being read is the accent colour and bold, its ancestors plain dark. */
    html.wm-roomy-vector-toc .vector-toc .vector-toc-link {
        color: var(--color-subtle, #54595d) !important;
        transition: color 120ms ease;
    }
    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-toc .vector-toc-link {
        color: #b6bbc2 !important;
    }
    html.wm-roomy-vector-toc .vector-toc .vector-toc-link:hover,
    html.wm-roomy-vector-toc .vector-toc .vector-toc-link:focus-visible {
        color: var(--color-base, #202122) !important;
    }
    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-toc .vector-toc-link:hover,
    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-toc .vector-toc-link:focus-visible {
        color: #f2f3f5 !important;
    }
    html.wm-roomy-vector-toc .vector-toc .vector-toc-level-1-active > .vector-toc-link,
    html.wm-roomy-vector-toc .vector-toc .vector-toc-list-item-active > .vector-toc-link {
        color: var(--color-base, #202122) !important;
        /* no curved left bracket: the bold title is the marker */
        border-radius: 0;
        box-shadow: none;
    }
    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-toc .vector-toc-level-1-active > .vector-toc-link,
    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-toc .vector-toc-list-item-active > .vector-toc-link {
        color: #f2f3f5 !important;
    }
    /* The current item is the active one with no active item beneath it */
    html.wm-roomy-vector-toc .vector-toc .vector-toc-list-item-active:not(:has(.vector-toc-list-item-active)) > .vector-toc-link {
        color: var(--color-progressive, #36c) !important;
        font-weight: 600;
    }
    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-toc .vector-toc-list-item-active:not(:has(.vector-toc-list-item-active)) > .vector-toc-link {
        color: #7ba4ff !important;
    }
    /* Back matter in the titled panel: its own short list under a heading */
    html.wm-roomy-vector-toc .vector-toc .wm-toc-group {
        border-top: 1px solid var(--border-color-subtle, #eaecf0);
        height: 0;
        list-style: none;
        margin: 0.6rem 0.5rem;
        padding: 0;
    }
    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-toc .wm-toc-group {
        border-top-color: #343434;
    }
    html.wm-roomy-vector-toc .vector-toc .wm-toc-meta > .vector-toc-link {
        font-size: 0.8125rem;
    }
    /* Pin / unpin, in the panel header (only where pinning fits) */
    #wm-toc-pin {
        background: transparent;
        border: 0;
        border-radius: 4px;
        color: var(--color-subtle, #54595d);
        cursor: pointer;
        display: none;
        font: 600 1rem/1 ${FONT_STACK};
        height: 24px;
        margin-left: auto;
        padding: 0;
        width: 24px;
    }
    html.wm-roomy-vector-toc.wm-pin-fits #wm-toc-pin {
        display: block;
    }
    #wm-toc-pin:hover {
        background: var(--background-color-interactive-subtle, rgba(0, 24, 73, 0.05));
        color: var(--color-progressive, #36c);
    }
    #wm-toc-pin:focus-visible {
        outline: 2px solid var(--color-progressive, #36c);
        outline-offset: -2px;
    }
    #wm-toc-pin[aria-pressed="true"] {
        color: var(--color-progressive, #36c);
    }
    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header {
        align-items: center;
        display: flex;
    }
    @keyframes wm-outline-in {
        from { opacity: 0; transform: translateX(-6px); }
        to { opacity: 1; transform: none; }
    }
    /* The (unpinned, empty) main-menu wrapper contributes ~32px above CONTENTS */
    html.wm-roomy-vector-toc .vector-column-start .vector-main-menu-container:not(:has(.vector-menu-portal)) {
        display: none !important;
    }
    html.wm-roomy-vector-toc .vector-column-start .vector-sticky-pinned-container {
        display: block !important;
        max-width: 100% !important;
        padding-top: 0.5rem;
        position: static !important;
        top: auto !important;
        visibility: visible !important;
    }
    html.wm-roomy-vector-toc #mw-panel-toc,
    html.wm-roomy-vector-toc #vector-toc-pinned-container,
    html.wm-roomy-vector-toc #vector-toc {
        display: block !important;
        visibility: visible !important;
        width: auto !important;
    }
    html.wm-roomy-vector-toc #vector-toc {
        background: transparent !important;
        max-height: calc(100vh - 7rem);
        overflow-x: hidden;
        overflow-y: auto;
    }
    /* Scrolls by wheel/keys, but never draws a scrollbar (or gutter) in the
       Contents column or the tick rail */
    html.wm-roomy-vector-toc .vector-column-start,
    html.wm-roomy-vector-toc .vector-column-start *,
    html.wm-roomy-vector-toc #wm-outline,
    html.wm-roomy-vector-toc #wm-outline * {
        scrollbar-width: none !important;
    }
    html.wm-roomy-vector-toc .vector-column-start::-webkit-scrollbar,
    html.wm-roomy-vector-toc .vector-column-start *::-webkit-scrollbar,
    html.wm-roomy-vector-toc #wm-outline::-webkit-scrollbar,
    html.wm-roomy-vector-toc #wm-outline *::-webkit-scrollbar {
        display: none !important;
        width: 0 !important;
        height: 0 !important;
    }
    html.wm-roomy-vector-toc .vector-toc-contents {
        max-width: 100% !important;
    }
    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header {
        user-select: none;
    }
    /* Hide Wikipedia's own pin/unpin buttons: the outline opens and closes itself */
    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header-toggle-button,
    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header-pin-button,
    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header-unpin-button {
        display: none !important;
    }

    /* Backdrop, only when the open outline would reach the text */
    html.wm-roomy-vector-toc.wm-toc-overlay.wm-outline-open #wm-toc-backdrop {
        background: rgba(0, 0, 0, 0.28);
        display: block;
        inset: 0;
        position: fixed;
        z-index: 9;
    }
    html.skin-theme-clientpref-night.wm-roomy-vector-toc.wm-toc-overlay.wm-outline-open #wm-toc-backdrop {
        background: rgba(0, 0, 0, 0.55);
    }

    /* The rail: a handle, then one tick per section (height ∝ section length) */
    html.wm-roomy-vector-toc #wm-outline {
        --wm-tick-rest: rgba(84, 89, 93, 0.38);
        --wm-tick-fill: var(--color-progressive, #36c);
        bottom: 1.5rem;
        display: flex;
        flex-direction: column;
        left: 0.5rem;
        position: fixed;
        top: 3.5rem;
        width: 28px;
        z-index: 10;
    }
    html.skin-theme-clientpref-night.wm-roomy-vector-toc #wm-outline {
        --wm-tick-rest: rgba(214, 214, 214, 0.3);
        --wm-tick-fill: #7ba4ff;
    }
    html.wm-roomy-vector-toc.wm-outline-open #wm-outline {
        visibility: hidden;
    }
    .wm-outline-handle {
        align-items: center;
        background: transparent;
        border: 0;
        border-radius: 4px;
        color: var(--color-subtle, #54595d);
        cursor: pointer;
        display: flex;
        flex: none;
        height: 28px;
        justify-content: center;
        padding: 0;
        width: 28px;
    }
    .wm-outline-handle::before {
        background: currentColor;
        box-shadow: 0 -4px 0 currentColor, 0 4px 0 currentColor;
        content: "";
        height: 1.5px;
        width: 12px;
    }
    .wm-outline-handle:hover {
        background: var(--background-color-interactive-subtle, rgba(0, 24, 73, 0.05));
        color: var(--color-progressive, #36c);
    }
    .wm-outline-handle:focus-visible,
    #wm-toc-resizer:focus-visible {
        outline: 2px solid var(--color-progressive, #36c);
        outline-offset: -2px;
    }
    .wm-ticks {
        flex: 1;
        margin-top: 0.5rem;
        position: relative;
    }
    .wm-tick {
        cursor: pointer;
        left: 0;
        min-height: 5px;
        position: absolute;
        width: 28px;
    }
    .wm-tick::before {
        background: linear-gradient(to bottom, var(--wm-tick-fill) var(--p, 0%), var(--wm-tick-rest) var(--p, 0%));
        border-radius: 2px;
        bottom: 1px;
        content: "";
        left: 12px;
        position: absolute;
        top: 1px;
        transition: left 120ms ease, width 120ms ease;
        width: 3px;
    }
    /* Hit area: at least 24px tall even where the proportional tick is shorter */
    .wm-tick::after {
        content: "";
        inset: min(0px, calc((100% - 24px) / 2)) 0;
        position: absolute;
    }
    .wm-tick:hover::before,
    .wm-tick.is-current::before {
        left: 10px;
        width: 7px;
    }
    /* Section titles beside the ticks: all of them, quietly; the current one stands out */
    .wm-tick-label {
        color: var(--color-subtle, #54595d);
        cursor: pointer;
        display: none;
        font: 500 0.8125rem/1.25 ${FONT_STACK};
        left: 40px;
        max-width: var(--wm-label-w, 12rem);
        overflow-wrap: anywhere;
        position: absolute;
        transition: color 120ms ease;
        width: max-content;
    }
    html.skin-theme-clientpref-night .wm-tick-label {
        color: #b6bbc2;
    }
    /* A title may wrap, but only as far as its own section's height allows (--wm-lines) */
    html.wm-labels-on .wm-tick-label {
        -webkit-box-orient: vertical;
        -webkit-line-clamp: var(--wm-lines, 1);
        display: -webkit-box;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    /* A plain line between the article and its back matter */
    .wm-tick-group {
        background: var(--wm-tick-rest);
        height: 1px;
        left: 6px;
        pointer-events: none;
        position: absolute;
        width: 16px;
    }
    html.wm-labels-on .wm-tick-group {
        width: calc(34px + var(--wm-label-w, 0px));
    }
    /* The hovered or current title opens out to its full length, above its neighbours */
    html.wm-labels-on .wm-tick-label:hover,
    html.wm-labels-on .wm-tick-label.is-current:not(.is-meta) {
        -webkit-line-clamp: unset;
        background: var(--background-color-base, #fff);
        overflow: visible;
        z-index: 1;
    }
    html.skin-theme-clientpref-night.wm-labels-on .wm-tick-label:hover,
    html.skin-theme-clientpref-night.wm-labels-on .wm-tick-label.is-current:not(.is-meta) {
        background: #121212;
    }
    .wm-tick-label:hover {
        color: var(--color-base, #202122);
    }
    html.skin-theme-clientpref-night .wm-tick-label:hover {
        color: #f2f3f5;
    }
    .wm-tick-label.is-current {
        color: var(--color-progressive, #36c);
        font-weight: 600;
    }
    html.skin-theme-clientpref-night .wm-tick-label.is-current {
        color: #7ba4ff;
    }
    .wm-tick-label.is-meta {
        -webkit-line-clamp: 1;
        font-size: 0.75rem;
    }
    /* Back matter's ticks are quieter */
    .wm-tick.is-meta::before {
        opacity: 0.6;
    }
    /* Titles that don't fit in the rail stay as ticks (their title shows on hover) */
    .wm-tick-label.wm-dropped,
    .wm-sub-hidden {
        display: none !important;
    }
    /* A subsection of the section being read: set in a little, and smaller */
    .wm-tick-label.wm-sub {
        font-size: 0.75rem;
        left: 50px;
        max-width: calc(var(--wm-label-w, 12rem) - 10px);
    }
    /* Same column as the section's own tick, so the rail stays one line, not two side by side;
       the indent shows in the label. */
    .wm-tick.wm-sub::before {
        left: 12px;
        width: 3px;
    }
    .wm-tick.wm-sub:hover::before,
    .wm-tick.wm-sub.is-current::before {
        left: 10px;
        width: 7px;
    }
    #wm-outline-tip {
        background: var(--background-color-base, #fff);
        color: var(--color-base, #202122);
        display: none;
        font: 500 0.8125rem/1.3 ${FONT_STACK};
        left: 44px;
        max-width: 20rem;
        overflow: hidden;
        padding: 0 0.4rem;
        pointer-events: none;
        position: fixed;
        text-overflow: ellipsis;
        white-space: nowrap;
        z-index: 11;
    }
    html.skin-theme-clientpref-night #wm-outline-tip {
        background: #121212;
    }

    /* Resizer: lives on the open panel's right edge */
    #wm-toc-resizer {
        bottom: 0;
        cursor: col-resize;
        position: absolute;
        right: -6px;
        top: 0;
        width: 12px;
        z-index: 2;
    }
    #wm-toc-resizer::after {
        background: var(--border-color-subtle, #eaecf0);
        bottom: 8px;
        content: "";
        left: 5px;
        position: absolute;
        top: 8px;
        transition: background 0.12s ease, width 0.12s ease, left 0.12s ease;
        width: 1px;
    }
    html.skin-theme-clientpref-night #wm-toc-resizer::after {
        background: #3a3a3a;
    }
    #wm-toc-resizer:hover::after,
    #wm-toc-resizer:focus-visible::after,
    html.wm-toc-resizing #wm-toc-resizer::after {
        background: var(--color-progressive, #36c);
        left: 4px;
        width: 3px;
    }
    html.skin-theme-clientpref-night #wm-toc-resizer:hover::after,
    html.skin-theme-clientpref-night.wm-toc-resizing #wm-toc-resizer::after {
        background: #7ba4ff;
    }
    html.wm-toc-resizing {
        cursor: col-resize !important;
        user-select: none !important;
    }
}

@media (prefers-reduced-motion: reduce) {
    .wm-copy-heading-link,
    .wm-tick-label,
    .wm-tick::before,
    #wm-toc-resizer::after {
        transition: none;
    }
    html.wm-outline-open .vector-column-start {
        animation: none !important;
    }
}

/* References as structured entries (cards built by enhanceReferences) */
/* Every row (card or plain text) keeps the same right gutter for its back-links, so
   the rows share one right edge, one divider width and one column of carets. (The
   text measure caps the content box, so the gutter has to be the same padding on
   all of them.) */

ol.references > li.wm-ref-enhanced > .reference-text {
    display: none;
}

ol.references > li.wm-ref-enhanced.wm-ref-open > .reference-text {
    display: block;
    margin-top: 0.45rem;
    padding: 0.45rem 0.7rem;
    border-left: 2px solid var(--border-color-base, #a2a9b1);
    font-size: 0.92em;
}

.wm-ref-card {
    display: block;
    line-height: 1.4;
}

/* The hover card copies the whole list item: show its plain citation once, in full (the
   structured card's grid cells truncate in a ~17rem card, and "Full citation" is moot). */
.rt-tooltip .wm-ref-card {
    display: none;
}

.rt-tooltip .reference-text {
    display: block;
}

.wm-ref-title {
    font-size: 1.06em;
    font-weight: 560;
    line-height: 1.35;
    overflow-wrap: anywhere;
    color: var(--color-emphasized, var(--color-base, #202122));
}

/* one title colour; a quiet underline marks the ones that link out */
a.wm-ref-title {
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.18em;
    text-decoration-color: var(--border-color-base, #a2a9b1);
}

a.wm-ref-title:hover,
a.wm-ref-title:focus-visible {
    color: var(--color-progressive, #36c);
    text-decoration-color: currentColor;
}

.wm-ref-flag {
    margin-left: 0.5em;
    padding: 0 0.4em;
    border: 1px solid var(--border-color-base, #a2a9b1);
    border-radius: 999px;
    font-size: 0.78em;
    color: var(--color-subtle, #54595d);
    white-space: nowrap;
    vertical-align: 0.1em;
}

.wm-ref-meta {
    display: grid;
    grid-template-columns: 7.5rem minmax(0, 1fr) 2.4rem 6.2rem;
    column-gap: 0.7rem;
    margin-top: 0.15rem;
    color: var(--color-subtle, #54595d);
}

.wm-ref-meta > span {
    min-width: 0;
    overflow-wrap: anywhere;
}

.wm-ref-au {
    color: var(--color-base, #202122);
}

.wm-ref-yr,
.wm-ref-pp {
    font-variant-numeric: tabular-nums;
}


/* no placeholder cells: a missing author lets the publication take its column */
.wm-ref-au { grid-column: 1; }
.wm-ref-pub { grid-column: 2; }
.wm-ref-yr { grid-column: 3; }
.wm-ref-pp { grid-column: 4; }
.wm-ref-meta.wm-no-au > .wm-ref-pub { grid-column: 1 / 3; }

.wm-ref-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.1rem 0.6rem;
    margin-top: 0.15rem;
    font-size: 0.8125rem;
    color: var(--color-subtle, #54595d);
}

.wm-ref-domain {
    letter-spacing: 0.01em;
}

.wm-ref-chip {
    padding: 0 0.4em;
    border-radius: 4px;
    background: var(--background-color-interactive-subtle, rgba(128, 128, 128, 0.14));
    text-decoration: none;
}

.wm-ref-more {
    position: absolute;
    right: 0.25rem;
    bottom: 0.45rem;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--color-subtle, #54595d);
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.15s ease;
}

ol.references > li:hover .wm-ref-more,
.wm-ref-more:focus-visible,
.wm-ref-more[aria-expanded="true"] {
    opacity: 1;
}

.wm-ref-more:hover {
    color: var(--color-progressive, #36c);
    text-decoration: underline;
}

@media (hover: none) {
    .wm-ref-more {
        opacity: 1;
    }
}

/* Short cites sharing one source: one row, the source once, a chip per page */
ol.references > li.wm-ref-grouped::marker {
    content: attr(data-wm-range) ". ";
}

ol.references > li.wm-ref-merged {
    height: 0;
    padding: 0 !important;
    border: 0 !important;
    overflow: hidden;
}

ol.references > li.wm-ref-merged::marker {
    content: "";
}

.wm-ref-pages {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.35rem;
    margin-top: 0.2rem;
}

.wm-ref-pg {
    display: inline-flex;
    align-items: baseline;
    border-radius: 4px;
    background: var(--background-color-interactive-subtle, rgba(128, 128, 128, 0.14));
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.wm-ref-pg.wm-ref-hit {
    outline: 2px solid var(--color-progressive, #36c);
}

.wm-ref-pgl {
    padding: 0 0.15em 0 0.5em;
    text-decoration: none;
}

ol.references .wm-ref-pg .mw-cite-backlink.wm-ref-pgback {
    position: static;
    max-width: none;
    font-size: inherit;
    line-height: inherit;
}

ol.references .wm-ref-pg .wm-ref-pgback sup {
    top: 0;
    vertical-align: baseline;
}

ol.references .wm-ref-pg .wm-ref-pgback a {
    min-width: 0;
    min-height: 0;
    padding: 0 0.3em;
    line-height: inherit;
}


/* Second line for foreign-language sources: translated title and language */
.wm-ref-trans {
    display: block;
    margin-top: 0.05rem;
    font-style: italic;
    color: var(--color-subtle, #54595d);
    overflow-wrap: anywhere;
}

/* Bibliography-style lists (Sources, Further reading, Bibliography ...): the
   same cards as References, without numbers or back-links */
.mw-body-content ul.wm-bib-list,
.mw-body-content ol.wm-bib-list {
    margin: 0.4rem 0 1rem !important;
    padding: 0 !important;
    list-style: none !important;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Lato, Helvetica, Arial, sans-serif;
    font-size: 0.82em;
    line-height: 1.55;
}

.mw-body-content .wm-bib-list > li.wm-bib-item {
    position: relative;
    margin: 0 !important;
    padding: 0.5rem 0.25rem !important;
    text-indent: 0 !important;
    list-style: none !important;
    border-top: 1px solid var(--border-color-subtle, #eaecf0);
    color: var(--color-base, #202122);
    overflow-wrap: anywhere;
    scroll-margin-top: 4.5rem;
}

.mw-body-content .wm-bib-list > li.wm-bib-item:first-child {
    border-top-color: transparent;
}

.mw-body-content .wm-bib-list > li.wm-bib-item::marker {
    content: none;
}

/* {{sfn}} targets: the id sits on the <cite> inside the clipped source */
.wm-bib-item:target,
.wm-bib-item:has(:target) {
    background: var(--background-color-progressive-subtle, rgba(0, 127, 255, 0.1));
    border-radius: 4px;
}

/* a multi-column wrapper would squeeze the cards */
.wm-bib-holder {
    column-count: 1 !important;
    column-width: auto !important;
}

.wm-bib-enhanced > .wm-bib-src {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
}

.wm-bib-enhanced > .wm-bib-src cite {
    scroll-margin-top: 4.5rem;
}

.wm-bib-enhanced.wm-ref-open > .wm-bib-src {
    position: static;
    display: block;
    width: auto;
    height: auto;
    overflow: visible;
    clip-path: none;
    white-space: normal;
    margin-top: 0.45rem;
    padding: 0.45rem 0.7rem;
    border-left: 2px solid var(--border-color-base, #a2a9b1);
    font-size: 0.92em;
    color: var(--color-subtle, #54595d);
}

.wm-bib-enhanced .wm-ref-title {
    padding-right: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
}

@media (min-width: 641px) {
    .wm-bib-enhanced .wm-ref-meta {
        grid-template-columns: 11rem minmax(0, 1fr) 2.4rem 6.2rem;
    }
}

.wm-bib-enhanced:hover .wm-ref-more {
    opacity: 1;
}

/* External links: title, domain, archive chip, quiet description */
.wm-ext-card .wm-ref-title {
    padding-right: 0;
}

.wm-ext-card a.external,
.wm-ext-desc a.external {
    background-image: none !important;
    padding-right: 0 !important;
}

/* one small arrow on the title only */
.wm-ext-card a.wm-ref-title::after {
    content: "\\2197";
    margin-left: 0.25em;
    font-size: 0.8em;
    text-decoration: none;
    display: inline-block;
    opacity: 0.55;
}

.wm-ext-desc {
    display: block;
    margin-top: 0.15rem;
    color: var(--color-subtle, #54595d);
    overflow-wrap: anywhere;
}

.wm-ext-desc.wm-ext-clamp {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
}

.wm-ext-more {
    margin: 0.1rem 0 0;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 0.8125rem;
    color: var(--color-progressive, #36c);
    cursor: pointer;
    min-height: 24px;
}

.wm-ext-more:hover {
    text-decoration: underline;
}

/* sister-project note (Commons etc.): quiet, never over the list text */
.mw-parser-output .sistersitebox,
.mw-parser-output .sister-box,
.mw-parser-output .side-box-right {
    border-color: var(--border-color-subtle, #eaecf0);
    border-radius: 6px;
}

@media (max-width: 640px) {
    .wm-ref-meta {
        grid-template-columns: minmax(0, 1fr) auto;
        row-gap: 0.1rem;
    }

    .wm-ref-more {
        position: static;
        margin-left: auto;
    }

    ol.references > li {
        padding-right: 0.25rem;
        padding-top: 1.6rem;
    }

    ol.references .mw-cite-backlink {
        top: 0.3rem;
        max-width: none;
    }

    .wm-ref-au { grid-row: 1; grid-column: 1; }
    .wm-ref-yr { grid-row: 1; grid-column: 2; }
    .wm-ref-pub, .wm-ref-meta.wm-no-au > .wm-ref-pub { grid-row: 2; grid-column: 1 / -1; }
    .wm-ref-pp { grid-row: 3; grid-column: 1 / -1; }
}

/* Margin figures under an open hover card fade back and ignore the pointer; they return
   instantly (no transition on the way out) */
.wm-margin-covered {
    opacity: 0.35;
    pointer-events: none;
    transition: opacity 0.12s ease;
}
@media (prefers-reduced-motion: reduce) {
    .wm-margin-covered {
        transition: none;
    }
}

/* Marginalia mode: instead of fading, the margin figures move down out of the open card's
   way (a transform, so nothing reflows) and settle back when it closes */
.wm-margin-shifted {
    transform: translateY(var(--wm-shift, 0px));
    transition: transform 0.18s ease;
}
@media (prefers-reduced-motion: reduce) {
    .wm-margin-shifted {
        transition: none;
    }
}

/* The marginalia switch, in the page tabs beside the watch star */
#wm-marginalia-toggle {
    background: none;
    border: 0;
    border-radius: 0;
    box-shadow: inset 0 -2px 0 transparent;
    color: var(--color-progressive, #36c);
    cursor: pointer;
    font: inherit;
    font-size: 0.875rem;
    line-height: 14px;
    padding: 12px 0.75rem;
    white-space: nowrap;
}
#wm-marginalia-toggle:hover {
    color: var(--color-progressive--hover, #447ff5);
}
#wm-marginalia-toggle:focus-visible {
    outline: 2px solid var(--color-progressive, #36c);
    outline-offset: -2px;
}
/* on: the look of the selected tab (plain text, bar underneath) */
#wm-marginalia-toggle[aria-pressed="true"] {
    box-shadow: inset 0 -2px 0 currentColor;
    color: var(--color-base, #202122);
}
.wm-marginalia-item {
    display: inline-block;
    vertical-align: top;
}
@media (max-width: 1039px) {
    .wm-marginalia-item {
        display: none;
    }
}

/* Marginalia card: the source behind the citation you last pointed at, held in the right
   margin level with it (fixed, so it follows the line while you scroll) */
.wm-mg-card {
    background: var(--background-color-base, #fff);
    border: 1px solid var(--border-color-base, #a2a9b1);
    border-radius: 12px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
    box-sizing: border-box;
    color: var(--color-base, #202122);
    font-size: 0.875rem;
    line-height: 1.45;
    max-height: calc(100vh - 16px);
    overflow-wrap: anywhere;
    overflow-y: auto;
    padding: 0.65rem 0.85rem 0.75rem;
    position: fixed;
    z-index: 100;
}
.wm-mg-card[hidden] {
    display: none;
}
.wm-mg-n {
    color: var(--color-subtle, #54595d);
    display: block;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    margin-bottom: 0.25rem;
    text-transform: uppercase;
}
.wm-mg-card .wm-ref-card {
    display: none;
}
.wm-mg-card .reference-text {
    display: block;
}
sup.reference.wm-mg-active > a {
    background: var(--background-color-progressive-subtle, rgba(51, 102, 204, 0.18));
    border-radius: 3px;
    outline: 2px solid var(--background-color-progressive-subtle, rgba(51, 102, 204, 0.18));
}
@media (min-width: 1040px) {
    /* the margin card replaces the gadget's floating one */
    html.wm-marginalia .rt-tooltip {
        display: none !important;
    }
}

/* Hover cards in the right margin (placed by marginHoverCards): both the citation card
   (Reference Tooltips) and the page preview (Popups) sit beside the paragraph, tied to
   their link by a thin leader line, so they never cover text */
.wm-card-margin {
    max-width: none;
    border-radius: 12px;
}
html.skin-theme-clientpref-night .mwe-popups.wm-card-margin,
html.skin-theme-clientpref-night .rt-tooltip.wm-card-margin {
    box-shadow: 0 0 0 1px #3b4047, 0 20px 48px 0 rgba(0, 0, 0, 0.8);
}
.rt-tooltip.wm-card-margin .rt-tail {
    display: none;
}
.rt-tooltip.wm-card-margin .rt-hoverArea {
    margin: 0;
    padding: 0;
}
.rt-tooltip.wm-card-margin .rt-scroll,
.mwe-popups.wm-card-margin .mwe-popups-container {
    max-height: calc(100vh - 24px);
    overflow-y: auto;
}
.rt-tooltip.wm-card-margin .rt-scroll {
    overflow-x: hidden;
}
.rt-tooltip.wm-card-margin .rt-content {
    overflow-wrap: anywhere;
}
/* Page preview: no pointer notch, the whole extract (no clipping, no fade) and image beside it */
.mwe-popups.wm-card-margin,
.mwe-popups.wm-card-margin.flipped-x.mwe-popups-is-tall,
.mwe-popups.wm-card-margin.flipped-x-y.mwe-popups-is-tall {
    min-width: 0;
    min-height: 0;
}
.mwe-popups.wm-card-margin .mwe-popups-container {
    clip-path: none;
    margin: 0 !important;
    padding: 0 !important;
    border-radius: inherit;
}
.mwe-popups.wm-card-margin .mwe-popups-extract {
    float: none;
    width: auto;
    height: auto;
    min-height: 50px;
    max-height: none;
    overflow: visible;
    margin-bottom: 50px;
    flex: 1 1 auto;
}
.mwe-popups.wm-card-margin .mwe-popups-extract::after {
    display: none;
}
/* The picture runs to the card's edge (the card's own rounded corners clip it), with no
   outline of its own: a portrait one stands to the right of the text, a landscape one runs
   along the top (Popups marks which it is with is-tall / is-not-tall) */
.mwe-popups.wm-card-margin .mwe-popups-discreet {
    margin: 0 !important;
    display: block;
}
.mwe-popups.wm-card-margin .mwe-popups-thumbnail,
.mwe-popups.wm-card-margin.mwe-popups-is-tall .mwe-popups-discreet .mwe-popups-thumbnail,
.mwe-popups.wm-card-margin.mwe-popups-is-not-tall .mwe-popups-thumbnail {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 0;
    outline: 0;
    object-fit: cover;
}
.mwe-popups.wm-card-margin.mwe-popups-is-tall .mwe-popups-container {
    flex-direction: row;
}
.mwe-popups.wm-card-margin.mwe-popups-is-tall .mwe-popups-discreet {
    order: 1;
    flex: 0 0 11rem;
}
.mwe-popups.wm-card-margin.mwe-popups-is-tall .mwe-popups-thumbnail {
    height: 100%;
    min-height: 12rem;
}
.mwe-popups.wm-card-margin.mwe-popups-is-not-tall .mwe-popups-container {
    flex-direction: column;
}
.mwe-popups.wm-card-margin.mwe-popups-is-not-tall .mwe-popups-discreet {
    order: 0;
    flex: none;
}
.mwe-popups.wm-card-margin.mwe-popups-is-not-tall .mwe-popups-thumbnail {
    max-height: 14rem;
}
.wm-card-margin.rt-fade-in-up,
.wm-card-margin.rt-fade-in-down,
.wm-card-margin.mwe-popups-fade-in-up,
.wm-card-margin.mwe-popups-fade-in-down {
    animation: wm-rt-in 0.18s ease forwards;
}
.wm-card-margin.rt-fade-out-up,
.wm-card-margin.rt-fade-out-down,
.wm-card-margin.mwe-popups-fade-out-up,
.wm-card-margin.mwe-popups-fade-out-down {
    animation: wm-rt-out 0.18s ease forwards;
}
.wm-card-dismissed {
    display: none !important;
}
@keyframes wm-rt-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes wm-rt-out { from { opacity: 1; } to { opacity: 0; } }

.wm-card-margin > svg.wm-rt-leader,
.wm-rt-leader {
    --wm-rt-line: #72777d;
    position: absolute;
    left: 0;
    top: 0;
    width: 1px;
    height: 1px;
    overflow: visible;
    pointer-events: none;
}
.mwe-popups.wm-card-margin > svg.wm-rt-leader {
    overflow: visible;
}
html.skin-theme-clientpref-night .wm-rt-leader {
    --wm-rt-line: #a2a9b1;
}
.wm-rt-leader path,
.wm-rt-leader circle {
    fill: none;
}
.wm-rt-leader .wm-rt-hit {
    stroke: transparent;
    stroke-width: 16;
    pointer-events: stroke;
}
.wm-rt-leader .wm-rt-line {
    stroke: var(--wm-rt-line);
    stroke-width: 1;
    stroke-dasharray: 1;
    stroke-dashoffset: 0;
    animation: wm-rt-draw 0.32s 0.04s ease-out backwards;
}
.wm-rt-leader .wm-rt-dot {
    fill: var(--wm-rt-line);
}
@keyframes wm-rt-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@media (prefers-reduced-motion: reduce) {
    .wm-card-margin,
    .wm-card-margin.rt-fade-in-up,
    .wm-card-margin.rt-fade-in-down,
    .wm-card-margin.rt-fade-out-up,
    .wm-card-margin.rt-fade-out-down,
    .wm-card-margin.mwe-popups-fade-in-up,
    .wm-card-margin.mwe-popups-fade-in-down,
    .wm-card-margin.mwe-popups-fade-out-up,
    .wm-card-margin.mwe-popups-fade-out-down,
    .wm-rt-leader .wm-rt-line {
        animation: none;
    }
}
`;

        if (!style.parentNode) {
            document.head.appendChild(style);
        }
    }

    /* ── Reading time (in the byline) ───────────────────────────────────────── */

    function getArticleText(root) {
        return Array.prototype.slice.call(root.querySelectorAll('p, li'))
            .filter(function (node) {
                return !node.closest(EXCLUDED_TEXT_SELECTOR);
            })
            .map(function (node) {
                return node.textContent || '';
            })
            .join(' ');
    }

    // Returns the estimated minutes, or 0 for articles too short to bother.
    function getReadingMinutes(root) {
        var matches = getArticleText(root).match(/\b[\w'-]+\b/g);
        var wordCount = matches ? matches.length : 0;

        return wordCount < 250 ? 0 : Math.max(1, Math.round(wordCount / 230));
    }

    function addReadingTime(minutes) {
        var byline = document.querySelector('#siteSub');

        if (!minutes || document.getElementById('wm-reading-time')) {
            return;
        }

        var readingTime = document.createElement('span');

        readingTime.id = 'wm-reading-time';
        readingTime.textContent = minutes + ' min read';

        if (byline) {
            byline.appendChild(document.createTextNode(' · '));
            byline.appendChild(readingTime);
            return;
        }

        var heading = document.querySelector('#firstHeading');

        if (heading) {
            readingTime.style.display = 'block';
            heading.insertAdjacentElement('afterend', readingTime);
        }
    }

    /* ── Marginalia mode ────────────────────────────────────────────────────── */

    function setMarginalia(on) {
        var button = document.getElementById('wm-marginalia-toggle');

        document.documentElement.classList.toggle('wm-marginalia', on);
        storageSet(STORAGE_MARGINALIA, on ? '1' : '0');

        if (button) {
            button.setAttribute('aria-pressed', on ? 'true' : 'false');
        }

        if (!on) {
            marginaliaHide();
            // put every figure back where the article left it
            Array.prototype.forEach.call(document.querySelectorAll('.wm-margin-shifted'), function (el) {
                el._wmShift = 0;
                el.style.setProperty('--wm-shift', '0px');
                el.classList.remove('wm-margin-shifted');
            });
        }
    }

    function addMarginaliaToggle() {
        var watch = document.querySelector('#p-views .mw-watchlink, #ca-watch, #ca-unwatch');
        var list = watch ? watch.parentElement : document.querySelector('#p-views .vector-menu-content-list');
        var item;
        var button;

        if (!list || document.getElementById('wm-marginalia-toggle')) {
            return;
        }

        item = document.createElement('li');
        item.className = 'wm-marginalia-item mw-list-item';
        button = document.createElement('button');
        button.id = 'wm-marginalia-toggle';
        button.type = 'button';
        button.textContent = 'Marginalia';
        button.title = 'Show each citation you point at in the right margin, moving pictures out of its way';
        item.appendChild(button);
        list.insertBefore(item, watch ? watch.nextSibling : null);
        button.addEventListener('click', function () {
            setMarginalia(!isMarginalia());
        });
        setMarginalia(storageGet(STORAGE_MARGINALIA) === '1');
    }

    /* ── Section copy-link buttons ──────────────────────────────────────────── */

    function getHeadingId(heading) {
        if (heading.id) {
            return heading.id;
        }

        var childWithId = heading.querySelector('[id]');
        return childWithId ? childWithId.id : '';
    }

    function copyText(text) {
        function legacy() {
            return new Promise(function (resolve, reject) {
                var textarea = document.createElement('textarea');

                textarea.value = text;
                textarea.setAttribute('readonly', '');
                textarea.style.position = 'fixed';
                textarea.style.left = '-9999px';
                document.body.appendChild(textarea);
                textarea.select();

                try {
                    if (document.execCommand('copy')) {
                        resolve();
                    } else {
                        reject(new Error('copy refused'));
                    }
                } catch (error) {
                    reject(error);
                } finally {
                    textarea.remove();
                }
            });
        }

        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text).catch(legacy);
        }

        return legacy();
    }

    function getHeadingLabel(heading) {
        var clone = heading.cloneNode(true);

        Array.prototype.forEach.call(clone.querySelectorAll('.mw-editsection, .wm-copy-heading-link'), function (node) {
            node.remove();
        });

        return (clone.textContent || '').replace(/\s+/g, ' ').trim();
    }

    function addHeadingCopyLinks(root) {
        var headings = root.querySelectorAll('h2, h3, h4, h5, h6');

        Array.prototype.forEach.call(headings, function (heading) {
            var id = getHeadingId(heading);
            var button = document.createElement('button');

            if (!id || heading.querySelector('.wm-copy-heading-link')) {
                return;
            }

            heading.classList.add('wm-heading-with-copy');
            button.type = 'button';
            button.className = 'wm-copy-heading-link';
            button.textContent = '#';
            var label = getHeadingLabel(heading);

            button.setAttribute('aria-label', label ? 'Copy link to section: ' + label : 'Copy section link');
            button.title = 'Copy section link';

            var copyLink = function () {
                var url = window.location.origin + window.location.pathname + '#' + encodeURIComponent(id);

                copyText(url).then(function () {
                    button.textContent = 'Copied';
                    window.setTimeout(function () {
                        button.textContent = '#';
                    }, 1100);
                }, function () {
                    /* copy refused (no clipboard permission): leave the hint as it was */
                });
            };

            button.addEventListener('click', function (event) {
                event.preventDefault();
                event.stopPropagation();
                copyLink();
            });

            // Clicking the heading itself copies too, unless the click was on a link or
            // button, was a modified click, or finished selecting text.
            heading.addEventListener('click', function (event) {
                var selection = window.getSelection && window.getSelection();

                if (event.defaultPrevented ||
                    event.button !== 0 ||
                    event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
                    (event.target.closest && event.target.closest('a, button')) ||
                    (selection && !selection.isCollapsed)) {
                    return;
                }

                copyLink();
            });

            heading.appendChild(button);
        });
    }

    function focusSearch() {
        var input = document.querySelector('#searchInput, input[name="search"], input[type="search"]');

        if (!input) {
            return;
        }

        input.focus();
        if (typeof input.select === 'function') {
            input.select();
        }
    }

    /* ── Keyboard: t [ ] Home / ? ───────────────────────────────────────────── */

    var KEY_HELP = [
        ['t', 'Open or close the contents'],
        ['[', 'Previous section'],
        [']', 'Next section'],
        ['Home', 'Top of the article'],
        ['/', 'Search'],
        ['?', 'This list']
    ];

    function getKeysDialog() {
        var dialog = document.getElementById('wm-keys');

        if (dialog) {
            return dialog;
        }

        dialog = document.createElement('div');
        dialog.id = 'wm-keys';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-label', 'Keyboard shortcuts');
        dialog.tabIndex = -1;

        var title = document.createElement('p');
        var list = document.createElement('dl');

        title.className = 'wm-keys-title';
        title.textContent = 'Keyboard shortcuts';
        dialog.appendChild(title);

        KEY_HELP.forEach(function (row) {
            var dt = document.createElement('dt');
            var kbd = document.createElement('kbd');
            var dd = document.createElement('dd');

            kbd.textContent = row[0];
            dt.appendChild(kbd);
            dd.textContent = row[1];
            list.appendChild(dt);
            list.appendChild(dd);
        });

        dialog.appendChild(list);
        dialog.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                toggleKeysDialog(false);
            }
        });
        document.body.appendChild(dialog);

        document.addEventListener('pointerdown', function (event) {
            if (dialog.classList.contains('is-open') && !dialog.contains(event.target)) {
                toggleKeysDialog(false);
            }
        });

        return dialog;
    }

    var keysReturnFocus = null;

    function toggleKeysDialog(open) {
        var dialog = getKeysDialog();
        var isOpen = dialog.classList.contains('is-open');

        if (open === undefined) {
            open = !isOpen;
        }

        if (open === isOpen) {
            return;
        }

        dialog.classList.toggle('is-open', open);

        if (open) {
            keysReturnFocus = document.activeElement;
            dialog.focus();
        } else if (keysReturnFocus && keysReturnFocus.focus && keysReturnFocus.isConnected) {
            keysReturnFocus.focus();
        }
    }

    function addKeyboardShortcuts() {
        document.addEventListener('keydown', function (event) {
            if (event.defaultPrevented ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                isEditableElement(event.target)) {
                return;
            }

            // Keys that mean something to the focused control keep that meaning
            var target = event.target;

            if (target && target.closest && target.closest('[role="separator"], [role="slider"], [role="listbox"], [role="menu"], [role="dialog"]') &&
                event.key !== '?') {
                return;
            }

            switch (event.key) {
                case '/':
                    event.preventDefault();
                    focusSearch();
                    break;
                case 't':
                    if (!isRoomy() || !outline.handle) {
                        return;
                    }

                    event.preventDefault();
                    if (outlinePinned) {
                        // Already beside the text: `t` moves focus into it, or back out
                        if (focusInsideOutline()) {
                            document.activeElement.blur();
                        } else {
                            focusOutlinePanel();
                        }
                    } else if (outlineOpen) {
                        closeOutline();
                    } else {
                        setOutlineOpen(true, { focus: true });
                    }
                    break;
                case '[':
                case ']':
                    if (!sections.length) {
                        return;
                    }

                    event.preventDefault();
                    stepSection(event.key === ']' ? 1 : -1);
                    break;
                case 'Home':
                    if (!sections.length || event.shiftKey) {
                        return;
                    }

                    event.preventDefault();
                    goToSection(0);
                    break;
                case '?':
                    event.preventDefault();
                    toggleKeysDialog();
                    break;
                default:
                    break;
            }
        });
    }

    /* ── Outline: section model ─────────────────────────────────────────────── */

    function absTop(el) {
        return el.getBoundingClientRect().top + window.scrollY;
    }

    // Level-2 headings define the sections; section 0 is everything above the first.
    // "After the article": the sections editors put behind the prose. From the first
    // of them on, everything is back matter (it is a trailing run, never a middle one).
    // Strong names are always back matter and start it. Weak names (the subject's own
    // works, and generic ones like "Links") only count when they sit right next to it
    // or make up the very end of the article, so a "Resources" section in the middle of
    // an article doesn't turn the rest of it into back matter.
    var BACK_MATTER_STRONG_RE = /^(see_also|notes?|footnotes?|references?|citations?|bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|external_links|external_resources|external_sources|web_links|weblinks|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|explanatory_notes|general_references|reference_list|endnotes|notes_and_references|references_and_notes|footnotes_and_references|notes_and_sources|sources_and_notes|bibliography_and_sources|related_(articles|pages))$/i;
    var BACK_MATTER_WEAK_RE = /^(works|publications|discography|filmography|further_information|links|resources)$/i;

    function normalizeSectionId(id) {
        return String(id || '').replace(/[\s-]+/g, '_');
    }

    function isStrongBackMatterId(id) {
        return BACK_MATTER_STRONG_RE.test(normalizeSectionId(id));
    }

    function isBackMatterId(id) {
        return isStrongBackMatterId(id) || BACK_MATTER_WEAK_RE.test(normalizeSectionId(id));
    }

    // Index of the first back-matter entry in a list of ids, or -1. From the first
    // strong name on, everything is back matter; weak names just before it join it.
    function backMatterStart(ids) {
        var start = ids.length;

        for (var i = 0; i < ids.length; i++) {
            if (ids[i] && isStrongBackMatterId(ids[i])) {
                start = i;
                break;
            }
        }

        while (start > 0 && ids[start - 1] && isBackMatterId(ids[start - 1])) {
            start--;
        }

        return start < ids.length ? start : -1;
    }

    function collectSections(root) {
        var title = document.querySelector('#firstHeading');
        var list = [{
            id: '',
            label: 'Top',
            el: title || root,
            wrap: null,
            y0: 0,
            y1: 0,
            tick: null,
            subs: []
        }];
        var last = null;

        Array.prototype.forEach.call(root.querySelectorAll('h2, h3'), function (heading) {
            var id = getHeadingId(heading);
            var label = getHeadingLabel(heading);

            if (!id || !label) {
                return;
            }

            var entry = {
                id: id,
                label: label,
                el: heading,
                wrap: heading.closest('.mw-heading') || heading,
                y0: 0,
                y1: 0,
                tick: null
            };

            if (heading.tagName === 'H2') {
                entry.subs = [];
                list.push(entry);
                last = entry;
            } else if (last) {
                // A subsection: shown on the rail only while its section is the one being read
                last.subs.push(entry);
            }
        });

        return list;
    }

    function getContentEnd() {
        var content = document.getElementById('mw-content-text');

        return content ? content.getBoundingClientRect().bottom + window.scrollY : document.documentElement.scrollHeight;
    }

    // Measure every section in document coordinates and place the ticks.
    // Called again whenever the page can have changed height.
    function layoutOutline() {
        if (!sections.length || !outline.ticks) {
            return;
        }

        var total = Math.max(1, getContentEnd());

        sections.forEach(function (section, index) {
            section.y0 = index === 0 ? 0 : Math.min(total, Math.max(0, absTop(section.wrap || section.el)));
        });
        sections.forEach(function (section, index) {
            section.y1 = index + 1 < sections.length ? sections[index + 1].y0 : total;
        });
        sections.forEach(function (section) {
            section.subs.forEach(function (sub) {
                sub.y0 = Math.min(section.y1, Math.max(section.y0, absTop(sub.wrap || sub.el)));
            });
            section.subs.forEach(function (sub, k) {
                sub.y1 = k + 1 < section.subs.length ? section.subs[k + 1].y0 : section.y1;
            });
        });

        outline.total = total;
        placeLabels();
        layoutRailSlots();
        updateOutline(true);
    }

    // The rail has two blocks. The article is sized by section length, so you can
    // see where you are in it. The back matter (References can be most of a page)
    // would swallow the rail if it were sized the same way, so it is its own small
    // block at the bottom, under a plain line: one equal slot per entry (taller if
    // its title wraps).
    //
    // In the article block every entry gets at least what its title needs, and the
    // rest of the height is shared out by length, so a long list of short sections
    // is still readable. When even that doesn't fit, titles are kept for the section
    // being read, its neighbours, then the longest ones; the others stay as ticks
    // (their titles show on hover). The section being read also opens out into its
    // subsections.
    function layoutRailSlots() {
        if (!sections.length || !outline.ticks || !outline.total) {
            return;
        }

        var STEP = 18;
        var DIVIDER_GAP = 12;
        var root = document.documentElement;
        var labelsOn = root.classList.contains('wm-labels-on');
        var height = outline.ticks.clientHeight;
        var hasMeta = outline.metaFrom > 0 && !!outline.groupEl;
        var articleCount = hasMeta ? outline.metaFrom : sections.length;

        // A title's height: 18px when it is one line or hidden, more when it wraps
        function labelHeight(section) {
            var h = section.labelEl ? section.labelEl.offsetHeight : 0;

            return Math.max(STEP, h);
        }

        var metaBlock = 0;

        if (hasMeta) {
            metaBlock = DIVIDER_GAP * 2;

            for (var m = outline.metaFrom; m < sections.length; m++) {
                metaBlock += labelHeight(sections[m]) + 2;
            }
        }

        var firstLabel = sections[0] && sections[0].labelEl;
        var lineH = (firstLabel && parseFloat(getComputedStyle(firstLabel).lineHeight)) || 16;
        var articleH = Math.max(STEP * 3, height - metaBlock);
        var articleEnd = hasMeta ? sections[outline.metaFrom].y0 : outline.total;
        var nodes = [];

        function setSubHidden(sub, hidden) {
            if (sub.tick) {
                sub.tick.classList.toggle('wm-sub-hidden', hidden);
            }

            if (sub.labelEl) {
                sub.labelEl.classList.toggle('wm-sub-hidden', hidden);
            }
        }

        sections.forEach(function (section) {
            section.expanded = false;
            section.subs.forEach(function (sub) {
                setSubHidden(sub, true);
            });
        });

        // What gets a tick: each article section, the one being read as its pieces
        for (var i = 0; i < articleCount; i++) {
            var section = sections[i];
            var secEnd = i + 1 < articleCount ? sections[i + 1].y0 : articleEnd;

            section.expanded = i === currentIndex && section.subs.length > 0;

            if (section.expanded) {
                nodes.push({ section: i, sub: null, y0: section.y0, y1: Math.max(section.y0, section.subs[0].y0), tick: section.tick, label: section.labelEl });

                section.subs.forEach(function (sub) {
                    setSubHidden(sub, false);
                    nodes.push({ section: i, sub: sub, y0: sub.y0, y1: sub.y1, tick: sub.tick, label: sub.labelEl });
                });
            } else {
                nodes.push({ section: i, sub: null, y0: section.y0, y1: secEnd, tick: section.tick, label: section.labelEl });
            }
        }

        var n = nodes.length;
        var tickMin = Math.max(1, Math.min(5, Math.floor(articleH / n)));
        var minH = Math.ceil(lineH) + 2;
        var remaining = articleH - n * tickMin;

        nodes.forEach(function (node) {
            node.len = Math.max(0, node.y1 - node.y0);
            node.labeled = false;
        });

        if (labelsOn) {
            var distance = function (node) {
                var d = Math.abs(node.section - currentIndex);

                return d === 0 ? 0 : (d === 1 ? 1 : 2);
            };

            nodes.slice().sort(function (a, b) {
                return distance(a) - distance(b) || b.len - a.len;
            }).forEach(function (node) {
                if (minH - tickMin <= remaining) {
                    node.labeled = true;
                    remaining -= minH - tickMin;
                }
            });
        }

        var base = 0;
        var sumLen = 0;

        nodes.forEach(function (node) {
            base += node.labeled ? minH : tickMin;
            sumLen += node.len;
        });

        var leftover = Math.max(0, articleH - base);
        var y = 0;

        nodes.forEach(function (node) {
            var h = (node.labeled ? minH : tickMin) + (sumLen > 0 ? leftover * node.len / sumLen : leftover / n);

            node.top = y;
            node.h = h;
            y += h;

            if (node.tick) {
                node.tick.style.top = Math.round(node.top * 10) / 10 + 'px';
                node.tick.style.height = Math.round(h * 10) / 10 + 'px';
                node.tick.__node = node;
            }

            if (node.label) {
                node.label.__node = node;
                node.label.classList.toggle('wm-dropped', !node.labeled);
                node.label.style.top = Math.round(node.top) + 'px';
                // Lines that fit in the node's own height, never fewer than one
                node.label.style.setProperty('--wm-lines', String(Math.max(1, Math.floor(h / lineH))));
            }
        });

        if (hasMeta) {
            var my = articleH + DIVIDER_GAP;

            outline.groupEl.style.top = Math.round(my) + 'px';
            my += DIVIDER_GAP;

            for (var k2 = outline.metaFrom; k2 < sections.length; k2++) {
                var meta = sections[k2];
                var mh = labelHeight(meta);
                var mnode = { section: k2, sub: null, y0: meta.y0, y1: meta.y1, tick: meta.tick, label: meta.labelEl, labeled: true, top: my, h: mh };

                if (meta.tick) {
                    meta.tick.style.top = Math.round(my) + 'px';
                    meta.tick.style.height = mh + 'px';
                    meta.tick.__node = mnode;
                }

                if (meta.labelEl) {
                    meta.labelEl.style.top = Math.round(my) + 'px';
                    meta.labelEl.classList.remove('wm-dropped');
                    meta.labelEl.__node = mnode;
                }

                nodes.push(mnode);
                my += mh + 2;
            }
        }

        outline.nodes = nodes;
    }

    // Titles sit beside their ticks. They only show
    // where the gutter is wide enough to hold them (and the panel isn't pinned).
    function placeLabels() {
        var root = document.documentElement;
        var content = document.querySelector('.mw-content-container');

        if (!sections.length || !outline.ticks) {
            return;
        }

        var room = content ? content.getBoundingClientRect().left - 8 - 40 - OVERLAY_GAP_PX : 0;
        var show = isRoomy() && !outlinePinned && room >= 90;

        root.classList.toggle('wm-labels-on', show);

        if (!show || !outline.total) {
            return;
        }

        root.style.setProperty('--wm-label-w', Math.floor(room) + 'px');
        layoutRailSlots();
    }

    function updateOutline(force) {
        if (!sections.length || !outline.total) {
            return;
        }

        var vh = window.innerHeight;
        var maxScroll = document.documentElement.scrollHeight - vh;
        var scrollY = window.scrollY;
        var f = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
        // A reading line that sweeps from the top of the viewport to its bottom, so the
        // rail is empty at the top of the page and exactly full at the very end.
        var line = scrollY + vh * f;
        var probe = scrollY + vh * 0.3;
        var index = 0;

        sections.forEach(function (section, i) {
            if (section.y0 <= probe) {
                index = i;
            }
        });

        if (maxScroll > 0 && scrollY >= maxScroll - 2) {
            index = sections.length - 1;
        }

        var changed = index !== currentIndex;

        if (changed || force) {
            currentIndex = index;
            updateHandleLabel();
        }

        // The section being read opens out into its subsections (and the rest shrink to fit)
        if (changed && outline.nodes) {
            layoutRailSlots();
        }

        var current = sections[index];
        var curSub = -1;

        current.subs.forEach(function (sub, k) {
            if (sub.y0 <= probe) {
                curSub = k;
            }
        });

        (outline.nodes || []).forEach(function (node) {
            if (!node.tick) {
                return;
            }

            var span = node.y1 - node.y0;
            var p = span > 0 ? Math.min(1, Math.max(0, (line - node.y0) / span)) : (line >= node.y0 ? 1 : 0);
            var pct = Math.round(p * 1000) / 10 + '%';
            var isCurrent = node.section === index &&
                (node.sub ? current.subs[curSub] === node.sub : (!current.expanded || curSub < 0));

            if (force || node.tick.__wmP !== pct) {
                node.tick.__wmP = pct;
                node.tick.style.setProperty('--p', pct);
            }

            node.tick.classList.toggle('is-current', isCurrent);

            if (node.label) {
                node.label.classList.toggle('is-current', isCurrent);
            }
        });
    }

    function updateHandleLabel() {
        if (!outline.handle || !sections[currentIndex]) {
            return;
        }

        var label = sections[currentIndex].label;

        outline.handle.setAttribute('aria-label', 'Contents. Now reading: ' + label);
        outline.handle.title = 'Contents (t) · ' + label +
            (pinFits() && !outlinePinned ? ' · click to pin the contents beside the text' : '');
    }

    function goToSection(index, options) {
        var section = sections[index];

        if (!section) {
            return;
        }

        var top = index === 0 ? 0 : Math.max(0, section.y0 - SCROLL_OFFSET_PX);

        window.scrollTo({ top: top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });

        try {
            history.replaceState(null, '', index === 0
                ? window.location.pathname + window.location.search
                : '#' + encodeURIComponent(section.id));
        } catch (e) {
            /* history unavailable — the jump itself still works */
        }

        if (options && options.focus && section.el && section.el.focus) {
            if (!section.el.hasAttribute('tabindex')) {
                section.el.setAttribute('tabindex', '-1');
            }

            section.el.focus({ preventScroll: true });
        }
    }

    function goToSub(sub, options) {
        window.scrollTo({ top: Math.max(0, sub.y0 - SCROLL_OFFSET_PX), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });

        try {
            history.replaceState(null, '', '#' + encodeURIComponent(sub.id));
        } catch (e) {
            /* history unavailable — the jump itself still works */
        }

        if (options && options.focus && sub.el && sub.el.focus) {
            if (!sub.el.hasAttribute('tabindex')) {
                sub.el.setAttribute('tabindex', '-1');
            }

            sub.el.focus({ preventScroll: true });
        }
    }

    function stepSection(direction) {
        if (!sections.length) {
            return;
        }

        var probe = window.scrollY + SCROLL_OFFSET_PX + 4;
        var target;

        if (direction > 0) {
            for (target = 0; target < sections.length && sections[target].y0 <= probe; target++) { /* first section below */ }
        } else {
            // "previous" first returns to the start of the current section
            for (target = sections.length - 1; target > 0 && sections[target].y0 >= probe - 8; target--) { /* last section above */ }
        }

        if (target >= 0 && target < sections.length) {
            goToSection(target, { focus: true });
        }
    }

    /* ── Outline: the rail ──────────────────────────────────────────────────── */

    function nodeOfSection(index) {
        var found = null;

        (outline.nodes || []).forEach(function (node) {
            if (!found && node.section === index && !node.sub) {
                found = node;
            }
        });

        return found;
    }

    // The hover title for a tick. Not needed where its title is already printed beside it.
    function showTip(node) {
        if (!outline.tip || !node || !node.tick) {
            return;
        }

        if (document.documentElement.classList.contains('wm-labels-on') && node.labeled) {
            return;
        }

        var rect = node.tick.getBoundingClientRect();

        outline.tip.textContent = node.sub ? node.sub.label : sections[node.section].label;
        outline.tip.style.display = 'block';
        outline.tip.style.top = Math.max(56, Math.min(window.innerHeight - 40, rect.top + Math.min(rect.height, 24) / 2 - 14)) + 'px';
    }

    function hideTip() {
        if (outline.tip) {
            outline.tip.style.display = 'none';
        }
    }

    function buildOutline(root) {
        if (document.getElementById('wm-outline')) {
            return;
        }

        sections = collectSections(root);

        if (sections.length < 2) {
            sections = [];
            return;
        }

        var metaFrom = backMatterStart(sections.map(function (section) {
            return section.id;
        }));

        sections.forEach(function (section, index) {
            section.meta = metaFrom > 0 && index >= metaFrom;
        });
        outline.metaFrom = metaFrom > 0 ? metaFrom : -1;

        var nav = document.createElement('nav');
        var handle = document.createElement('button');
        var ticks = document.createElement('div');
        var tip = document.createElement('div');

        nav.id = 'wm-outline';
        nav.setAttribute('aria-label', 'Contents');

        handle.type = 'button';
        handle.className = 'wm-outline-handle';
        handle.setAttribute('aria-expanded', 'false');
        handle.setAttribute('aria-haspopup', 'true');
        if (document.getElementById('vector-toc')) {
            handle.setAttribute('aria-controls', 'vector-toc');
        }

        ticks.className = 'wm-ticks';
        ticks.setAttribute('aria-hidden', 'true');

        tip.id = 'wm-outline-tip';
        tip.setAttribute('aria-hidden', 'true');

        sections.forEach(function (section, index) {
            var tick = document.createElement('div');

            tick.className = 'wm-tick';
            tick.dataset.index = String(index);
            section.tick = tick;
            tick.classList.toggle('is-meta', !!section.meta);
            tick.classList.toggle('is-meta-start', index === outline.metaFrom);
            ticks.appendChild(tick);

            var label = document.createElement('div');

            label.className = 'wm-tick-label';
            label.dataset.index = String(index);
            label.textContent = section.label;
            section.labelEl = label;
            label.classList.toggle('is-meta', !!section.meta);
            ticks.appendChild(label);

            if (!section.meta) {
                section.subs.forEach(function (sub) {
                    var subTick = document.createElement('div');
                    var subLabel = document.createElement('div');

                    subTick.className = 'wm-tick wm-sub wm-sub-hidden';
                    subLabel.className = 'wm-tick-label wm-sub wm-sub-hidden';
                    subLabel.textContent = sub.label;
                    sub.tick = subTick;
                    sub.labelEl = subLabel;
                    ticks.appendChild(subTick);
                    ticks.appendChild(subLabel);
                });
            }

            if (index === outline.metaFrom) {
                var group = document.createElement('div');

                group.className = 'wm-tick-group';
                outline.groupEl = group;
                ticks.appendChild(group);
            }
        });

        nav.appendChild(handle);
        nav.appendChild(ticks);
        document.body.appendChild(nav);
        document.body.appendChild(tip);

        outline.nav = nav;
        outline.handle = handle;
        outline.ticks = ticks;
        outline.tip = tip;

        function tickNode(event) {
            var el = event.target.closest ? event.target.closest('.wm-tick, .wm-tick-label') : null;

            return (el && el.__node) || null;
        }

        // Moving onto the back-matter block expands it into the full outline
        var overMeta = false;

        function setOverMeta(over) {
            if (over === overMeta) {
                return;
            }

            overMeta = over;
            outlineHover = over;
            window.clearTimeout(hoverTimer);

            if (over) {
                hoverTimer = window.setTimeout(function () {
                    setOutlineOpen(true);
                }, HOVER_OPEN_MS);
            } else {
                scheduleOutlineClose();
            }
        }

        ticks.addEventListener('mouseover', function (event) {
            var node = tickNode(event);
            var onMeta = (!!node && !!sections[node.section].meta) ||
                (!!event.target.closest && !!event.target.closest('.wm-tick-group'));

            if (node) {
                showTip(node);
            }

            setOverMeta(onMeta);
        });
        ticks.addEventListener('mouseleave', function () {
            hideTip();
            setOverMeta(false);
        });
        ticks.addEventListener('click', function (event) {
            var node = tickNode(event);

            if (!node) {
                return;
            }

            if (node.sub) {
                goToSub(node.sub);
            } else {
                goToSection(node.section);
            }
        });

        handle.addEventListener('focus', function () {
            showTip(nodeOfSection(currentIndex));
        });
        handle.addEventListener('blur', hideTip);
        // Where the outline fits beside the text, the button pins it; otherwise it
        // opens and closes the overlay.
        handle.addEventListener('click', function () {
            if (pinFits()) {
                window.clearTimeout(hoverTimer);
                setPinned(true);
                focusOutlinePanel();
            } else {
                setOutlineOpen(!outlineOpen, { focus: true });
            }
        });
        handle.addEventListener('mouseenter', function () {
            outlineHover = true;
            window.clearTimeout(hoverTimer);
            hoverTimer = window.setTimeout(function () {
                setOutlineOpen(true);
            }, HOVER_OPEN_MS);
        });
        handle.addEventListener('mouseleave', function () {
            outlineHover = false;
            window.clearTimeout(hoverTimer);
            scheduleOutlineClose();
        });

        // Positions change with the window, with images loading and with anything
        // that grows or shrinks the page; remeasure on each, coalesced to one frame.
        var scheduled = false;

        function remeasure() {
            if (scheduled) {
                return;
            }

            scheduled = true;
            window.requestAnimationFrame(function () {
                scheduled = false;
                layoutOutline();
            });
        }

        window.addEventListener('resize', remeasure);
        window.addEventListener('load', remeasure);
        document.addEventListener('load', remeasure, true); /* img load events don't bubble */

        if (typeof ResizeObserver !== 'undefined') {
            new ResizeObserver(remeasure).observe(document.body);
        }

        var tickScheduled = false;

        window.addEventListener('scroll', function () {
            if (tickScheduled) {
                return;
            }

            tickScheduled = true;
            window.requestAnimationFrame(function () {
                tickScheduled = false;
                updateOutline(false);
            });
        }, { passive: true });

        layoutOutline();
    }

    /* ── Outline: the titled panel (Vector's TOC, as an overlay) ────────────── */

    function panelEl() {
        return document.querySelector('.vector-column-start');
    }

    function focusInsideOutline() {
        var panel = panelEl();
        var active = document.activeElement;

        return !!active && ((panel && panel.contains(active)) || (outline.nav && outline.nav.contains(active)));
    }

    function setOutlineOpen(open, options) {
        var root = document.documentElement;
        var panel = panelEl();

        if (open && (!isRoomy() || !panel || !outline.handle)) {
            return;
        }

        if (open === outlineOpen) {
            if (open && options && options.focus) {
                focusOutlinePanel();
            }

            return;
        }

        outlineOpen = open;
        root.classList.toggle('wm-outline-open', open);
        outline.handle.setAttribute('aria-expanded', open ? 'true' : 'false');
        hideTip();
        positionTocElements();

        if (open) {
            centerActiveTocItem();

            if (options && options.focus) {
                focusOutlinePanel();
            }
        } else if (focusInsideOutline() || (options && options.restoreFocus)) {
            outline.handle.focus();
        }
    }

    function focusOutlinePanel() {
        var target = document.querySelector('#vector-toc .vector-toc-list-item-active > .vector-toc-link') ||
            document.querySelector('#vector-toc .vector-toc-link');

        if (target) {
            target.focus({ preventScroll: true });
        }
    }

    function scheduleOutlineClose() {
        window.clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(function () {
            if (!outlineOpen || outlineHover || outlineResizing || focusInsideOutline()) {
                return;
            }

            setOutlineOpen(false);
        }, HOVER_CLOSE_MS);
    }

    function closeOutline() {
        if (!outlineOpen) {
            return false;
        }

        setOutlineOpen(false, { restoreFocus: focusInsideOutline() });
        return true;
    }

    function createTocBackdrop() {
        if (document.getElementById('wm-toc-backdrop')) {
            return;
        }

        var backdrop = document.createElement('div');

        backdrop.id = 'wm-toc-backdrop';
        backdrop.setAttribute('aria-hidden', 'true');
        backdrop.addEventListener('click', closeOutline);
        document.body.appendChild(backdrop);

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && !event.defaultPrevented && closeOutline()) {
                event.preventDefault();
            }
        });

        document.addEventListener('pointerdown', function (event) {
            var panel = panelEl();

            if (outlineOpen &&
                !(panel && panel.contains(event.target)) &&
                !(outline.nav && outline.nav.contains(event.target))) {
                closeOutline();
            }
        });

        var panel = panelEl();

        if (panel) {
            panel.addEventListener('mouseenter', function () {
                outlineHover = true;
                window.clearTimeout(hoverTimer);
            });
            panel.addEventListener('mouseleave', function () {
                outlineHover = false;
                scheduleOutlineClose();
            });
            panel.addEventListener('focusout', function () {
                window.setTimeout(function () {
                    if (outlineOpen && !focusInsideOutline() && !outlineHover && !outlineResizing) {
                        setOutlineOpen(false);
                    }
                }, 0);
            });
            // Jumping to a section from the panel puts it away
            panel.addEventListener('click', function (event) {
                if (event.target.closest && event.target.closest('a.vector-toc-link')) {
                    window.setTimeout(function () {
                        setOutlineOpen(false);
                    }, 0);
                }
            });
        }
    }

    /* ── Vector TOC placement ───────────────────────────────────────────────── */

    function getVectorTocElements() {
        var toc = document.getElementById('vector-toc');
        var pinnedContainer = document.getElementById('vector-toc-pinned-container');
        var unpinnedContainer = document.getElementById('vector-page-titlebar-toc-unpinned-container') ||
            document.getElementById('vector-toc-unpinned-container');

        return {
            pinnedContainer: pinnedContainer,
            toc: toc,
            unpinnedContainer: unpinnedContainer
        };
    }

    function placeVectorToc() {
        var elements = getVectorTocElements();
        var useRoomyToc = shouldUseRoomyToc();
        var target = useRoomyToc ? elements.pinnedContainer : elements.unpinnedContainer;

        document.documentElement.classList.toggle('wm-roomy-vector-toc', useRoomyToc);

        if (elements.toc && target && !target.contains(elements.toc)) {
            target.appendChild(elements.toc);
        }

        if (useRoomyToc && elements.toc) {
            initTocEnhancements();
        } else {
            // Outside the roomy layout there is no panel, and no resizer to focus or drag.
            if (outlineOpen) {
                setOutlineOpen(false);
            }

            var stale = document.getElementById('wm-toc-resizer');

            if (stale) {
                stale.remove();
            }

            document.documentElement.classList.remove('wm-toc-overlay');

            // Drop pinned state left over from the roomy layout (classes and the flag),
            // so a window shrunk below the breakpoint ends up exactly as a fresh load there
            positionTocElements();
        }
    }

    function keepVectorTocRoomy() {
        if (!document.getElementById('vector-toc')) {
            return;
        }

        placeVectorToc();
        window.addEventListener('resize', placeVectorToc);

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', placeVectorToc);
        }
    }

    // Split Vector's own list: from the first back-matter entry on, mark the entries
    // and put a heading ahead of them. Safe to run again.
    function markTocBackMatter() {
        var toc = document.getElementById('vector-toc');

        if (!toc || toc.querySelector('.wm-toc-group')) {
            return;
        }

        var items = Array.prototype.slice.call(toc.querySelectorAll('li.vector-toc-level-1'));
        var ids = items.map(function (li) {
            var link = li.querySelector('a.vector-toc-link');
            var href = link ? (link.getAttribute('href') || '') : '';

            try {
                return href.charAt(0) === '#' ? decodeURIComponent(href.slice(1)) : '';
            } catch (e) {
                return '';
            }
        });
        var from = backMatterStart(ids);

        if (from <= 0) {
            return;
        }

        var group = document.createElement('li');

        group.className = 'wm-toc-group';
        group.setAttribute('aria-hidden', 'true');
        items[from].parentNode.insertBefore(group, items[from]);

        for (var i = from; i < items.length; i++) {
            items[i].classList.add('wm-toc-meta');
        }
    }

    // The current entry must never hide inside a collapsed parent: open the
    // active item's ancestors (the reader can still collapse them afterwards).
    function expandActiveTocAncestors() {
        var toc = document.getElementById('vector-toc');
        var active = toc && toc.querySelectorAll('.vector-toc-list-item-active');

        if (!active || !active.length) {
            return;
        }

        var leaf = active[active.length - 1];
        var li = leaf.parentElement && leaf.parentElement.closest('li.vector-toc-list-item');

        while (li) {
            if (!li.classList.contains('vector-toc-list-item-expanded')) {
                li.classList.add('vector-toc-list-item-expanded');

                var toggle = li.querySelector(':scope > .vector-toc-toggle');

                if (toggle) {
                    toggle.setAttribute('aria-expanded', 'true');
                }
            }

            li = li.parentElement && li.parentElement.closest('li.vector-toc-list-item');
        }

        // Our own writes are not evidence that MediaWiki tracks the scroll
        if (tocObserver) {
            tocObserver.takeRecords();
        }
    }

    function centerActiveTocItem() {
        var activeLink = document.querySelector('.vector-toc-list-item-active > .vector-toc-link');

        if (!activeLink || typeof activeLink.scrollIntoView !== 'function') {
            return;
        }

        activeLink.scrollIntoView({ block: 'nearest' });
    }

    // MediaWiki normally marks the TOC entry for the section being read. Where it does
    // not (no scrollspy, blocked module, saved page), an IntersectionObserver takes over:
    // it is switched on only after the reader has moved through a section and MediaWiki
    // has changed nothing, and switched off again if MediaWiki's own marking appears.
    var FALLBACK_WAIT_MS = 700;
    var tocObserver = null;
    var tocFallbackOn = false;
    var tocForeignChanges = 0;
    var tocActiveId;

    function tocLinkFor(id) {
        var links = document.querySelectorAll('#vector-toc a.vector-toc-link');

        for (var i = 0; i < links.length; i++) {
            var href = links[i].getAttribute('href') || '';
            var target = href.charAt(0) === '#' ? href.slice(1) : '';

            try {
                target = decodeURIComponent(target);
            } catch (e) {
                /* keep the raw fragment */
            }

            if (target === id) {
                return links[i];
            }
        }

        return null;
    }

    function markTocActive(id) {
        var toc = document.getElementById('vector-toc');
        // Above the first heading the active entry is the first one, "(Top)"
        var link = id ? tocLinkFor(id) : (toc && toc.querySelector('a.vector-toc-link'));

        if (!toc) {
            return;
        }

        Array.prototype.forEach.call(toc.querySelectorAll('.vector-toc-list-item-active, .vector-toc-level-1-active'), function (li) {
            li.classList.remove('vector-toc-list-item-active', 'vector-toc-level-1-active');
        });

        var item = link && link.closest('li');

        if (item) {
            item.classList.add('vector-toc-list-item-active');

            var top = item;

            while (top.parentElement && top.parentElement.closest && top.parentElement.closest('li.vector-toc-list-item')) {
                top = top.parentElement.closest('li.vector-toc-list-item');
            }

            top.classList.add('vector-toc-level-1-active');
        }

        expandActiveTocAncestors();

        // Our own writes are not evidence that MediaWiki tracks the scroll
        if (tocObserver) {
            tocObserver.takeRecords();
        }

        if (outlineVisible()) {
            centerActiveTocItem();
        }
    }

    function watchSectionsForToc() {
        if (typeof IntersectionObserver === 'undefined' || !document.getElementById('vector-toc')) {
            return;
        }

        var headings = [];
        var reached = {};
        var enableTimer = 0;

        Array.prototype.forEach.call(document.querySelectorAll(ARTICLE_SELECTOR + ' h2, ' + ARTICLE_SELECTOR + ' h3, ' + ARTICLE_SELECTOR + ' h4'), function (heading) {
            var id = getHeadingId(heading);

            if (id && tocLinkFor(id)) {
                headings.push({ id: id, el: heading });
            }
        });

        if (!headings.length) {
            return;
        }

        function currentId() {
            var id = null;

            headings.forEach(function (h) {
                if (reached[h.id]) {
                    id = h.id;
                }
            });

            return id;
        }

        function evaluate() {
            var id = currentId();

            if (id === tocActiveId) {
                return;
            }

            tocActiveId = id;

            if (tocFallbackOn) {
                markTocActive(id);
                return;
            }

            if (!enableTimer) {
                // Count only what MediaWiki does from here on, not its setup at load
                tocForeignChanges = 0;
                enableTimer = window.setTimeout(function () {
                    enableTimer = 0;

                    if (!tocForeignChanges) {
                        tocFallbackOn = true;
                        markTocActive(tocActiveId);
                    }
                }, FALLBACK_WAIT_MS);
            }
        }

        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                var bounds = entry.rootBounds;
                var line = bounds ? bounds.bottom : window.innerHeight * 0.3;
                var id = entry.target.__wmId;

                // The root reaches far above the viewport, so a heading is "intersecting" from the
                // moment it comes up into the top 30% and stays so after it scrolls away; a jump
                // across several headings therefore still reports each of them.
                // Reached = its top is above the lower edge of that band
                reached[id] = entry.boundingClientRect.top < line;
            });

            evaluate();
        }, { rootMargin: '1000000px 0px -70% 0px', threshold: [0, 1] });

        headings.forEach(function (h) {
            h.el.__wmId = h.id;
            io.observe(h.el);
        });
    }

    function improveTocTracking() {
        var toc = document.getElementById('vector-toc');

        if (!toc || typeof MutationObserver === 'undefined') {
            return;
        }

        var scheduled = false;

        tocObserver = new MutationObserver(function () {
            // Anything reaching here was not written by us (we flush our own records)
            tocForeignChanges++;

            if (tocFallbackOn) {
                // MediaWiki is tracking after all: step aside
                tocFallbackOn = false;
            }

            if (scheduled) {
                return;
            }

            scheduled = true;
            window.requestAnimationFrame(function () {
                expandActiveTocAncestors();

                if (outlineVisible()) {
                    centerActiveTocItem();
                }

                scheduled = false;
            });
        });

        tocObserver.observe(toc, {
            attributes: true,
            attributeFilter: ['class'],
            subtree: true
        });

        watchSectionsForToc();
    }

    /* ── Panel drag-to-resize ───────────────────────────────────────────────── */

    function createTocResizeHandle() {
        var panel = panelEl();

        if (!panel || document.getElementById('wm-toc-resizer')) {
            return;
        }

        var handle = document.createElement('div');
        handle.id = 'wm-toc-resizer';
        handle.setAttribute('role', 'separator');
        handle.setAttribute('aria-orientation', 'vertical');
        handle.setAttribute('aria-label', 'Resize contents');
        handle.setAttribute('aria-valuemin', String(MIN_TOC_PX));
        handle.setAttribute('aria-valuemax', String(MAX_TOC_PX));
        handle.setAttribute('aria-valuenow', String(Math.round(DEFAULT_TOC_REM * getRem())));
        handle.setAttribute('tabindex', '0');
        panel.appendChild(handle);

        function currentPx() {
            return panel.getBoundingClientRect().width || DEFAULT_TOC_REM * getRem();
        }

        function setWidthPx(px, persist) {
            // A pinned panel can't grow into the text
            var max = outlinePinned ? Math.max(MIN_TOC_PX, Math.min(MAX_TOC_PX, gutterPx())) : MAX_TOC_PX;
            var clamped = Math.max(MIN_TOC_PX, Math.min(max, px));

            applyTocWidth((clamped / getRem()).toFixed(2) + 'rem');
            positionTocElements();

            if (persist) {
                storageSet(STORAGE_TOC_W, document.documentElement.style.getPropertyValue('--wm-toc-width').trim());
            }
        }

        handle.addEventListener('keydown', function (e) {
            var step = e.shiftKey ? 48 : 16;

            if (e.key === 'ArrowLeft') {
                setWidthPx(currentPx() - step, true);
            } else if (e.key === 'ArrowRight') {
                setWidthPx(currentPx() + step, true);
            } else if (e.key === 'Home') {
                setWidthPx(DEFAULT_TOC_REM * getRem(), true);
            } else if (e.key === 'End') {
                setWidthPx(MAX_TOC_PX, true);
            } else {
                return;
            }

            e.preventDefault();
            e.stopPropagation();
        });

        handle.addEventListener('dblclick', function () {
            setWidthPx(DEFAULT_TOC_REM * getRem(), true);
        });

        handle.addEventListener('pointerdown', function (e) {
            if (e.button !== 0 || !e.isPrimary) {
                return;
            }

            e.preventDefault();

            var pointerId = e.pointerId;
            var startX = e.clientX;
            var startPx = currentPx();

            try {
                handle.setPointerCapture(pointerId);
            } catch (err) {
                /* capture unsupported — events still arrive while over the handle */
            }

            outlineResizing = true;
            document.documentElement.classList.add('wm-toc-resizing');

            function onMove(ev) {
                if (ev.pointerId !== pointerId) {
                    return;
                }

                setWidthPx(startPx + (ev.clientX - startX), false);
            }

            function onEnd(ev) {
                if (ev.pointerId !== pointerId) {
                    return;
                }

                // Detach first so a storage failure can never leave the drag stuck.
                handle.removeEventListener('pointermove', onMove);
                handle.removeEventListener('pointerup', onEnd);
                handle.removeEventListener('pointercancel', onEnd);
                outlineResizing = false;
                document.documentElement.classList.remove('wm-toc-resizing');

                try {
                    handle.releasePointerCapture(pointerId);
                } catch (err) {
                    /* already released */
                }

                var val = document.documentElement.style.getPropertyValue('--wm-toc-width').trim();
                if (val) {
                    storageSet(STORAGE_TOC_W, val);
                }
            }

            handle.addEventListener('pointermove', onMove);
            handle.addEventListener('pointerup', onEnd);
            handle.addEventListener('pointercancel', onEnd);
        });
    }

    function panelWidthPx() {
        var rem = parseFloat(document.documentElement.style.getPropertyValue('--wm-toc-width'));

        return (isFinite(rem) ? rem : DEFAULT_TOC_REM) * getRem();
    }

    // How wide a pinned panel may be: the window minus the least text column worth
    // reading (30rem) and the panel's margins. The text column makes room for it.
    function gutterPx() {
        return getViewportWidth() - 30 * getRem() - 8 - 2 * getRem();
    }

    function pinFits() {
        return panelWidthPx() <= gutterPx();
    }

    function outlineVisible() {
        return outlineOpen || outlinePinned;
    }

    function updatePinButton() {
        var button = document.getElementById('wm-toc-pin');

        if (!button) {
            return;
        }

        button.setAttribute('aria-pressed', outlinePinned ? 'true' : 'false');
        button.textContent = outlinePinned ? '‹' : '›';
        button.title = outlinePinned ? 'Unpin the contents (collapse to the rail)' : 'Pin the contents beside the text';
        button.setAttribute('aria-label', button.title);
        updateHandleLabel();
    }

    function setPinned(pin) {
        outlinePinPref = pin;
        storageSet(STORAGE_TOC_PIN, pin ? '1' : '0');
        positionTocElements();
        fitMarginFigures();

        if (!pin && outline.handle) {
            outline.handle.focus();
        }
    }

    function createPinButton() {
        var header = document.querySelector('#vector-toc .vector-pinnable-header');

        if (!header || document.getElementById('wm-toc-pin')) {
            return;
        }

        var button = document.createElement('button');

        button.id = 'wm-toc-pin';
        button.type = 'button';
        button.addEventListener('click', function () {
            setPinned(!outlinePinned);
        });
        header.appendChild(button);
        updatePinButton();
    }

    // The text column is centered and never moves; if the open panel would reach
    // it, the panel floats above the text on a backdrop instead.
    function positionTocElements() {
        var panel = panelEl();
        var content = document.querySelector('.mw-content-container');
        var resizer = document.getElementById('wm-toc-resizer');
        var root = document.documentElement;

        if (!panel || !isRoomy()) {
            root.classList.remove('wm-toc-overlay', 'wm-outline-pinned', 'wm-pin-fits');
            outlinePinned = false;
            return;
        }

        // Pinning needs room beside the text; the width the panel would have is
        // known from its CSS variable even while it is hidden.
        var fits = pinFits();
        var pinned = outlinePinPref && fits;

        // While the panel is being dragged wider, keep it pinned
        if (outlineResizing && outlinePinned) {
            fits = true;
            pinned = true;
        }

        if (pinned !== outlinePinned) {
            outlinePinned = pinned;
            root.classList.toggle('wm-outline-pinned', pinned);

            if (pinned && outlineOpen) {
                setOutlineOpen(false);
            }

            if (pinned) {
                centerActiveTocItem();
            }
        }

        root.classList.toggle('wm-pin-fits', fits);
        updatePinButton();
        placeLabels();

        var rect = panel.getBoundingClientRect();
        var overlay = outlineOpen && !outlinePinned && !!content &&
            rect.right + OVERLAY_GAP_PX > content.getBoundingClientRect().left;

        root.classList.toggle('wm-toc-overlay', overlay);

        if (resizer) {
            resizer.setAttribute('aria-valuenow', String(Math.round(rect.width)));
        }
    }

    var tocListenersAdded = false;

    function initTocEnhancements() {
        if (!isRoomy()) {
            return;
        }

        // Don't clobber a width the user is mid-drag on, or one already applied.
        if (!document.documentElement.style.getPropertyValue('--wm-toc-width')) {
            applyTocWidth(tocWidthStored());
        }

        createTocResizeHandle();
        createTocBackdrop();
        createPinButton();
        positionTocElements();

        if (!tocListenersAdded) {
            tocListenersAdded = true;
            window.addEventListener('resize', positionTocElements);
        }
    }

    /* ── End-of-article closing block ───────────────────────────────────────── */

    function addArticleEnd(root, minutes) {
        var content = document.getElementById('mw-content-text');

        if (!content || document.getElementById('wm-article-end') || !sections.length) {
            return;
        }

        var block = document.createElement('aside');
        var line = document.createElement('p');
        var related = [];

        block.id = 'wm-article-end';
        block.setAttribute('aria-label', 'End of article');

        line.className = 'wm-end-line';
        line.textContent = minutes ? 'Read in about ' + minutes + ' min.' : 'End of article.';
        block.appendChild(line);

        // "See also" entries are the editors' own answer to "what next"
        var seeAlso = root.querySelector('[id="See_also"]');
        var seeAlsoHeading = seeAlso ? (seeAlso.closest('.mw-heading') || seeAlso.closest('h2') || seeAlso) : null;
        var node = seeAlsoHeading ? seeAlsoHeading.nextElementSibling : null;

        while (node && !/^H[1-6]$/.test(node.tagName) && !(node.classList && node.classList.contains('mw-heading'))) {
            Array.prototype.forEach.call(node.querySelectorAll('li > a[href]'), function (a) {
                if (related.length < 6 && !a.classList.contains('new') && a.textContent.trim()) {
                    related.push(a);
                }
            });
            node = node.nextElementSibling;
        }

        if (related.length) {
            var label = document.createElement('p');
            var list = document.createElement('ul');

            label.className = 'wm-end-label';
            label.textContent = 'See also';
            related.forEach(function (a) {
                var li = document.createElement('li');
                var copy = document.createElement('a');

                copy.href = a.getAttribute('href');
                copy.textContent = a.textContent;
                li.appendChild(copy);
                list.appendChild(li);
            });
            block.appendChild(label);
            block.appendChild(list);
        }

        var top = document.createElement('button');
        var topWrap = document.createElement('p');

        top.type = 'button';
        top.className = 'wm-end-top';
        top.textContent = 'Back to top';
        top.addEventListener('click', function () {
            goToSection(0, { focus: false });
        });

        topWrap.className = 'wm-end-line';
        topWrap.style.marginTop = '0.9rem';
        topWrap.appendChild(top);
        block.appendChild(topWrap);

        content.insertAdjacentElement('afterend', block);
    }

    // References as structured entries ---------------------------------------
    // CS1 citations carry their fields as COinS (span.Z3988, a URL-encoded
    // key/value list). For each reference we build a compact card from it:
    // linked title, then authors · publication · year, then the source domain
    // and a few identifier links. The original <li> content is left untouched
    // (hidden, one click away via "Full citation"), so anchors, back-links and
    // Wikipedia's own reference previews keep working. References that aren't
    // CS1 (plain text, notes with nested content) just keep their own text.
    var REF_ID_LINKS = [
        [/(^|\.)doi\.org$/, 'doi'],
        [/(^|\.)jstor\.org$/, 'JSTOR'],
        [/(^|\.)(pubmed\.ncbi\.nlm\.nih\.gov|ncbi\.nlm\.nih\.gov|europepmc\.org)$/, 'PubMed'],
        [/(^|\.)arxiv\.org$/, 'arXiv'],
        [/(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|webcitation\.org)$/, 'archive']
    ];

    function parseCoins(span) {
        var data = {};
        var raw = span.getAttribute('title') || '';

        raw.split('&').forEach(function (pair) {
            var i = pair.indexOf('=');
            var key;
            var value;

            if (i < 1) {
                return;
            }

            try {
                key = decodeURIComponent(pair.slice(0, i).replace(/\+/g, ' '));
                value = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' ')).trim();
            } catch (e) {
                return;
            }

            if (value) {
                (data[key] = data[key] || []).push(value);
            }
        });

        return data;
    }

    function coinsFirst(data, keys) {
        for (var i = 0; i < keys.length; i++) {
            if (data[keys[i]]) {
                return data[keys[i]][0];
            }
        }
        return '';
    }

    function refAuthors(data) {
        // COinS puts the first author in aulast/aufirst and the rest in au.
        var names = (data['rft.aulast'] || []).slice(0, 1).concat((data['rft.au'] || []).map(function (name) {
            return name.split(',')[0].trim();
        })).filter(function (name, i, all) {
            return name && all.indexOf(name) === i;
        });

        if (!names.length) {
            names = (data['rft.inst'] || []).slice(0, 1);
        }

        if (names.length > 3) {
            return names[0] + ' et al.';
        }

        if (names.length > 1) {
            return names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1];
        }

        return names[0] || '';
    }

    function refUrl(data, cite) {
        var ids = data.rft_id || [];
        var urls = ids.filter(function (id) {
            return /^https?:\/\//i.test(id);
        });
        var doi = ids.filter(function (id) {
            return /^info:doi\//i.test(id);
        })[0];

        if (urls.length) {
            return urls[0];
        }

        // Cites without a url= have no web address of their own: fall back to the
        // DOI, or to the first outbound link.
        if (doi) {
            return 'https://doi.org/' + doi.slice(9);
        }

        var link = cite.querySelector('a.external');
        return link ? link.href : '';
    }

    function refHost(url) {
        try {
            return new URL(url).hostname.replace(/^www\./, '');
        } catch (e) {
            return '';
        }
    }

    // "Title [Translated title] (in German)" -> a one-line span, or null.
    function refTranslation(cite, title) {
        var foreign = /cs1-prop-foreign-lang-source/.test(cite.className);
        var full = (cite.textContent || '').replace(/\s+/g, ' ');
        var at = full.indexOf(title);
        var rest = at < 0 ? full : full.slice(at + title.length);
        var trans = foreign ? (/^[\s"”’']*\[([^\]]{3,})\]/.exec(rest) || [])[1] : '';
        var lang = foreign ? (/\(in ([A-Z][^()]{1,60})\)/.exec(rest) || [])[1] : '';
        var parts = [];
        var line;

        if (trans) {
            parts.push(trans.trim());
        }

        if (lang) {
            parts.push(lang);
        }

        if (!parts.length) {
            return null;
        }

        line = document.createElement('span');
        line.className = 'wm-ref-trans';
        line.textContent = parts.join(' \u00b7 ');
        line.title = trans ? 'Translated title' + (lang ? ', language: ' + lang : '') : 'Language: ' + lang;

        return line;
    }

    // Hand-typed citations (no CS1 markup, so no COinS): "Author. 2007. <i>Title</i>.
    // Publisher. p. 4. ISBN …", "Author (date). "Title"</a>. <i>Paper</i>.", an
    // archived link plus a name, "Name, <i>Title</i>, Publisher, 1981." This reads
    // the same fields out of the text. It only answers when the part before the
    // title looks like names and something citation-like follows; prose, quotations
    // and notes return null and keep their own text.
    var REF_MONTHS = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
    var REF_DATE_RE = new RegExp('\\b(?:\\d{1,2}\\s+)?' + REF_MONTHS + '\\.?(?:\\s+\\d{1,2},?)?\\s+\\d{4}\\b', 'g');
    var REF_CITIES = /^(New York|London|Oxford|Cambridge|Boston|Chicago|Moscow|Paris|Berlin|Toronto|Stanford|Princeton|Washington|Basingstoke|Abingdon)$/;
    var REF_PARTICLES = /^(van|von|de|der|den|da|di|du|la|le|del|della|bin|ibn|al|el|ter|ten|zu|y|st\.)$/i;

    function refCleanTitle(s) {
        return s.replace(/^[\s"“'‘]+/, '').replace(/[\s"”'’.,;:]+$/, '').replace(/\s+/g, ' ');
    }

    function refSurnames(head) {
        var h = head.replace(REF_DATE_RE, ' ').replace(/\[[^\]]*\]/g, ' ').replace(/\(?\b(?:1[5-9]|20)\d\d[a-z]?\b\)?/g, ' ').replace(/^[\s.,;:()"“\[\]]+|[\s.,;:()"“\[\]]+$/g, '').replace(/\s+/g, ' ');
        var parts;
        var ok = true;

        if (!h) {
            return [];
        }

        if (h.length > 90 || /[\d"“”]/.test(h)) {
            return null;
        }

        parts = h.split(/\s*(?:;|,?\s+and\s+|\s+&\s+)\s*/).map(function (p) {
            return p.replace(/^[\s,.]+|[\s,]+$/g, '');
        }).filter(Boolean);

        parts.forEach(function (p) {
            p.split(/[\s,]+/).forEach(function (token) {
                if (token && !/^[\p{Lu}]/u.test(token) && !REF_PARTICLES.test(token)) {
                    ok = false;
                }
            });
        });

        if (!ok || !parts.length || parts.length > 8) {
            return null;
        }

        return parts.map(function (p) {
            var name = p.indexOf(',') > 0 ? p.split(',')[0] : p.replace(/(?:,?\s+(?:Jr|Sr|II|III)\.?)$/, '').split(' ').pop();

            return name.trim();
        }).filter(Boolean);
    }

    function parsePlainRef(text) {
        var plain = (text.textContent || '').replace(/[\s ]+/g, ' ').trim();
        var isbnLink = text.querySelector('a[href*="Special:BookSources"]');
        var ext = [];
        var italics = [];
        var link = null;
        var node = null;
        var kind;
        var title;
        var url = '';
        var start;
        var end;
        var head;
        var tail;
        var names;
        var data = {};
        var year;
        var pages;
        var container = '';
        var publisher = '';
        var volume = '';
        var m;
        var q;
        var qi;

        if (plain.length > 420 || text.querySelector('ul, ol, dl, table, blockquote, cite, span.Z3988')) {
            return null;
        }

        Array.prototype.forEach.call(text.querySelectorAll('a.external'), function (a) {
            var label = a.textContent.trim();

            if (!/^archived?$/i.test(label) && !/^10\.\d{4,}\//.test(label) &&
                    !REF_ID_LINKS.some(function (rule) { return rule[0].test(refHost(a.href)); })) {
                ext.push(a);
            }
        });
        Array.prototype.forEach.call(text.querySelectorAll('i'), function (el) {
            if (!el.closest('a') && !(el.parentNode && el.parentNode.closest && el.parentNode.closest('i'))) {
                italics.push(el);
            }
        });

        // the title: a quoted string, an external link, or the first italic run - whichever comes first
        link = ext[0] || null;
        node = link;

        if (link && link.closest('i')) {
            node = link.closest('i');
        }

        if (italics.length && (!node || (node.compareDocumentPosition(italics[0]) & 4) === 0 && node !== italics[0])) {
            node = italics[0];
            link = null;
        }

        if (!node) {
            return null;
        }

        if (node.tagName === 'I') {
            title = refCleanTitle(node.textContent);
            kind = 'book';
            link = ext.filter(function (a) { return node.contains(a); })[0] || link;
        } else {
            title = refCleanTitle(node.textContent);
            kind = 'article';
        }

        if (!title || title.length > 200) {
            return null;
        }

        start = plain.indexOf(title);
        end = start + title.length;

        // an unlinked quoted title that starts before the italic run ("Name, "Title." <i>Paper</i> …")
        if (kind === 'book' && !(link && node.contains(link))) {
            q = /(^|[.,:)\]]\s+|^\s*)["“]([^"”]{3,200}?)[.,]?["”]/.exec(plain);
            qi = q ? q.index + q[1].length : -1;

            if (q && qi < start) {
                title = refCleanTitle(q[2]);
                start = qi;
                end = qi + q[0].length - q[1].length;
                kind = 'article';
                link = null;
                container = refCleanTitle(node.textContent);
            }
        }

        if (start < 0) {
            return null;
        }

        head = plain.slice(0, start);
        tail = plain.slice(end);

        // <i>Title</i>: "a long quotation ..." is prose quoting a book, not a citation
        if (/^\s*[:,]?\s*["“]/.test(tail) && kind === 'book') {
            return null;
        }

        names = refSurnames(head);

        // "Title Archived date at the Wayback Machine by Author, 1999."
        if ((!names || !names.length) && (m = /Wayback Machine by ([^,.]+?)(?:,\s*(\d{4}))?\.?$/.exec(tail))) {
            names = refSurnames(m[1]);
            head += ' ' + (m[2] || '');
        }

        if (names === null) {
            return null;
        }

        year = (head.replace(/\[[^\]]*\]/g, ' ').match(/\b(?:1[5-9]|20)\d\d\b/) || [])[0];

        tail = tail.replace(/\bRetrieved\b.*$/, '').replace(/\bArchived\b.*$/, '');

        if (!year) {
            year = (tail.replace(/\[[^\]]*\]/g, ' ').match(/\b(?:1[5-9]|20)\d\d\b/) || [])[0];
        }

        m = /\bpp?\.\s*(\d+(?:\s*[–-]\s*\d+)?)/.exec(tail);
        pages = m ? m[1].replace(/\s+/g, '') : '';

        // journal: <i>Paper</i> 12.4 (2011): 391–411.
        if (kind === 'article') {
            var after = tail;

            if (container) {
                after = plain.slice(plain.indexOf(container, Math.max(0, end - 1)) + container.length).replace(/\bRetrieved\b.*$/, '');
            } else {
                var cn = italics.filter(function (el) { return el !== node && !node.contains(el); })[0];

                if (cn) {
                    container = refCleanTitle(cn.textContent);
                    after = plain.slice(plain.indexOf(container, end) + container.length).replace(/\bRetrieved\b.*$/, '');
                }
            }

            m = /^\s*(\d+(?:[.(]\d+\)?)?)\s*(?:\(\d{4}\))?\s*:\s*(\d+\s*[–-]\s*\d+)/.exec(after);

            if (m) {
                volume = m[1];
                pages = pages || m[2].replace(/\s+/g, '');
            }
        }

        // publisher / site: the first plain chunk of what is left once identifiers, dates and asides are gone
        var left = tail.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(REF_DATE_RE, ' ').replace(/ISBN\s*[\dXx\- ]+/g, ' ').replace(/\bdoi\s*:\s*\S+/gi, ' ')
            .replace(/\bpp?\.\s*[\d–\-, ]+/g, ' ').replace(/\b(?:1[5-9]|20)\d\d\b/g, ' ').replace(/\bIn\b[^.]*\./, ' ');

        ext.forEach(function (a) {
            left = left.replace(a.textContent.trim(), ' ');
        });

        if (!container || kind === 'book') {
            left.split(/\s*[.;]\s+|\s*[.;]$|,\s+|:\s+(?=[A-Z])/).some(function (chunk) {
                chunk = chunk.replace(/^[\s,.:"“”]+|[\s,.:"“”]+$/g, '');

                if (chunk.length < 2 || chunk.length > 60 || REF_CITIES.test(chunk) || /^(\d|ed\b|vol|ISBN|and\b|by\b)/i.test(chunk) || !/[A-Za-z]/.test(chunk)) {
                    return false;
                }

                if (kind === 'article') {
                    container = chunk;
                } else {
                    publisher = chunk;
                }

                return true;
            });
        }

        // "Cambridge: Cambridge University Press" came through the colon rule; anything with a stray colon is not a name
        if (!names.length && !year && !publisher && !container && !isbnLink && !pages && !/^[\s.,;]*$/.test(tail)) {
            return null;
        }

        if (kind === 'book' && !year && !publisher && !isbnLink && !pages && !/^[\s.,;]*$/.test(tail)) {
            return null;
        }

        if (kind === 'article') {
            data['rft.atitle'] = [title];
            data['rft.jtitle'] = container ? [container] : [];
            data['rft.volume'] = volume ? [volume] : [];
        } else {
            data['rft.btitle'] = [title];
            data['rft.pub'] = publisher ? [publisher] : [];
        }

        data['rft.aulast'] = names.slice(0, 1);
        data['rft.au'] = names.slice(1);
        data['rft.date'] = year ? [year] : [];
        data['rft.pages'] = pages ? [pages] : [];

        Object.keys(data).forEach(function (k) {
            if (!data[k].length) {
                delete data[k];
            }
        });

        url = link ? link.href : (ext[0] ? ext[0].href : '');

        return { data: data, cite: text, isbn: isbnLink, url: url };
    }

    function buildRefCard(li, text) {
        var cites = text.querySelectorAll('cite.citation');
        var cite = cites.length === 1 ? cites[0] : null;
        var coins = text.querySelectorAll('span.Z3988');
        var plain = null;
        var data;
        var title;
        var url;
        var card;
        var head;
        var container;
        var year;
        var detail;
        var foot;
        var host;
        var seen = {};

        if (!cite && !coins.length) {
            plain = parsePlainRef(text);
        }

        if (plain) {
            cite = plain.cite;
            data = plain.data;
        } else if (!cite || coins.length !== 1) {
            return null;
        } else {
            data = parseCoins(coins[0]);
        }

        title = coinsFirst(data, ['rft.atitle', 'rft.btitle', 'rft.title']);

        if (!title) {
            return null;
        }

        // A stray closing bracket the editor typed ("...Assembly)") isn't part of the title
        if (/\)$/.test(title) && title.indexOf('(') < 0) {
            title = title.replace(/\s*\)+$/, '');
        }

        url = plain ? plain.url : refUrl(data, cite);
        container = data['rft.atitle'] ? coinsFirst(data, ['rft.jtitle', 'rft.btitle']) : coinsFirst(data, ['rft.jtitle', 'rft.pub']);

        if (container === title) {
            container = '';
        }

        // A website name that is just the domain: the footer already says it once
        if (container && /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(container) &&
                container.replace(/^www\./i, '').toLowerCase() === refHost(url).toLowerCase()) {
            container = '';
        }

        if (container && data['rft.atitle'] && data['rft.volume']) {
            container += ' ' + data['rft.volume'][0] + (data['rft.issue'] ? '(' + data['rft.issue'][0] + ')' : '');
        }

        year = (coinsFirst(data, ['rft.date']).match(/\d{4}/) || [''])[0];

        card = document.createElement('span');
        card.className = 'wm-ref-card';

        head = document.createElement(url ? 'a' : 'span');
        head.className = 'wm-ref-title';
        head.textContent = title;

        if (title.length > 80) {
            head.title = title;
        }

        if (url) {
            head.href = url;
            head.rel = 'nofollow';
        }

        card.appendChild(head);

        // Foreign-language sources: keep the translated title and the language as
        // a quiet second line instead of dropping them with the rest of the cite.
        var second = refTranslation(cite, title);

        if (second) {
            card.appendChild(second);
        }

        if (cite.querySelector('.id-lock-subscription, .id-lock-registration')) {
            var lock = document.createElement('span');

            lock.className = 'wm-ref-flag';
            lock.textContent = cite.querySelector('.id-lock-subscription') ? 'paid' : 'login';
            card.appendChild(lock);
        }

        // Fixed columns, always all four, so entries line up and can be skimmed.
        var pages = data['rft.pages'] ? data['rft.pages'][0] : (data['rft.spage'] ? data['rft.spage'][0] + (data['rft.epage'] ? '–' + data['rft.epage'][0] : '') : '');
        var cells = [
            ['au', refAuthors(data)],
            ['pub', container],
            ['yr', year],
            ['pp', pages ? (/[–-]/.test(pages) ? 'pp.\u00a0' : 'p.\u00a0') + pages : '']
        ];

        detail = document.createElement('span');
        detail.className = 'wm-ref-meta';

        cells.forEach(function (cell) {
            var item;

            if (!cell[1]) {
                return;
            }

            item = document.createElement('span');
            item.className = 'wm-ref-' + cell[0];
            item.textContent = cell[1];
            item.title = cell[1];
            detail.appendChild(item);
        });

        if (!refAuthors(data)) {
            detail.classList.add('wm-no-au');
        }

        if (detail.children.length) {
            card.appendChild(detail);
        }

        foot = document.createElement('span');
        foot.className = 'wm-ref-foot';
        host = refHost(url);

        if (host) {
            var domain = document.createElement('span');

            domain.className = 'wm-ref-domain';
            domain.textContent = host;
            foot.appendChild(domain);
        }

        cite.querySelectorAll('a.external').forEach(function (a) {
            var label = '';
            var link;

            if (a.href === url) {
                return;
            }

            REF_ID_LINKS.forEach(function (rule) {
                if (!label && rule[0].test(refHost(a.href))) {
                    label = rule[1];
                }
            });

            if (!label || seen[label]) {
                return;
            }

            seen[label] = true;
            link = document.createElement('a');
            link.className = 'wm-ref-chip';
            link.href = a.href;
            link.rel = 'nofollow';
            link.textContent = label;
            foot.appendChild(link);
        });

        var isbn = plain ? plain.isbn : cite.querySelector('a[href*="Special:BookSources"]');

        if (isbn) {
            var isbnChip = document.createElement('a');

            isbnChip.className = 'wm-ref-chip';
            isbnChip.href = isbn.href;
            isbnChip.textContent = 'ISBN';
            isbnChip.title = 'ISBN ' + isbn.textContent.trim();
            foot.appendChild(isbnChip);
        }

        var toggle = document.createElement('button');

        toggle.type = 'button';
        toggle.className = 'wm-ref-more';
        toggle.textContent = 'Full citation';
        toggle.setAttribute('aria-expanded', 'false');
        toggle.addEventListener('click', function () {
            var open = li.classList.toggle('wm-ref-open');

            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        foot.appendChild(toggle);

        card.appendChild(foot);
        trackDoi(card, cardDoi(data, cite));

        return card;
    }

    // DOI records as the source of truth ---------------------------------------
    // A citation with a DOI gets its title, authors, journal / publisher, year,
    // volume / issue and pages from the record Wikipedia's own citation service
    // (Citoid, /api/rest_v1/data/citation/mediawiki/<doi>) returns - same origin,
    // so the page's Content-Security-Policy allows it, no userscript manager
    // needed. The card is drawn from the page's own markup first and upgraded
    // when the record arrives, once it is near the screen. Any failure leaves it as
    // it was. Only the DOI is sent (no cookies), results are cached 30 days in
    // localStorage (wm-doi-cache; failures one day) and in memory, at most four
    // requests run at once, and the JSON is untrusted: everything goes in through
    // textContent.
    var DOI_CACHE_KEY = 'wm-doi-cache';
    var DOI_TTL_MS = 30 * 24 * 3600 * 1000;
    var DOI_FAIL_TTL_MS = 24 * 3600 * 1000;
    var DOI_MAX_ACTIVE = 4;
    var DOI_RE = /^10\.\d{4,9}\/\S+$/;
    var doiStore = null;
    var doiWaiting = {};
    var doiQueue = [];
    var doiActive = 0;
    var doiOff = false;
    var doiObserver = null;

    function doiLoad() {
        var saved;
        var now = Date.now();

        if (doiStore) {
            return doiStore;
        }

        doiStore = {};

        try {
            saved = JSON.parse(storageGet(DOI_CACHE_KEY) || '{}');
        } catch (e) {
            saved = {};
        }

        Object.keys(saved || {}).forEach(function (doi) {
            if (saved[doi] && typeof saved[doi].t === 'number' && now - saved[doi].t < DOI_TTL_MS) {
                doiStore[doi] = saved[doi];
            }
        });

        return doiStore;
    }

    function doiRemember(doi, rec) {
        // a failure is remembered for a day only: stamp it as already (TTL - 1 day) old
        doiLoad()[doi] = { t: Date.now() - (rec ? 0 : DOI_TTL_MS - DOI_FAIL_TTL_MS), v: rec };
        storageSet(DOI_CACHE_KEY, JSON.stringify(doiStore));
    }

    function plainText(value) {
        // Record titles can carry <i>, MathML ... : keep only the text
        var s = typeof value === 'string' ? value : '';

        if (s.indexOf('<') >= 0 || s.indexOf('&') >= 0) {
            s = new DOMParser().parseFromString(s, 'text/html').body.textContent || '';
        }

        return s.replace(/\s+/g, ' ').replace(/\s+([:;,?!])/g, '$1').trim();
    }

    // "WHEATCROFT" -> "Wheatcroft"
    function doiName(name) {
        return name.length > 3 && name === name.toUpperCase() && /[A-Z]/.test(name) ?
            name.toLowerCase().replace(/(^|[\s'\u2019-])(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); }) : name;
    }

    function doiRecord(json) {
        var m = Array.isArray(json) ? json[0] : null;
        var people;
        var type;
        var year;
        var rec;

        if (!m || typeof m !== 'object' || typeof m.itemType !== 'string') {
            return null;
        }

        function list(v) {
            return Array.isArray(v) ? v : [];
        }

        // creators are [first, last] pairs (a single-element pair is an institution)
        people = (list(m.author).length ? list(m.author) : list(m.editor)).map(function (p) {
            return Array.isArray(p) ? doiName(plainText(p[1] || p[0])) : '';
        }).filter(Boolean);

        year = typeof m.date === 'string' ? (/\b(\d{4})\b/.exec(m.date) || [])[1] : '';
        type = m.itemType;

        rec = {
            title: plainText(m.title),
            au: people.slice(0, 4),
            cont: plainText(m.publicationTitle || m.bookTitle || m.proceedingsTitle || m.encyclopediaTitle || m.websiteTitle),
            pub: plainText(m.publisher),
            vol: plainText(m.volume),
            iss: plainText(m.issue),
            yr: year && Number(year) > 1000 && Number(year) < 3000 ? year : '',
            pg: typeof m.pages === 'string' ? plainText(m.pages).replace(/\s*-\s*/g, '\u2013') : '',
            art: /^(journalArticle|conferencePaper|bookSection|encyclopediaArticle|magazineArticle|newspaperArticle)$/.test(type)
        };

        return rec.title || rec.au.length || rec.cont || rec.pub ? rec : null;
    }

    function doiFetch(doi, done) {
        var url = '/api/rest_v1/data/citation/mediawiki/' + encodeURIComponent(doi);

        if (typeof fetch !== 'function') {
            doiOff = true;
            done(null, false);
            return;
        }

        fetch(url, { credentials: 'omit', headers: { Accept: 'application/json' } }).then(function (r) {
            if (r.status === 429 || (r.status >= 500 && r.status !== 520)) {
                done(null, false, true);
                return null;
            }

            // 404 / 520: no record; remember that for a day
            if (r.status !== 200) {
                done(null, true);
                return null;
            }

            return r.json().then(function (json) {
                done(doiRecord(json), true);
            });
        }).catch(function () {
            // offline or blocked: stop asking on this page
            doiOff = true;
            done(null, false);
        });
    }

    function doiCell(card, name, text) {
        var meta = card.querySelector(':scope > .wm-ref-meta');
        var order = ['au', 'pub', 'yr', 'pp'];
        var cell;
        var next = null;

        if (!text) {
            return;
        }

        if (!meta) {
            meta = document.createElement('span');
            meta.className = 'wm-ref-meta';
            card.insertBefore(meta, card.querySelector(':scope > .wm-ref-foot'));
        }

        cell = meta.querySelector(':scope > .wm-ref-' + name);

        if (!cell) {
            cell = document.createElement('span');
            cell.className = 'wm-ref-' + name;
            Array.prototype.forEach.call(meta.children, function (c) {
                if (!next && order.indexOf(c.className.replace('wm-ref-', '')) > order.indexOf(name)) {
                    next = c;
                }
            });
            meta.insertBefore(cell, next);
        }

        cell.textContent = text;
        cell.title = text;

        if (name === 'au') {
            meta.classList.remove('wm-no-au');
        }
    }

    function doiSameTitle(page, record) {
        function key(t) {
            return t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
        }

        return key(page) === key(record) || (key(record).length > 8 && key(page).indexOf(key(record)) === 0);
    }

    function applyDoi(card, rec) {
        var head = card.querySelector(':scope > .wm-ref-title');
        var before = card.textContent;
        var names = rec.au;
        var container = rec.art ? (rec.cont || rec.pub) : (rec.pub || rec.cont);
        var pubCell = card.querySelector(':scope > .wm-ref-meta > .wm-ref-pub');

        // A chapter's DOI can resolve to the whole book: the record is then the page's container, not the cited item
        if (pubCell && rec.title && (doiSameTitle(pubCell.textContent, rec.title) || doiSameTitle(rec.title, pubCell.textContent))) {
            card.setAttribute('data-wm-doi-state', 'same');
            return;
        }

        // The record wins unless it is the same title with other casing, or the page's title with
        // its subtitle cut off
        if (rec.title && head && !doiSameTitle(head.textContent, rec.title)) {
            head.textContent = rec.title;
            head.title = rec.title.length > 80 ? rec.title : '';
        }

        if (names.length) {
            doiCell(card, 'au', names.length > 3 ? names[0] + ' et al.' :
                (names.length > 1 ? names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1] : names[0]));
        }

        if (container) {
            doiCell(card, 'pub', container + (rec.art && rec.cont && rec.vol ? ' ' + rec.vol + (rec.iss ? '(' + rec.iss + ')' : '') : ''));
        }

        doiCell(card, 'yr', rec.yr);

        // Cited pages ("p. 5") belong to the citation, not to the work: only an article's own range replaces them,
        // and never with a bare first page when the page already shows a range
        if (rec.pg && rec.art && (/[\u2013-]/.test(rec.pg) || !card.querySelector(':scope > .wm-ref-meta > .wm-ref-pp'))) {
            doiCell(card, 'pp', (/[–-]/.test(rec.pg) ? 'pp. ' : 'p. ') + rec.pg);
        }

        card.setAttribute('data-wm-doi-state', card.textContent === before ? 'same' : 'enriched');
    }

    var doiTries = {};
    var doiLastStart = 0;

    function doiPump() {
        var wait = doiLastStart + 220 - Date.now();
        var doi;

        if (doiActive >= DOI_MAX_ACTIVE || !doiQueue.length || doiOff) {
            return;
        }

        // The citation service may throttle bursts: start requests a little apart
        if (wait > 0) {
            window.setTimeout(doiPump, wait);
            return;
        }

        doi = doiQueue.shift();
        doiActive++;
        doiLastStart = Date.now();
        doiTries[doi] = (doiTries[doi] || 0) + 1;

        doiFetch(doi, function (rec, missing, retry) {
            doiActive--;

            if (retry && doiTries[doi] < 3) {
                // rate limited or a server hiccup: once more, later
                window.setTimeout(function () {
                    doiQueue.push(doi);
                    doiPump();
                }, 2500 * doiTries[doi]);
                doiPump();
                return;
            }

            if (rec || missing) {
                doiRemember(doi, rec);
            }

            (doiWaiting[doi] || []).forEach(function (card) {
                if (rec) {
                    applyDoi(card, rec);
                }
            });
            delete doiWaiting[doi];
            doiPump();
        });
        doiPump();
    }

    function doiWant(card) {
        var doi = card.getAttribute('data-wm-doi');
        var hit = doiLoad()[doi];

        if (hit) {
            if (hit.v) {
                applyDoi(card, hit.v);
            }

            return;
        }

        if (doiOff) {
            return;
        }

        if (doiWaiting[doi]) {
            doiWaiting[doi].push(card);
            return;
        }

        doiWaiting[doi] = [card];
        doiQueue.push(doi);
        doiPump();
    }

    function trackDoi(card, doi) {
        if (!DOI_RE.test(doi) || doi.length > 200) {
            return;
        }

        card.setAttribute('data-wm-doi', doi);

        if (doiLoad()[doi]) {
            doiWant(card);
            return;
        }

        if (typeof IntersectionObserver === 'undefined') {
            return;
        }

        doiObserver = doiObserver || new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    doiObserver.unobserve(entry.target);
                    doiWant(entry.target);
                }
            });
        }, { rootMargin: '400px 0px' });
        doiObserver.observe(card);
    }

    function cardDoi(data, cite) {
        var id = (data.rft_id || []).filter(function (v) { return /^info:doi\//i.test(v); })[0];
        var link;
        var doi = '';

        if (id) {
            return id.slice(9);
        }

        Array.prototype.some.call(cite.querySelectorAll('a.external'), function (a) {
            if (/(^|\.)doi\.org$/.test(refHost(a.href))) {
                link = a;
            }

            return !!link;
        });

        if (link) {
            try {
                doi = decodeURIComponent(new URL(link.href).pathname.slice(1));
            } catch (e) {
                doi = '';
            }
        }

        return doi;
    }

    function enhanceReferences(root) {
        root.querySelectorAll('ol.references > li').forEach(function (li) {
            var text = li.querySelector('.reference-text');
            var card;

            if (!text || li.classList.contains('wm-ref-enhanced')) {
                return;
            }

            try {
                card = buildRefCard(li, text);
            } catch (e) {
                card = null;
            }

            if (!card) {
                return;
            }

            li.classList.add('wm-ref-enhanced');
            li.appendChild(card);
        });

        root.querySelectorAll('ol.references').forEach(groupShortCites);
    }

    // Short cites ("Sandle 1999, p. 209.", sfn-style) --------------------------
    // A run of consecutive entries pointing at the same bibliography entry
    // becomes ONE row: the source once, then a chip per page, in the original
    // order, each chip keeping its own back-link(s). The other <li>s stay in the
    // list as zero-height anchors (their ids, the list numbering and the
    // reference previews keep working); the row's marker shows the range, e.g.
    // "22–26", so the next row still carries the number the page's superscripts
    // show.
    function shortCite(li) {
        var text = li.querySelector(':scope > .reference-text');
        var link;
        var rest;
        var m;
        var back;

        if (!text || li.classList.contains('wm-ref-enhanced') || li.classList.contains('wm-ref-merged')) {
            return null;
        }

        link = text.firstElementChild;
        back = li.querySelector(':scope > .mw-cite-backlink');

        if (!link || link.tagName !== 'A' || !/^#CITEREF/.test(link.getAttribute('href') || '') || !back ||
                text.querySelector(':scope > :not(a:first-child):not([typeof~="mw:Entity"])')) {
            return null;
        }

        rest = text.textContent.replace(link.textContent, '').replace(/\u00a0/g, ' ');
        m = /^[\s,]*(pp?)\.\s*(\S[^]{0,38}?)\s*\.?\s*$/.exec(rest);

        // "Gill 1998." with no page: still the same source, chip says so
        if (!m && /^[\s,.]*$/.test(rest)) {
            return { li: li, href: link.getAttribute('href'), link: link, label: 'no page', back: back, pageless: true };
        }

        if (!m) {
            return null;
        }

        return { li: li, href: link.getAttribute('href'), link: link, label: m[1] + '.\u00a0' + m[2], back: back };
    }

    function groupShortCites(ol) {
        var items = Array.prototype.slice.call(ol.children).filter(function (el) {
            return el.tagName === 'LI';
        });
        var i = 0;

        while (i < items.length) {
            var first = shortCite(items[i]);
            var run = first ? [first] : [];
            var j = i + 1;
            var next;

            while (first && j < items.length && (next = shortCite(items[j])) && next.href === first.href) {
                run.push(next);
                j++;
            }

            if (run.length) {
                buildShortCiteGroup(ol, items, i, run);
            }

            i = Math.max(j, i + 1);
        }
    }

    function buildShortCiteGroup(ol, items, start, run) {
        var li = run[0].li;
        var card = document.createElement('span');
        var source = document.createElement('a');
        var pages = document.createElement('span');
        var firstNo = Number(li.getAttribute('data-mw-footnote-number')) || (Array.prototype.indexOf.call(ol.children, li) + (ol.start || 1));

        card.className = 'wm-ref-card wm-ref-group';
        source.className = 'wm-ref-title';
        source.href = run[0].href;
        source.textContent = run[0].link.textContent;
        card.appendChild(source);

        pages.className = 'wm-ref-pages';
        card.appendChild(pages);

        run.forEach(function (item, k) {
            var chip = document.createElement('span');
            var label = document.createElement('a');
            var first = item.back.querySelector('a');

            chip.className = 'wm-ref-pg' + (item.pageless ? ' wm-ref-nopage' : '');
            chip.setAttribute('data-wm-note', item.li.id);
            label.className = 'wm-ref-pgl';
            label.href = first ? first.getAttribute('href') : '#';
            label.textContent = item.label;
            label.title = 'Back to where this is cited in the text';
            chip.appendChild(label);

            // the original back-link(s), moved (not copied) so ids and hrefs stay as they were
            item.back.classList.add('wm-ref-pgback');
            chip.appendChild(item.back);
            pages.appendChild(chip);

            if (k) {
                item.li.classList.add('wm-ref-merged');
                item.li.setAttribute('aria-hidden', 'true');
            }
        });

        li.classList.add('wm-ref-enhanced', 'wm-ref-grouped');
        li.setAttribute('data-wm-range', run.length > 1 ? firstNo + '\u2013' + (firstNo + run.length - 1) : String(firstNo));
        li.appendChild(card);
    }

    // Opening #cite_note-… of a merged row (an in-text number clicked, or a link
    // to it): light up the page chip that stands for it.
    function markTargetedPage() {
        var id = decodeURIComponent((location.hash || '').slice(1));
        var chip;

        document.querySelectorAll('.wm-ref-pg.wm-ref-hit').forEach(function (el) {
            el.classList.remove('wm-ref-hit');
        });

        if (!id) {
            return;
        }

        chip = document.querySelector('.wm-ref-pg[data-wm-note="' + id.replace(/["\\]/g, '\\$&') + '"]');

        if (chip) {
            chip.classList.add('wm-ref-hit');
            chip.scrollIntoView({ block: 'center' });
        }
    }

    // Bibliography-style lists ("Sources", "Further reading", "Bibliography",
    // "Works cited", citations under "Notes" / "External links" ...) -----------
    // Same cards as the numbered references, minus numbers and back-links. An
    // item only becomes a card when it is exactly one CS1 citation; prose,
    // annotated or nested items keep their own markup and just get the quiet
    // list styling. The original nodes stay in the DOM (clipped, one click away
    // via "Full citation") because {{sfn}} links point at the id on the <cite>.
    var BIB_SKIP_RE = /^(see_also|related_(articles|pages))$/i;
    var BIB_LIST_RE = /^(bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|general_references|bibliography_and_sources)$/i;
    var BIB_SKIP_CLOSEST = 'table, .side-box, .sistersitebox, .navbox, .infobox, .sidebar, .reflist, ol.references, .hlist, figure, .mw-references-wrap';
    var BIB_BATCH = 30;

    function headingLevel(block) {
        var m = /mw-heading(\d)/.exec(block.className) || /^H(\d)$/.exec(block.tagName);

        return m ? Number(m[1]) : 0;
    }

    // Plain-list <li> whose only content is one citation (plus punctuation and
    // template plumbing). Anything else is prose and stays as it is.
    function isCitationOnlyItem(li) {
        var cites = 0;
        var i;
        var node;

        if (li.querySelector('ul, ol, dl, table, blockquote') || li.querySelectorAll('cite.citation').length !== 1) {
            return false;
        }

        for (i = 0; i < li.childNodes.length; i++) {
            node = li.childNodes[i];

            if (node.nodeType === 3) {
                if (/[^\s.,;:\u00a0]/.test(node.nodeValue)) {
                    return false;
                }
            } else if (node.nodeType === 1) {
                if (node.matches('cite.citation')) {
                    cites++;
                } else if (!node.matches('span.Z3988, link, style')) {
                    return false;
                }
            }
        }

        return cites === 1;
    }

    function enhanceBibItem(li) {
        var card;
        var src;

        if (li.classList.contains('wm-bib-enhanced') || !isCitationOnlyItem(li)) {
            return false;
        }

        try {
            card = buildRefCard(li, li);
        } catch (e) {
            card = null;
        }

        if (!card) {
            return false;
        }

        src = document.createElement('span');
        src.className = 'wm-bib-src';

        while (li.firstChild) {
            src.appendChild(li.firstChild);
        }

        li.appendChild(src);
        li.appendChild(card);
        li.classList.add('wm-bib-enhanced');

        return true;
    }

    // External links: "link title, then loose extras" -> title, domain, one
    // archive chip and a quiet description line. The title <a> itself is moved
    // into the card, so its href, target, rel and focus behaviour are untouched.
    var EXT_ID_RE = /^(external_links|external_resources|external_sources|web_links|weblinks)$/i;
    var ARCHIVE_HOST_RE = /(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|archive\.md|webcitation\.org|perma\.cc|archive-it\.org)$/;

    function hostOf(href) {
        return refHost(href);
    }

    function leadingExternalLink(li) {
        var i;
        var node;

        for (i = 0; i < li.childNodes.length; i++) {
            node = li.childNodes[i];

            if (node.nodeType === 3 && !/\S/.test(node.nodeValue)) {
                continue;
            }

            if (node.nodeType === 1 && node.matches('link, style')) {
                continue;
            }

            return node.nodeType === 1 && node.matches('a.external') && /\S/.test(node.textContent) ? node : null;
        }

        return null;
    }

    function isExtItem(li) {
        return !li.querySelector('ul, ol, dl, table, blockquote, cite.citation') && !!leadingExternalLink(li);
    }

    function trimEdge(box, atStart) {
        var node;
        var next;
        var text;

        for (;;) {
            node = atStart ? box.firstChild : box.lastChild;

            if (!node || node.nodeType !== 3) {
                return;
            }

            text = node.nodeValue;
            next = atStart ? text.replace(/^[\s (\[–—\-:;,.|]+/, '') : text.replace(/[\s )\]–—\-:;,.|]+$/, '');

            if (next) {
                node.nodeValue = next;
                return;
            }

            box.removeChild(node);
        }
    }

    function enhanceExtItem(li) {
        var title = leadingExternalLink(li);
        var titleHost;
        var archive = null;
        var date = '';
        var original = null;
        var desc;
        var card;
        var meta;
        var chip;
        var host;
        var nodes;
        var links;

        if (li.classList.contains('wm-ext-enhanced') || !isExtItem(li)) {
            return false;
        }

        titleHost = hostOf(title.href);
        links = Array.prototype.slice.call(li.querySelectorAll('a')).filter(function (a) {
            return a !== title;
        });

        links.forEach(function (a) {
            var label = a.textContent.trim();
            var after = a.nextSibling;
            var m;
            var next;

            if (!archive && /^archived?$/i.test(label) && ARCHIVE_HOST_RE.test(hostOf(a.href)) && !ARCHIVE_HOST_RE.test(titleHost)) {
                archive = a;

                // "Archived <date> at the Wayback Machine": fold date and service into the chip
                if (after) {
                    m = /^\s*(.+?)\s+at the\s*$/.exec(after.textContent);
                    next = after.nextSibling;

                    if (m && next && next.nodeType === 1 && next.tagName === 'A' && !next.classList.contains('external')) {
                        date = m[1];
                        after.parentNode.removeChild(after);
                        next.parentNode.removeChild(next);
                    }
                }
            } else if (!original && ARCHIVE_HOST_RE.test(titleHost) && /^(archive|original)$/i.test(label) && !ARCHIVE_HOST_RE.test(hostOf(a.href))) {
                original = a;
            }
        });

        if (archive) {
            archive.parentNode.removeChild(archive);
        }

        if (original) {
            original.parentNode.removeChild(original);
        }

        // whatever is left (besides the title and markers) is the description
        desc = document.createElement('span');
        desc.className = 'wm-ext-desc';
        nodes = Array.prototype.slice.call(li.childNodes);

        nodes.forEach(function (node) {
            if (node === title || (node.nodeType === 1 && node.matches('link, style'))) {
                return;
            }

            if (node.nodeType === 1 && node.matches('small')) {
                while (node.firstChild) {
                    desc.appendChild(node.firstChild);
                }
                node.parentNode.removeChild(node);
                return;
            }

            desc.appendChild(node);
        });

        desc.normalize();
        trimEdge(desc, true);
        trimEdge(desc, false);

        if ((desc.textContent.match(/\)/g) || []).length > (desc.textContent.match(/\(/g) || []).length) {
            desc.lastChild && desc.lastChild.nodeType === 3 && (desc.lastChild.nodeValue = desc.lastChild.nodeValue.replace(/\)\s*$/, ''));
        }

        card = document.createElement('span');
        card.className = 'wm-ref-card wm-ext-card';
        title.classList.add('wm-ref-title');
        card.appendChild(title);

        meta = document.createElement('span');
        meta.className = 'wm-ref-foot';
        host = hostOf(original ? original.href : title.href);

        if (host) {
            var domain = document.createElement('span');

            domain.className = 'wm-ref-domain';
            domain.textContent = host;
            meta.appendChild(domain);
        }

        [[archive, 'archived' + (date ? ' ' + date : ''), 'Archived copy'], [original, 'original', 'Original page']].forEach(function (entry) {
            if (!entry[0]) {
                return;
            }

            chip = document.createElement('a');
            chip.className = 'wm-ref-chip';
            chip.href = entry[0].href;
            chip.rel = entry[0].rel || 'nofollow';

            if (entry[0].target) {
                chip.target = entry[0].target;
            }

            chip.textContent = entry[1];
            chip.title = entry[2];
            meta.appendChild(chip);
        });

        card.appendChild(meta);

        if (desc.textContent.trim()) {
            card.appendChild(desc);

            if (desc.textContent.length > 130) {
                var more = document.createElement('button');

                desc.classList.add('wm-ext-clamp');
                more.type = 'button';
                more.className = 'wm-ext-more';
                more.textContent = 'More';
                more.setAttribute('aria-expanded', 'false');
                more.addEventListener('click', function () {
                    var open = desc.classList.toggle('wm-ext-clamp') === false;

                    more.textContent = open ? 'Less' : 'More';
                    more.setAttribute('aria-expanded', open ? 'true' : 'false');
                });
                card.appendChild(more);
            }
        }

        li.insertBefore(card, li.firstChild);
        li.classList.add('wm-ext-enhanced');

        return true;
    }

    function whenIdle(fn) {
        if (window.requestIdleCallback) {
            window.requestIdleCallback(fn, { timeout: 2000 });
        } else {
            window.setTimeout(fn, 60);
        }
    }

    function enhanceBibliographies(root) {
        var lists = [];
        var seen = new Set();

        root.querySelectorAll('.mw-heading, h2, h3, h4').forEach(function (block) {
            var head = block.matches('.mw-heading') ? block.querySelector('h1, h2, h3, h4, h5, h6') : block;
            var id = head && head.id;
            var level = headingLevel(block);
            var strict;
            var sib;

            if (!head || !id || !level || block.parentNode.closest('.mw-heading')) {
                return;
            }

            if (!isBackMatterId(id) || BIB_SKIP_RE.test(normalizeSectionId(id))) {
                return;
            }

            strict = BIB_LIST_RE.test(normalizeSectionId(id));

            for (sib = block.nextElementSibling; sib; sib = sib.nextElementSibling) {
                if (sib.matches('.mw-heading, h1, h2, h3, h4, h5, h6') && headingLevel(sib) <= level) {
                    break;
                }

                (sib.matches('ul, ol') ? [sib] : Array.prototype.slice.call(sib.querySelectorAll('ul, ol'))).forEach(function (list) {
                    if (!seen.has(list) && !list.closest(BIB_SKIP_CLOSEST) && !list.matches('.references')) {
                        seen.add(list);
                        lists.push({ list: list, strict: strict, ext: EXT_ID_RE.test(normalizeSectionId(id)) });
                    }
                });
            }
        });

        // Lists are claimed up front (cheap); cards are built a few at a time when
        // the browser is idle, so very citation-heavy articles stay responsive.
        var queue = [];

        lists.forEach(function (entry) {
            var items = Array.prototype.filter.call(entry.list.children, function (el) {
                return el.tagName === 'LI';
            });
            var cited = items.some(function (li) {
                return isCitationOnlyItem(li) || (entry.ext && isExtItem(li));
            });

            if (!cited && !entry.strict) {
                return;
            }

            entry.list.classList.add('wm-bib-list');

            var holder = entry.list.closest('.div-col, .refbegin');

            if (holder) {
                holder.classList.add('wm-bib-holder');
            }

            items.forEach(function (li) {
                li.classList.add('wm-bib-item');
                queue.push({ li: li, ext: entry.ext });
            });
        });

        function step() {
            var n = 0;
            var job;

            while (queue.length && n < BIB_BATCH) {
                try {
                    job = queue.shift();

                    if (!enhanceBibItem(job.li) && job.ext) {
                        enhanceExtItem(job.li);
                    }
                } catch (e) {
                    // an odd item stays as plain text
                }
                n++;
            }

            if (queue.length) {
                whenIdle(step);
            }
        }

        if (queue.length) {
            // the first screenful straight away, the rest when idle
            step();
            if (queue.length) {
                whenIdle(step);
            }
        }
    }

    // In-text citation markers: "[80][77][81]" is visual static, so drop the
    // brackets (the link, id and href are untouched); CSS separates runs.
    function quietCitations(root) {
        root.querySelectorAll('sup.reference > a').forEach(function (a) {
            var m = /^\[(.+)\]$/.exec(a.textContent);

            if (m && !a.children.length) {
                a.textContent = m[1];
            }
        });
    }

    // Inline maintenance tags: label each with its own text, keep it glued to
    // the word before it, and make it reachable from the keyboard.
    function tagKind(text) {
        if (/dubious|disputed|failed|unreliable|original research|neutrality|promotional/i.test(text)) {
            return 'warn';
        }
        if (/page|volume|issue|pages|specify/i.test(text)) {
            return 'page';
        }
        if (/citation|source|verification|attribution|full citation/i.test(text)) {
            return 'cite';
        }
        return 'other';
    }

    function enhanceInlineTags(root) {
        root.querySelectorAll('sup.Inline-Template').forEach(function (sup) {
            var label = (sup.textContent || '').replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim();
            var prev = sup.previousSibling;

            if (!label || sup.dataset.wmTag) {
                return;
            }

            sup.dataset.wmTag = label;
            sup.dataset.wmKind = tagKind(label);
            sup.setAttribute('role', 'note');

            if (!sup.querySelector('a[href]')) {
                sup.tabIndex = 0;
                sup.setAttribute('aria-label', label);
            }

            // word joiner: no line break between the word and the badge
            if (!prev || prev.nodeType !== 3 || !/\u2060$/.test(prev.nodeValue)) {
                sup.parentNode.insertBefore(document.createTextNode('\u2060'), sup);
            }
        });
    }

    /* ── Hover cards in the right margin ─────────────────────────────────────
       Wikipedia floats two kinds of card over the text being read: the citation card
       (Reference Tooltips gadget, .rt-tooltip) and the page preview (Popups extension,
       .mwe-popups). From 1040px, where the margin exists, either is moved beside the
       paragraph, level with its link, and tied to the link by a thin leader line. The
       gadgets keep owning show/hide timing and content; this only re-places their element
       (one code path for both kinds). */

    var MARGIN_CARD_MIN_WIDTH = 1040;
    var MARGIN_OBSTACLES = [
        '.infobox', '.infobox_v2', '.infobox_v3', '.sidebar', '.sistersitebox', '.sister-box',
        '.side-box-right',
        'figure[typeof~="mw:File/Thumb"]', 'figure[typeof~="mw:File/Frame"]',
        '.thumb.tright', '.tmulti.tright', '.floatright'
    ].join(',');
    var RESTORE_DELAY_MS = 40;
    var restoreTimer = 0;
    var cardIsLive = function () { return false; };
    var CARD_SELECTOR = '.rt-tooltip, .mwe-popups';
    var SVG_NS = 'http://www.w3.org/2000/svg';

    var lastLink = null;
    var lastPoint = null;
    var marginaliaCard = null;
    var marginaliaHide = function () {};

    function isCitationCard(card) {
        return card.classList.contains('rt-tooltip');
    }

    // The element a card belongs to: the citation or the link the pointer/focus last rested on
    function cardAnchor(card) {
        var data;
        var el;

        if (isCitationCard(card)) {
            data = window.jQuery && window.jQuery(card).data('tooltip');
            el = data && data.te && data.te.$element && data.te.$element[0];

            if (!el && card.id) {
                el = document.getElementById(card.id.replace(/^rt-/, ''));
            }

            return el || null;
        }

        return lastLink && document.contains(lastLink) ? lastLink : null;
    }

    // The client rect of the anchor to hang the line from (the right line of a wrapped link)
    function anchorRect(anchor) {
        var rects = Array.prototype.slice.call(anchor.getClientRects()).filter(function (r) {
            return r.width > 0 && r.height > 0;
        });
        var hit;

        if (!rects.length) {
            return null;
        }

        if (lastPoint && anchor === lastLink) {
            hit = rects.filter(function (r) {
                return lastPoint.y >= r.top - 2 && lastPoint.y <= r.bottom + 2;
            })[0];
        }

        return hit || rects[0];
    }

    // The gap just under the anchor's line of text, where the leader runs
    function lineGapY(anchor, rect) {
        var block = anchor.parentElement;
        var style = getComputedStyle(block);
        var fontSize = parseFloat(style.fontSize) || 16;
        var lineHeight = parseFloat(style.lineHeight) || fontSize * 1.5;
        var center = rect.top + rect.height / 2;
        var prev = anchor.previousSibling;
        var range;
        var rects;

        if (anchor.tagName === 'SUP') {
            // a raised numeral: take the line from the text beside it
            center += fontSize * 0.25;

            while (prev && prev.nodeType === 3 && !prev.nodeValue) {
                prev = prev.previousSibling;
            }

            if (prev && prev.nodeType === 3) {
                range = document.createRange();
                range.setStart(prev, Math.max(0, prev.nodeValue.length - 1));
                range.setEnd(prev, prev.nodeValue.length);
                rects = range.getClientRects();

                if (rects.length) {
                    center = rects[rects.length - 1].top + rects[rects.length - 1].height / 2;
                }
            }
        }

        return Math.max(center + lineHeight / 2, rect.bottom + 2);
    }

    // Margin figures (infobox, sidebar, pictures, sister-project box) that the open card
    // lies over fade back while it's open, and can't be clicked through it. Nothing moves:
    // they return, in place and at full strength, the moment the card goes.
    function marginFigures(left) {
        var all = Array.prototype.slice.call(document.querySelectorAll(MARGIN_OBSTACLES));

        return all.filter(function (el) {
            return !el.closest(CARD_SELECTOR) && !all.some(function (other) {
                return other !== el && other.contains(el);
            });
        }).filter(function (el) {
            var r = el.getBoundingClientRect();

            return r.width > 0 && r.height > 0 && r.left > left - 24;
        });
    }

    function isMarginalia() {
        return document.documentElement.classList.contains('wm-marginalia');
    }

    // Marginalia mode: figures the card would cover move down, in order, until none touches
    // it or another. Positions come from the figures' resting place (less any shift now
    // applied), so the result doesn't depend on where they happen to be mid-transition.
    function makeRoom(cardTop, cardH, left, width) {
        window.clearTimeout(restoreTimer);
        var gap = getRem();
        var cardEnd = cardTop + cardH + gap;
        var figs = marginFigures(left).map(function (el) {
            var r = el.getBoundingClientRect();
            var now = el._wmShift || 0;

            return { el: el, top: r.top - now, h: r.height, right: r.right, left: r.left };
        }).filter(function (f) {
            return f.right > left && f.left < left + width;
        }).sort(function (a, b) {
            return a.top - b.top;
        });
        var floor = -Infinity;

        figs.forEach(function (f) {
            var hits = f.top < cardEnd && f.top + f.h > cardTop - gap;
            var shift = 0;

            if (hits) {
                shift = cardEnd - f.top;
            } else if (f.top < floor) {
                shift = floor - f.top;
            }

            if (shift > 0) {
                floor = f.top + shift + f.h + gap;
            }

            shift = Math.round(shift);
            f.el._wmShift = shift;

            if (shift) {
                setStyle(f.el, '--wm-shift', shift + 'px');
                f.el.classList.add('wm-margin-shifted');
            } else {
                setStyle(f.el, '--wm-shift', '0px');
            }
        });
    }

    function dimFigures(cardTop, cardH, left, width) {
        window.clearTimeout(restoreTimer);

        if (isMarginalia()) {
            return makeRoom(cardTop, cardH, left, width);
        }

        marginFigures(left).forEach(function (el) {
            var r = el.getBoundingClientRect();
            var covered = r.right > left && r.left < left + width &&
                r.bottom > cardTop && r.top < cardTop + cardH;

            if (el.classList.contains('wm-margin-covered') !== covered) {
                el.classList.toggle('wm-margin-covered', covered);
            }
        });
    }

    function restoreFigures() {
        window.clearTimeout(restoreTimer);
        // a beat, so moving straight from one link to the next doesn't blink
        restoreTimer = window.setTimeout(function () {
            if (cardIsLive() || marginaliaCard) {
                return;
            }

            Array.prototype.forEach.call(document.querySelectorAll('.wm-margin-covered'), function (el) {
                el.classList.remove('wm-margin-covered');
            });

            Array.prototype.forEach.call(document.querySelectorAll('.wm-margin-shifted'), function (el) {
                el._wmShift = 0;
                el.style.setProperty('--wm-shift', '0px');
                el.classList.remove('wm-margin-shifted');
            });
        }, RESTORE_DELAY_MS);
    }

    function resetMarginCard(card) {
        var leader = card.querySelector(':scope > .wm-rt-leader');

        if (card.classList.contains('wm-card-margin')) {
            card.classList.remove('wm-card-margin');
        }

        if (card.style.width) {
            card.style.removeProperty('width');
        }

        if (leader) {
            leader.remove();
        }

        card._wmKey = '';
        restoreFigures();
    }

    function setStyle(card, prop, value) {
        if (card.style.getPropertyValue(prop) !== value) {
            card.style.setProperty(prop, value);
        }
    }

    function placeMarginCard(card, root) {
        var anchor = cardAnchor(card);
        var rem = getRem();
        var vw = document.documentElement.clientWidth;
        var left = root.getBoundingClientRect().right - 11 * rem;
        var citation = isCitationCard(card);
        var figVar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--wm-margin-fig'));
        // A citation card lines up with the figures; a page preview takes all the margin
        var width = citation ? (figVar || 17) * rem : Math.min(vw - 24 - left, 40 * rem);
        var rect;
        var h;
        var top;
        var gapY;
        var attachY;
        var elbowX;
        var sx;
        var sy;
        var d;
        var key;
        var leader;
        var box;

        if (!anchor || anchor.closest(CARD_SELECTOR) || window.innerWidth < MARGIN_CARD_MIN_WIDTH ||
                width < (citation ? 0 : 17 * rem) || left + width > vw - 8) {
            return resetMarginCard(card);
        }

        rect = anchorRect(anchor);

        if (!rect || rect.right > left - 2 || rect.bottom < 0 || rect.top > window.innerHeight) {
            return resetMarginCard(card);
        }

        if (!card.classList.contains('wm-card-margin')) {
            card.classList.add('wm-card-margin');
        }

        setStyle(card, 'width', width + 'px');
        h = card.offsetHeight;

        gapY = lineGapY(anchor, rect);
        // The card stays level with its link; margin figures under it make way instead
        top = Math.min(Math.max(gapY - 22, 8), Math.max(8, window.innerHeight - 8 - h));

        setStyle(card, 'left', left + window.pageXOffset + 'px');
        setStyle(card, 'top', top + window.pageYOffset + 'px');
        setStyle(card, 'right', 'auto');
        setStyle(card, 'bottom', 'auto');

        // Land exactly where intended whatever the card's offset parent is
        box = card.getBoundingClientRect();

        if (Math.abs(box.left - left) > 0.5 || Math.abs(box.top - top) > 0.5) {
            setStyle(card, 'left', parseFloat(card.style.left) + (left - box.left) + 'px');
            setStyle(card, 'top', parseFloat(card.style.top) + (top - box.top) + 'px');
        }

        dimFigures(top, h, left, width);

        // Leader: down from the link into the gap under its line, along the gap to the gutter
        // beside the text, down or up the gutter to the card's height, into the card
        attachY = Math.min(Math.max(gapY, top + 16), top + h - 16);
        elbowX = left - 5;
        sx = anchor.tagName === 'SUP' || !lastPoint || anchor !== lastLink ?
            rect.left + rect.width / 2 :
            Math.min(Math.max(lastPoint.x, rect.left + 3), rect.right - 3);
        sy = rect.bottom;
        d = 'M' + (sx - left - 1) + ' ' + (sy - top - 1) +
            ' V' + (gapY - top - 1) +
            ' H' + (elbowX - left - 1) +
            ' V' + (attachY - top - 1) +
            ' H0';
        key = d + '|' + (anchor.id || anchor.getAttribute('href') || '');
        leader = card.querySelector(':scope > .wm-rt-leader');

        if (leader && card._wmKey === key) {
            return;
        }

        if (leader) {
            leader.remove();
        }

        leader = document.createElementNS(SVG_NS, 'svg');
        leader.setAttribute('class', 'wm-rt-leader');
        leader.setAttribute('aria-hidden', 'true');
        leader.innerHTML =
            '<path class="wm-rt-hit" d="' + d + '"/>' +
            '<path class="wm-rt-line" pathLength="1" d="' + d + '"/>' +
            '<circle class="wm-rt-dot" r="2" cx="' + (sx - left - 1) + '" cy="' + (sy - top - 1) + '"/>';
        card.appendChild(leader);
        card._wmKey = key;
    }

    // The margin column takes the room the window really has: from where the figures start
    // to the right edge (less a gutter), never narrower than the stylesheet's step for this
    // width and never wider than 26rem, where pictures and infoboxes stop gaining anything
    function fitMarginFigures() {
        var root = getArticleRoot();
        var rem = getRem();
        var vw = document.documentElement.clientWidth;
        var floor = window.innerWidth >= 1500 ? 20 : window.innerWidth >= 1200 ? 17 : 13;
        var room;
        var want;
        var style = document.documentElement.style;

        if (!root || window.innerWidth < MARGIN_CARD_MIN_WIDTH) {
            style.removeProperty('--wm-margin-fig');
            return;
        }

        room = (vw - 1.5 * rem - (root.getBoundingClientRect().right - 11 * rem)) / rem;
        want = Math.round(Math.min(26, Math.max(floor, room)) * 4) / 4;

        if (style.getPropertyValue('--wm-margin-fig') !== want + 'rem') {
            style.setProperty('--wm-margin-fig', want + 'rem');
        }
    }

    // Marginalia mode: the citation you last pointed at (or tabbed to) keeps its source in
    // the right margin, level with it, until you point at another, press Escape, or scroll
    // it out of sight. Reads the reference list entry the marker links to.
    function marginaliaCards(root) {
        var card = null;
        var current = null;
        var frame = 0;

        function refText(sup) {
            var a = sup.querySelector('a[href^="#"]');
            var li = a && document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
            var text = li && li.querySelector(':scope > .reference-text, .reference-text');

            return text ? { label: (a.textContent || '').trim(), node: text } : null;
        }

        function hide() {
            if (current) {
                current.classList.remove('wm-mg-active');
            }

            current = null;
            marginaliaCard = null;

            if (card) {
                card.hidden = true;
            }

            restoreFigures();
        }

        function place() {
            var rem = getRem();
            var left;
            var width;
            var rect;
            var top;
            var h;
            var figVar;

            frame = 0;

            if (!current) {
                return;
            }

            rect = current.getBoundingClientRect();
            left = root.getBoundingClientRect().right - 11 * rem;
            figVar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--wm-margin-fig')) || 17;
            width = Math.min(figVar * rem, document.documentElement.clientWidth - left - 12);

            if (!document.contains(current) || rect.bottom < 0 || rect.top > window.innerHeight ||
                    window.innerWidth < MARGIN_CARD_MIN_WIDTH || rect.right > left - 2) {
                return hide();
            }

            card.hidden = false;
            setStyle(card, 'width', width + 'px');
            h = card.offsetHeight;
            top = Math.min(Math.max(rect.top - 6, 8), Math.max(8, window.innerHeight - 8 - h));
            setStyle(card, 'left', left + 'px');
            setStyle(card, 'top', top + 'px');
            makeRoom(top, h, left, width);
        }

        function schedule() {
            if (current && !frame) {
                frame = window.requestAnimationFrame(place);
            }
        }

        function show(sup) {
            var ref;

            if (!isMarginalia() || window.innerWidth < MARGIN_CARD_MIN_WIDTH || sup === current) {
                return;
            }

            ref = refText(sup);

            if (!ref) {
                return;
            }

            if (!card) {
                card = document.createElement('aside');
                card.className = 'wm-mg-card';
                card.setAttribute('aria-label', 'Source');
                card.hidden = true;
                document.body.appendChild(card);
            }

            if (current) {
                current.classList.remove('wm-mg-active');
            }

            current = sup;
            sup.classList.add('wm-mg-active');
            marginaliaCard = card;
            card.textContent = '';

            var n = document.createElement('span');
            var body = ref.node.cloneNode(true);

            n.className = 'wm-mg-n';
            n.textContent = 'Source ' + ref.label;
            Array.prototype.forEach.call(body.querySelectorAll('[id]'), function (el) {
                el.removeAttribute('id');
            });
            card.appendChild(n);
            card.appendChild(body);
            card.scrollTop = 0;
            place();
        }

        marginaliaHide = hide;

        document.addEventListener('mouseover', function (e) {
            var sup = e.target.closest && e.target.closest('sup.reference');

            if (sup && root.contains(sup)) {
                show(sup);
            }
        });
        document.addEventListener('focusin', function (e) {
            var sup = e.target.closest && e.target.closest('sup.reference');

            if (sup && root.contains(sup)) {
                show(sup);
            }
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && current) {
                hide();
            }
        });
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
    }

    function marginHoverCards(root) {
        var watched = [];

        function isFading(card) {
            return /(rt-|mwe-popups-)fade-out/.test(card.className);
        }

        function handle(card) {
            if (isMarginalia() && isCitationCard(card) && window.innerWidth >= MARGIN_CARD_MIN_WIDTH) {
                return;
            }

            if (!card.classList.contains('wm-card-dismissed') && !isFading(card)) {
                placeMarginCard(card, root);
            } else {
                restoreFigures();
            }
        }

        // Figures stay out of the way for as long as any margin card is up
        cardIsLive = function () {
            return watched.some(function (card) {
                return card.classList.contains('wm-card-margin') && !isFading(card) &&
                    !card.classList.contains('wm-card-dismissed');
            });
        };

        function track(card) {
            var obs;

            if (card._wmObs) {
                return;
            }

            // Re-place whenever the gadget moves or re-classes it; drop our own records
            obs = new MutationObserver(function () {
                handle(card);
                obs.takeRecords();
            });
            obs.observe(card, { attributes: true, attributeFilter: ['class', 'style'] });
            card._wmObs = obs;

            // A picture arriving late changes the card's height: place it again
            if (typeof ResizeObserver !== 'undefined') {
                card._wmSize = new ResizeObserver(function () {
                    handle(card);
                    obs.takeRecords();
                });
                card._wmSize.observe(card);
            }

            watched.push(card);
            handle(card);
            obs.takeRecords();
        }

        function untrack(card) {
            if (card._wmObs) {
                card._wmObs.disconnect();
                card._wmObs = null;

                if (card._wmSize) {
                    card._wmSize.disconnect();
                    card._wmSize = null;
                }

                watched.splice(watched.indexOf(card), 1);
            }

            resetMarginCard(card);
            card.classList.remove('wm-card-dismissed');
        }

        function scan(records) {
            records.forEach(function (rec) {
                Array.prototype.forEach.call(rec.addedNodes, function (node) {
                    if (node.nodeType === 1 && node.matches(CARD_SELECTOR)) {
                        node.classList.remove('wm-card-dismissed');
                        track(node);
                    }
                });
                Array.prototype.forEach.call(rec.removedNodes, function (node) {
                    if (node.nodeType === 1 && node.matches(CARD_SELECTOR)) {
                        untrack(node);
                    }
                });
            });
        }

        function leave(card) {
            var anchor = cardAnchor(card);

            if (!anchor) {
                return;
            }

            if (isCitationCard(card)) {
                if (window.jQuery) {
                    window.jQuery(anchor).trigger('mouseleave');
                }
            } else {
                anchor.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
                anchor.dispatchEvent(new FocusEvent('blur'));
            }
        }

        if (typeof MutationObserver === 'undefined') {
            return;
        }

        // Page previews are added to <body>; citation cards to the gadget's overlay
        // (created the first time it's needed, so look for it too)
        var bodyObserver = new MutationObserver(function (records) {
            var overlay = document.querySelector('.rt-overlay');

            scan(records);

            if (overlay && !overlay._wmWatched) {
                overlay._wmWatched = true;
                new MutationObserver(scan).observe(overlay, { childList: true });
                Array.prototype.forEach.call(overlay.querySelectorAll('.rt-tooltip'), track);
            }
        });

        bodyObserver.observe(document.body, { childList: true });

        // What the pointer or keyboard focus last rested on in the article: a page preview
        // belongs to it, and the leader starts at it
        document.addEventListener('mouseover', function (e) {
            var a = e.target.closest && e.target.closest('a[href]');

            watched.forEach(function (card) {
                card.classList.remove('wm-card-dismissed');
            });

            if (a && !a.closest(CARD_SELECTOR) && root.contains(a)) {
                lastLink = a;
                lastPoint = { x: e.clientX, y: e.clientY };
            }
        }, true);
        document.addEventListener('focusin', function (e) {
            var target = e.target;
            var a = target.closest && target.closest('a[href]');
            var sup = target.closest && target.closest('sup.reference');

            if (a && !a.closest(CARD_SELECTOR) && root.contains(a)) {
                lastLink = a;
                lastPoint = null;
            }

            // The citation gadget doesn't open on keyboard focus by itself
            if (sup && window.jQuery && target.matches(':focus-visible')) {
                window.jQuery(sup).trigger('mouseenter');
            }
        });
        document.addEventListener('focusout', function (e) {
            var sup = e.target.closest && e.target.closest('sup.reference');
            var next = e.relatedTarget;

            if (sup && window.jQuery && !(next && next.closest && next.closest('.rt-tooltip'))) {
                window.jQuery(sup).trigger('mouseleave');
            }
        });

        // Escape dismisses the open card
        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape') {
                return;
            }

            watched.slice().forEach(function (card) {
                if (!isFading(card) && !card.classList.contains('wm-card-dismissed') &&
                        card.classList.contains('wm-card-margin')) {
                    card.classList.add('wm-card-dismissed');
                    leave(card);
                }
            });
        }, true);
        window.addEventListener('resize', function () {
            fitMarginFigures();
            watched.forEach(handle);
        });
    }

    // ----- Fundraising banner killer -----
    // Wikipedia injects the donation card late and its markup changes each
    // campaign, so recognise it by what it says, not by an id.
    var BANNER_TEXT_RE = /donate now|maybe later|already donated|give \$[\d.,]+|contribute now/i;
    var BANNER_ORG_RE = /wikimedia foundation|donate\.wikimedia\.org|\bwikipedia\b.*\b(donat|reader|attempts to reach)/i;
    var BANNER_ROOT_STOP = /^(html|body|main|header|footer)$/i;

    function inArticleBody(el) {
        return !!(el.closest && el.closest('.mw-parser-output, #mw-panel, .vector-header-container, .vector-page-toolbar'));
    }

    function looksLikeBanner(el) {
        var text = el.textContent || '';
        if (text.length > 4000) { return false; }
        if (!BANNER_TEXT_RE.test(text)) { return false; }
        return BANNER_ORG_RE.test(text) || !!el.querySelector('a[href*="donate.wikimedia.org"]');
    }

    function holdsPageContent(el) {
        return el.matches('#content, #bodyContent, #mw-content-text, .mw-body, .mw-body-content, .mw-page-container, .mw-page-container-inner, #mw-page-base, .vector-column-start, .vector-column-end') ||
            !!el.querySelector('#firstHeading, .mw-parser-output, #mw-content-text, h1');
    }

    function killBanner(start) {
        if (start.nodeType !== 1 || start.hasAttribute('data-wm-banner')) { return; }
        var el = start;
        // Only act on the node itself or something it contains that is not article content.
        if (el.closest && el.closest('[data-wm-banner]')) { return; }
        var targets = [];
        if (!inArticleBody(el) && looksLikeBanner(el)) { targets.push(el); }
        else if (!el.closest || !el.closest('.mw-parser-output')) {
            var anchors = el.querySelectorAll ? el.querySelectorAll('a[href*="donate.wikimedia.org"], button, a') : [];
            for (var i = 0; i < anchors.length; i++) {
                var a = anchors[i];
                if (!/^\s*donate now\b/i.test(a.textContent || '') && !(a.href || '').includes('donate.wikimedia.org')) { continue; }
                if (inArticleBody(a)) { continue; }
                targets.push(a);
                break;
            }
        }
        targets.forEach(function (t) {
            // Climb to the outermost ancestor that is still just the banner.
            var top = t;
            while (top.parentElement && !BANNER_ROOT_STOP.test(top.parentElement.tagName) &&
                   !holdsPageContent(top.parentElement) && looksLikeBanner(top.parentElement)) {
                top = top.parentElement;
            }
            if (top === t && !looksLikeBanner(t) && t.parentElement) {
                // Anchor only: lift to the nearest enclosing card that reads like the banner.
                var p = t.parentElement;
                while (p && !BANNER_ROOT_STOP.test(p.tagName) && !holdsPageContent(p) && !looksLikeBanner(p)) { p = p.parentElement; }
                if (!p || BANNER_ROOT_STOP.test(p.tagName) || holdsPageContent(p)) { return; }
                top = p;
                while (top.parentElement && !BANNER_ROOT_STOP.test(top.parentElement.tagName) &&
                       !holdsPageContent(top.parentElement) && looksLikeBanner(top.parentElement)) {
                    top = top.parentElement;
                }
            }
            if (holdsPageContent(top) || BANNER_ROOT_STOP.test(top.tagName)) { return; }
            top.setAttribute('data-wm-banner', '');
            top.hidden = true;
        });
    }

    var bannerWatching = false;

    function startBannerKiller() {
        if (bannerWatching) { return; }
        bannerWatching = true;
        var pending = false;
        var queue = [];
        function flush() {
            pending = false;
            var items = queue.splice(0);
            items.forEach(function (n) { if (n.isConnected) { killBanner(n); } });
        }
        new MutationObserver(function (muts) {
            muts.forEach(function (m) {
                m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { queue.push(n); } });
                if (m.type === 'characterData' && m.target.parentElement) { queue.push(m.target.parentElement); }
            });
            if (queue.length && !pending) {
                pending = true;
                (window.requestAnimationFrame || setTimeout)(flush);
            }
        }).observe(document, { childList: true, subtree: true });
        if (document.body) { killBanner(document.body); sweepTop(); }
    }

    function sweepTop() {
        // Catch a banner that was already in the DOM before the observer started.
        Array.prototype.forEach.call(document.body.children, killBanner);
        var inner = document.querySelector('.mw-page-container-inner, #content, .mw-body');
        if (inner) { Array.prototype.forEach.call(inner.children, function (c) { if (!c.matches('.mw-body-content, #bodyContent')) { killBanner(c); } }); }
    }

    startBannerKiller();
    onReady(function () { if (document.body) { sweepTop(); } });

    function init() {
        var root = getArticleRoot();

        if (!root) {
            return;
        }

        if (document.documentElement.dataset[ROOT_FLAG]) {
            // Already initialised by an earlier run: don't duplicate listeners
            // or elements, but do refresh the injected CSS.
            injectStyles();
            return;
        }

        document.documentElement.dataset[ROOT_FLAG] = 'true';
        injectStyles();

        var minutes = getReadingMinutes(root);

        addReadingTime(minutes);
        addMarginaliaToggle();
        addHeadingCopyLinks(root);
        enhanceReferences(root);
        window.addEventListener('hashchange', markTargetedPage);
        markTargetedPage();
        enhanceBibliographies(root);
        quietCitations(root);
        marginHoverCards(root);
        marginaliaCards(root);
        fitMarginFigures();
        window.addEventListener('load', fitMarginFigures);
        enhanceInlineTags(root);
        buildOutline(root);
        addArticleEnd(root, minutes);
        layoutOutline();
        addKeyboardShortcuts();
        keepVectorTocRoomy();
        markTocBackMatter();
        improveTocTracking();
    }

    onReady(init);
}());
