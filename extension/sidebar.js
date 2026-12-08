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
    $('list').replaceChildren();
    $('summary').textContent = '';
    if (!state || !state.items) return;

    const counts = {};
    for (const i of state.items) counts[i.status] = (counts[i.status] || 0) + 1;
    $('summary').textContent = `${state.done}/${state.total} checked` + Object.entries(counts).filter(([k]) => k !== 'pending').map(([k, n]) => ` · ${n} ${k}`).join('');

    const sorted = [...state.items].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.id - b.id);
    for (const item of sorted) {
        const li = el('li');
        li.append(el('span', 'dot ' + item.status));
        const body = el('div');
        body.append(el('div', 'text', item.text));
        const sub = el('div', 'sub');
        sub.append(item.url + (item.code ? `  (${item.code})` : ''));
        if (item.archive) {
            const a = el('a', null, 'archived copy');
            a.href = item.archive;
            a.addEventListener('click', (e) => e.stopPropagation());
            sub.append(document.createElement('br'), a);
        }
        body.append(sub);
        li.append(body);
        li.addEventListener('click', () => browser.runtime.sendMessage({ type: 'wm-reveal', tabId, id: item.id }));
        $('list').append(li);
    }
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
