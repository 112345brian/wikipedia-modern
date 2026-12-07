# Preact audit

Rule: convert only if BOTH (a) real state (changes after first render because of user input or app state) and (b) it renders into a container the script itself creates. Never render into or re-render a Wikipedia-owned node. Static markup built once and then mutated imperatively does not count as state. Already converted: the keyboard-help dialog.

Audited from `src/adapters/*.ts` at commit 78720fc.

| file | UI it builds | container script-created? | state? | verdict | reason |
|---|---|---|---|---|---|
| `adapters/ui/keysDialogHost.tsx`, `KeysDialog.tsx` | keyboard-help dialog | yes (`#wm-ui-root`) | yes (open/closed, focus return) | already converted | passes (a) and (b) |
| `outlineRailDom.ts` | rail `nav#wm-outline`: handle, ticks, tick labels, group divider | yes | no: built once, then per-scroll writes (`--p`, top/height, classes) | leave | static markup mutated imperatively; scroll-driven writes must stay imperative |
| `outlineRailDom.ts` | tooltip `#wm-outline-tip` | yes | no: one text node set on hover | leave | imperative label, nothing to render |
| `outlinePanelDom.ts` | titled panel (Vector's `#vector-toc` made an overlay or pinned) | no: Wikipedia's `#vector-toc` | n/a | leave | Wikipedia-owned node; the script only toggles classes on it |
| `outlinePanelDom.ts` | backdrop `#wm-toc-backdrop` | yes | no: open/closed is a class on `<html>` | leave | empty div, no render logic |
| `outlineResizeDom.ts` | resize grip `#wm-toc-resizer` | no: appended into `#vector-toc` | transient (drag) | leave | container is Wikipedia-owned; also imperative pointer drag |
| `outlineResizeDom.ts` | pin button `#wm-toc-pin` | no: appended into `.vector-pinnable-header` | yes (pinned) | leave | fails (b): Wikipedia's header |
| `outlineToc.ts` | back-matter group `li.wm-toc-group`, `wm-toc-meta` marks, active-item tracking | no: Wikipedia's TOC list | n/a | leave | injected `<li>` in a Wikipedia list |
| `marginSticky.ts` | sticky source card `aside.wm-mg-card` in the right margin | yes (appended to `<body>`) | borderline: card text changes with the last-pointed citation | leave (borderline) | content is set imperatively on each pointing and is a copy of a Wikipedia reference; placement/scroll writes stay imperative; user's spike named the sticky-card label as not qualifying |
| `marginHover.ts` | margin placement and leader SVG on page-preview and citation-gadget cards | no: `.rt-tooltip`, `.mwe-popups` | n/a | leave | Wikipedia-owned cards |
| `marginToggle.ts` | marginalia on/off button | no: `li` inserted into Wikipedia's tab list | yes (on/off) | leave | fails (b) |
| `marginFigures.ts`, `marginDom.ts`, `marginCards.ts` | moves figures aside | no UI built | n/a | leave | no script-built UI |
| `articleEnd.ts` | closing block `aside#wm-article-end` | yes | no | leave (on do-not-convert list) | static, built once |
| `readingTime.ts` | "N min read" span | no: inside Wikipedia's byline | no | leave | fails both |
| `headingLinks.ts` | copy-link buttons | no: inside headings | yes (copied) | leave (do-not-convert list) | fails (b) |
| `bibliography.ts` | citation cards and archive chips on list items | no: Wikipedia's list items | no | leave (do-not-convert list) | fails both |
| `references.ts`, `referencesDoi.ts`, `referencesDom.ts` | reference cards, DOI cells filled after fetch | no: inside Wikipedia's reference `<li>`s | yes (async DOI) | leave (do-not-convert list) | fails (b) |
| `shortCites.ts` | grouped short citations | no: Wikipedia's reference list | no | leave | injected `<li>`s |
| `inlineTags.ts` | small tags beside inline text | no: Wikipedia's text | no | leave (do-not-convert list) | fails both |
| `keyboard.ts` | key handling, calls the dialog above | no UI | n/a | leave (do-not-convert list) | no rendering |
| `banner.ts` | removes the fundraising banner | no UI | n/a | leave (do-not-convert list) | no rendering |

Result: no new "convert" rows. Every remaining script-built UI either lives in a Wikipedia-owned node or is static markup mutated imperatively. The only borderline row is the sticky margin card.
