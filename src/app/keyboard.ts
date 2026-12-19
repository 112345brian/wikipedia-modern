import type { KeyAction } from '../core/keys';
import type { OutlineControls } from './outlineControls';

export interface KeyboardUi {
    focusSearch(): boolean;
    toggleHelp(): void;
}

/** Runs an action; returns true when the key was handled (caller should preventDefault). */
export function runKeyAction(action: KeyAction, outline: OutlineControls, ui: KeyboardUi): boolean {
    switch (action) {
        case 'search':
            return ui.focusSearch();
        case 'toggleOutline':
            return outline.toggle();
        case 'prevSection':
            return outline.step(-1);
        case 'nextSection':
            return outline.step(1);
        case 'home':
            return outline.goHome();
        case 'help':
            ui.toggleHelp();
            return true;
    }
}
