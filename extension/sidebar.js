'use strict';
// Sidebar panel: citation health for the active tab. Renders with textContent/createElement
// only, since labels and URLs come from the page.
const $ = (id) => document.getElementById(id);
const ORDER = { dead: 0, unreachable: 1, error: 2, blocked: 3, pending: 4, ok: 5 };
let activeTab = null;
let revision = 0;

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
    const active = document.activeElement;
    const focused = active?.dataset.citationId;
    const archiveFocused = active?.classList.contains('archive');
    const list = $('list');
    const rows = document.createDocumentFragment();
    let returnFocus = null;
    $('summary').textContent = '';
    if (!isWiki || !state || !state.items) {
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
        reveal.addEventListener('click', () => browser.runtime.sendMessage({ type: 'wm-reveal', tabId: tab.id, id: item.id }));
        li.append(reveal);
        const archive = item.archive ? el('a', 'archive', 'Archived copy') : null;
        if (archive) {
            archive.href = item.archive;
            archive.dataset.citationId = reveal.dataset.citationId;
            li.append(archive);
        }
        rows.append(li);
        if (reveal.dataset.citationId === focused) {
            returnFocus = archiveFocused && archive ? archive : reveal;
        }
    }
    list.replaceChildren(rows);
    if (returnFocus) {
        returnFocus.focus({ preventScroll: true });
        returnFocus.scrollIntoView({ block: 'nearest' });
    }
}

async function refresh() {
    const started = ++revision;
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (started !== revision) return;

    activeTab = tab || null;
    const state = tab ? await browser.runtime.sendMessage({ type: 'wm-get-state', tabId: tab.id }) : null;
    if (started === revision) render(state, activeTab);
}

$('check').addEventListener('click', () => {
    if (activeTab) browser.runtime.sendMessage({ type: 'wm-check', tabId: activeTab.id });
});
browser.runtime.onMessage.addListener((msg) => {
    if (activeTab && msg?.type === 'wm-state' && msg.tabId === activeTab.id) {
        revision++;
        render(msg.state, activeTab);
    }
});
browser.tabs.onActivated.addListener(() => {
    activeTab = null;
    render(null, null);
    void refresh();
});
browser.tabs.onUpdated.addListener((id, info, tab) => {
    if (id === activeTab?.id && info.status) {
        // Drop stale rows as soon as this tab starts loading another document.
        if (info.status === 'loading') {
            activeTab = tab;
            render(null, tab);
        }
        void refresh();
    }
});
void refresh();
