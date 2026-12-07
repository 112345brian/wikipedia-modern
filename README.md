# wikipedia-modern

Personal Wikipedia CSS and JS for a quieter, more modern reading experience.

- `wikipedia-modern.css`: paste into `User:YourName/common.css` or `User:YourName/vector-2022.css`.
- `wikipedia-modern.js`: paste into `User:YourName/common.js`.

Use both together: the JS builds elements (outline, margin cards, copy-link buttons) that the CSS styles, and no longer injects any CSS of its own.


## Checking that the layout follows window resizes

`scripts/check-resize.mjs` loads an article fresh at several window sizes, then resizes one live page through the same sizes without reloading, and fails if the live page's layout differs from a fresh load (stale pinned panel, rail ticks, figure placement, overflow). It needs network access to Wikipedia.

```bash
cd scripts && npm install && npm run check-resize
```

## Source layout (TypeScript rewrite, in progress)

`src/` is being ported from the legacy `wikipedia-modern.js` into layers, bundled to one pasteable file by esbuild (`npm run build` → `dist/wikipedia-modern.js`). `npm run check` runs `tsc` and the tests.

- `src/core/`: pure logic on plain data. No DOM, no storage.
- `src/app/`: features written against core types only. No DOM.
- `src/adapters/`: the only code that touches `document`, `window`, `localStorage`, `fetch`.
- `src/main.ts`: composition root.

`test/boundaries.test.ts` fails if core or app reach for the DOM or an outer layer.
