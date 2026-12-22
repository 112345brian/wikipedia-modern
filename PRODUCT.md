# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Wikipedia readers, primarily the author, who read long articles on desktop in Vector 2022 and want a quieter, more modern page. The author pastes the files into their own `User:Name/common.css` and `common.js`. Other people may copy them, so the files should work as shared snippets. Desktop long-form reading is the main use. Logged-in users are the main audience, since only they can run user scripts and styles. Mobile and Minerva are not the focus.

## Product Purpose

A personal userstyle and userscript pair that restyles Wikipedia's Vector 2022 skin and adds a few reading aids: an estimated reading time, copy-link buttons on section headings, a flat Contents sidebar pinned beside the text (with a tick rail when collapsed, a resizable width, and subsections that all show when the list fits and otherwise open only for the section being read; article sections and back matter stay available together in the full list, while the rail uses a jump link to the other group), figures and infoboxes that hang in the right margin on wide windows, structured entries for templated references, and quieter chrome (a hover pencil for section edit links, a small `?` badge in place of inline maintenance tags such as "citation needed"). Success is that long articles read more comfortably and the page feels calmer than stock Vector 2022, without breaking Wikipedia's own behavior.

## Positioning

Two pasteable files that reshape Vector 2022 into a better reading environment. Today it is a light layer over Vector, but the user wants whatever is optimal and has no attachment to Vector's layout. It works with Wikipedia's built-in light and dark themes.

## Operating Context

The CSS is pasted into `User:Name/common.css` or `vector-2022.css`, and the JS into `common.js`. It runs on live Wikipedia article pages under MediaWiki's own CSS, JS and dark-mode (`skin-theme-clientpref-night`) handling. `assets/example-page/Logical atomism - Wikipedia.html` is a saved article for local testing. Saved pages do not include the userstyle, so it has to be injected.

## Capabilities and Constraints

- Two self-contained files with no external dependencies or build step.
- Must work in both light and dark themes.
- Must not break MediaWiki behavior: editing, search, infoboxes, tables, references.
- State such as TOC width and collapsed state is kept in `localStorage` (`wm-toc-w`, `wm-toc-col`).
- No fidelity to Vector 2022's original layout or structure is required. The user does not mind radical changes to appearance if they are optimal for reading. Preserve only MediaWiki functionality (editing, search, references, dark mode), not Vector's look or arrangement.
- Target is desktop Vector 2022. Minerva and mobile support are undecided.

## Brand Commitments

None. It is a personal project and the name is descriptive. The existing system font stack and quiet tone are incumbent choices, not binding commitments.

## Evidence on Hand

- `assets/example-page/Logical atomism - Wikipedia.html`, a saved article with a long TOC and many references.
- No user research, analytics or testimonials. Do not invent any.

## Product Principles

Three rules are never broken (`npm run check-layout` enforces them on real articles):

- Readable line length comes first: body text never runs wider than the measure.
- No side scrolling: anything too wide shrinks to fit, with a button to view it full size.
- Nothing obscures other content.

1. The article is the product. Chrome and reading aids stay out of the way.
2. Optimal reading outranks fidelity to Vector 2022. Restructure or restyle freely when it makes reading better; keep what works because it works, not because it is original.
3. Everything is optional, quiet and reversible. A reader can collapse, resize or ignore each added feature without losing anything.
4. Shared snippets must be safe to paste: no external dependencies, no assumptions about the user's other scripts.
5. Light and dark are equal citizens.

## Accessibility & Inclusion

No product-specific standard was stated. Treat WCAG AA contrast, keyboard operability and reduced-motion respect as the baseline for the added controls (Contents resizer, pin and rail, copy-link buttons, edit pencil).
