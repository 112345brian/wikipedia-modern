// Marginalia mode toggle (tab-row button beside the watch star).
import { hooks, isMarginalia } from './marginDom';
import { unshift } from './marginFigures';
import { storageGet, storageSet } from './platform';

const STORAGE_MARGINALIA = 'wm-marginalia';

function setMarginalia(on: boolean): void {
    const button = document.getElementById('wm-marginalia-toggle');

    document.documentElement.classList.toggle('wm-marginalia', on);
    storageSet(STORAGE_MARGINALIA, on ? '1' : '0');

    if (button) {
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    if (!on) {
        hooks.stickyHide();
        // put every figure back where the article left it
        document.querySelectorAll<HTMLElement>('.wm-margin-shifted').forEach(unshift);
    }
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
    button.title = 'Show each citation you point at in the right margin, moving pictures out of its way';
    item.appendChild(button);
    list.insertBefore(item, watch ? watch.nextSibling : null);
    button.addEventListener('click', () => setMarginalia(!isMarginalia()));
    setMarginalia(storageGet(STORAGE_MARGINALIA) === '1');
}
