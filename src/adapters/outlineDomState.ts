// Elements shared between the button and the panel parts of the outline's page access.
export const dom: { nav: HTMLElement | null; handle: HTMLButtonElement | null } = { nav: null, handle: null };

export const rootEl = (): HTMLElement => document.documentElement;
export const panelEl = (): HTMLElement | null => document.querySelector('.vector-column-start');
