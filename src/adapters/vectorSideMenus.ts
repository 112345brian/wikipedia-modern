const WIDE_LAYOUT = '(min-width: 1280px)';

const MENUS = [
    { name: 'appearance', pinnedClass: 'vector-feature-appearance-pinned-clientpref-1' },
    { name: 'page-tools', pinnedClass: 'vector-feature-page-tools-pinned-enabled' }
] as const;

// Keep Vector's own controls available when the figure column replaces the right sidebar.
export function initVectorSideMenus(): void {
    const root = document.documentElement;
    const viewport = window.matchMedia(WIDE_LAYOUT);
    const placements: Array<() => void> = [];

    MENUS.forEach(({ name, pinnedClass }) => {
        const panel = document.getElementById('vector-' + name);
        const pinned = document.getElementById('vector-' + name + '-pinned-container');
        const menu = document.getElementById('vector-' + name + '-unpinned-container');
        const dropdown = document.getElementById('vector-' + name + '-dropdown-checkbox');

        if (!panel || !pinned || !menu || !dropdown) {
            return;
        }

        placements.push(() => {
            const prefersPinned = root.classList.contains(pinnedClass);
            const moveToMenu = viewport.matches && prefersPinned;
            const target = moveToMenu || !prefersPinned ? menu : pinned;
            const focused = panel.parentElement !== target && panel.contains(document.activeElement)
                ? document.activeElement as HTMLElement : null;

            if (panel.parentElement !== target) {
                target.appendChild(panel);
            }

            root.classList.toggle('wm-' + name + '-in-menu', moveToMenu);

            if (focused) {
                (moveToMenu ? dropdown : focused).focus();
            }
        });
    });

    const placeControls = (): void => placements.forEach((place) => place());

    viewport.addEventListener('change', placeControls);
    new MutationObserver(placeControls).observe(root, { attributes: true, attributeFilter: ['class'] });
    placeControls();
}
