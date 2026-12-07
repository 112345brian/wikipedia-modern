import { KEY_HELP } from '../../core/keys';

export interface KeysDialogProps {
    open: boolean;
    onEscape(): void;
}

// Same DOM and wm-* classes the imperative version built. Preact only ever renders into the
// container the script creates for it, never into Wikipedia's DOM.
export function KeysDialog({ open, onEscape }: KeysDialogProps) {
    return (
        <div
            id="wm-keys"
            role="dialog"
            aria-label="Keyboard shortcuts"
            tabIndex={-1}
            class={open ? 'is-open' : undefined}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    onEscape();
                }
            }}
        >
            <p class="wm-keys-title">Keyboard shortcuts</p>
            <dl>
                {KEY_HELP.map(([key, label]) => (
                    <>
                        <dt>
                            <kbd>{key}</kbd>
                        </dt>
                        <dd>{label}</dd>
                    </>
                ))}
            </dl>
        </div>
    );
}
