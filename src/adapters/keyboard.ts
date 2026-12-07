import { runKeyAction } from '../app/keyboard';
import { noOutlineControls, type OutlineControls } from '../app/outlineControls';
import { KEY_HELP, keyToAction } from '../core/keys';
import { isEditableElement } from './platform';

const WIDGET_SELECTOR = '[role="separator"], [role="slider"], [role="listbox"], [role="menu"], [role="dialog"]';

function focusSearch(): void {
    const input = document.querySelector<HTMLInputElement>('#searchInput, input[name="search"], input[type="search"]');

    if (!input) {
        return;
    }

    input.focus();
    if (typeof input.select === 'function') {
        input.select();
    }
}

let keysReturnFocus: Element | null = null;

function getKeysDialog(): HTMLElement {
    let dialog = document.getElementById('wm-keys');

    if (dialog) {
        return dialog;
    }

    const created = document.createElement('div');

    dialog = created;
    created.id = 'wm-keys';
    created.setAttribute('role', 'dialog');
    created.setAttribute('aria-label', 'Keyboard shortcuts');
    created.tabIndex = -1;

    const title = document.createElement('p');
    const list = document.createElement('dl');

    title.className = 'wm-keys-title';
    title.textContent = 'Keyboard shortcuts';
    created.appendChild(title);

    KEY_HELP.forEach((row) => {
        const dt = document.createElement('dt');
        const kbd = document.createElement('kbd');
        const dd = document.createElement('dd');

        kbd.textContent = row[0];
        dt.appendChild(kbd);
        dd.textContent = row[1];
        list.appendChild(dt);
        list.appendChild(dd);
    });

    created.appendChild(list);
    created.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            toggleKeysDialog(false);
        }
    });
    document.body.appendChild(created);

    document.addEventListener('pointerdown', (event) => {
        if (created.classList.contains('is-open') && !created.contains(event.target as Node)) {
            toggleKeysDialog(false);
        }
    });

    return created;
}

function toggleKeysDialog(open?: boolean): void {
    const dialog = getKeysDialog();
    const isOpen = dialog.classList.contains('is-open');
    const next = open === undefined ? !isOpen : open;

    if (next === isOpen) {
        return;
    }

    dialog.classList.toggle('is-open', next);

    if (next) {
        keysReturnFocus = document.activeElement;
        dialog.focus();
    } else if (keysReturnFocus && (keysReturnFocus as HTMLElement).focus && keysReturnFocus.isConnected) {
        (keysReturnFocus as HTMLElement).focus();
    }
}

export function initKeyboardShortcuts(outline: OutlineControls = noOutlineControls): void {
    document.addEventListener('keydown', (event) => {
        const target = event.target as Element | null;
        const action = keyToAction({
            key: event.key,
            shiftKey: event.shiftKey,
            metaKey: event.metaKey,
            ctrlKey: event.ctrlKey,
            altKey: event.altKey,
            defaultPrevented: event.defaultPrevented,
            targetEditable: isEditableElement(target),
            targetInWidget: !!(target && target.closest && target.closest(WIDGET_SELECTOR))
        });

        if (!action) {
            return;
        }

        // preventDefault must come before the action for '/' and '?' in legacy, and the
        // outline actions only prevent when they act; runKeyAction reports which.
        if (runKeyAction(action, outline, { focusSearch, toggleHelp: () => toggleKeysDialog() })) {
            event.preventDefault();
        }
    });
}
