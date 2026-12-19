'use strict';
// Sidebar panel: citation health for the active tab. Renders with textContent/createElement
// only, since labels and URLs come from the page.
const $ = (id) => document.getElementById(id);
const ORDER = { dead: 0, unreachable: 1, error: 2, blocked: 3, pending: 4, ok: 5 };
let tabId = null;

function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
}

function render(state, tab) {
    const isWiki = tab && /^https?:\/\/[^/]*\.wikipedia\.org\//.test(tab.url || '');
    $('check').disabled = !isWiki || !!(state && state.running);
    $('message').textContent = !isWiki ? 'Open a Wikipedia article.' : state && state.error ? state.error : !state ? 'Not checked yet. Checking contacts each cited site from your browser and archive.org for dead ones.' : '';
    const focused = document.activeElement?.dataset.citationId;
    const list = $('list');
    const rows = document.createDocumentFragment();
    let returnFocus = null;
    $('summary').textContent = '';
    if (!state || !state.items) {
        list.replaceChildren();
        if (focused != null && !$('check').disabled) $('check').focus();
        return;
    }

    const counts = {};
    for (const i of state.items) counts[i.status] = (counts[i.status] || 0) + 1;
    $('summary').textContent = `${state.done}/${state.total} checked` + Object.entries(counts).filter(([k]) => k !== 'pending').map(([k, n]) => ` · ${n} ${k}`).join('');

    const sorted = [...state.items].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.id - b.id);
    for (const item of sorted) {
        const li = el('li');
        const reveal = el('button', 'citation');
        reveal.type = 'button';
        reveal.dataset.citationId = String(item.id);
        reveal.setAttribute('aria-label', `Show citation ${item.text} on the page`);
        reveal.append(el('span', 'dot ' + item.status));
        const body = el('span', 'citation-body');
        body.append(el('span', 'text', item.text));
        body.append(el('span', 'sub', item.url + (item.code ? `  (${item.code})` : '')));
        reveal.append(body);
        reveal.addEventListener('click', () => browser.runtime.sendMessage({ type: 'wm-reveal', tabId, id: item.id }));
        li.append(reveal);
        if (item.archive) {
            const a = el('a', 'archive', 'Archived copy');
            a.href = item.archive;
            li.append(a);
        }
        rows.append(li);
        if (reveal.dataset.citationId === focused) returnFocus = reveal;
    }
    list.replaceChildren(rows);
    returnFocus?.focus({ preventScroll: true });
}

async function refresh() {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    tabId = tab ? tab.id : null;
    const state = tabId == null ? null : await browser.runtime.sendMessage({ type: 'wm-get-state', tabId });
    render(state, tab);
}

$('check').addEventListener('click', () => {
    if (tabId != null) browser.runtime.sendMessage({ type: 'wm-check', tabId });
});
browser.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'wm-state' && msg.tabId === tabId) browser.tabs.get(tabId).then((t) => render(msg.state, t));
});
browser.tabs.onActivated.addListener(refresh);
browser.tabs.onUpdated.addListener((id, info) => { if (id === tabId && info.status) refresh(); });
refresh();
