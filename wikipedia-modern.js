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

    // TOC resize / collapse state
    var STORAGE_TOC_W = 'wm-toc-w';
    var STORAGE_TOC_COL = 'wm-toc-col';
    var DEFAULT_TOC_REM = 14;
    var MIN_TOC_PX = 140;
    var MAX_TOC_PX = 440;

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

    function tocIsCollapsed() {
        return storageGet(STORAGE_TOC_COL) === '1';
    }

    // Reading-line anchor: resizing or collapsing the TOC changes the content
    // column's width, which reflows the text and would shift whatever the user
    // is reading. We remember the block at the top of the viewport and, after the
    // change, scroll by however far it moved so it stays on the same screen line.
    // Tradeoff: text still reflows (we reclaim the space), but the reading line holds.
    var ANCHOR_SELECTOR = 'p, li, h2, h3, h4, h5, h6, dd, dt, blockquote';

    function captureReadingAnchor() {
        var container = document.querySelector('.mw-content-container') || document.body;
        var rect = container.getBoundingClientRect();
        var x = Math.min(window.innerWidth - 1, Math.max(0, rect.left + rect.width / 2));
        var node = document.elementFromPoint(x, 24);
        var el = node && node.closest ? node.closest(ANCHOR_SELECTOR) : null;

        if (!el || !container.contains(el)) {
            return null;
        }

        return { el: el, top: el.getBoundingClientRect().top };
    }

    function restoreReadingAnchor(anchor) {
        if (!anchor || !anchor.el.isConnected) {
            return;
        }

        var delta = anchor.el.getBoundingClientRect().top - anchor.top;

        if (Math.abs(delta) >= 1) {
            window.scrollTo({ top: window.scrollY + delta, behavior: 'instant' });
        }
    }

    function withReadingAnchor(change) {
        var anchor = captureReadingAnchor();

        change();
        restoreReadingAnchor(anchor);
    }

    function applyTocWidth(remStr) {
        document.documentElement.style.setProperty('--wm-toc-width', remStr);
    }

    function applyTocCollapsed(collapsed, arrowEl) {
        document.documentElement.classList.toggle('wm-toc-collapsed', collapsed);
        storageSet(STORAGE_TOC_COL, collapsed ? '1' : '0');

        var arrow = arrowEl || document.getElementById('wm-toc-arrow');
        var header = document.querySelector('#vector-toc .vector-pinnable-header');

        if (arrow) {
            arrow.textContent = collapsed ? '›' : '‹';
        }
        if (header) {
            header.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        }
    }

    function injectStyles() {
        // Reuse an existing element (from an earlier paste of this script) and
        // overwrite its CSS, so an updated script's styles always win.
        var style = document.getElementById(STYLE_ID) || document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = [
            /* ── Reading progress bar ──────────────────────────────────────────── */
            '#wm-reading-progress {',
            '    background: var(--color-progressive, #36c);',
            '    height: 3px;',
            '    left: 0;',
            '    position: fixed;',
            '    top: 0;',
            '    transform: scaleX(0);',
            '    transform-origin: 0 50%;',
            '    transition: transform 80ms linear;',
            '    width: 100%;',
            '    z-index: 1000;',
            '}',
            /* ── Back-to-top button ─────────────────────────────────────────────── */
            '#wm-back-to-top {',
            '    align-items: center;',
            '    background: var(--background-color-base, #fff);',
            '    border: 1px solid var(--border-color-subtle, #eaecf0);',
            '    border-radius: 999px;',
            '    bottom: 1rem;',
            '    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);',
            '    color: var(--color-base, #202122);',
            '    cursor: pointer;',
            '    display: inline-flex;',
            '    font: 600 0.8125rem/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Lato, Helvetica, Arial, sans-serif;',
            '    gap: 0.35rem;',
            '    justify-content: center;',
            '    min-height: 44px;',
            '    min-width: 44px;',
            '    opacity: 0;',
            '    padding: 0.55rem 0.9rem;',
            '    pointer-events: none;',
            '    position: fixed;',
            '    right: 1rem;',
            '    transform: translateY(0.5rem);',
            '    transition: opacity 160ms ease, transform 160ms ease, background-color 160ms ease, visibility 0s linear 160ms;',
            /* visibility:hidden removes the hidden button from the tab order and a11y tree */
            '    visibility: hidden;',
            '    z-index: 1000;',
            '}',
            '#wm-back-to-top.is-visible {',
            '    opacity: 1;',
            '    pointer-events: auto;',
            '    transform: translateY(0);',
            '    transition-delay: 0s;',
            '    visibility: visible;',
            '}',
            '#wm-back-to-top:hover {',
            '    background: var(--background-color-interactive-subtle, rgba(0, 24, 73, 0.027));',
            '}',
            /* ── Reading time ───────────────────────────────────────────────────── */
            '#wm-reading-time {',
            '    color: var(--color-subtle, #54595d);',
            '    font: 500 0.875rem/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Lato, Helvetica, Arial, sans-serif;',
            '    margin: 0.15rem 0 1rem;',
            '}',
            /* ── Section copy-link buttons ─────────────────────────────────────── */
            '.wm-heading-with-copy {',
            '    position: relative;',
            '}',
            '.wm-copy-heading-link {',
            '    background: transparent;',
            '    border: 0;',
            '    border-radius: 4px;',
            '    color: var(--color-subtle, #54595d);',
            '    cursor: pointer;',
            '    font: 600 0.8em/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Lato, Helvetica, Arial, sans-serif;',
            '    margin-left: 0.4rem;',
            '    min-height: 24px;',
            '    min-width: 24px;',
            '    opacity: 0.35;',
            '    padding: 0.15rem 0.3rem;',
            '    transition: opacity 120ms ease, background-color 120ms ease, color 120ms ease;',
            '    vertical-align: middle;',
            '}',
            '.wm-heading-with-copy:hover .wm-copy-heading-link,',
            '.wm-copy-heading-link:focus-visible {',
            '    opacity: 1;',
            '}',
            /* No hover on touch: keep the control fully visible with a 44px target */
            '@media (hover: none) {',
            '    .wm-copy-heading-link {',
            '        opacity: 1;',
            '    }',
            '}',
            '@media (pointer: coarse) {',
            '    .wm-copy-heading-link {',
            '        min-height: 44px;',
            '        min-width: 44px;',
            '    }',
            '}',
            '.wm-copy-heading-link:hover {',
            '    background: var(--background-color-interactive-subtle, rgba(0, 24, 73, 0.027));',
            '    color: var(--color-progressive, #36c);',
            '}',
            /* ── Quieter active TOC item: left rule instead of a solid fill ───────── */
            'html .vector-toc .vector-toc-list-item-active > .vector-toc-link {',
            '    background-color: transparent !important;',
            '    box-shadow: inset 2px 0 0 var(--color-progressive, #36c);',
            '}',
            /* Vector gives .vector-toc-text width:100% on top of the link's own padding,
               overflowing the link by its horizontal padding (8px) */
            '.vector-toc .vector-toc-text {',
            '    box-sizing: border-box;',
            '    min-width: 0;',
            '    width: auto !important;',
            '}',
            /* ── Dark-mode overrides for fixed UI ──────────────────────────────── */
            'html.skin-theme-clientpref-night #wm-back-to-top {',
            '    background: #1a1a1a;',
            '    border-color: #343434;',
            '    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);',
            '}',
            /* ── Roomy TOC layout (≥850 px) — fixed sidebar, content always full width ─ */
            '@media (min-width: 850px) {',
            '    html.wm-roomy-vector-toc #vector-page-titlebar-toc {',
            '        display: none !important;',
            '    }',
            /* Collapse the first grid column to 0 so the fixed TOC doesn't steal space */
            '    html.wm-roomy-vector-toc .mw-page-container-inner {',
            '        column-gap: 0 !important;',
            '        grid-template-columns: 0 minmax(0, 1fr) !important;',
            '    }',
            /* TOC column: fixed, out of flow — never steals width from the body */
            '    html.wm-roomy-vector-toc .vector-sitenotice-container {',
            '        grid-column: 1 / -1 !important;',
            '    }',
            '    html.wm-roomy-vector-toc .vector-column-start {',
            '        background: var(--background-color-base, #fff);',
            '        bottom: 0;',
            '        display: block !important;',
            '        overflow-x: hidden;',
            '        overflow-y: auto;',
            '        padding-right: 0 !important;',
            '        position: fixed !important;',
            '        scrollbar-width: none;',
            '        -ms-overflow-style: none;',
            '        top: 3.5rem;',
            '        visibility: visible !important;',
            '        width: var(--wm-toc-width, 14rem) !important;',
            '        z-index: 10;',
            '    }',
            '    html.wm-roomy-vector-toc .vector-column-start::-webkit-scrollbar { display: none; }',
            '    html.skin-theme-clientpref-night.wm-roomy-vector-toc .vector-column-start {',
            '        background: #121212;',
            '    }',
            /* Content: margin-left makes room for the fixed TOC, but body text is unconstrained */
            '    html.wm-roomy-vector-toc .mw-content-container {',
            '        grid-column: 2 !important;',
            '        margin-left: calc(var(--wm-toc-width, 14rem) + 1.5rem) !important;',
            '        min-width: 0 !important;',
            '    }',
            /* TOC internals: use the full fixed column */
            '    html.wm-roomy-vector-toc .vector-sticky-pinned-container {',
            '        display: block !important;',
            '        max-width: 100% !important;',
            '        visibility: visible !important;',
            '    }',
            '    html.wm-roomy-vector-toc #mw-panel-toc,',
            '    html.wm-roomy-vector-toc #vector-toc-pinned-container,',
            '    html.wm-roomy-vector-toc #vector-toc {',
            '        display: block !important;',
            '        visibility: visible !important;',
            '        width: auto !important;',
            '    }',
            '    html.wm-roomy-vector-toc #vector-toc {',
            '        background: transparent !important;',
            '        max-height: calc(100vh - 5rem);',
            '        overflow-x: hidden;',
            '        overflow-y: auto;',
            '        scrollbar-width: none;',
            '        -ms-overflow-style: none;',
            '    }',
            '    html.wm-roomy-vector-toc #vector-toc::-webkit-scrollbar { display: none; }',
            '    html.wm-roomy-vector-toc .vector-toc-contents {',
            '        max-width: 100% !important;',
            '    }',
            '    html.wm-roomy-vector-toc {',
            '        --wm-toc-collapsed-width: 10rem;',
            '    }',
            /* ── Collapsed: TOC shrinks to header-only, margin-left follows ── */
            '    html.wm-roomy-vector-toc.wm-toc-collapsed .vector-column-start {',
            '        width: var(--wm-toc-collapsed-width) !important;',
            '    }',
            '    html.wm-roomy-vector-toc.wm-toc-collapsed .mw-content-container {',
            '        margin-left: calc(var(--wm-toc-collapsed-width) + 1.5rem) !important;',
            '    }',
            /* Footer sits under the fixed rail otherwise: same left offset as the content */
            '    html.wm-roomy-vector-toc .mw-footer-container {',
            '        box-sizing: border-box;',
            '        margin-left: calc(var(--wm-toc-width, 14rem) + 1.5rem) !important;',
            '        min-width: 0;',
            '    }',
            '    html.wm-roomy-vector-toc.wm-toc-collapsed .mw-footer-container {',
            '        margin-left: calc(var(--wm-toc-collapsed-width) + 1.5rem) !important;',
            '    }',
            '    html.wm-roomy-vector-toc.wm-toc-collapsed .vector-toc-contents {',
            '        display: none !important;',
            '    }',
            /* Keep "CONTENTS ›" on one line when collapsed */
            '    html.wm-roomy-vector-toc.wm-toc-collapsed .vector-toc .vector-pinnable-header {',
            '        flex-wrap: nowrap !important;',
            '        overflow: hidden !important;',
            '    }',
            '    html.wm-roomy-vector-toc.wm-toc-collapsed .vector-toc .vector-pinnable-header-label {',
            '        overflow: hidden !important;',
            '        text-overflow: ellipsis !important;',
            '        white-space: nowrap !important;',
            '    }',
            /* ── CONTENTS header as the toggle ─────────────────────────────────── */
            '    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header {',
            '        cursor: pointer;',
            '        padding-right: 0.5rem !important;',
            '        user-select: none;',
            '    }',
            '    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header:hover {',
            '        background: var(--background-color-interactive-subtle, rgba(0,24,73,0.04));',
            '        border-radius: 4px;',
            '    }',
            /* Hide Wikipedia's own pin/unpin buttons — we own this header now */
            '    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header-toggle-button,',
            '    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header-pin-button,',
            '    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header-unpin-button {',
            '        display: none !important;',
            '    }',
            /* Arrow indicator at the right of the header */
            '    #wm-toc-arrow {',
            '        color: var(--color-subtle, #54595d);',
            '        flex-shrink: 0;',
            '        font-size: 0.8rem;',
            '        line-height: 1;',
            '        margin-left: auto;',
            '        opacity: 0.7;',
            '        padding-left: 0.4rem;',
            '        transition: opacity 0.12s ease;',
            '    }',
            '    html.wm-roomy-vector-toc .vector-toc .vector-pinnable-header:hover #wm-toc-arrow {',
            '        opacity: 1;',
            '    }',
            /* ── TOC drag-to-resize handle ──────────────────────────────────────── */
            '    #wm-toc-resizer {',
            '        bottom: 0;',
            '        cursor: col-resize;',
            '        left: 0;',
            '        position: fixed;',
            '        top: 3.5rem;',
            '        width: 12px;',
            '        z-index: 200;',
            '    }',
            /* Permanent 1px line — always visible so user knows it's draggable */
            '    #wm-toc-resizer::after {',
            '        background: var(--border-color-subtle, #eaecf0);',
            '        bottom: 0;',
            '        content: "";',
            '        left: 5px;',
            '        opacity: 0.6;',
            '        position: absolute;',
            '        top: 0;',
            '        transition: background 0.12s ease, opacity 0.12s ease, width 0.12s ease;',
            '        width: 1px;',
            '    }',
            '    html.skin-theme-clientpref-night #wm-toc-resizer::after {',
            '        background: #3a3a3a;',
            '        opacity: 1;',
            '    }',
            /* On hover/drag: thicker, blue, full opacity */
            '    #wm-toc-resizer:focus-visible {',
            '        outline: 2px solid var(--color-progressive, #36c);',
            '        outline-offset: -2px;',
            '    }',
            '    #wm-toc-resizer:hover::after,',
            '    #wm-toc-resizer:focus-visible::after,',
            '    html.wm-toc-resizing #wm-toc-resizer::after {',
            '        background: var(--color-progressive, #36c);',
            '        left: 4px;',
            '        opacity: 1;',
            '        width: 3px;',
            '    }',
            '    html.skin-theme-clientpref-night #wm-toc-resizer:hover::after,',
            '    html.skin-theme-clientpref-night.wm-toc-resizing #wm-toc-resizer::after {',
            '        background: #7ba4ff;',
            '    }',
            '    html.wm-toc-collapsed #wm-toc-resizer {',
            '        display: none;',
            '    }',
            '    html.wm-toc-resizing {',
            '        cursor: col-resize !important;',
            '        user-select: none !important;',
            '    }',
            '}',
            /* ── Reduced motion ─────────────────────────────────────────────────── */
            '@media (prefers-reduced-motion: reduce) {',
            '    #wm-reading-progress,',
            '    #wm-back-to-top,',
            '    .wm-copy-heading-link,',
            '    #wm-toc-arrow,',
            '    #wm-toc-resizer::after {',
            '        transition: none;',
            '    }',
            '}'
        ].join('\n');

        if (!style.parentNode) {
            document.head.appendChild(style);
        }
    }

    function createReadingProgress() {
        var progress = document.createElement('div');
        var scheduled = false;

        progress.id = 'wm-reading-progress';
        progress.setAttribute('aria-hidden', 'true');
        document.body.appendChild(progress);

        function update() {
            var documentElement = document.documentElement;
            var maxScroll = documentElement.scrollHeight - window.innerHeight;
            var percent = maxScroll > 0 ? window.scrollY / maxScroll : 0;

            progress.style.transform = 'scaleX(' + Math.min(Math.max(percent, 0), 1) + ')';
            scheduled = false;
        }

        function requestUpdate() {
            if (scheduled) {
                return;
            }

            scheduled = true;
            window.requestAnimationFrame(update);
        }

        window.addEventListener('scroll', requestUpdate, { passive: true });
        window.addEventListener('resize', requestUpdate);
        update();
    }

    function createBackToTopButton() {
        var button = document.createElement('button');
        var scheduled = false;

        button.id = 'wm-back-to-top';
        button.type = 'button';
        button.textContent = 'Top';
        button.setAttribute('aria-label', 'Back to top');
        button.addEventListener('click', function () {
            var reduceMotion = window.matchMedia &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;

            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        });

        document.body.appendChild(button);

        function update() {
            button.classList.toggle('is-visible', window.scrollY > 700);
            scheduled = false;
        }

        function requestUpdate() {
            if (scheduled) {
                return;
            }

            scheduled = true;
            window.requestAnimationFrame(update);
        }

        window.addEventListener('scroll', requestUpdate, { passive: true });
        update();
    }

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

    function addReadingTime(root) {
        // Sit under the title block, with the "From Wikipedia…" metadata line, rather
        // than right under the <h1> where it crowds the title and languages control.
        var anchor = document.querySelector('#siteSub') || document.querySelector('#firstHeading');

        if (!anchor || document.getElementById('wm-reading-time')) {
            return;
        }

        var text = getArticleText(root);
        var matches = text.match(/\b[\w'-]+\b/g);
        var wordCount = matches ? matches.length : 0;

        if (wordCount < 250) {
            return;
        }

        var minutes = Math.max(1, Math.round(wordCount / 230));
        var readingTime = document.createElement('div');

        readingTime.id = 'wm-reading-time';
        readingTime.textContent = minutes + ' min read';
        anchor.insertAdjacentElement('afterend', readingTime);
    }

    function getHeadingId(heading) {
        if (heading.id) {
            return heading.id;
        }

        var childWithId = heading.querySelector('[id]');
        return childWithId ? childWithId.id : '';
    }

    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }

        return new Promise(function (resolve, reject) {
            var textarea = document.createElement('textarea');

            textarea.value = text;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.left = '-9999px';
            document.body.appendChild(textarea);
            textarea.select();

            try {
                document.execCommand('copy');
                resolve();
            } catch (error) {
                reject(error);
            } finally {
                textarea.remove();
            }
        });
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
            button.addEventListener('click', function (event) {
                var url = window.location.origin + window.location.pathname + '#' + encodeURIComponent(id);

                event.preventDefault();
                event.stopPropagation();

                copyText(url).then(function () {
                    button.textContent = 'Copied';
                    window.setTimeout(function () {
                        button.textContent = '#';
                    }, 1100);
                });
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

    function addKeyboardShortcuts() {
        document.addEventListener('keydown', function (event) {
            if (event.defaultPrevented ||
                event.key !== '/' ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                isEditableElement(event.target)) {
                return;
            }

            event.preventDefault();
            focusSearch();
        });
    }

    function getViewportWidth() {
        return document.documentElement.clientWidth || window.innerWidth || 0;
    }

    function shouldUseRoomyToc() {
        return getViewportWidth() >= ROOMY_TOC_MIN_WIDTH;
    }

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

        // Wire up toggle/resizer whenever the roomy layout is (or becomes) active,
        // including after a resize from a narrow viewport. Idempotent.
        if (useRoomyToc && elements.toc) {
            initTocEnhancements();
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

    function centerActiveTocItem() {
        var activeLink = document.querySelector('.vector-toc-list-item-active > .vector-toc-link');

        if (!activeLink || typeof activeLink.scrollIntoView !== 'function') {
            return;
        }

        activeLink.scrollIntoView({ block: 'nearest' });
    }

    function improveTocTracking() {
        var toc = document.getElementById('vector-toc');

        if (!toc || typeof MutationObserver === 'undefined') {
            return;
        }

        var scheduled = false;
        var observer = new MutationObserver(function () {
            if (scheduled) {
                return;
            }

            scheduled = true;
            window.requestAnimationFrame(function () {
                centerActiveTocItem();
                scheduled = false;
            });
        });

        observer.observe(toc, {
            attributes: true,
            attributeFilter: ['class'],
            subtree: true
        });
    }

    /* ── CONTENTS header as the collapse toggle ─────────────────────────────── */

    function createTocHeaderToggle() {
        var header = document.querySelector('#vector-toc .vector-pinnable-header');

        if (!header || header.dataset.wmToggle) {
            return;
        }

        header.dataset.wmToggle = '1';
        header.setAttribute('role', 'button');
        header.setAttribute('tabindex', '0');
        header.setAttribute('aria-label', 'Toggle table of contents');

        // Arrow indicator — appended into the flex row of the header
        var arrow = document.createElement('span');
        arrow.id = 'wm-toc-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        header.appendChild(arrow);

        function toggle() {
            var nowCollapsed = !document.documentElement.classList.contains('wm-toc-collapsed');
            withReadingAnchor(function () {
                applyTocCollapsed(nowCollapsed, arrow);
            });
            positionTocElements();
        }

        header.addEventListener('click', toggle);
        header.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
            }
        });

        // Apply stored state on load
        applyTocCollapsed(tocIsCollapsed(), arrow);
    }

    /* ── TOC drag-to-resize ───────────────────────────────────────────────────── */

    function createTocResizeHandle() {
        if (document.getElementById('wm-toc-resizer')) {
            return;
        }

        var handle = document.createElement('div');
        handle.id = 'wm-toc-resizer';
        handle.setAttribute('role', 'separator');
        handle.setAttribute('aria-orientation', 'vertical');
        handle.setAttribute('aria-label', 'Resize table of contents');
        handle.setAttribute('aria-valuemin', String(MIN_TOC_PX));
        handle.setAttribute('aria-valuemax', String(MAX_TOC_PX));
        handle.setAttribute('aria-valuenow', String(Math.round(DEFAULT_TOC_REM * getRem())));
        handle.setAttribute('tabindex', '0');
        document.body.appendChild(handle);

        function currentPx() {
            var colStart = document.querySelector('.vector-column-start');

            return colStart ? colStart.getBoundingClientRect().width : DEFAULT_TOC_REM * getRem();
        }

        function setWidthPx(px, persist) {
            var clamped = Math.max(MIN_TOC_PX, Math.min(MAX_TOC_PX, px));

            withReadingAnchor(function () {
                applyTocWidth((clamped / getRem()).toFixed(2) + 'rem');
            });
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

    /* ── Position resizer using real DOM measurements ────────────────────────── */

    function positionTocElements() {
        var colStart = document.querySelector('.vector-column-start');
        var resizer = document.getElementById('wm-toc-resizer');
        var collapsed = document.documentElement.classList.contains('wm-toc-collapsed');

        if (!colStart || !resizer || collapsed) {
            return;
        }

        resizer.setAttribute('aria-valuenow', String(Math.round(colStart.getBoundingClientRect().width)));

        resizer.style.left = Math.max(0, colStart.getBoundingClientRect().right - 3) + 'px';
    }

    /* ── Wire up TOC enhancements after roomy layout is active ──────────────── */

    var tocResizeListenerAdded = false;

    function initTocEnhancements() {
        if (!document.documentElement.classList.contains('wm-roomy-vector-toc')) {
            return;
        }

        // Don't clobber a width the user is mid-drag on, or one already applied.
        if (!document.documentElement.style.getPropertyValue('--wm-toc-width')) {
            applyTocWidth(tocWidthStored());
        }
        createTocHeaderToggle();
        createTocResizeHandle();

        if (!tocResizeListenerAdded) {
            tocResizeListenerAdded = true;
            window.addEventListener('resize', positionTocElements);
        }

        // Position using real DOM measurements — defer until after grid reflows
        window.requestAnimationFrame(function () {
            positionTocElements();
        });
    }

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
        createReadingProgress();
        createBackToTopButton();
        addReadingTime(root);
        addHeadingCopyLinks(root);
        addKeyboardShortcuts();
        keepVectorTocRoomy();
        improveTocTracking();
    }

    onReady(init);
}());
