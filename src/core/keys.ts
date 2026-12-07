// Keyboard shortcut mapping. No DOM: callers pass plain data about the event.

export const KEY_HELP: ReadonlyArray<readonly [string, string]> = [
    ['t', 'Open or close the contents'],
    ['[', 'Previous section'],
    [']', 'Next section'],
    ['Home', 'Top of the article'],
    ['/', 'Search'],
    ['?', 'This list']
];

export type KeyAction = 'search' | 'toggleOutline' | 'prevSection' | 'nextSection' | 'home' | 'help';

export interface KeyEventData {
    key: string;
    shiftKey: boolean;
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    defaultPrevented: boolean;
    /** Target is an input, textarea, select or contenteditable. */
    targetEditable: boolean;
    /** Target sits inside a separator/slider/listbox/menu/dialog that owns its own keys. */
    targetInWidget: boolean;
}

export function keyToAction(e: KeyEventData): KeyAction | null {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.targetEditable) {
        return null;
    }

    // Keys that mean something to the focused control keep that meaning
    if (e.targetInWidget && e.key !== '?') {
        return null;
    }

    switch (e.key) {
        case '/':
            return 'search';
        case 't':
            return 'toggleOutline';
        case '[':
            return 'prevSection';
        case ']':
            return 'nextSection';
        case 'Home':
            return e.shiftKey ? null : 'home';
        case '?':
            return 'help';
        default:
            return null;
    }
}
