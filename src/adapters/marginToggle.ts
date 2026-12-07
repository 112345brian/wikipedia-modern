// Marginalia mode toggle (tab-row button beside the watch star).
import { hooks, isMarginalia } from './marginDom';
import { storageGet, storageSet } from './platform';

const STORAGE_MARGINALIA = 'wm-marginalia';

function setMarginalia(on: boolean): void {
    const button = document.getElementById('wm-marginalia-toggle');

    document.documentElement.classList.toggle('wm-marginalia', on);
    storageSet(STORAGE_MARGINALIA, on ? '1' : '0');

    if (button) {
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    hooks.marginaliaChanged();
}

export function initMarginaliaToggle(): void {
    const watch = document.querySelector('#p-views .mw-watchlink, #ca-watch, #ca-unwatch');
    const list = watch ? watch.parentElement : document.querySelector('#p-views .vector-menu-content-list');

    if (!list || document.getElementById('wm-marginalia-toggle')) {
        return;
    }

    const item = document.createElement('li');
    const button = document.createElement('button');

    item.className = 'wm-marginalia-item mw-list-item';
    button.id = 'wm-marginalia-toggle';
    button.type = 'button';
    button.textContent = 'Marginalia';
    button.title = 'Show every source and note in the right margin, beside its line';
    item.appendChild(button);
    list.insertBefore(item, watch ? watch.nextSibling : null);
    button.addEventListener('click', () => setMarginalia(!isMarginalia()));
    setMarginalia(storageGet(STORAGE_MARGINALIA) === '1');
}
