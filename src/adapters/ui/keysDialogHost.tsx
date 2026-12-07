import { render } from 'preact';
import { KeysDialog } from './KeysDialog';

let root: HTMLElement | null = null;
let open = false;
let returnFocus: Element | null = null;

function paint(): void {
    if (root) {
        render(<KeysDialog open={open} onEscape={() => toggleKeysDialog(false)} />, root);
    }
}

// Own container, created by the script and appended to <body>; Preact renders only inside it.
function mount(): HTMLElement {
    if (root) {
        return root;
    }

    root = document.createElement('div');
    root.id = 'wm-ui-root';
    root.style.display = 'contents';
    document.body.appendChild(root);
    paint();

    document.addEventListener('pointerdown', (event) => {
        if (open && !document.getElementById('wm-keys')?.contains(event.target as Node)) {
            toggleKeysDialog(false);
        }
    });

    return root;
}

export function toggleKeysDialog(next?: boolean): void {
    mount();

    const want = next === undefined ? !open : next;

    if (want === open) {
        return;
    }

    open = want;
    paint();

    const dialog = document.getElementById('wm-keys');

    if (open) {
        returnFocus = document.activeElement;
        dialog?.focus();
    } else if (returnFocus && (returnFocus as HTMLElement).focus && returnFocus.isConnected) {
        (returnFocus as HTMLElement).focus();
    }
}
