// Keep Vector's own Appearance controls in reach when the figures occupy its column.
export function initAppearanceMenu(): void {
    const root = document.documentElement;
    const viewport = window.matchMedia('(min-width: 1280px)');
    const panel = document.getElementById('vector-appearance');
    const pinned = document.getElementById('vector-appearance-pinned-container');
    const menu = document.getElementById('vector-appearance-unpinned-container');
    const dropdown = document.querySelector<HTMLInputElement>('#vector-appearance-dropdown-checkbox');

    if (!panel || !pinned || !menu || !dropdown) {
        return;
    }

    const placeControls = (): void => {
        const prefersPinned = root.classList.contains('vector-feature-appearance-pinned-clientpref-1');
        const moveToMenu = viewport.matches && prefersPinned;
        const target = moveToMenu || !prefersPinned ? menu : pinned;
        const focused = panel.parentElement !== target && panel.contains(document.activeElement)
            ? document.activeElement as HTMLElement : null;

        if (panel.parentElement !== target) {
            target.appendChild(panel);
        }

        root.classList.toggle('wm-appearance-in-menu', moveToMenu);

        if (focused) {
            (moveToMenu ? dropdown : focused).focus();
        }
    };

    viewport.addEventListener('change', placeControls);
    new MutationObserver(placeControls).observe(root, { attributes: true, attributeFilter: ['class'] });
    placeControls();
}
