'use strict';
// Content script: lists the article's external citation links on request, and marks each
// one with data-wm-link once the background page has checked it.
(() => {
    const SELECTOR = '.references a.external[href^="http"]';
    let anchors = [];

    function label(a, index) {
        const li = a.closest('li');
        const list = li && li.parentElement;
        const num = list ? Array.prototype.indexOf.call(list.children, li) + 1 : index + 1;
        const text = a.textContent.trim().slice(0, 60) || new URL(a.href).hostname;
        return `${num}. ${text}`;
    }

    browser.runtime.onMessage.addListener((msg) => {
        switch (msg && msg.type) {
            case 'wm-collect':
                anchors = Array.from(document.querySelectorAll(SELECTOR));
                return Promise.resolve(anchors.map((a, id) => ({ id, url: a.href, text: label(a, id) })));
            case 'wm-status':
                for (const u of msg.updates) {
                    if (anchors[u.id]) anchors[u.id].dataset.wmLink = u.status;
                }
                return;
            case 'wm-reveal': {
                const a = anchors[msg.id];
                if (!a) return;
                a.scrollIntoView({ block: 'center', behavior: 'smooth' });
                a.dataset.wmFlash = '';
                setTimeout(() => delete a.dataset.wmFlash, 1600);
            }
        }
    });
})();
