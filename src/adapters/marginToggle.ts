// Marginalia mode toggle: a text switch beside the watch star, and an icon button in the
// sticky header's icon row for once the tabs have scrolled away. The tab switch always stays:
// logged-out pages carry the header's markup but never show it.
import { hooks, isMarginalia } from './marginDom';
import { storageGet, storageSet } from './platform';

const STORAGE_MARGINALIA = 'wm-marginalia';

function setMarginalia(on: boolean): void {
    document.documentElement.classList.toggle('wm-marginalia', on);
    storageSet(STORAGE_MARGINALIA, on ? '1' : '0');

    document.querySelectorAll('.wm-marginalia-switch').forEach((button) => {
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    hooks.marginaliaChanged();
}

function toggleButton(): HTMLButtonElement {
    const button = document.createElement('button');

    button.type = 'button';
    button.title = 'Sources and notes in the right margin, beside their lines; hides images and side boxes';
    button.setAttribute('aria-pressed', isMarginalia() ? 'true' : 'false');
    button.addEventListener('click', () => setMarginalia(!isMarginalia()));
    return button;
}

// MediaWiki may build the header late, or rebuild it, so this is safe to run again.
function placeInHeader(): void {
    const row = document.querySelector('.vector-sticky-header-icons');

    if (!row || row.querySelector('.wm-marginalia-header-button')) {
        return;
    }

    const button = toggleButton();
    const icon = document.createElement('span');
    const watch = row.querySelector('.mw-watchlink, [id^="ca-watch"], [id^="ca-unwatch"]');

    button.className = 'wm-marginalia-switch cdx-button cdx-button--weight-quiet cdx-button--icon-only wm-marginalia-header-button';
    button.setAttribute('aria-label', 'Marginalia');
    icon.className = 'wm-marginalia-icon';
    icon.setAttribute('aria-hidden', 'true');
    button.appendChild(icon);
    row.insertBefore(button, watch ? watch.nextSibling : null);
}

function placeInTabs(): void {
    const watch = document.querySelector('#p-views .mw-watchlink, #ca-watch, #ca-unwatch');
    const list = watch ? watch.parentElement : document.querySelector('#p-views .vector-menu-content-list');

    if (!list || document.querySelector('.wm-marginalia-item')) {
        return;
    }

    const item = document.createElement('li');
    const button = toggleButton();

    item.className = 'wm-marginalia-item mw-list-item';
    button.className = 'wm-marginalia-switch wm-marginalia-tab-button';
    button.textContent = 'Marginalia';
    item.appendChild(button);
    list.insertBefore(item, watch ? watch.nextSibling : null);
}

export function initMarginaliaToggle(): void {
    setMarginalia(storageGet(STORAGE_MARGINALIA) === '1');

    placeInTabs();
    placeInHeader();

    new MutationObserver(placeInHeader).observe(document.body, { childList: true, subtree: true });
}
