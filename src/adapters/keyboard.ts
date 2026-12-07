import { runKeyAction } from '../app/keyboard';
import { noOutlineControls, type OutlineControls } from '../app/outlineControls';
import { keyToAction } from '../core/keys';
import { isEditableElement } from './platform';
import { toggleKeysDialog } from './ui/keysDialogHost';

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
