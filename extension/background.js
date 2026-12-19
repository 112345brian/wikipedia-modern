'use strict';
// Persistent MV2 background page. Checks a tab's citation links with privileged fetch
// (no CORS limits, no cookies sent) and keeps per-tab results for the sidebar.

const TTL_MS = 6 * 60 * 60 * 1000;
const TIMEOUT_MS = 10000;
const CONCURRENCY = 4;
const MAX_LINKS = 300;
const states = new Map(); // tabId -> { running, total, done, items, error? }

function classify(code) {
    if (code >= 200 && code < 400) return 'ok';
    if (code === 404 || code === 410) return 'dead';
    if (code === 401 || code === 403 || code === 429 || code === 451 || code === 999) return 'blocked';
    return 'error';
}

async function timedFetch(url, init) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
        return await fetch(url, { credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: ctl.signal, ...init });
    } finally {
        clearTimeout(timer);
    }
}

async function attempt(url, method) {
    const res = await timedFetch(url, { method, headers: method === 'GET' ? { Range: 'bytes=0-0' } : {} });
    if (res.body) res.body.cancel().catch(() => {});
    return res;
}

async function wayback(url) {
    try {
        const res = await timedFetch(`https://archive.org/wayback/available?url=${encodeURIComponent(url)}`, {});
        const json = await res.json();
        const snap = json && json.archived_snapshots && json.archived_snapshots.closest;
        return snap && snap.available ? snap.url.replace(/^http:/, 'https:') : null;
    } catch (e) {
        return null;
    }
}

async function probe(url) {
    const key = 'lh:' + url;
    const cached = (await browser.storage.local.get(key))[key];
    if (cached && Date.now() - cached.t < TTL_MS) return cached.r;

    let result;
    try {
        let res = await attempt(url, 'HEAD');
        if (res.status >= 400) res = await attempt(url, 'GET'); // many servers reject HEAD
        result = { status: classify(res.status), code: res.status, finalUrl: res.redirected ? res.url : null };
    } catch (e) {
        result = { status: 'unreachable', code: 0, finalUrl: null };
    }
    if (result.status === 'dead' || result.status === 'unreachable') {
        result.archive = await wayback(url);
    }
    await browser.storage.local.set({ [key]: { t: Date.now(), r: result } });
    return result;
}

function publish(tabId, state) {
    if (state) states.set(tabId, state);
    else states.delete(tabId);
    browser.runtime.sendMessage({ type: 'wm-state', tabId, state }).catch(() => {});
}

async function runCheck(tabId) {
    const prev = states.get(tabId);
    if (prev && prev.running) return;

    const state = { running: true, total: 0, done: 0, items: [] };
    const isCurrent = () => states.get(tabId) === state;
    publish(tabId, state);

    let links;
    try {
        links = await browser.tabs.sendMessage(tabId, { type: 'wm-collect' });
        if (!Array.isArray(links)) throw new Error('No citation list received');
    } catch (e) {
        if (isCurrent()) {
            publish(tabId, { ...state, running: false, error: 'No citations found, or this is not a Wikipedia page.' });
        }
        return;
    }
    if (!isCurrent()) return;

    links = links.slice(0, MAX_LINKS);
    state.total = links.length;
    state.items = links.map((link) => ({ ...link, status: 'pending' }));
    publish(tabId, state);

    const byUrl = new Map();
    for (const item of state.items) {
        if (!byUrl.has(item.url)) byUrl.set(item.url, []);
        byUrl.get(item.url).push(item);
    }
    const queue = [...byUrl.keys()];

    async function worker() {
        while (queue.length && isCurrent()) {
            const url = queue.shift();
            const result = await probe(url).catch(() => ({ status: 'error', code: 0 }));
            if (!isCurrent()) return;

            const updates = [];
            for (const item of byUrl.get(url)) {
                Object.assign(item, result);
                state.done++;
                updates.push({ id: item.id, status: item.status });
            }
            browser.tabs.sendMessage(tabId, { type: 'wm-status', updates }).catch(() => {});
            publish(tabId, state);
        }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    if (isCurrent()) {
        state.running = false;
        publish(tabId, state);
    }
}

browser.runtime.onMessage.addListener((msg) => {
    switch (msg && msg.type) {
        case 'wm-get-state':
            return Promise.resolve(states.get(msg.tabId) || null);
        case 'wm-check':
            runCheck(msg.tabId);
            return Promise.resolve(true);
        case 'wm-reveal':
            return browser.tabs.sendMessage(msg.tabId, { type: 'wm-reveal', id: msg.id }).catch(() => {});
    }
});

browser.tabs.onUpdated.addListener((tabId, info) => {
    if (info.status === 'loading' && states.has(tabId)) publish(tabId, null);
});
browser.tabs.onRemoved.addListener((tabId) => states.delete(tabId));
