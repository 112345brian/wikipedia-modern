// The "?" keyboard-help dialog, built once in an element the script owns.
import { KEY_HELP } from '../core/keys';
import { el } from './referencesDom';

let dialog: HTMLElement | null = null;
let returnFocus: Element | null = null;

function build(): HTMLElement {
    const box = document.createElement('div');
    const list = document.createElement('dl');

    box.id = 'wm-keys';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Keyboard shortcuts');
    box.tabIndex = -1;

    KEY_HELP.forEach(([key, label]) => {
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        const kbd = document.createElement('kbd');

        kbd.textContent = key;
        term.appendChild(kbd);
        detail.textContent = label;
        list.appendChild(term);
        list.appendChild(detail);
    });

    box.appendChild(el('p', 'wm-keys-title', 'Keyboard shortcuts'));
    box.appendChild(list);
    box.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            toggleKeysDialog(false);
        }
    });
    document.addEventListener('pointerdown', (event) => {
        if (!box.contains(event.target as Node)) {
            toggleKeysDialog(false);
        }
    });
    document.body.appendChild(box);

    return box;
}

export function toggleKeysDialog(next?: boolean): void {
    const box = dialog || (dialog = build());
    const open = box.classList.contains('is-open');
    const want = next === undefined ? !open : next;

    if (want === open) {
        return;
    }

    box.classList.toggle('is-open', want);

    if (want) {
        returnFocus = document.activeElement;
        box.focus();
    } else if (returnFocus && (returnFocus as HTMLElement).focus && returnFocus.isConnected) {
        (returnFocus as HTMLElement).focus();
    }
}
