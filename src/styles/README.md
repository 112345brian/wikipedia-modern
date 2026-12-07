# src/styles

`main.css` is only an ordered list of `@import "./x.css";` lines. `build.mjs` inlines each one
verbatim into the single generated `wikipedia-modern.css` (the one file pasted into common.css).
Imports must stay on their own lines with no CSS around them; blank lines after an import are
swallowed, so spacing lives inside the files.

## File map (in import order)

| File | What it styles |
| --- | --- |
| typography | body/heading/monospace type, dark-mode text |
| chrome | sidebar, menu headers, search tube |
| links | link colours, red links, external icon, reference superscripts |
| infobox-tables | infobox, wikitable |
| toc | Vector TOC, legacy inline TOC, wide-window float rules |
| figures | thumbnails and captions |
| blockquotes-hatnotes | blockquotes, hatnotes, reading-measure cap |
| navbox-categories | navbox, category links |
| references-base | base reference list layout |
| maintenance-polish | ambox, spacing, selection, transitions, scrollbars, reduced motion |
| banners | hides fundraising/site notices |
| edit-links | section edit pencil |
| inline-tags | [citation needed] style tags |
| page-chrome | bookmark dot, narrow-window Contents button |
| companion | small styles for script-built elements |
| article-end | end-of-article block |
| keys-dialog | `?` shortcut dialog |
| outline-panel | roomy-layout outline sidebar (≥850px) |
| outline-rail | tick rail, labels, resizer (≥850px) |
| ref-cards | structured reference cards |
| ref-lists | bibliography/external-link cards, narrow layout |
| margin | margin figures, marginalia switch and card |
| hover-cards | margin hover cards, leader line, animations |

## Ordering rule

The cascade is behaviour: the stylesheet relies on source order and `!important`, and many rules
share specificity. Keep the import order above. In particular:

- `typography` first; the dark-mode twins (`html.skin-theme-clientpref-night …`) sit after their
  light rules in the same file.
- `infobox-tables`, `toc` and `maintenance-polish` contain media queries that adjust base rules
  earlier in the same file; keep them after those rules.
- `outline-panel` before `outline-rail`; `outline-panel` starts with the rule that hides
  `#wm-outline`/`#wm-toc-backdrop` by default.
- `references-base` → `ref-cards` → `ref-lists` → later reference/margin files, as written.
- `hover-cards` last (its reduced-motion block relies on the keyframes above it).

Do not merge or reorder rules to "tidy". To check a refactor, run
`node scripts/css-compare.mjs old.css wikipedia-modern.css` (computed style of every element
before/after, two articles, two widths, light/dark, help dialog and outline states).

## Impeccable ignore

`.impeccable/config.json` has a `side-tab` ignore scoped to `src/styles/main.css`. The blockquote
accent border now lives in `src/styles/blockquotes-hatnotes.css`, so the ignore needs that path.
