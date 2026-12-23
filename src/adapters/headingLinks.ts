import { copyButtonAriaLabel, normalizeHeadingLabel, sectionUrl } from '../core/headings';

function getHeadingId(heading: Element): string {
    if (heading.id) {
        return heading.id;
    }

    const childWithId = heading.querySelector('[id]');

    return childWithId ? childWithId.id : '';
}

function legacyCopy(text: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const textarea = document.createElement('textarea');

        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();

        try {
            if (document.execCommand('copy')) {
                resolve();
            } else {
                reject(new Error('copy refused'));
            }
        } catch (error) {
            reject(error);
        } finally {
            textarea.remove();
        }
    });
}

export function copyText(text: string): Promise<void> {
    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
    }

    return legacyCopy(text);
}

function getHeadingLabel(heading: Element): string {
    const clone = heading.cloneNode(true) as Element;

    clone.querySelectorAll('.mw-editsection, .wm-copy-heading-link').forEach((node) => node.remove());

    return normalizeHeadingLabel(clone.textContent);
}

export function initHeadingCopyLinks(root: Element): void {
    root.querySelectorAll('h2, h3, h4, h5, h6').forEach((heading) => {
        const id = getHeadingId(heading);

        if (!id || heading.querySelector('.wm-copy-heading-link')) {
            return;
        }

        const button = document.createElement('button');

        heading.classList.add('wm-heading-with-copy');
        button.type = 'button';
        button.className = 'wm-copy-heading-link';
        button.textContent = '#';
        button.setAttribute('aria-label', copyButtonAriaLabel(getHeadingLabel(heading)));
        button.title = 'Copy section link';

        const copyLink = (): void => {
            const url = sectionUrl(window.location.origin, window.location.pathname, window.location.search, id);

            copyText(url).then(
                () => {
                    button.textContent = 'Copied';
                    window.setTimeout(() => {
                        button.textContent = '#';
                    }, 1100);
                },
                () => {
                    /* copy refused (no clipboard permission): leave the hint as it was */
                }
            );
        };

        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            copyLink();
        });

        // Clicking the heading itself copies too, unless the click was on a link or
        // button, was a modified click, or finished selecting text.
        heading.addEventListener('click', (event: Event) => {
            const e = event as MouseEvent;
            const selection = window.getSelection && window.getSelection();
            const target = e.target as Element | null;

            if (
                e.defaultPrevented ||
                e.button !== 0 ||
                e.metaKey || e.ctrlKey || e.shiftKey || e.altKey ||
                (target && target.closest && target.closest('a, button')) ||
                (selection && !selection.isCollapsed)
            ) {
                return;
            }

            copyLink();
        });

        heading.appendChild(button);
    });
}
