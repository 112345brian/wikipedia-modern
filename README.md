# wikipedia-modern

Personal Wikipedia CSS and JS for a quieter, more modern reading experience.

- `wikipedia-modern.css`: paste into `User:YourName/common.css` or `User:YourName/vector-2022.css`.
- `wikipedia-modern.js`: paste into `User:YourName/common.js`. **Generated** (and minified) from `src/` by `npm run build`; don't edit it by hand. `WM_MINIFY=0 npm run build` gives readable output for debugging.

Fundraising banners are not hidden by these files. Logged in, turn them off under [Preferences → Banners](https://en.wikipedia.org/wiki/Special:Preferences#mw-prefsection-centralnotice-banners) by clearing "Fundraising".

Use both together: the JS builds elements (outline, margin cards, copy-link buttons) that the CSS styles, and injects no CSS of its own.

## Source layout

`src/` is TypeScript in clean-architecture layers, bundled by esbuild into the single pasteable `wikipedia-modern.js`.

- `src/core/`: pure logic on plain data. No DOM, no storage.
- `src/app/`: features written against core types and ports. No DOM.
- `src/adapters/`: the only code that touches `document`, `window`, `localStorage`, `fetch`.
- `src/main.ts`: composition root. Wires every feature, in the order the page needs them.
- `test/`: unit tests, plus two rules enforced as tests: `boundaries.test.ts` (core and app never reach for the DOM or an outer layer) and `size.test.ts` (no source file over 500 lines).
- `scripts/`: developer checks that load real Wikipedia pages (need network access).
- `assets/example-page/`: a saved article for local testing.

```bash
npm install
npm run build          # src/ -> wikipedia-modern.js
npm run check          # tsc + tests
```

## Optional parts

Reference cards and keyboard shortcuts are on by default. To leave one out of both files, set it to `false` in `features` at the top of `build.mjs`, or build with `WM_OFF`:

```bash
WM_OFF=referenceCards,keyboardShortcuts npm run build
```

## Checks against live pages

```bash
npm run check-resize   # layout after live window resizes must equal a fresh load
```

`npm run check-layout` loads articles at several widths, with and without marginalia, and fails if a line of text is wider than the measure, anything scrolls sideways, or a note, picture or table lies over text or over each other.

`check-resize` loads an article fresh at several window sizes, then resizes one live page through the same sizes without reloading, and fails if the live page's layout differs from a fresh load (stale pinned panel, Contents button, figure placement, overflow). `WM_SCRIPT` / `WM_STYLE` point it at other files.
