import { runKeyAction } from '../app/keyboard';
import { noOutlineControls, type OutlineControls } from '../app/outlineControls';
import { keyToAction } from '../core/keys';
import { isEditableElement } from './platform';
import { toggleKeysDialog } from './ui/keysDialogHost';

const WIDGET_SELECTOR = '[role="separator"], [role="slider"], [role="listbox"], [role="menu"], [role="dialog"]';

function visible(element: HTMLElement): boolean {
    return element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
}

function focusSearch(): boolean {
    const inputs = document.querySelectorAll<HTMLInputElement>('#searchInput, input[name="search"], input[type="search"]');
    const input = Array.from(inputs).find(visible);

    if (input) {
        input.focus();
        input.select();
        return document.activeElement === input;
    }

    const trigger = Array.from(document.querySelectorAll<HTMLElement>('.search-toggle')).find(visible);

    if (!trigger) {
        return false;
    }

    trigger.click();
    return true;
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
