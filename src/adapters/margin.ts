// Marginalia mode and the right-margin cards: entry points. Decisions live in src/core/margin.ts,
// orchestration in src/app/margin.ts; the other margin*.ts files measure and change the page.
export { initMarginHoverCards } from './marginHover';
export { initMarginaliaCards } from './marginSticky';
export { fitMarginFigures, initMarginFigures } from './marginFigures';
export { initMarginaliaToggle } from './marginToggle';
