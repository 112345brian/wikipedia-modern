"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

  // src/app/batch.ts
  function runBatched(queue, size, process, whenIdle2) {
    function step() {
      let n = 0;
      while (queue.length && n < size) {
        const item = queue.shift();
        try {
          process(item);
        } catch (e) {
        }
        n++;
      }
      if (queue.length) {
        whenIdle2(step);
      }
    }
    if (queue.length) {
      step();
    }
  }

  // src/adapters/wikipedia/profile.ts
  var wikipedia = {
    notes: {
      groupAttribute: "data-mw-group",
      groups: /^(lower-alpha|upper-alpha|lower-roman|upper-roman|lower-greek|notes?|nb|n)$/i,
      marker: /^([a-z]{1,2}|[ivxl]+|[α-ω]|(note|nb|n) ?\d+)$/i,
      prefix: /^(notes?|nb|n)(?![a-z]) ?/i
    },
    sourceCopySkipSelector: ".mw-cite-backlink, style, link, .cs1-maint, .cs1-hidden-error",
    backMatter: {
      strong: /^(see_also|notes?|footnotes?|references?|citations?|bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|external_links|external_resources|external_sources|web_links|weblinks|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|explanatory_notes|general_references|reference_list|endnotes|notes_and_references|references_and_notes|footnotes_and_references|notes_and_sources|sources_and_notes|bibliography_and_sources|related_(articles|pages))$/i,
      weak: /^(works|publications|discography|filmography|further_information|links|resources)$/i
    },
    bibliography: {
      skip: /^(see_also|related_(articles|pages))$/i,
      works: /^(bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|general_references|bibliography_and_sources)$/i,
      externalLinks: /^(external_links|external_resources|external_sources|web_links|weblinks)$/i
    },
    archiveHosts: /(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|archive\.md|webcitation\.org|perma\.cc|archive-it\.org)$/,
    identifierLinks: [
      [/(^|\.)doi\.org$/, "doi"],
      [/(^|\.)jstor\.org$/, "JSTOR"],
      [/(^|\.)(pubmed\.ncbi\.nlm\.nih\.gov|ncbi\.nlm\.nih\.gov|europepmc\.org)$/, "PubMed"],
      [/(^|\.)arxiv\.org$/, "arXiv"],
      [/(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|webcitation\.org)$/, "archive"]
    ],
    bibliographySkipSelector: "table, .side-box, .sistersitebox, .navbox, .infobox, .sidebar, .reflist, ol.references, .hlist, figure, .mw-references-wrap"
  };

  // src/core/backMatter.ts
  function normalizeSectionId(id) {
    return String(id || "").replace(/[\s-]+/g, "_");
  }
  function isStrongBackMatterId(id, names) {
    return names.strong.test(normalizeSectionId(id));
  }
  function isBackMatterId(id, names) {
    return isStrongBackMatterId(id, names) || names.weak.test(normalizeSectionId(id));
  }
  function backMatterStart(ids, names) {
    let start = ids.length;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (id && isStrongBackMatterId(id, names)) {
        start = i;
        break;
      }
    }
    while (start > 0) {
      const prev = ids[start - 1];
      if (!prev || !isBackMatterId(prev, names)) {
        break;
      }
      start--;
    }
    return start < ids.length ? start : -1;
  }

  // src/core/bibliography.ts
  var BIB_BATCH = 30;
  function classifySection(normalizedId, names) {
    return {
      skip: names.skip.test(normalizedId),
      strict: names.works.test(normalizedId),
      ext: names.externalLinks.test(normalizedId)
    };
  }
  function headingLevel(className, tagName) {
    const m = /mw-heading(\d)/.exec(className) || /^H(\d)$/.exec(tagName);
    return m ? Number(m[1]) : 0;
  }
  function hostOf(href) {
    try {
      return new URL(href).hostname.replace(/^www\./, "");
    } catch (e) {
      return "";
    }
  }
  function isArchiveHost(host, archiveHosts) {
    return archiveHosts.test(host);
  }
  function isCitationFiller(text) {
    return !/[^\s.,;: ]/.test(text);
  }
  function isArchiveLabel(label) {
    return /^archived?$/i.test(label);
  }
  function isOriginalLabel(label) {
    return /^(archive|original)$/i.test(label);
  }
  function archiveDateFromText(text) {
    const m = /^\s*(.+?)\s+at the\s*$/.exec(text);
    return m && m[1] !== void 0 ? m[1] : null;
  }
  function trimLeadingPunctuation(text) {
    return text.replace(/^[\s (\[–—\-:;,.|]+/, "");
  }
  function trimTrailingPunctuation(text) {
    return text.replace(/[\s )\]–—\-:;,.|]+$/, "");
  }
  function hasMoreClosersThanOpeners(text) {
    return (text.match(/\)/g) || []).length > (text.match(/\(/g) || []).length;
  }
  function dropTrailingCloser(text) {
    return text.replace(/\)\s*$/, "");
  }
  var EXT_CLAMP_LENGTH = 130;
  function archiveChipLabel(date) {
    return "archived" + (date ? " " + date : "");
  }

  // src/adapters/bibliography.ts
  var noCards = () => null;
  function whenIdle(fn) {
    if (window.requestIdleCallback) {
      window.requestIdleCallback(fn, { timeout: 2e3 });
    } else {
      window.setTimeout(fn, 60);
    }
  }
  function isCitationOnlyItem(li) {
    let cites = 0;
    if (li.querySelector("ul, ol, dl, table, blockquote") || li.querySelectorAll("cite.citation").length !== 1) {
      return false;
    }
    for (const node of Array.from(li.childNodes)) {
      if (node.nodeType === 3) {
        if (!isCitationFiller(node.nodeValue || "")) {
          return false;
        }
      } else if (node.nodeType === 1) {
        const el2 = node;
        if (el2.matches("cite.citation")) {
          cites++;
        } else if (!el2.matches("span.Z3988, link, style")) {
          return false;
        }
      }
    }
    return cites === 1;
  }
  function enhanceBibItem(li, buildCard) {
    if (li.classList.contains("wm-bib-enhanced") || !isCitationOnlyItem(li)) {
      return false;
    }
    let card;
    try {
      card = buildCard(li);
    } catch (e) {
      card = null;
    }
    if (!card) {
      return false;
    }
    const src = document.createElement("span");
    src.className = "wm-bib-src";
    while (li.firstChild) {
      src.appendChild(li.firstChild);
    }
    li.appendChild(src);
    li.appendChild(card);
    li.classList.add("wm-bib-enhanced");
    return true;
  }
  function leadingExternalLink(li) {
    for (const node of Array.from(li.childNodes)) {
      if (node.nodeType === 3 && !/\S/.test(node.nodeValue || "")) {
        continue;
      }
      if (node.nodeType === 1 && node.matches("link, style")) {
        continue;
      }
      return node.nodeType === 1 && node.matches("a.external") && /\S/.test(node.textContent || "") ? node : null;
    }
    return null;
  }
  function isExtItem(li) {
    return !li.querySelector("ul, ol, dl, table, blockquote, cite.citation") && !!leadingExternalLink(li);
  }
  function trimEdge(box, atStart) {
    for (; ; ) {
      const node = atStart ? box.firstChild : box.lastChild;
      if (!node || node.nodeType !== 3) {
        return;
      }
      const text = node.nodeValue || "";
      const next = atStart ? trimLeadingPunctuation(text) : trimTrailingPunctuation(text);
      if (next) {
        node.nodeValue = next;
        return;
      }
      box.removeChild(node);
    }
  }
  function enhanceExtItem(li) {
    var _a, _b;
    const title = leadingExternalLink(li);
    if (li.classList.contains("wm-ext-enhanced") || !title || !isExtItem(li)) {
      return false;
    }
    const titleHost = hostOf(title.href);
    let archive = null;
    let original = null;
    let date = "";
    Array.from(li.querySelectorAll("a")).filter((a) => a !== title).forEach((a) => {
      var _a2, _b2;
      const label = (a.textContent || "").trim();
      const after = a.nextSibling;
      if (!archive && isArchiveLabel(label) && isArchiveHost(hostOf(a.href), wikipedia.archiveHosts) && !isArchiveHost(titleHost, wikipedia.archiveHosts)) {
        archive = a;
        if (after) {
          const found = archiveDateFromText(after.textContent || "");
          const next = after.nextSibling;
          if (found && next && next.nodeType === 1 && next.tagName === "A" && !next.classList.contains("external")) {
            date = found;
            (_a2 = after.parentNode) == null ? void 0 : _a2.removeChild(after);
            (_b2 = next.parentNode) == null ? void 0 : _b2.removeChild(next);
          }
        }
      } else if (!original && isArchiveHost(titleHost, wikipedia.archiveHosts) && isOriginalLabel(label) && !isArchiveHost(hostOf(a.href), wikipedia.archiveHosts)) {
        original = a;
      }
    });
    const archiveLink = archive;
    const originalLink = original;
    (_a = archiveLink == null ? void 0 : archiveLink.parentNode) == null ? void 0 : _a.removeChild(archiveLink);
    (_b = originalLink == null ? void 0 : originalLink.parentNode) == null ? void 0 : _b.removeChild(originalLink);
    const desc = document.createElement("span");
    desc.className = "wm-ext-desc";
    Array.from(li.childNodes).forEach((node) => {
      var _a2;
      if (node === title || node.nodeType === 1 && node.matches("link, style")) {
        return;
      }
      if (node.nodeType === 1 && node.matches("small")) {
        while (node.firstChild) {
          desc.appendChild(node.firstChild);
        }
        (_a2 = node.parentNode) == null ? void 0 : _a2.removeChild(node);
        return;
      }
      desc.appendChild(node);
    });
    desc.normalize();
    trimEdge(desc, true);
    trimEdge(desc, false);
    if (hasMoreClosersThanOpeners(desc.textContent || "")) {
      const last = desc.lastChild;
      if (last && last.nodeType === 3) {
        last.nodeValue = dropTrailingCloser(last.nodeValue || "");
      }
    }
    const card = document.createElement("span");
    card.className = "wm-ref-card wm-ext-card";
    title.classList.add("wm-ref-title");
    card.appendChild(title);
    const meta = document.createElement("span");
    meta.className = "wm-ref-foot";
    const host = hostOf(originalLink ? originalLink.href : title.href);
    if (host) {
      const domain = document.createElement("span");
      domain.className = "wm-ref-domain";
      domain.textContent = host;
      meta.appendChild(domain);
    }
    const chips = [
      [archiveLink, archiveChipLabel(date), "Archived copy"],
      [originalLink, "original", "Original page"]
    ];
    chips.forEach(([source, text, tip]) => {
      if (!source) {
        return;
      }
      const chip = document.createElement("a");
      chip.className = "wm-ref-chip";
      chip.href = source.href;
      chip.rel = source.rel || "nofollow";
      if (source.target) {
        chip.target = source.target;
      }
      chip.textContent = text;
      chip.title = tip;
      meta.appendChild(chip);
    });
    card.appendChild(meta);
    if ((desc.textContent || "").trim()) {
      card.appendChild(desc);
      if ((desc.textContent || "").length > EXT_CLAMP_LENGTH) {
        const more = document.createElement("button");
        desc.classList.add("wm-ext-clamp");
        more.type = "button";
        more.className = "wm-ext-more";
        more.textContent = "More";
        more.setAttribute("aria-expanded", "false");
        more.addEventListener("click", () => {
          const open = desc.classList.toggle("wm-ext-clamp") === false;
          more.textContent = open ? "Less" : "More";
          more.setAttribute("aria-expanded", open ? "true" : "false");
        });
        card.appendChild(more);
      }
    }
    li.insertBefore(card, li.firstChild);
    li.classList.add("wm-ext-enhanced");
    return true;
  }
  function initBibliographies(root3, buildCard = noCards) {
    const lists = [];
    const seen = /* @__PURE__ */ new Set();
    root3.querySelectorAll(".mw-heading, h2, h3, h4").forEach((block) => {
      var _a;
      const head = block.matches(".mw-heading") ? block.querySelector("h1, h2, h3, h4, h5, h6") : block;
      const id = head && head.id;
      const level = headingLevel(block.className, block.tagName);
      if (!head || !id || !level || ((_a = block.parentNode) == null ? void 0 : _a.closest(".mw-heading"))) {
        return;
      }
      const kind = classifySection(normalizeSectionId(id), wikipedia.bibliography);
      if (!isBackMatterId(id, wikipedia.backMatter) || kind.skip) {
        return;
      }
      for (let sib = block.nextElementSibling; sib; sib = sib.nextElementSibling) {
        if (sib.matches(".mw-heading, h1, h2, h3, h4, h5, h6") && headingLevel(sib.className, sib.tagName) <= level) {
          break;
        }
        (sib.matches("ul, ol") ? [sib] : Array.from(sib.querySelectorAll("ul, ol"))).forEach((list) => {
          if (!seen.has(list) && !list.closest(wikipedia.bibliographySkipSelector) && !list.matches(".references")) {
            seen.add(list);
            lists.push({ list, strict: kind.strict, ext: kind.ext });
          }
        });
      }
    });
    const queue = [];
    lists.forEach((entry) => {
      const items = Array.from(entry.list.children).filter((el2) => el2.tagName === "LI");
      const cited = items.some((li) => isCitationOnlyItem(li) || entry.ext && isExtItem(li));
      if (!cited && !entry.strict) {
        return;
      }
      entry.list.classList.add("wm-bib-list");
      const holder = entry.list.closest(".div-col, .refbegin");
      if (holder) {
        holder.classList.add("wm-bib-holder");
      }
      items.forEach((li) => {
        li.classList.add("wm-bib-item");
        queue.push({ li, ext: entry.ext });
      });
    });
    runBatched(
      queue,
      BIB_BATCH,
      (job) => {
        if (!enhanceBibItem(job.li, buildCard) && job.ext) {
          enhanceExtItem(job.li);
        }
      },
      whenIdle
    );
  }

  // src/core/fit.ts
  function fitScale(room, natural) {
    if (!(room > 0 && natural > 0) || natural <= room + 1) {
      return 1;
    }
    return Math.floor(room / natural * 1e3) / 1e3;
  }

  // src/adapters/platform.ts
  var ARTICLE_SELECTOR = "#mw-content-text .mw-parser-output";
  function onReady(callback) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", callback, { once: true });
      return;
    }
    callback();
  }
  function getArticleRoot() {
    return document.querySelector(ARTICLE_SELECTOR);
  }
  function onContentReplaced(current, callback) {
    var _a;
    const seen = new WeakSet([current]);
    (_a = window.mw) == null ? void 0 : _a.hook("wikipage.content").add(() => {
      const root3 = getArticleRoot();
      if (root3 && !seen.has(root3)) {
        seen.add(root3);
        callback(root3);
      }
    });
  }
  function getRem() {
    return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  }
  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function getViewportRem() {
    let lo = 0;
    let hi = 1024;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      if (window.matchMedia("(min-width: " + mid + "rem)").matches) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return lo;
  }
  function getViewportWidth() {
    return document.documentElement.clientWidth || window.innerWidth || 0;
  }
  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }
  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
    }
  }
  function isEditableElement(element) {
    if (!element) {
      return false;
    }
    const tag = element.tagName;
    return element.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  // src/adapters/fitWide.ts
  var WIDE = 'table, pre, mjx-container, img[class*="mwe-math-fallback"], .mwe-math-element, .timeline-wrapper, .floatright.noresize, .floatleft.noresize, .ib-element-periodic-table';
  var DRAWN = ".ib-element-periodic-table";
  var SPOKEN = ".mwe-math-mathml-a11y";
  var BOXED = ".infobox, .infobox_v2, .infobox_v3, .sidebar";
  var TEXT = "p, li, dd, h2, h3, h4, figcaption";
  var OURS = ["zoom", "max-width", "width", "overflow-x"];
  function restore(el2, own) {
    own.forEach(([name, value, priority]) => {
      if (value) {
        el2.style.setProperty(name, value, priority);
      } else {
        el2.style.removeProperty(name);
      }
    });
  }
  function textRoom(root3, el2) {
    const measure = parseFloat(getComputedStyle(root3).getPropertyValue("--wm-measure")) || 42;
    const column = root3.getBoundingClientRect();
    const right = Math.min(column.right, column.left + measure * getRem());
    let parent = el2.parentElement;
    while (parent !== root3 && /^(inline|contents)$/.test(getComputedStyle(parent).display)) {
      parent = parent.parentElement;
    }
    const inside = parent.clientWidth ? parent.getBoundingClientRect().left + parent.clientLeft + parent.clientWidth - parseFloat(getComputedStyle(parent).paddingRight || "0") : parent.getBoundingClientRect().right;
    return Math.min(right, inside) - el2.getBoundingClientRect().left;
  }
  function showFull({ el: el2, own }) {
    const dialog2 = document.createElement("dialog");
    const close = document.createElement("button");
    const frame = document.createElement("div");
    const content = document.createElement("div");
    const copy = el2.cloneNode(true);
    dialog2.className = "wm-full";
    dialog2.setAttribute("role", "dialog");
    dialog2.setAttribute("aria-label", "Full size view");
    close.type = "button";
    close.className = "wm-full-close";
    close.textContent = "Close";
    frame.className = "wm-full-frame mw-body-content";
    content.className = "mw-parser-output";
    copy.removeAttribute("id");
    copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    restore(copy, own);
    content.appendChild(copy);
    frame.appendChild(content);
    dialog2.append(close, frame);
    close.addEventListener("click", () => dialog2.close());
    dialog2.addEventListener("close", () => dialog2.remove());
    document.body.appendChild(dialog2);
    dialog2.showModal();
  }
  function button(item) {
    const { el: el2 } = item;
    const bar = document.createElement("div");
    const open = document.createElement("button");
    bar.className = "wm-fit-bar";
    open.type = "button";
    open.textContent = "View full size";
    open.addEventListener("click", () => showFull(item));
    bar.appendChild(open);
    const block = el2.closest("dl, p") || el2;
    block.parentElement.insertBefore(bar, block);
    return bar;
  }
  function fit(root3, item) {
    const { el: el2 } = item;
    restore(el2, item.own);
    el2.classList.remove("wm-fit-flow");
    let style = getComputedStyle(el2);
    const floated = style.cssFloat !== "none";
    const column = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--wm-margin-fig")) * getRem();
    if (floated && el2.scrollWidth <= el2.clientWidth + 1 && !(el2.getBoundingClientRect().width > column + 2)) {
      return drop(item);
    }
    if (floated) {
      el2.classList.add("wm-fit-flow");
      style = getComputedStyle(el2);
    }
    const room = textRoom(root3, el2);
    if (!el2.getClientRects().length || room <= 0) {
      return drop(item);
    }
    el2.style.setProperty("max-width", room + "px", "important");
    let natural = Math.ceil(Math.max(el2.getBoundingClientRect().width, el2.scrollWidth));
    if (fitScale(room, natural) === 1) {
      if (el2.scrollWidth > el2.clientWidth + 1) {
        el2.style.setProperty("width", natural + "px", "important");
      }
      return drop(item);
    }
    el2.style.setProperty("max-width", "none", "important");
    el2.style.setProperty("width", natural + "px", "important");
    el2.style.setProperty("zoom", String(fitScale(room, natural)));
    const spills = () => el2.getBoundingClientRect().width > room + 1 || el2.clientWidth > 0 && el2.scrollWidth > el2.clientWidth + 1;
    for (let pass = 0; pass < 4 && spills(); pass++) {
      natural = Math.max(
        natural + 1,
        Math.ceil(natural * (el2.getBoundingClientRect().width / room)),
        el2.scrollWidth + 2 * Math.max(0, el2.scrollWidth - el2.clientWidth)
      );
      el2.style.setProperty("width", natural + "px", "important");
      el2.style.setProperty("zoom", String(fitScale(room, natural)));
    }
    if (el2.scrollWidth - el2.clientWidth <= 6) {
      el2.style.setProperty("overflow-x", "clip", "important");
    }
    item.bar = item.bar || button(item);
  }
  function drop(item) {
    var _a;
    (_a = item.bar) == null ? void 0 : _a.remove();
    item.bar = null;
  }
  function wrapText(root3) {
    root3.querySelectorAll(TEXT).forEach((el2) => {
      if (el2.clientWidth && el2.scrollWidth > el2.clientWidth + 1 && !el2.closest("table")) {
        el2.classList.add("wm-wrap");
      }
    });
  }
  function initFitWide(root3) {
    var _a;
    const items = /* @__PURE__ */ new Map();
    let frame = 0;
    function collect2() {
      root3.querySelectorAll(WIDE).forEach((el2) => {
        const inside = el2.matches(DRAWN) ? null : el2.parentElement.closest(WIDE) || el2.closest(BOXED);
        if (items.has(el2) || inside || el2.closest(SPOKEN)) {
          return;
        }
        items.set(el2, {
          el: el2,
          bar: null,
          own: OURS.map((name) => [name, el2.style.getPropertyValue(name), el2.style.getPropertyPriority(name)])
        });
      });
    }
    function run() {
      frame = 0;
      collect2();
      items.forEach((item) => fit(root3, item));
      wrapText(root3);
    }
    function schedule() {
      if (!frame) {
        frame = window.requestAnimationFrame(run);
      }
    }
    run();
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
    root3.addEventListener("load", schedule, true);
    (_a = document.fonts) == null ? void 0 : _a.ready.then(schedule);
    new MutationObserver((changes) => {
      if (changes.some((change) => Array.from(change.addedNodes).some((node) => {
        var _a2;
        return !((_a2 = node.classList) == null ? void 0 : _a2.contains("wm-fit-bar"));
      }))) {
        schedule();
      }
    }).observe(root3, { childList: true, subtree: true });
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(schedule).observe(root3);
    }
  }

  // src/core/headings.ts
  function normalizeHeadingLabel(text) {
    return (text || "").replace(/\s+/g, " ").trim();
  }
  function copyButtonAriaLabel(label) {
    return label ? "Copy link to section: " + label : "Copy section link";
  }
  function sectionUrl(origin, pathname, search, id) {
    return origin + pathname + search + "#" + encodeURIComponent(id);
  }

  // src/adapters/headingLinks.ts
  function getHeadingId(heading) {
    if (heading.id) {
      return heading.id;
    }
    const childWithId = heading.querySelector("[id]");
    return childWithId ? childWithId.id : "";
  }
  function legacyCopy(text) {
    return new Promise((resolve, reject) => {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        if (document.execCommand("copy")) {
          resolve();
        } else {
          reject(new Error("copy refused"));
        }
      } catch (error) {
        reject(error);
      } finally {
        textarea.remove();
      }
    });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
    }
    return legacyCopy(text);
  }
  function getHeadingLabel(heading) {
    const clone = heading.cloneNode(true);
    clone.querySelectorAll(".mw-editsection, .wm-copy-heading-link").forEach((node) => node.remove());
    return normalizeHeadingLabel(clone.textContent);
  }
  function initHeadingCopyLinks(root3) {
    root3.querySelectorAll("h2, h3, h4, h5, h6").forEach((heading) => {
      const id = getHeadingId(heading);
      if (!id || heading.querySelector(".wm-copy-heading-link")) {
        return;
      }
      const button2 = document.createElement("button");
      heading.classList.add("wm-heading-with-copy");
      button2.type = "button";
      button2.className = "wm-copy-heading-link";
      button2.textContent = "#";
      button2.setAttribute("aria-label", copyButtonAriaLabel(getHeadingLabel(heading)));
      button2.title = "Copy section link";
      const copyLink = () => {
        const url = sectionUrl(window.location.origin, window.location.pathname, window.location.search, id);
        copyText(url).then(
          () => {
            button2.textContent = "Copied";
            window.setTimeout(() => {
              button2.textContent = "#";
            }, 1100);
          },
          () => {
          }
        );
      };
      button2.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        copyLink();
      });
      heading.addEventListener("click", (event) => {
        const e = event;
        const selection = window.getSelection && window.getSelection();
        const target = e.target;
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || target && target.closest && target.closest("a, button") || selection && !selection.isCollapsed) {
          return;
        }
        copyLink();
      });
      heading.appendChild(button2);
    });
  }

  // src/core/inlineTags.ts
  function tagKind(text) {
    if (/dubious|disputed|failed|unreliable|original research|neutrality|promotional/i.test(text)) {
      return "warn";
    }
    if (/page|volume|issue|pages|specify/i.test(text)) {
      return "page";
    }
    if (/citation|source|verification|attribution|full citation/i.test(text)) {
      return "cite";
    }
    return "other";
  }
  function tagLabel(text) {
    return (text || "").replace(/[\[\]]/g, "").replace(/\s+/g, " ").trim();
  }
  var WORD_JOINER = "\u2060";
  function endsWithWordJoiner(text) {
    return /⁠$/.test(text);
  }

  // src/adapters/inlineTags.ts
  function initInlineTags(root3) {
    root3.querySelectorAll("sup.Inline-Template").forEach((sup) => {
      var _a;
      const label = tagLabel(sup.textContent);
      const prev = sup.previousSibling;
      if (!label || sup.dataset.wmTag) {
        return;
      }
      sup.dataset.wmTag = label;
      sup.dataset.wmKind = tagKind(label);
      sup.setAttribute("role", "note");
      if (!sup.querySelector("a[href]")) {
        sup.tabIndex = 0;
        sup.setAttribute("aria-label", label);
      }
      if (!prev || prev.nodeType !== 3 || !endsWithWordJoiner(prev.nodeValue || "")) {
        (_a = sup.parentNode) == null ? void 0 : _a.insertBefore(document.createTextNode(WORD_JOINER), sup);
      }
    });
  }

  // src/app/keyboard.ts
  function runKeyAction(action, outline2, ui) {
    switch (action) {
      case "search":
        return ui.focusSearch();
      case "toggleOutline":
        return outline2.toggle();
      case "prevSection":
        return outline2.step(-1);
      case "nextSection":
        return outline2.step(1);
      case "home":
        return outline2.goHome();
      case "help":
        ui.toggleHelp();
        return true;
    }
  }

  // src/app/outlineControls.ts
  var noOutlineControls = {
    toggle: () => false,
    step: () => false,
    goHome: () => false
  };

  // src/core/keys.ts
  var KEY_HELP = [
    ["t", "Open or close the contents"],
    ["[", "Previous section"],
    ["]", "Next section"],
    ["Home", "Top of the article"],
    ["/", "Search"],
    ["?", "This list"]
  ];
  function keyToAction(e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.targetEditable) {
      return null;
    }
    if (e.targetInWidget && e.key !== "?") {
      return null;
    }
    switch (e.key) {
      case "/":
        return "search";
      case "t":
        return "toggleOutline";
      case "[":
        return "prevSection";
      case "]":
        return "nextSection";
      case "Home":
        return e.shiftKey ? null : "home";
      case "?":
        return "help";
      default:
        return null;
    }
  }

  // src/adapters/referencesDom.ts
  function el(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== void 0) {
      node.textContent = text;
    }
    return node;
  }

  // src/adapters/keysDialog.ts
  var dialog = null;
  var returnFocus = null;
  function build() {
    const box = document.createElement("div");
    const list = document.createElement("dl");
    box.id = "wm-keys";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Keyboard shortcuts");
    box.tabIndex = -1;
    KEY_HELP.forEach(([key, label]) => {
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      const kbd = document.createElement("kbd");
      kbd.textContent = key;
      term.appendChild(kbd);
      detail.textContent = label;
      list.appendChild(term);
      list.appendChild(detail);
    });
    box.appendChild(el("p", "wm-keys-title", "Keyboard shortcuts"));
    box.appendChild(list);
    box.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        toggleKeysDialog(false);
      }
    });
    document.addEventListener("pointerdown", (event) => {
      if (!box.contains(event.target)) {
        toggleKeysDialog(false);
      }
    });
    document.body.appendChild(box);
    return box;
  }
  function toggleKeysDialog(next) {
    const box = dialog || (dialog = build());
    const open = box.classList.contains("is-open");
    const want = next === void 0 ? !open : next;
    if (want === open) {
      return;
    }
    box.classList.toggle("is-open", want);
    if (want) {
      returnFocus = document.activeElement;
      box.focus();
    } else if (returnFocus && returnFocus.focus && returnFocus.isConnected) {
      returnFocus.focus();
    }
  }

  // src/adapters/keyboard.ts
  var WIDGET_SELECTOR = '[role="separator"], [role="slider"], [role="listbox"], [role="menu"], [role="dialog"]';
  function visible(element) {
    return element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible";
  }
  function focusSearch() {
    const inputs = document.querySelectorAll('#searchInput, input[name="search"], input[type="search"]');
    const input = Array.from(inputs).find(visible);
    if (input) {
      input.focus();
      input.select();
      return document.activeElement === input;
    }
    const trigger = Array.from(document.querySelectorAll(".search-toggle")).find(visible);
    if (!trigger) {
      return false;
    }
    trigger.click();
    return true;
  }
  function initKeyboardShortcuts(outline2 = noOutlineControls) {
    document.addEventListener("keydown", (event) => {
      const target = event.target;
      const action = keyToAction({
        key: event.key,
        shiftKey: event.shiftKey,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        defaultPrevented: event.defaultPrevented,
        targetEditable: isEditableElement(target),
        targetInWidget: !!(target && target.closest && target.closest(WIDGET_SELECTOR))
      });
      if (!action) {
        return;
      }
      if (runKeyAction(action, outline2, { focusSearch, toggleHelp: () => toggleKeysDialog() })) {
        event.preventDefault();
      }
    });
  }

  // src/core/figures.ts
  var LARGE = 420;
  var WIDE2 = 350;
  var WIDE_RATIO = 2;
  var PLACED = 300;
  function isMajorPicture({ width, height, inFlow }) {
    if (!(width > 0 && height > 0)) {
      return false;
    }
    return width >= LARGE || width >= WIDE2 && width / height >= WIDE_RATIO || inFlow && width >= PLACED;
  }
  function largerThumb(src, fileWidth) {
    const m = /\/(\d+)px-[^/]+$/.exec(src);
    const vector = /\.svg\//i.test(src);
    if (!m || Number(m[1]) >= 960 || !(vector || fileWidth > 960)) {
      return null;
    }
    return src.slice(0, m.index) + src.slice(m.index).replace(/^\/\d+px-/, "/960px-");
  }

  // src/adapters/majorFigures.ts
  var CANDIDATES = 'figure[typeof*="mw:File"], .tmulti';
  var BOXED2 = "table, .infobox, .infobox_v2, .infobox_v3, .sidebar, .mw-stack, ul.gallery";
  function stripSize(strip) {
    let width = 0;
    let height = 0;
    strip.querySelectorAll(".trow").forEach((row) => {
      let sum = 0;
      row.querySelectorAll("img").forEach((img) => {
        sum += Number(img.getAttribute("width"));
        height = Math.max(height, Number(img.getAttribute("height")));
      });
      width = Math.max(width, sum);
    });
    return { width, height };
  }
  function initMajorFigures(root3) {
    root3.querySelectorAll(CANDIDATES).forEach((el2) => {
      if (el2.parentElement.closest(BOXED2)) {
        return;
      }
      const strip = el2.matches(".tmulti");
      const img = el2.querySelector("img");
      if (!img) {
        return;
      }
      const size = strip ? stripSize(el2) : { width: Number(img.getAttribute("width")), height: Number(img.getAttribute("height")) };
      const inFlow = el2.matches(".mw-halign-center, .mw-halign-none");
      if (!isMajorPicture(__spreadProps(__spreadValues({}, size), { inFlow }))) {
        return;
      }
      el2.classList.add("wm-figure-major");
      if (strip) {
        return;
      }
      const src = img.getAttribute("src") || "";
      const fileWidth = Number(img.getAttribute("data-file-width"));
      const larger = largerThumb(src, fileWidth);
      el2.style.setProperty("--wm-major-ratio", String(size.width / size.height));
      if (!/\.svg\//i.test(src) && fileWidth > 0) {
        el2.style.setProperty("--wm-major-file", fileWidth + "px");
      }
      if (larger) {
        img.removeAttribute("srcset");
        img.setAttribute("src", larger);
      }
    });
  }

  // src/core/margin.ts
  var MARGIN_CARD_MIN_WIDTH = 65;
  var RESTORE_DELAY_MS = 40;
  var FIGURE_COLUMN_MIN_WIDTH = 80;
  function marginLeft(rootRight, rem) {
    return rootRight - 2.5 * rem;
  }
  function figureFloorRem(windowRem) {
    return windowRem >= 93.75 ? 20 : windowRem >= 87.5 ? 17 : 13;
  }
  function marginFigureRem(windowRem, viewportWidth, rootRight, rem) {
    if (rootRight === null || windowRem < FIGURE_COLUMN_MIN_WIDTH) {
      return null;
    }
    const room = (viewportWidth - 1.5 * rem - marginLeft(rootRight, rem)) / rem;
    return Math.round(Math.min(26, Math.max(figureFloorRem(windowRem), room)) * 4) / 4;
  }
  function cardWidth(citation, figRem, rem, viewportWidth, left) {
    return citation ? (figRem || 17) * rem : Math.min(viewportWidth - 24 - left, 40 * rem);
  }
  function cardDoesNotFit(citation, width, left, rem, windowRem, viewportWidth) {
    return windowRem < MARGIN_CARD_MIN_WIDTH || width < (citation ? 0 : 17 * rem) || left + width > viewportWidth - 8;
  }
  function pickAnchorRect(rects, pointerY) {
    var _a;
    const usable = rects.filter((r) => r.width > 0 && r.height > 0);
    if (!usable.length) {
      return null;
    }
    if (pointerY !== null) {
      const hit = usable.find((r) => pointerY >= r.top - 2 && pointerY <= r.bottom + 2);
      if (hit) {
        return hit;
      }
    }
    return (_a = usable[0]) != null ? _a : null;
  }
  function lineGap(center, lineHeight, rectBottom) {
    return Math.max(center + lineHeight / 2, rectBottom + 2);
  }
  function anchorOutOfPlace(rect, left, innerHeight) {
    return rect.right > left - 2 || rect.bottom < 0 || rect.top > innerHeight;
  }
  function hoverCardTop(gapY, height, innerHeight) {
    return Math.min(Math.max(gapY - 22, 8), Math.max(8, innerHeight - 8 - height));
  }
  function leaderPath(i) {
    const attachY = Math.min(Math.max(i.gapY, i.top + 16), i.top + i.height - 16);
    const elbowX = i.left - 5;
    const r = i.anchorRect;
    const sx = i.pointerX === null ? r.left + r.width / 2 : Math.min(Math.max(i.pointerX, r.left + 3), r.right - 3);
    const sy = r.bottom;
    const dotX = sx - i.left - 1;
    const dotY = sy - i.top - 1;
    const d = "M" + dotX + " " + dotY + " V" + (i.gapY - i.top - 1) + " H" + (elbowX - i.left - 1) + " V" + (attachY - i.top - 1) + " H0";
    return { d, dotX, dotY };
  }
  function figureCovered(r, cardTop, cardHeight, left, width) {
    return r.right > left && r.left < left + width && r.bottom > cardTop && r.top < cardTop + cardHeight;
  }
  function inMargin(r, left) {
    return r.width > 0 && r.height > 0 && r.left > left - 24;
  }
  function cardAction(marginalia, windowRem, dismissed, fading) {
    if (marginalia && windowRem >= FIGURE_COLUMN_MIN_WIDTH) {
      return "ignore";
    }
    return !dismissed && !fading ? "place" : "restore";
  }

  // src/adapters/marginDom.ts
  var CARD_SELECTOR = ".rt-tooltip, .mwe-popups";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var MARGIN_OBSTACLES = [
    ".infobox",
    ".infobox_v2",
    ".infobox_v3",
    ".sidebar",
    ".sistersitebox",
    ".sister-box",
    ".side-box-right",
    'figure[typeof~="mw:File/Thumb"]',
    'figure[typeof~="mw:File/Frame"]',
    ".thumb.tright",
    ".tmulti.tright",
    ".floatright"
  ].join(",");
  function jq() {
    return window.jQuery;
  }
  function isMarginalia() {
    return document.documentElement.classList.contains("wm-marginalia");
  }
  function setStyle(el2, prop, value) {
    if (el2.style.getPropertyValue(prop) !== value) {
      el2.style.setProperty(prop, value);
    }
  }
  function toRect(r) {
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  }
  var pointer = { link: null, point: null };
  var hooks = { marginaliaChanged: () => {
  } };
  var sidenotes = /* @__PURE__ */ new WeakMap();
  var page = {
    rem: getRem,
    viewportWidth: () => document.documentElement.clientWidth,
    windowRem: getViewportRem,
    innerHeight: () => window.innerHeight,
    rootRight: () => {
      const root3 = getArticleRoot();
      return root3 ? root3.getBoundingClientRect().right : null;
    },
    figureRem: () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--wm-margin-fig")) || 0
  };

  // src/app/margin.ts
  var MarginCards = class {
    constructor(page2, figs, timers2, isMarginalia2) {
      this.page = page2;
      this.figs = figs;
      this.timers = timers2;
      this.isMarginalia = isMarginalia2;
      this.restoreTimer = 0;
      this.cardLive = () => false;
    }
    /** Figures stay out of the way for as long as any margin card is up. */
    setCardLive(fn) {
      this.cardLive = fn;
    }
    dimFigures(cardTop, cardH, left, width) {
      this.timers.clear(this.restoreTimer);
      this.figs.figures(left).forEach((f) => {
        this.figs.setCovered(f, figureCovered(f.rect(), cardTop, cardH, left, width));
      });
    }
    restoreFigures() {
      this.timers.clear(this.restoreTimer);
      this.restoreTimer = this.timers.set(() => {
        if (!this.cardLive()) {
          this.figs.clearAll();
        }
      }, RESTORE_DELAY_MS);
    }
    resetCard(card) {
      card.leave();
      this.restoreFigures();
    }
    placeCard(card) {
      const page2 = this.page;
      const rootRight = page2.rootRight();
      const anchor = card.anchor();
      const rem = page2.rem();
      const vw = page2.viewportWidth();
      if (!anchor || rootRight === null) {
        return this.resetCard(card);
      }
      const left = marginLeft(rootRight, rem);
      const width = cardWidth(card.citation, page2.figureRem(), rem, vw, left);
      if (cardDoesNotFit(card.citation, width, left, rem, page2.windowRem(), vw)) {
        return this.resetCard(card);
      }
      const rect = anchor.rect;
      if (!rect || anchorOutOfPlace(rect, left, page2.innerHeight())) {
        return this.resetCard(card);
      }
      card.enter(width);
      const h = card.height();
      const gapY = anchor.gapY();
      const top = hoverCardTop(gapY, h, page2.innerHeight());
      card.moveTo(left, top);
      this.dimFigures(top, h, left, width);
      const leader = leaderPath({ left, top, height: h, gapY, anchorRect: rect, pointerX: anchor.pointerX });
      const key = leader.d + "|" + anchor.id;
      if (card.leaderKey() !== key) {
        card.setLeader(leader, key);
      }
    }
    /** What to do when a card appeared or changed. */
    handle(card, dismissed, fading) {
      const action = cardAction(this.isMarginalia(), this.page.windowRem(), dismissed, fading);
      if (action === "place") {
        this.placeCard(card);
      } else if (action === "restore") {
        this.restoreFigures();
      }
      return action;
    }
  };

  // src/adapters/marginFigures.ts
  var ElFigure = class {
    constructor(el2) {
      this.el = el2;
    }
    rect() {
      return toRect(this.el.getBoundingClientRect());
    }
  };
  var figurePort = {
    // Margin figures (infobox, sidebar, pictures, sister-project box) not inside a card or each other
    figures(left) {
      const all = Array.from(document.querySelectorAll(MARGIN_OBSTACLES));
      return all.filter((el2) => !el2.closest(CARD_SELECTOR) && !all.some((other) => other !== el2 && other.contains(el2))).filter((el2) => inMargin(toRect(el2.getBoundingClientRect()), left)).map((el2) => new ElFigure(el2));
    },
    setCovered(figure, covered) {
      const el2 = figure.el;
      if (el2.classList.contains("wm-margin-covered") !== covered) {
        el2.classList.toggle("wm-margin-covered", covered);
      }
    },
    clearAll() {
      document.querySelectorAll(".wm-margin-covered").forEach((el2) => el2.classList.remove("wm-margin-covered"));
    }
  };
  var figureFrame = 0;
  function fitMarginFigures() {
    if (!figureFrame) {
      figureFrame = window.requestAnimationFrame(() => {
        figureFrame = 0;
        measureFigureColumn();
      });
    }
  }
  function measureFigureColumn() {
    const style = document.documentElement.style;
    const rem = marginFigureRem(page.windowRem(), document.documentElement.clientWidth, page.rootRight(), getRem());
    if (rem === null) {
      style.removeProperty("--wm-margin-fig");
      return;
    }
    if (style.getPropertyValue("--wm-margin-fig") !== rem + "rem") {
      style.setProperty("--wm-margin-fig", rem + "rem");
    }
  }
  function initMarginFigures() {
    fitMarginFigures();
    window.addEventListener("load", fitMarginFigures);
    const article = getArticleRoot();
    if (article && typeof ResizeObserver !== "undefined") {
      new ResizeObserver(fitMarginFigures).observe(article);
    }
  }

  // src/adapters/marginCards.ts
  var timers = {
    set: (fn, ms) => window.setTimeout(fn, ms),
    clear: (id) => window.clearTimeout(id)
  };
  var cards = new MarginCards(page, figurePort, timers, isMarginalia);

  // src/adapters/marginHover.ts
  function isCitationCard(card) {
    return card.classList.contains("rt-tooltip");
  }
  function isReferencePreview(card) {
    return isCitationCard(card) || card.classList.contains("mwe-popups-type-reference");
  }
  function cardAnchor(card) {
    var _a;
    if (isCitationCard(card)) {
      const data = (_a = jq()) == null ? void 0 : _a(card).data("tooltip");
      let el2 = data && data.te && data.te.$element && data.te.$element[0];
      if (!el2 && card.id) {
        el2 = document.getElementById(card.id.replace(/^rt-/, ""));
      }
      return el2 || null;
    }
    return pointer.link && document.contains(pointer.link) ? pointer.link : null;
  }
  function lineGapY(anchor, rect) {
    const style = getComputedStyle(anchor.parentElement);
    const fontSize = parseFloat(style.fontSize) || 16;
    const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.5;
    let center = rect.top + rect.height / 2;
    let prev = anchor.previousSibling;
    if (anchor.tagName === "SUP") {
      center += fontSize * 0.25;
      while (prev && prev.nodeType === 3 && !prev.nodeValue) {
        prev = prev.previousSibling;
      }
      if (prev && prev.nodeType === 3) {
        const text = prev.nodeValue || "";
        const range = document.createRange();
        range.setStart(prev, Math.max(0, text.length - 1));
        range.setEnd(prev, text.length);
        const rects = range.getClientRects();
        const last = rects[rects.length - 1];
        if (last) {
          center = last.top + last.height / 2;
        }
      }
    }
    return lineGap(center, lineHeight, rect.bottom);
  }
  function measureAnchor(card) {
    const anchor = cardAnchor(card);
    if (!anchor || anchor.closest(CARD_SELECTOR)) {
      return null;
    }
    const pointed = !!pointer.point && anchor === pointer.link;
    const rect = pickAnchorRect(Array.from(anchor.getClientRects(), toRect), pointed ? pointer.point.y : null);
    return {
      rect,
      gapY: () => lineGapY(anchor, rect),
      pointerX: anchor.tagName === "SUP" || !pointed ? null : pointer.point.x,
      id: anchor.id || anchor.getAttribute("href") || ""
    };
  }
  var ElCard = class {
    constructor(el2) {
      this.el = el2;
      this.key = "";
      this.citation = isCitationCard(el2);
    }
    anchor() {
      return measureAnchor(this.el);
    }
    height() {
      return this.el.offsetHeight;
    }
    enter(width) {
      if (!this.el.classList.contains("wm-card-margin")) {
        this.el.classList.add("wm-card-margin");
      }
      setStyle(this.el, "width", width + "px");
    }
    moveTo(left, top) {
      const el2 = this.el;
      setStyle(el2, "left", left + window.pageXOffset + "px");
      setStyle(el2, "top", top + window.pageYOffset + "px");
      setStyle(el2, "right", "auto");
      setStyle(el2, "bottom", "auto");
      const box = el2.getBoundingClientRect();
      if (Math.abs(box.left - left) > 0.5 || Math.abs(box.top - top) > 0.5) {
        setStyle(el2, "left", parseFloat(el2.style.left) + (left - box.left) + "px");
        setStyle(el2, "top", parseFloat(el2.style.top) + (top - box.top) + "px");
      }
    }
    leaderKey() {
      return this.el.querySelector(":scope > .wm-rt-leader") ? this.key : "";
    }
    setLeader(leader, key) {
      const old = this.el.querySelector(":scope > .wm-rt-leader");
      const svg = document.createElementNS(SVG_NS, "svg");
      if (old) {
        old.remove();
      }
      svg.setAttribute("class", "wm-rt-leader");
      svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = '<path class="wm-rt-hit" d="' + leader.d + '"/><path class="wm-rt-line" pathLength="1" d="' + leader.d + '"/><circle class="wm-rt-dot" r="2" cx="' + leader.dotX + '" cy="' + leader.dotY + '"/>';
      this.el.appendChild(svg);
      this.key = key;
    }
    leave() {
      const el2 = this.el;
      const leader = el2.querySelector(":scope > .wm-rt-leader");
      if (el2.classList.contains("wm-card-margin")) {
        el2.classList.remove("wm-card-margin");
      }
      if (el2.style.width) {
        el2.style.removeProperty("width");
      }
      if (leader) {
        leader.remove();
      }
      this.key = "";
    }
  };
  var views = /* @__PURE__ */ new WeakMap();
  function viewOf(el2) {
    let v = views.get(el2);
    if (!v) {
      v = new ElCard(el2);
      views.set(el2, v);
    }
    return v;
  }
  function isFading(card) {
    return /(rt-|mwe-popups-)fade-out/.test(card.className);
  }
  function initMarginHoverCards(root3) {
    const watched = [];
    const observers = /* @__PURE__ */ new WeakMap();
    function handle(card) {
      var _a;
      const marker = isMarginalia() && isReferencePreview(card) && ((_a = cardAnchor(card)) == null ? void 0 : _a.closest("sup.reference"));
      const notes = marker ? sidenotes.get(marker) : void 0;
      const alreadyVisible = !!(notes == null ? void 0 : notes.length) && notes.every((note) => {
        const rect = note.getBoundingClientRect();
        return !note.hidden && rect.height > 0 && rect.top >= 56 && rect.bottom <= window.innerHeight && rect.right <= document.documentElement.clientWidth;
      });
      card.classList.toggle("wm-card-redundant", alreadyVisible);
      cards.handle(viewOf(card), card.classList.contains("wm-card-dismissed"), isFading(card));
    }
    cards.setCardLive(() => watched.some((card) => card.classList.contains("wm-card-margin") && !isFading(card) && !card.classList.contains("wm-card-dismissed")));
    function track(card) {
      if (observers.has(card)) {
        return;
      }
      const obs = new MutationObserver(() => {
        handle(card);
        obs.takeRecords();
      });
      let size = null;
      obs.observe(card, { attributes: true, attributeFilter: ["class", "style"] });
      if (typeof ResizeObserver !== "undefined") {
        size = new ResizeObserver(() => {
          handle(card);
          obs.takeRecords();
        });
        size.observe(card);
      }
      observers.set(card, { obs, size });
      watched.push(card);
      handle(card);
      obs.takeRecords();
    }
    function untrack(card) {
      var _a;
      const o = observers.get(card);
      if (o) {
        o.obs.disconnect();
        (_a = o.size) == null ? void 0 : _a.disconnect();
        observers.delete(card);
        watched.splice(watched.indexOf(card), 1);
      }
      cards.resetCard(viewOf(card));
      card.classList.remove("wm-card-dismissed", "wm-card-redundant");
    }
    function scan(records) {
      records.forEach((rec) => {
        rec.addedNodes.forEach((node) => {
          if (node.nodeType === 1 && node.matches(CARD_SELECTOR)) {
            node.classList.remove("wm-card-dismissed");
            track(node);
          }
        });
        rec.removedNodes.forEach((node) => {
          if (node.nodeType === 1 && node.matches(CARD_SELECTOR)) {
            untrack(node);
          }
        });
      });
    }
    function leave(card) {
      var _a;
      const anchor = cardAnchor(card);
      if (!anchor) {
        return;
      }
      if (isCitationCard(card)) {
        (_a = jq()) == null ? void 0 : _a(anchor).trigger("mouseleave");
      } else {
        anchor.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
        anchor.dispatchEvent(new FocusEvent("blur"));
      }
    }
    if (typeof MutationObserver === "undefined") {
      return;
    }
    const watchedOverlays = /* @__PURE__ */ new WeakSet();
    new MutationObserver((records) => {
      const overlay = document.querySelector(".rt-overlay");
      scan(records);
      if (overlay && !watchedOverlays.has(overlay)) {
        watchedOverlays.add(overlay);
        new MutationObserver(scan).observe(overlay, { childList: true });
        overlay.querySelectorAll(".rt-tooltip").forEach(track);
      }
    }).observe(document.body, { childList: true });
    document.addEventListener("mouseover", (e) => {
      const a = e.target.closest && e.target.closest("a[href]");
      watched.forEach((card) => card.classList.remove("wm-card-dismissed"));
      if (a && !a.closest(CARD_SELECTOR) && root3.contains(a)) {
        pointer.link = a;
        pointer.point = { x: e.clientX, y: e.clientY };
      }
    }, true);
    document.addEventListener("focusin", (e) => {
      var _a;
      const target = e.target;
      const a = target.closest && target.closest("a[href]");
      const sup = target.closest && target.closest("sup.reference");
      if (a && !a.closest(CARD_SELECTOR) && root3.contains(a)) {
        pointer.link = a;
        pointer.point = null;
      }
      if (sup && target.matches(":focus-visible")) {
        (_a = jq()) == null ? void 0 : _a(sup).trigger("mouseenter");
      }
    });
    document.addEventListener("focusout", (e) => {
      var _a;
      const target = e.target;
      const sup = target.closest && target.closest("sup.reference");
      const next = e.relatedTarget;
      if (sup && !(next && next.closest && next.closest(".rt-tooltip"))) {
        (_a = jq()) == null ? void 0 : _a(sup).trigger("mouseleave");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") {
        return;
      }
      watched.slice().forEach((card) => {
        const dismissible = card.classList.contains("wm-card-margin") || isMarginalia() && isReferencePreview(card) && card.getClientRects().length > 0;
        if (dismissible && !isFading(card) && !card.classList.contains("wm-card-dismissed")) {
          card.classList.add("wm-card-dismissed");
          leave(card);
        }
      });
    }, true);
    window.addEventListener("scroll", () => {
      if (isMarginalia()) {
        watched.forEach(handle);
      }
    }, { passive: true });
    window.addEventListener("resize", () => {
      fitMarginFigures();
      watched.forEach(handle);
    });
  }

  // src/core/notes.ts
  function markerText(marker) {
    return marker.replace(/[\[\]]/g, "").replace(/\s+/g, " ").trim();
  }
  function isNoteMarker(marker, group, notes) {
    const name = (group || "").trim();
    return name ? notes.groups.test(name) : notes.marker.test(markerText(marker));
  }
  function noteLabel(marker, notes) {
    const text = markerText(marker);
    return ("Note " + (text.replace(notes.prefix, "") || text)).trim();
  }

  // src/core/shortCite.ts
  function shortCiteLabel(rest) {
    var _a, _b;
    const clean = rest.replace(/ /g, " ");
    const m = /^[\s,]*(pp?)\.\s*(\S[^]{0,38}?)\s*\.?\s*$/.exec(clean);
    if (!m && /^[\s,.]*$/.test(clean)) {
      return { label: "no page", pageless: true };
    }
    if (!m) {
      return null;
    }
    return { label: ((_a = m[1]) != null ? _a : "") + ".\xA0" + ((_b = m[2]) != null ? _b : ""), pageless: false };
  }
  function shortCiteRuns(hrefs) {
    const runs = [];
    let i = 0;
    while (i < hrefs.length) {
      const first = hrefs[i];
      let j = i + 1;
      if (first != null) {
        while (j < hrefs.length && hrefs[j] != null && hrefs[j] === first) {
          j++;
        }
        runs.push({ start: i, length: j - i });
      }
      i = Math.max(j, i + 1);
    }
    return runs;
  }
  function shortCiteRange(firstNo, count) {
    return count > 1 ? firstNo + "\u2013" + (firstNo + count - 1) : String(firstNo);
  }
  function unbracketCitation(text) {
    var _a;
    const m = /^\[(.+)\]$/.exec(text);
    return m ? (_a = m[1]) != null ? _a : null : null;
  }
  function targetNoteId(hash) {
    return (hash || "").slice(1).replace(/(?:%[0-9a-f]{2})+/gi, (escapes) => {
      try {
        return decodeURIComponent(escapes);
      } catch (e) {
        return escapes;
      }
    });
  }

  // src/core/sidenotes.ts
  function stackSidenotes(boxes, obstacles2, fit2) {
    const { gap, min, line, drift } = fit2;
    const blocks = [...obstacles2].sort((a, b) => a.top - b.top);
    const order = boxes.map((box, i) => ({ box, i })).sort((a, b) => a.box.anchor - b.box.anchor || a.i - b.i);
    const latest = order.map(() => Infinity);
    for (let k = order.length - 1, next = Infinity; k >= 0; k--) {
      next = Math.min(order[k].box.anchor + drift, next - min - gap);
      latest[k] = next;
    }
    const placed = boxes.map(() => ({ top: 0, height: 0 }));
    let floor = -Infinity;
    order.forEach(({ box, i }, k) => {
      var _a;
      const least = Math.min(box.height, min);
      let top = Math.max(box.anchor, floor);
      let ceiling = Infinity;
      for (const o of blocks) {
        if (top < o.bottom + gap && top + least + gap > o.top) {
          top = o.bottom + gap;
        } else if (o.top >= top) {
          ceiling = Math.min(ceiling, o.top - gap);
        }
      }
      const room = Math.min(((_a = latest[k + 1]) != null ? _a : Infinity) - gap, ceiling) - top;
      let height = box.height;
      if (height > room) {
        height = Math.min(height, min + Math.max(0, Math.floor((room - min) / line)) * line);
      }
      placed[i] = { top, height };
      floor = top + height + gap;
    });
    return placed;
  }
  function repeats(targets) {
    const seen = /* @__PURE__ */ new Set();
    return targets.map((t) => {
      const again = seen.has(t);
      seen.add(t);
      return again;
    });
  }
  function excerpt(text, max) {
    const flat = text.replace(/\s+/g, " ").trim();
    return flat.length <= max ? flat : flat.slice(0, max).trimEnd() + "\u2026";
  }

  // src/adapters/marginSidenotes.ts
  var GAP = 4;
  var DRIFT = 40;
  var ONE_LINE = 1.4;
  var LINE = 1.1;
  var COLUMN_REM = 22;
  function sourceOf(marker) {
    var _a;
    const a = marker.querySelector('a[href^="#"]');
    if (!a) {
      return null;
    }
    const target = targetNoteId(a.getAttribute("href"));
    const li = document.getElementById(target);
    const node = li && li.querySelector(".reference-text");
    if (!node) {
      return null;
    }
    const { notes } = wikipedia;
    const label = (a.textContent || "").trim();
    const group = (_a = a.getAttribute(notes.groupAttribute)) != null ? _a : li.parentElement.getAttribute(notes.groupAttribute);
    return { marker, target, label, node, note: isNoteMarker(label, group, notes) };
  }
  function collect(root3) {
    const found = [];
    const inText = Array.from(root3.querySelectorAll("sup.reference")).filter((s) => !s.closest("ol.references"));
    const cited = new Set(inText.map((s) => {
      var _a;
      return (_a = s.querySelector("a")) == null ? void 0 : _a.getAttribute("href");
    }));
    inText.forEach((marker) => {
      const source = sourceOf(marker);
      if (!source) {
        return;
      }
      found.push(source);
      if (source.note) {
        source.node.querySelectorAll("sup.reference").forEach((inner) => {
          var _a;
          const nested = !cited.has((_a = inner.querySelector("a")) == null ? void 0 : _a.getAttribute("href")) && sourceOf(inner);
          if (nested) {
            found.push(__spreadProps(__spreadValues({}, nested), { marker }));
          }
        });
      }
    });
    return found;
  }
  function build2(source, again) {
    const el2 = document.createElement("div");
    const label = document.createElement("span");
    el2.className = "wm-sn" + (source.note ? " wm-note-card" : "") + (again ? " wm-sn-repeat" : "");
    label.className = "wm-mg-n";
    label.textContent = source.note ? noteLabel(source.label, wikipedia.notes) : markerText(source.label);
    el2.appendChild(label);
    const copy = source.node.cloneNode(true);
    copy.querySelectorAll(wikipedia.sourceCopySkipSelector).forEach((n) => n.remove());
    copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    copy.removeAttribute("id");
    if (again) {
      const back = document.createElement("a");
      back.className = "wm-sn-back";
      back.href = "#" + source.target;
      back.textContent = excerpt(copy.textContent || "", 60);
      el2.appendChild(back);
    } else {
      if (source.note) {
        copy.classList.add("wm-note-body");
      }
      el2.appendChild(copy);
    }
    return el2;
  }
  function obstacles(root3, left) {
    const spans = [];
    root3.querySelectorAll(MARGIN_OBSTACLES + ", table, pre").forEach((el2) => {
      const r = el2.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.right > left + 4) {
        spans.push({ top: r.top + window.scrollY, bottom: r.bottom + window.scrollY });
      }
    });
    return spans;
  }
  function initSidenotes(root3) {
    var _a;
    let layer = null;
    let items = [];
    let hot = [];
    let frame = 0;
    function light(elements) {
      hot.forEach((el2) => el2.classList.remove("wm-sn-hot", "wm-mg-active"));
      hot = elements;
      hot.forEach((el2) => el2.classList.add(el2.matches("sup") ? "wm-mg-active" : "wm-sn-hot"));
    }
    function remove() {
      light([]);
      items.forEach(({ marker }) => sidenotes.delete(marker));
      layer == null ? void 0 : layer.remove();
      layer = null;
      items = [];
    }
    function create() {
      const sources = collect(root3);
      const again = repeats(sources.map((s) => s.target));
      const box = document.createElement("aside");
      box.className = "wm-sn-layer";
      box.setAttribute("aria-label", "Sources and notes");
      items = sources.map((s, i) => ({ marker: s.marker, el: build2(s, again[i]) }));
      items.forEach(({ marker, el: el2 }) => {
        const group = sidenotes.get(marker);
        if (group) {
          group.push(el2);
        } else {
          sidenotes.set(marker, [el2]);
        }
        box.appendChild(el2);
      });
      box.addEventListener("load", schedule, true);
      document.body.appendChild(box);
      layer = box;
    }
    function layout() {
      frame = 0;
      const rootRight = page.rootRight();
      if (!isMarginalia() || page.windowRem() < FIGURE_COLUMN_MIN_WIDTH || rootRight === null) {
        return remove();
      }
      if (!layer) {
        create();
      }
      const rem = page.rem();
      const left = marginLeft(rootRight, rem);
      const width = Math.min(COLUMN_REM * rem, page.viewportWidth() - 8 - left);
      const box = layer;
      setStyle(box, "--wm-sn-width", width + "px");
      const origin = box.getBoundingClientRect();
      const anchors = items.map((item) => {
        const r = item.marker.getClientRects()[0];
        return r ? r.top + window.scrollY - 4 : null;
      });
      items.forEach((item, i) => {
        item.el.hidden = anchors[i] === null;
      });
      const shown = items.filter((_, i) => anchors[i] !== null);
      shown.forEach((item) => {
        item.el.style.removeProperty("height");
        item.el.classList.remove("wm-sn-cut");
        setStyle(item.el, "left", left - origin.left + "px");
      });
      const heights = shown.map((item) => item.el.offsetHeight);
      const placed = stackSidenotes(
        anchors.filter((a) => a !== null).map((anchor, i) => ({ anchor, height: heights[i] })),
        obstacles(root3, left),
        { gap: GAP, min: ONE_LINE * rem, line: LINE * rem, drift: DRIFT }
      );
      shown.forEach((item, i) => {
        const { top, height } = placed[i];
        setStyle(item.el, "top", top - (origin.top + window.scrollY) + "px");
        if (height < heights[i]) {
          setStyle(item.el, "height", height + "px");
          item.el.classList.add("wm-sn-cut");
        }
      });
    }
    function schedule() {
      if (!frame) {
        frame = window.requestAnimationFrame(layout);
      }
    }
    function point(e) {
      var _a2;
      const t = e.target;
      if (!layer || !t.closest) {
        return;
      }
      const card = t.closest(".wm-sn");
      const marker = card ? (_a2 = items.find((i) => i.el === card)) == null ? void 0 : _a2.marker : t.closest("sup.reference");
      const mine = marker && sidenotes.get(marker) || [];
      light(mine.length ? [marker, ...mine] : []);
    }
    document.addEventListener("mouseover", point);
    document.addEventListener("focusin", point);
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
    root3.addEventListener("load", schedule, true);
    (_a = document.fonts) == null ? void 0 : _a.ready.then(schedule);
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(schedule).observe(root3);
    }
    hooks.marginaliaChanged = schedule;
    schedule();
    return schedule;
  }

  // src/adapters/marginToggle.ts
  var STORAGE_MARGINALIA = "wm-marginalia";
  function setMarginalia(on) {
    document.documentElement.classList.toggle("wm-marginalia", on);
    storageSet(STORAGE_MARGINALIA, on ? "1" : "0");
    document.querySelectorAll(".wm-marginalia-switch").forEach((button2) => {
      button2.setAttribute("aria-pressed", on ? "true" : "false");
    });
    hooks.marginaliaChanged();
  }
  function toggleButton() {
    const button2 = document.createElement("button");
    button2.type = "button";
    button2.title = "Sources and notes in the right margin, beside their lines; hides images and side boxes";
    button2.setAttribute("aria-pressed", isMarginalia() ? "true" : "false");
    button2.addEventListener("click", () => setMarginalia(!isMarginalia()));
    return button2;
  }
  function placeInHeader() {
    const row = document.querySelector(".vector-sticky-header-icons");
    if (!row || row.querySelector(".wm-marginalia-header-button")) {
      return;
    }
    const button2 = toggleButton();
    const icon = document.createElement("span");
    const watch = row.querySelector('.mw-watchlink, [id^="ca-watch"], [id^="ca-unwatch"]');
    button2.className = "wm-marginalia-switch cdx-button cdx-button--weight-quiet cdx-button--icon-only wm-marginalia-header-button";
    button2.setAttribute("aria-label", "Marginalia");
    icon.className = "wm-marginalia-icon";
    icon.setAttribute("aria-hidden", "true");
    button2.appendChild(icon);
    row.insertBefore(button2, watch ? watch.nextSibling : null);
  }
  function placeInTabs() {
    const watch = document.querySelector("#p-views .mw-watchlink, #ca-watch, #ca-unwatch");
    const list = watch ? watch.parentElement : document.querySelector("#p-views .vector-menu-content-list");
    if (!list || document.querySelector(".wm-marginalia-item")) {
      return;
    }
    const item = document.createElement("li");
    const button2 = toggleButton();
    item.className = "wm-marginalia-item mw-list-item";
    button2.className = "wm-marginalia-switch wm-marginalia-tab-button";
    button2.textContent = "Marginalia";
    item.appendChild(button2);
    list.insertBefore(item, watch ? watch.nextSibling : null);
  }
  function initMarginaliaToggle() {
    setMarginalia(storageGet(STORAGE_MARGINALIA) === "1");
    placeInTabs();
    placeInHeader();
    new MutationObserver(placeInHeader).observe(document.body, { childList: true, subtree: true });
  }

  // src/adapters/outlineDomState.ts
  var dom = { nav: null, handle: null };
  var rootEl = () => document.documentElement;
  var panelEl = () => document.querySelector(".vector-column-start");

  // src/core/tocExpansion.ts
  function openBranches(input) {
    const { branches, fitsAll: fitsAll2, current, manual: manual2 } = input;
    return branches.filter((id) => {
      var _a;
      return (_a = manual2[id]) != null ? _a : fitsAll2 || id === current;
    });
  }

  // src/adapters/outlineTocExpandDom.ts
  var EXPANDED = "vector-toc-list-item-expanded";
  var ITEM = "li.vector-toc-list-item";
  var manual = {};
  var fitsAll = false;
  var getToc = () => document.getElementById("vector-toc");
  var inSidebar = () => document.documentElement.classList.contains("wm-roomy-vector-toc");
  var branchItems = (toc) => Array.from(toc.querySelectorAll(ITEM)).filter((li) => !!li.querySelector(":scope > .vector-toc-toggle"));
  function setOpen(li, open) {
    if (li.classList.contains(EXPANDED) === open) {
      return false;
    }
    li.classList.toggle(EXPANDED, open);
    const toggle = li.querySelector(":scope > .vector-toc-toggle");
    if (toggle) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    }
    return true;
  }
  function activeChain(toc) {
    const active = toc.querySelectorAll(".vector-toc-list-item-active");
    const chain = [];
    let li = active[active.length - 1];
    while (li) {
      chain.push(li);
      li = li.parentElement && li.parentElement.closest(ITEM);
    }
    return chain;
  }
  function measureFits(toc, branches) {
    if (!toc.clientHeight) {
      return;
    }
    const closed = branches.filter((li) => setOpen(li, true));
    fitsAll = toc.scrollHeight <= toc.clientHeight + 1;
    closed.forEach((li) => setOpen(li, false));
  }
  function applyTocExpansion(resized) {
    const toc = getToc();
    if (!toc) {
      return false;
    }
    const chain = activeChain(toc);
    let changed = false;
    if (!inSidebar()) {
      chain.slice(1).forEach((li) => {
        var _a;
        changed = setOpen(li, (_a = manual[li.id]) != null ? _a : true) || changed;
      });
      return changed;
    }
    const branches = branchItems(toc);
    const top = chain[chain.length - 1];
    if (resized) {
      measureFits(toc, branches);
    }
    const open = new Set(openBranches({
      branches: branches.map((li) => li.id),
      fitsAll,
      current: top ? top.id : null,
      manual
    }));
    branches.forEach((li) => {
      changed = setOpen(li, open.has(li.id)) || changed;
    });
    return changed;
  }
  function centerActiveTocItem() {
    const toc = getToc();
    if (!toc) {
      return;
    }
    for (const li of activeChain(toc)) {
      const link = li.querySelector(":scope > .vector-toc-link");
      if (link && link.getClientRects().length && typeof link.scrollIntoView === "function") {
        link.scrollIntoView({ block: "nearest" });
        return;
      }
    }
  }
  function watchTocExpansion(afterWrite, isVisible) {
    const toc = getToc();
    if (!toc) {
      return;
    }
    const update = (resized) => {
      const changed = applyTocExpansion(resized);
      afterWrite();
      if ((resized || changed) && isVisible()) {
        centerActiveTocItem();
      }
    };
    toc.addEventListener("click", (event) => {
      const target = event.target;
      const toggle = target && target.closest && target.closest(".vector-toc-toggle");
      const li = toggle && toggle.parentElement;
      if (li && li.id) {
        manual[li.id] = !li.classList.contains(EXPANDED);
        window.setTimeout(() => {
          applyTocExpansion(false);
          afterWrite();
        }, 0);
      }
    }, true);
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => update(true)).observe(toc);
    }
    if (document.fonts) {
      void document.fonts.ready.then(() => update(true));
    }
    update(true);
  }

  // src/adapters/outlinePanelDom.ts
  var root = rootEl;
  var isOverlay = () => root().classList.contains("wm-toc-overlay");
  function keepTabInPanel(event, panel) {
    const controls = Array.from(panel.querySelectorAll("a[href], button, input, [tabindex]")).filter((el2) => el2.tabIndex >= 0 && !el2.matches(":disabled") && el2.getClientRects().length && getComputedStyle(el2).visibility === "visible");
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (!panel.contains(active) || active === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }
  function setOverlay(on) {
    const panel = panelEl();
    root().classList.toggle("wm-toc-overlay", on);
    if (on && panel) {
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-label", "Contents");
    } else if (panel == null ? void 0 : panel.hasAttribute("aria-modal")) {
      panel.removeAttribute("role");
      panel.removeAttribute("aria-modal");
      panel.removeAttribute("aria-label");
    }
  }
  function createPanelDom() {
    return {
      /* ── panel ────────────────────────────────────────────────────── */
      panelPresent: () => !!panelEl(),
      hasHandle: () => !!dom.handle,
      focusInsideOutline() {
        const panel = panelEl();
        const active = document.activeElement;
        return !!active && (!!panel && panel.contains(active) || !!dom.nav && dom.nav.contains(active));
      },
      blurActive() {
        const active = document.activeElement;
        if (active && active.blur) {
          active.blur();
        }
      },
      focusOutlinePanel() {
        const target = document.querySelector("#vector-toc .vector-toc-list-item-active > .vector-toc-link") || document.querySelector("#vector-toc .vector-toc-link");
        if (target) {
          target.focus({ preventScroll: true });
        }
      },
      centerActiveItem: centerActiveTocItem,
      focusHandle() {
        if (dom.handle) {
          dom.handle.focus();
        }
      },
      setOpenState(open) {
        root().classList.toggle("wm-outline-open", open);
        if (dom.handle) {
          dom.handle.setAttribute("aria-expanded", open ? "true" : "false");
        }
      },
      wireBackdrop(handlers) {
        if (document.getElementById("wm-toc-backdrop")) {
          return;
        }
        const backdrop = document.createElement("div");
        backdrop.id = "wm-toc-backdrop";
        backdrop.setAttribute("aria-hidden", "true");
        backdrop.addEventListener("click", () => handlers.closeBackdrop());
        document.body.appendChild(backdrop);
        document.addEventListener("keydown", (event) => {
          const panel2 = panelEl();
          if (event.key === "Tab" && !event.defaultPrevented && isOverlay() && panel2) {
            keepTabInPanel(event, panel2);
          }
          if (event.key === "Escape" && !event.defaultPrevented && handlers.escape()) {
            event.preventDefault();
          }
        });
        document.addEventListener("pointerdown", (event) => {
          const panel2 = panelEl();
          const target = event.target;
          if (!(panel2 && panel2.contains(target)) && !(dom.nav && dom.nav.contains(target))) {
            handlers.pointerOutside();
          }
        });
        const panel = panelEl();
        if (panel) {
          panel.addEventListener("focusout", () => handlers.panelFocusOut());
          panel.addEventListener("click", (event) => {
            const target = event.target;
            if (target && target.closest && target.closest("a.vector-toc-link") && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
              handlers.panelLinkClick();
            }
          });
        }
      },
      panelRect() {
        const panel = panelEl();
        if (!panel) {
          return null;
        }
        const rect = panel.getBoundingClientRect();
        return { right: rect.right, width: rect.width };
      },
      setPinClasses(pinned, fits) {
        var _a, _b;
        root().classList.toggle("wm-outline-pinned", pinned);
        root().classList.toggle("wm-pin-fits", fits);
        root().classList.toggle("wm-toc-hugging", pinned && ((_b = (_a = panelEl()) == null ? void 0 : _a.getBoundingClientRect().left) != null ? _b : 0) > 1);
      },
      clearPinClasses() {
        setOverlay(false);
        root().classList.remove("wm-outline-pinned", "wm-pin-fits", "wm-toc-hugging");
      },
      setOverlay,
      setResizerValue(px) {
        const resizer = document.getElementById("wm-toc-resizer");
        if (resizer) {
          resizer.setAttribute("aria-valuenow", String(px));
        }
      },
      setResizingClass(on) {
        root().classList.toggle("wm-toc-resizing", on);
      },
      updatePinButton(pinned) {
        const button2 = document.getElementById("wm-toc-pin");
        if (!button2) {
          return;
        }
        button2.setAttribute("aria-pressed", pinned ? "true" : "false");
        button2.textContent = pinned ? "\u2039" : "\u203A";
        button2.title = pinned ? "Unpin the contents (collapse to a button)" : "Pin the contents beside the text";
        button2.setAttribute("aria-label", button2.title);
      }
    };
  }

  // src/adapters/outlineHeadings.ts
  function getHeadingId2(heading) {
    if (heading.id) {
      return heading.id;
    }
    const childWithId = heading.querySelector("[id]");
    return childWithId ? childWithId.id : "";
  }

  // src/adapters/outlineButtonDom.ts
  function createButtonDom() {
    let headings = [];
    let wraps = [];
    const absTop = (el2) => el2.getBoundingClientRect().top + window.scrollY;
    let focusedHeading = null;
    function focusDestination(heading) {
      if (!heading) {
        return;
      }
      if (!heading.hasAttribute("tabindex")) {
        heading.setAttribute("tabindex", "-1");
      }
      heading.focus({ preventScroll: true });
      focusedHeading = heading;
    }
    function restoreDestination(event) {
      var _a, _b;
      const id = (_a = event.state) == null ? void 0 : _a.wmOutlineTarget;
      if (typeof id === "string" || id === null) {
        const target = document.getElementById(id != null ? id : "firstHeading");
        focusDestination((_b = target == null ? void 0 : target.closest("h2, h3")) != null ? _b : target);
      } else if (focusedHeading && document.activeElement === focusedHeading) {
        focusedHeading.blur();
      }
    }
    return {
      alreadyBuilt: () => !!document.getElementById("wm-outline"),
      // Level-2 headings define the sections; section 0 is everything above the first.
      collect(articleRoot) {
        const base = articleRoot;
        const title = document.querySelector("#firstHeading");
        const ids = [""];
        headings = [title || base];
        wraps = [title || base];
        base.querySelectorAll("h2").forEach((heading) => {
          const id = getHeadingId2(heading);
          if (!id) {
            return;
          }
          ids.push(id);
          headings.push(heading);
          wraps.push(heading.closest(".mw-heading") || heading);
        });
        return ids;
      },
      mount(handlers) {
        dom.nav = document.createElement("nav");
        dom.handle = document.createElement("button");
        dom.nav.id = "wm-outline";
        dom.nav.setAttribute("aria-label", "Contents");
        dom.handle.type = "button";
        dom.handle.className = "wm-outline-handle";
        dom.handle.setAttribute("aria-label", "Contents");
        dom.handle.setAttribute("aria-expanded", "false");
        dom.handle.title = true ? "Contents (t)" : "Contents";
        if (document.getElementById("vector-toc")) {
          dom.handle.setAttribute("aria-controls", "vector-toc");
        }
        dom.nav.appendChild(dom.handle);
        document.body.appendChild(dom.nav);
        dom.handle.addEventListener("click", () => handlers.handleClick());
        window.addEventListener("popstate", restoreDestination);
      },
      measureTops: () => wraps.map((el2, i) => i === 0 ? 0 : absTop(el2)),
      viewport: () => ({
        scrollY: window.scrollY,
        height: window.innerHeight,
        scrollHeight: document.documentElement.scrollHeight
      }),
      contentLeft() {
        const content = document.querySelector(".mw-content-container");
        return content ? content.getBoundingClientRect().left : null;
      },
      /* ── navigation ───────────────────────────────────────────────── */
      scrollToY(top) {
        window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      },
      pushSectionHistory(id) {
        const hash = id === null ? "" : "#" + encodeURIComponent(id);
        if (hash === window.location.hash) {
          return;
        }
        try {
          history.pushState({ wmOutlineTarget: id }, "", hash || window.location.pathname + window.location.search);
        } catch (e) {
        }
      },
      focusHeading(section) {
        focusDestination(headings[section]);
      }
    };
  }

  // src/core/tocWidth.ts
  var DEFAULT_TOC_REM = 14;
  var MIN_TOC_REM = 8.75;
  var MAX_TOC_REM = 27.5;
  function validTocWidth(raw, remPx) {
    const fallback = DEFAULT_TOC_REM + "rem";
    const match = raw && /^\s*(\d+(?:\.\d+)?)rem\s*$/.exec(raw);
    if (!match || !match[1]) {
      return fallback;
    }
    const rem = parseFloat(match[1]);
    const px = rem * remPx;
    if (!isFinite(px) || px < MIN_TOC_REM * remPx || px > MAX_TOC_REM * remPx) {
      return fallback;
    }
    return rem + "rem";
  }

  // src/core/outlinePanel.ts
  var ROOMY_TOC_MIN_WIDTH = 53.125;
  var OVERLAY_GAP_REM = 1;
  var MIN_TEXT_COLUMN_REM = 30;
  var shouldUseRoomyToc = (viewportRem) => viewportRem >= ROOMY_TOC_MIN_WIDTH;
  function gutterPx(viewportW, remPx) {
    return viewportW - (MIN_TEXT_COLUMN_REM + 2.5) * remPx;
  }
  function panelWidthPx(remValue, remPx) {
    return (isFinite(remValue) ? remValue : DEFAULT_TOC_REM) * remPx;
  }
  var pinFits = (panelPx, gutter) => panelPx <= gutter;
  function decidePin(input) {
    if (input.resizing && input.wasPinned) {
      return { pinned: true, fits: true };
    }
    return { pinned: input.pref && input.fits, fits: input.fits };
  }
  function clampPanelWidth(px, pinned, gutter, remPx) {
    const least = MIN_TOC_REM * remPx;
    const most = MAX_TOC_REM * remPx;
    const max = pinned ? Math.max(least, Math.min(most, gutter)) : most;
    return Math.max(least, Math.min(max, px));
  }
  var remString = (px, remPx) => (px / remPx).toFixed(2) + "rem";
  function resizeKeyTarget(key, shift, currentPx, remPx) {
    const step = (shift ? 3 : 1) * remPx;
    switch (key) {
      case "ArrowLeft":
        return currentPx - step;
      case "ArrowRight":
        return currentPx + step;
      case "Home":
        return DEFAULT_TOC_REM * remPx;
      case "End":
        return MAX_TOC_REM * remPx;
      default:
        return null;
    }
  }
  function needsOverlay(open, pinned, panelRight, contentLeft, remPx) {
    return open && !pinned && contentLeft !== null && panelRight + OVERLAY_GAP_REM * remPx > contentLeft;
  }
  function fragmentId(href) {
    if (href.charAt(0) !== "#") {
      return "";
    }
    try {
      return decodeURIComponent(href.slice(1));
    } catch (e) {
      return href.slice(1);
    }
  }
  function strictFragmentId(href) {
    if (href.charAt(0) !== "#") {
      return "";
    }
    try {
      return decodeURIComponent(href.slice(1));
    } catch (e) {
      return "";
    }
  }
  function lastReachedId(ids, reached) {
    let id = null;
    ids.forEach((candidate) => {
      if (reached[candidate]) {
        id = candidate;
      }
    });
    return id;
  }

  // src/adapters/outlineResizeDom.ts
  function createResizeDom(updatePinButton) {
    return {
      removeResizer() {
        const stale = document.getElementById("wm-toc-resizer");
        if (stale) {
          stale.remove();
        }
      },
      createResizer(handlers) {
        const panel = panelEl();
        if (!panel || document.getElementById("wm-toc-resizer")) {
          return;
        }
        const grip = document.createElement("div");
        grip.id = "wm-toc-resizer";
        grip.setAttribute("role", "separator");
        grip.setAttribute("aria-orientation", "vertical");
        grip.setAttribute("aria-label", "Resize contents");
        grip.setAttribute("aria-valuemin", String(Math.round(MIN_TOC_REM * getRem())));
        grip.setAttribute("aria-valuemax", String(Math.round(MAX_TOC_REM * getRem())));
        grip.setAttribute("aria-valuenow", String(Math.round(DEFAULT_TOC_REM * getRem())));
        grip.setAttribute("tabindex", "0");
        panel.appendChild(grip);
        const currentPx = () => panel.getBoundingClientRect().width || DEFAULT_TOC_REM * getRem();
        const direction = () => document.documentElement.classList.contains("wm-toc-hugging") ? -1 : 1;
        const mirrored = { ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" };
        grip.addEventListener("keydown", (e) => {
          var _a;
          const key = direction() < 0 ? (_a = mirrored[e.key]) != null ? _a : e.key : e.key;
          const target = resizeKeyTarget(key, e.shiftKey, currentPx(), getRem());
          if (target === null) {
            return;
          }
          handlers.setWidthPx(target, true);
          e.preventDefault();
          e.stopPropagation();
        });
        grip.addEventListener("dblclick", () => {
          handlers.setWidthPx(DEFAULT_TOC_REM * getRem(), true);
        });
        grip.addEventListener("pointerdown", (e) => {
          if (e.button !== 0 || !e.isPrimary) {
            return;
          }
          e.preventDefault();
          const pointerId = e.pointerId;
          const startX = e.clientX;
          const startPx = currentPx();
          const sign = direction();
          try {
            grip.setPointerCapture(pointerId);
          } catch (e2) {
          }
          handlers.dragStart();
          const onMove = (ev) => {
            if (ev.pointerId !== pointerId) {
              return;
            }
            handlers.setWidthPx(startPx + sign * (ev.clientX - startX), false);
          };
          const onEnd = (ev) => {
            if (ev.pointerId !== pointerId) {
              return;
            }
            grip.removeEventListener("pointermove", onMove);
            grip.removeEventListener("pointerup", onEnd);
            grip.removeEventListener("pointercancel", onEnd);
            try {
              grip.releasePointerCapture(pointerId);
            } catch (e2) {
            }
            handlers.dragEnd();
          };
          grip.addEventListener("pointermove", onMove);
          grip.addEventListener("pointerup", onEnd);
          grip.addEventListener("pointercancel", onEnd);
        });
      },
      createPinButton(handlers) {
        const header = document.querySelector("#vector-toc .vector-pinnable-header");
        if (!header || document.getElementById("wm-toc-pin")) {
          return;
        }
        const actions = document.createElement("div");
        const button2 = document.createElement("button");
        actions.className = "wm-toc-actions";
        button2.id = "wm-toc-pin";
        button2.type = "button";
        button2.addEventListener("click", () => handlers.pinClicked());
        actions.appendChild(button2);
        header.appendChild(actions);
        updatePinButton(false);
        const close = document.createElement("button");
        close.type = "button";
        close.id = "wm-toc-close";
        close.textContent = "\xD7";
        close.title = "Close contents";
        close.setAttribute("aria-label", "Close contents");
        close.addEventListener("click", () => handlers.closeBackdrop());
        actions.appendChild(close);
      }
    };
  }

  // src/adapters/outlineToc.ts
  var FALLBACK_WAIT_MS = 700;
  var getToc2 = () => document.getElementById("vector-toc");
  function level1Items(toc) {
    return Array.prototype.slice.call(toc.querySelectorAll("li.vector-toc-level-1"));
  }
  function tocLevel1Ids() {
    const toc = getToc2();
    if (!toc || toc.querySelector(".wm-toc-group")) {
      return [];
    }
    return level1Items(toc).map((li) => {
      const link = li.querySelector("a.vector-toc-link");
      return strictFragmentId(link ? link.getAttribute("href") || "" : "");
    });
  }
  function markTocMeta(from) {
    const toc = getToc2();
    if (!toc || toc.querySelector(".wm-toc-group")) {
      return;
    }
    const items = level1Items(toc);
    const first = items[from];
    if (!first || !first.parentNode) {
      return;
    }
    const group = document.createElement("li");
    group.className = "wm-toc-group";
    group.setAttribute("role", "presentation");
    group.textContent = "References and related material";
    first.parentNode.insertBefore(group, first);
  }
  var wikipediaBackMatterStart = (ids) => backMatterStart(ids, wikipedia.backMatter);
  var tocObserver = null;
  var tocFallbackOn = false;
  var tocForeignChanges = 0;
  var tocActiveId;
  function forgetOwnWrites() {
    if (tocObserver) {
      tocObserver.takeRecords();
    }
  }
  var activeKey = (toc) => Array.from(toc.querySelectorAll(".vector-toc-list-item-active"), (li) => li.id).join(" ");
  var seenActive = "";
  function tocLinkFor(id) {
    const links = document.querySelectorAll("#vector-toc a.vector-toc-link");
    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      if (fragmentId(link.getAttribute("href") || "") === id) {
        return link;
      }
    }
    return null;
  }
  function markTocActive(id, isVisible) {
    const toc = getToc2();
    const link = id ? tocLinkFor(id) : toc && toc.querySelector("a.vector-toc-link");
    if (!toc) {
      return;
    }
    toc.querySelectorAll(".vector-toc-list-item-active, .vector-toc-level-1-active").forEach((li) => {
      li.classList.remove("vector-toc-list-item-active", "vector-toc-level-1-active");
    });
    const item = link && link.closest("li");
    if (item) {
      item.classList.add("vector-toc-list-item-active");
      let top = item;
      while (top.parentElement && top.parentElement.closest("li.vector-toc-list-item")) {
        top = top.parentElement.closest("li.vector-toc-list-item");
      }
      top.classList.add("vector-toc-level-1-active");
    }
    applyTocExpansion(false);
    seenActive = activeKey(toc);
    forgetOwnWrites();
    if (isVisible()) {
      centerActiveTocItem();
    }
  }
  function watchSectionsForToc(isVisible) {
    if (typeof IntersectionObserver === "undefined" || !getToc2()) {
      return;
    }
    const headings = [];
    const reached = {};
    let enableTimer = 0;
    document.querySelectorAll(ARTICLE_SELECTOR + " h2, " + ARTICLE_SELECTOR + " h3, " + ARTICLE_SELECTOR + " h4").forEach((heading) => {
      const id = getHeadingId2(heading);
      if (id && tocLinkFor(id)) {
        headings.push({ id, el: heading });
      }
    });
    if (!headings.length) {
      return;
    }
    const ids = headings.map((h) => h.id);
    function evaluate() {
      const id = lastReachedId(ids, reached);
      if (id === tocActiveId) {
        return;
      }
      tocActiveId = id;
      if (tocFallbackOn) {
        markTocActive(id, isVisible);
        return;
      }
      if (!enableTimer) {
        tocForeignChanges = 0;
        enableTimer = window.setTimeout(() => {
          enableTimer = 0;
          if (!tocForeignChanges) {
            tocFallbackOn = true;
            markTocActive(tocActiveId === void 0 ? null : tocActiveId, isVisible);
          }
        }, FALLBACK_WAIT_MS);
      }
    }
    const byElement = /* @__PURE__ */ new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const bounds = entry.rootBounds;
        const line = bounds ? bounds.bottom : window.innerHeight * 0.3;
        const id = byElement.get(entry.target);
        reached[id] = entry.boundingClientRect.top < line;
      });
      evaluate();
    }, { rootMargin: "1000000px 0px -70% 0px", threshold: [0, 1] });
    headings.forEach((h) => {
      byElement.set(h.el, h.id);
      io.observe(h.el);
    });
  }
  function improveTocTracking(isVisible) {
    const toc = getToc2();
    if (!toc || typeof MutationObserver === "undefined") {
      return;
    }
    let scheduled = false;
    tocObserver = new MutationObserver(() => {
      if (activeKey(toc) !== seenActive) {
        tocForeignChanges++;
        if (tocFallbackOn) {
          tocFallbackOn = false;
        }
      }
      if (scheduled) {
        return;
      }
      scheduled = true;
      window.requestAnimationFrame(() => {
        const moved = activeKey(toc) !== seenActive;
        const changed = applyTocExpansion(false);
        seenActive = activeKey(toc);
        forgetOwnWrites();
        if ((moved || changed) && isVisible()) {
          centerActiveTocItem();
        }
        scheduled = false;
      });
    });
    tocObserver.observe(toc, { attributes: true, attributeFilter: ["class"], subtree: true });
    seenActive = activeKey(toc);
    watchTocExpansion(forgetOwnWrites, isVisible);
    watchSectionsForToc(isVisible);
  }

  // src/adapters/outlineVectorDom.ts
  var root2 = rootEl;
  function createVectorDom() {
    return {
      hasVectorToc: () => !!document.getElementById("vector-toc"),
      placeVectorToc(roomy) {
        const toc = document.getElementById("vector-toc");
        const pinnedContainer = document.getElementById("vector-toc-pinned-container");
        const unpinnedContainer = document.getElementById("vector-page-titlebar-toc-unpinned-container") || document.getElementById("vector-toc-unpinned-container");
        const target = roomy ? pinnedContainer : unpinnedContainer;
        root2().classList.toggle("wm-roomy-vector-toc", roomy);
        if (toc && target && !target.contains(toc)) {
          target.appendChild(toc);
        }
      },
      hasTocWidth: () => !!root2().style.getPropertyValue("--wm-toc-width"),
      tocWidthVar: () => root2().style.getPropertyValue("--wm-toc-width").trim(),
      applyTocWidth: (rem) => root2().style.setProperty("--wm-toc-width", rem),
      tocLevel1Ids,
      backMatterStart: wikipediaBackMatterStart,
      markTocMeta,
      watchToc: improveTocTracking,
      onViewportResize(callback, visual) {
        window.addEventListener("resize", callback);
        if (visual && window.visualViewport) {
          window.visualViewport.addEventListener("resize", callback);
        }
      },
      /* ── environment ──────────────────────────────────────────────── */
      viewportWidth: getViewportWidth,
      viewportRem: getViewportRem,
      rem: getRem,
      storageGet,
      storageSet,
      after: (ms, callback) => window.setTimeout(callback, ms)
    };
  }

  // src/adapters/outlineDom.ts
  function createOutlinePort() {
    const panel = createPanelDom();
    return __spreadValues(__spreadValues(__spreadValues(__spreadValues({}, createButtonDom()), panel), createResizeDom(panel.updatePinButton)), createVectorDom());
  }

  // src/core/readingTime.ts
  function readingMinutes(text) {
    const unspaced = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u30fc]/gu;
    const characters = (text.match(unspaced) || []).length;
    const spaced = text.replace(unspaced, " ").match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'\u2019-]*/gu);
    const words = (spaced ? spaced.length : 0) + Math.round(characters / 2.2);
    return words < 250 ? 0 : Math.max(1, Math.round(words / 230));
  }

  // src/adapters/readingTime.ts
  var EXCLUDED_TEXT_SELECTOR = [
    "table",
    "figure",
    ".infobox",
    ".navbox",
    ".vertical-navbox",
    ".metadata",
    ".noprint",
    ".reflist",
    ".references",
    ".reference",
    ".mw-editsection",
    ".catlinks"
  ].join(",");
  function getArticleText(root3) {
    return Array.from(root3.querySelectorAll("p, li")).filter((node) => !node.closest(EXCLUDED_TEXT_SELECTOR)).map((node) => node.textContent || "").join(" ");
  }
  function initReadingTime(root3) {
    const minutes = readingMinutes(getArticleText(root3));
    if (!minutes || document.getElementById("wm-reading-time")) {
      return;
    }
    const byline = document.querySelector("#siteSub");
    const readingTime = document.createElement("span");
    readingTime.id = "wm-reading-time";
    readingTime.textContent = minutes + " min read";
    if (byline) {
      byline.appendChild(document.createTextNode(" \xB7 "));
      byline.appendChild(readingTime);
      return;
    }
    const heading = document.querySelector("#firstHeading");
    if (heading) {
      readingTime.style.display = "block";
      heading.insertAdjacentElement("afterend", readingTime);
    }
  }

  // src/adapters/vectorSideMenus.ts
  var WIDE_LAYOUT = "(min-width: 1280px)";
  var MENUS = [
    { name: "appearance", pinnedClass: "vector-feature-appearance-pinned-clientpref-1" },
    { name: "page-tools", pinnedClass: "vector-feature-page-tools-pinned-enabled" }
  ];
  function initVectorSideMenus() {
    const root3 = document.documentElement;
    const viewport = window.matchMedia(WIDE_LAYOUT);
    const placements = [];
    MENUS.forEach(({ name, pinnedClass }) => {
      const panel = document.getElementById("vector-" + name);
      const pinned = document.getElementById("vector-" + name + "-pinned-container");
      const menu = document.getElementById("vector-" + name + "-unpinned-container");
      const dropdown = document.getElementById("vector-" + name + "-dropdown-checkbox");
      if (!panel || !pinned || !menu || !dropdown) {
        return;
      }
      placements.push(() => {
        const prefersPinned = root3.classList.contains(pinnedClass);
        const moveToMenu = viewport.matches && prefersPinned;
        const target = moveToMenu || !prefersPinned ? menu : pinned;
        const focused = panel.parentElement !== target && panel.contains(document.activeElement) ? document.activeElement : null;
        if (panel.parentElement !== target) {
          target.appendChild(panel);
        }
        root3.classList.toggle("wm-" + name + "-in-menu", moveToMenu);
        if (focused) {
          (moveToMenu ? dropdown : focused).focus();
        }
      });
    });
    const placeControls = () => placements.forEach((place) => place());
    viewport.addEventListener("change", placeControls);
    new MutationObserver(placeControls).observe(root3, { attributes: true, attributeFilter: ["class"] });
    placeControls();
  }

  // src/core/references.ts
  function parseCoins(raw) {
    const data = {};
    raw.split("&").forEach((pair) => {
      const i = pair.indexOf("=");
      if (i < 1) {
        return;
      }
      let key;
      let value;
      try {
        key = decodeURIComponent(pair.slice(0, i).replace(/\+/g, " "));
        value = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " ")).trim();
      } catch (e) {
        return;
      }
      if (value) {
        (data[key] = data[key] || []).push(value);
      }
    });
    return data;
  }
  function coinsFirst(data, keys) {
    var _a;
    for (const key of keys) {
      const values = data[key];
      if (values) {
        return (_a = values[0]) != null ? _a : "";
      }
    }
    return "";
  }
  function joinAuthors(names) {
    if (names.length > 3) {
      return names[0] + " et al.";
    }
    if (names.length > 1) {
      return names.slice(0, -1).join(", ") + " & " + names[names.length - 1];
    }
    return names[0] || "";
  }
  function refAuthors(data) {
    let names = (data["rft.aulast"] || []).slice(0, 1).concat((data["rft.au"] || []).map((name) => {
      var _a;
      return ((_a = name.split(",")[0]) != null ? _a : "").trim();
    })).filter((name, i, all) => name && all.indexOf(name) === i);
    if (!names.length) {
      names = (data["rft.inst"] || []).slice(0, 1);
    }
    return joinAuthors(names);
  }
  function refUrl(data, firstExternalHref) {
    var _a;
    const ids = data["rft_id"] || [];
    const urls = ids.filter((id) => /^https?:\/\//i.test(id));
    const doi = ids.filter((id) => /^info:doi\//i.test(id))[0];
    if (urls.length) {
      return (_a = urls[0]) != null ? _a : "";
    }
    if (doi) {
      return "https://doi.org/" + doi.slice(9);
    }
    return firstExternalHref;
  }
  function refHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (e) {
      return "";
    }
  }
  function refIdLabel(href, rules) {
    const host = refHost(href);
    for (const [re, label] of rules) {
      if (re.test(host)) {
        return label;
      }
    }
    return "";
  }
  function refChips(hrefs, titleUrl, rules) {
    const seen = {};
    const chips = [];
    hrefs.forEach((href) => {
      if (href === titleUrl) {
        return;
      }
      const label = refIdLabel(href, rules);
      if (!label || seen[label]) {
        return;
      }
      seen[label] = true;
      chips.push({ href, label });
    });
    return chips;
  }
  function refTranslation(foreign, textContent, title) {
    const full = textContent.replace(/\s+/g, " ");
    const at = full.indexOf(title);
    const rest = at < 0 ? full : full.slice(at + title.length);
    const trans = foreign ? (/^[\s"”’']*\[([^\]]{3,})\]/.exec(rest) || [])[1] : "";
    const lang = foreign ? (/\(in ([A-Z][^()]{1,60})\)/.exec(rest) || [])[1] : "";
    const parts = [];
    if (trans) {
      parts.push(trans.trim());
    }
    if (lang) {
      parts.push(lang);
    }
    if (!parts.length) {
      return null;
    }
    return {
      text: parts.join(" \xB7 "),
      tooltip: trans ? "Translated title" + (lang ? ", language: " + lang : "") : "Language: " + lang
    };
  }
  function refCardModel(data, url) {
    var _a;
    let title = coinsFirst(data, ["rft.atitle", "rft.btitle", "rft.title"]);
    if (!title) {
      return null;
    }
    if (/\)$/.test(title) && title.indexOf("(") < 0) {
      title = title.replace(/\s*\)+$/, "");
    }
    let container = data["rft.atitle"] ? coinsFirst(data, ["rft.jtitle", "rft.btitle"]) : coinsFirst(data, ["rft.jtitle", "rft.pub"]);
    if (container === title) {
      container = "";
    }
    if (container && /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(container) && container.replace(/^www\./i, "").toLowerCase() === refHost(url).toLowerCase()) {
      container = "";
    }
    const volume = data["rft.volume"];
    const issue = data["rft.issue"];
    if (container && data["rft.atitle"] && volume) {
      container += " " + volume[0] + (issue ? "(" + issue[0] + ")" : "");
    }
    const year = (coinsFirst(data, ["rft.date"]).match(/\d{4}/) || [""])[0];
    const spage = data["rft.spage"];
    const epage = data["rft.epage"];
    const pagesField = data["rft.pages"];
    const pages = pagesField ? (_a = pagesField[0]) != null ? _a : "" : spage ? spage[0] + (epage ? "\u2013" + epage[0] : "") : "";
    const authors = refAuthors(data);
    const all = [
      { name: "au", text: authors },
      { name: "pub", text: container },
      { name: "yr", text: year },
      { name: "pp", text: pages ? (/[–-]/.test(pages) ? "pp.\xA0" : "p.\xA0") + pages : "" }
    ];
    return { title, url, host: refHost(url), cells: all.filter((c) => c.text), noAuthor: !authors };
  }

  // src/adapters/shortCites.ts
  function shortCite(li) {
    const text = li.querySelector(":scope > .reference-text");
    if (!text || li.classList.contains("wm-ref-enhanced") || li.classList.contains("wm-ref-merged")) {
      return null;
    }
    const link = text.firstElementChild;
    const back = li.querySelector(":scope > .mw-cite-backlink");
    if (!link || link.tagName !== "A" || !/^#CITEREF/.test(link.getAttribute("href") || "") || !back || text.querySelector(':scope > :not(a:first-child):not([typeof~="mw:Entity"])')) {
      return null;
    }
    const parsed = shortCiteLabel((text.textContent || "").replace(link.textContent || "", ""));
    return parsed ? { li, href: link.getAttribute("href") || "", link, label: parsed.label, back, pageless: parsed.pageless } : null;
  }
  function groupShortCites(ol) {
    const items = Array.from(ol.children).filter((e) => e.tagName === "LI");
    const cites = items.map(shortCite);
    const runs = shortCiteRuns(cites.map((c) => c ? c.href : null));
    runs.forEach((r) => buildShortCiteGroup(ol, cites.slice(r.start, r.start + r.length)));
  }
  function buildShortCiteGroup(ol, run) {
    const first = run[0];
    const li = first.li;
    const card = el("span", "wm-ref-card wm-ref-group");
    const source = el("a", "wm-ref-title", first.link.textContent || "");
    const pages = el("span", "wm-ref-pages");
    const firstNo = Number(li.getAttribute("data-mw-footnote-number")) || Array.prototype.indexOf.call(ol.children, li) + (ol.start || 1);
    source.href = first.href;
    card.appendChild(source);
    card.appendChild(pages);
    run.forEach((item, k) => {
      const chip = el("span", "wm-ref-pg" + (item.pageless ? " wm-ref-nopage" : ""));
      const label = el("a", "wm-ref-pgl", item.label);
      const back = item.back.querySelector("a");
      chip.setAttribute("data-wm-note", item.li.id);
      label.href = back ? back.getAttribute("href") || "" : "#";
      label.title = "Back to where this is cited in the text";
      chip.appendChild(label);
      item.back.classList.add("wm-ref-pgback");
      chip.appendChild(item.back);
      pages.appendChild(chip);
      if (k) {
        item.li.classList.add("wm-ref-merged");
        item.li.setAttribute("aria-hidden", "true");
      }
    });
    li.classList.add("wm-ref-enhanced", "wm-ref-grouped");
    li.setAttribute("data-wm-range", shortCiteRange(firstNo, run.length));
    li.appendChild(card);
  }

  // src/adapters/references.ts
  function buildRefCard(li, text) {
    const cites = text.querySelectorAll("cite.citation");
    const cite = cites.length === 1 ? cites[0] : void 0;
    const coins = text.querySelectorAll("span.Z3988");
    if (!cite || coins.length !== 1) {
      return null;
    }
    const data = parseCoins(coins[0].getAttribute("title") || "");
    const source = cite;
    const externals = Array.from(source.querySelectorAll("a.external"));
    const url = refUrl(data, externals[0] ? externals[0].href : "");
    const model = refCardModel(data, url);
    if (!model) {
      return null;
    }
    const card = el("span", "wm-ref-card");
    const head = el(url ? "a" : "span", "wm-ref-title", model.title);
    if (model.title.length > 80) {
      head.title = model.title;
    }
    if (url) {
      head.href = url;
      head.rel = "nofollow";
    }
    card.appendChild(head);
    const second = refTranslation(/cs1-prop-foreign-lang-source/.test(source.className), source.textContent || "", model.title);
    if (second) {
      const line = el("span", "wm-ref-trans", second.text);
      line.title = second.tooltip;
      card.appendChild(line);
    }
    if (source.querySelector(".id-lock-subscription, .id-lock-registration")) {
      card.appendChild(el("span", "wm-ref-flag", source.querySelector(".id-lock-subscription") ? "paid" : "login"));
    }
    const detail = el("span", "wm-ref-meta");
    model.cells.forEach((cell) => {
      const item = el("span", "wm-ref-" + cell.name, cell.text);
      item.title = cell.text;
      detail.appendChild(item);
    });
    if (model.noAuthor) {
      detail.classList.add("wm-no-au");
    }
    if (detail.children.length) {
      card.appendChild(detail);
    }
    const foot = el("span", "wm-ref-foot");
    if (model.host) {
      foot.appendChild(el("span", "wm-ref-domain", model.host));
    }
    refChips(externals.map((a) => a.href), url, wikipedia.identifierLinks).forEach((chip) => {
      const link = el("a", "wm-ref-chip", chip.label);
      link.href = chip.href;
      link.rel = "nofollow";
      foot.appendChild(link);
    });
    const isbn = source.querySelector('a[href*="Special:BookSources"]');
    if (isbn) {
      const chip = el("a", "wm-ref-chip", "ISBN");
      chip.href = isbn.href;
      chip.title = "ISBN " + (isbn.textContent || "").trim();
      foot.appendChild(chip);
    }
    const toggle = el("button", "wm-ref-more", "Full citation");
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");
    toggle.addEventListener("click", () => {
      const open = li.classList.toggle("wm-ref-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    foot.appendChild(toggle);
    card.appendChild(foot);
    return card;
  }
  function enhanceReferences(root3) {
    root3.querySelectorAll("ol.references > li").forEach((li) => {
      const text = li.querySelector(".reference-text");
      if (!text || li.classList.contains("wm-ref-enhanced")) {
        return;
      }
      let card;
      try {
        card = buildRefCard(li, text);
      } catch (e) {
        card = null;
      }
      if (!card) {
        return;
      }
      li.classList.add("wm-ref-enhanced");
      li.appendChild(card);
    });
    root3.querySelectorAll("ol.references").forEach(groupShortCites);
  }
  function markTargetedPage() {
    const id = targetNoteId(location.hash);
    document.querySelectorAll(".wm-ref-pg.wm-ref-hit").forEach((e) => e.classList.remove("wm-ref-hit"));
    if (!id) {
      return;
    }
    const chip = Array.from(document.querySelectorAll(".wm-ref-pg[data-wm-note]")).find((e) => e.getAttribute("data-wm-note") === id);
    if (chip) {
      chip.classList.add("wm-ref-hit");
      chip.scrollIntoView({ block: "center" });
    }
  }
  function initReferences(root3) {
    enhanceReferences(root3);
    window.addEventListener("hashchange", markTargetedPage);
    markTargetedPage();
  }
  function initQuietCitations(root3) {
    root3.querySelectorAll("sup.reference > a").forEach((a) => {
      const stripped = unbracketCitation(a.textContent || "");
      if (stripped !== null && !a.children.length) {
        a.textContent = stripped;
      }
    });
  }

  // src/core/outline.ts
  var SCROLL_OFFSET_PX = 72;
  function stepTarget(y0s, scrollY, direction) {
    if (!y0s.length) {
      return -1;
    }
    const probe = scrollY + SCROLL_OFFSET_PX + 4;
    let target;
    if (direction > 0) {
      for (target = 0; target < y0s.length && y0s[target] <= probe; target++) {
      }
    } else {
      for (target = y0s.length - 1; target > 0 && y0s[target] >= probe - 8; target--) {
      }
    }
    return target >= 0 && target < y0s.length ? target : -1;
  }
  function stepOnward(y0s, view, direction, last) {
    const target = stepTarget(y0s, view.scrollY, direction);
    const atEnd = view.scrollY + view.height >= view.scrollHeight - 2;
    if (direction !== 1 || !atEnd || last === null || target > last) {
      return target;
    }
    return last + 1 < y0s.length ? last + 1 : -1;
  }
  function scrollTop(y0, isTop) {
    return isTop ? 0 : Math.max(0, y0 - SCROLL_OFFSET_PX);
  }

  // src/app/outlineModel.ts
  var STORAGE_TOC_W = "wm-toc-w";
  var STORAGE_TOC_PIN = "wm-toc-pin";
  var OutlineModel = class {
    constructor(port) {
      this.port = port;
      /** Section ids in page order; the first ('') is everything above the first heading. */
      this.sections = [];
      this.open = false;
      this.pinned = false;
      this.resizing = false;
      this.roomy = false;
      /** The section the last [ or ] went to. */
      this.stepped = null;
      this.listenersAdded = false;
      this.pinPref = port.storageGet(STORAGE_TOC_PIN) !== "0";
    }
    handleClick() {
      this.setOutlineOpen(!this.open, { focus: true });
    }
    build(root3) {
      if (this.port.alreadyBuilt()) {
        return;
      }
      const ids = this.port.collect(root3);
      if (ids.length < 2) {
        this.sections = [];
        return;
      }
      this.sections = ids;
      this.port.mount(this.handlers);
    }
    // Measured when asked for: nothing on screen has to follow the headings around
    tops() {
      return this.port.measureTops().map((top, i) => i === 0 ? 0 : Math.max(0, top));
    }
    goToSection(index, options) {
      const id = this.sections[index];
      if (id === void 0) {
        return;
      }
      this.port.pushSectionHistory(index === 0 ? null : id);
      this.port.scrollToY(scrollTop(this.tops()[index], index === 0));
      if (options && options.focus) {
        this.port.focusHeading(index);
      }
    }
    stepSection(direction) {
      if (!this.sections.length) {
        return;
      }
      const target = stepOnward(this.tops(), this.port.viewport(), direction, this.stepped);
      if (target >= 0) {
        this.stepped = target;
        this.goToSection(target, { focus: true });
      }
    }
  };

  // src/app/outlineOpen.ts
  var PanelOpen = class extends OutlineModel {
    /* ── the titled panel ──────────────────────────────────────────────── */
    setOutlineOpen(open, options) {
      if (open && (!this.roomy || !this.port.panelPresent() || !this.port.hasHandle())) {
        return;
      }
      if (open === this.open) {
        if (open && options && options.focus) {
          this.port.focusOutlinePanel();
        }
        return;
      }
      this.open = open;
      this.port.setOpenState(open);
      this.positionTocElements();
      if (open) {
        this.port.centerActiveItem();
        if (options && options.focus) {
          this.port.focusOutlinePanel();
        }
      } else if (this.port.focusInsideOutline() || options && options.restoreFocus) {
        this.port.focusHandle();
      }
    }
    closeOutline() {
      if (!this.open) {
        return false;
      }
      this.setOutlineOpen(false, { restoreFocus: this.port.focusInsideOutline() });
      return true;
    }
    toggleByKey() {
      if (!this.roomy || !this.port.hasHandle()) {
        return false;
      }
      if (this.pinned) {
        if (this.port.focusInsideOutline()) {
          this.port.blurActive();
        } else {
          this.port.focusOutlinePanel();
        }
      } else if (this.open) {
        this.closeOutline();
      } else {
        this.setOutlineOpen(true, { focus: true });
      }
      return true;
    }
    // PanelHandlers
    closeBackdrop() {
      this.closeOutline();
    }
    escape() {
      return this.closeOutline();
    }
    pointerOutside() {
      if (this.open) {
        this.closeOutline();
      }
    }
    panelFocusOut() {
      this.port.after(0, () => {
        if (this.open && !this.port.focusInsideOutline() && !this.resizing) {
          this.setOutlineOpen(false);
        }
      });
    }
    // Jumping to a section from the panel puts it away
    panelLinkClick() {
      this.port.after(0, () => this.setOutlineOpen(false));
    }
    pinClicked() {
      this.setPinned(!this.pinned);
    }
  };

  // src/app/outlinePin.ts
  var pinListeners = [];
  var PinResize = class extends PanelOpen {
    /* ── pinning, width, placement ─────────────────────────────────────── */
    panelWidthPx() {
      return panelWidthPx(parseFloat(this.port.tocWidthVar()), this.port.rem());
    }
    gutterPx() {
      return gutterPx(this.port.viewportWidth(), this.port.rem());
    }
    pinFits() {
      return pinFits(this.panelWidthPx(), this.gutterPx());
    }
    outlineVisible() {
      return this.open || this.pinned;
    }
    updatePinButton() {
      this.port.updatePinButton(this.pinned);
    }
    setPinned(pin) {
      this.pinPref = pin;
      this.port.storageSet(STORAGE_TOC_PIN, pin ? "1" : "0");
      this.positionTocElements();
      pinListeners.forEach((listener) => listener());
      if (!pin && this.port.hasHandle()) {
        this.port.focusHandle();
      }
    }
    // ResizerHandlers
    setWidthPx(px, persist) {
      const clamped = clampPanelWidth(px, this.pinned, this.gutterPx(), this.port.rem());
      this.port.applyTocWidth(remString(clamped, this.port.rem()));
      this.positionTocElements();
      pinListeners.forEach((listener) => listener());
      if (persist) {
        this.port.storageSet(STORAGE_TOC_W, this.port.tocWidthVar());
      }
    }
    dragStart() {
      this.resizing = true;
      this.port.setResizingClass(true);
    }
    dragEnd() {
      this.resizing = false;
      this.port.setResizingClass(false);
      pinListeners.forEach((listener) => listener());
      const val = this.port.tocWidthVar();
      if (val) {
        this.port.storageSet(STORAGE_TOC_W, val);
      }
    }
    // The text column is centered and never moves; if the open panel would reach
    // it, the panel floats above the text on a backdrop instead.
    positionTocElements() {
      if (!this.port.panelPresent() || !this.roomy) {
        this.port.clearPinClasses();
        this.pinned = false;
        return;
      }
      const decision = decidePin({ pref: this.pinPref, fits: this.pinFits(), resizing: this.resizing, wasPinned: this.pinned });
      if (decision.pinned !== this.pinned) {
        this.pinned = decision.pinned;
        this.port.setPinClasses(decision.pinned, decision.fits);
        if (decision.pinned && this.open) {
          this.setOutlineOpen(false);
        }
        if (decision.pinned) {
          this.port.centerActiveItem();
        }
      }
      this.port.setPinClasses(this.pinned, decision.fits);
      this.updatePinButton();
      const rect = this.port.panelRect();
      this.port.setOverlay(!!rect && needsOverlay(this.open, this.pinned, rect.right, this.port.contentLeft(), this.port.rem()));
      if (rect) {
        this.port.setResizerValue(Math.round(rect.width));
      }
    }
  };

  // src/app/outlineController.ts
  var Controller = class extends PinResize {
    constructor() {
      super(...arguments);
      this.handlers = this;
    }
    /* ── Vector TOC placement ──────────────────────────────────────────── */
    placeVectorToc() {
      const roomy = shouldUseRoomyToc(this.port.viewportRem());
      this.roomy = roomy;
      this.port.placeVectorToc(roomy);
      if (roomy && this.port.hasVectorToc()) {
        this.initTocEnhancements();
      } else {
        if (this.open) {
          this.setOutlineOpen(false);
        }
        this.port.removeResizer();
        this.port.setOverlay(false);
        this.positionTocElements();
      }
    }
    keepVectorTocRoomy() {
      if (!this.port.hasVectorToc()) {
        return;
      }
      this.placeVectorToc();
      this.port.onViewportResize(() => this.placeVectorToc(), true);
    }
    initTocEnhancements() {
      if (!this.port.hasTocWidth()) {
        this.port.applyTocWidth(validTocWidth(this.port.storageGet(STORAGE_TOC_W), this.port.rem()));
      }
      this.port.createResizer(this);
      this.port.wireBackdrop(this);
      this.port.createPinButton(this);
      this.positionTocElements();
      if (!this.listenersAdded) {
        this.listenersAdded = true;
        this.port.onViewportResize(() => this.positionTocElements(), false);
      }
    }
    // Split Vector's own list: from the first back-matter entry on, mark the entries
    // and put a heading ahead of them. Safe to run again.
    markTocBackMatter() {
      const from = this.port.backMatterStart(this.port.tocLevel1Ids());
      if (from > 0) {
        this.port.markTocMeta(from);
      }
    }
    improveTocTracking() {
      this.port.watchToc(() => this.outlineVisible());
    }
  };

  // src/app/outline.ts
  var controller = null;
  var outlineApi = {
    hasSections: () => !!controller && controller.sections.length > 0,
    toggle: () => controller ? controller.toggleByKey() : false,
    step: (d) => {
      if (controller) {
        controller.stepSection(d);
      }
    },
    goTo: (i, o) => {
      if (controller) {
        controller.goToSection(i, o);
      }
    },
    isPinned: () => !!controller && controller.pinned,
    isOpen: () => !!controller && controller.open,
    close: () => controller ? controller.closeOutline() : false,
    onPinChange: (listener) => {
      pinListeners.push(listener);
    }
  };
  function initOutline(root3, port) {
    if (!controller || !port.alreadyBuilt()) {
      controller = new Controller(port);
    }
    controller.build(root3);
  }
  function initVectorToc() {
    if (!controller) {
      return;
    }
    controller.keepVectorTocRoomy();
    controller.markTocBackMatter();
    controller.improveTocTracking();
  }

  // src/main.ts
  var ROOT_FLAG = "wikipediaModernJs";
  var outline = {
    toggle: () => outlineApi.toggle(),
    step: (direction) => {
      if (!outlineApi.hasSections()) {
        return false;
      }
      outlineApi.step(direction);
      return true;
    },
    goHome: () => {
      if (!outlineApi.hasSections()) {
        return false;
      }
      outlineApi.goTo(0, { focus: false });
      return true;
    }
  };
  function decorate(root3) {
    initHeadingCopyLinks(root3);
    if (true) {
      initReferences(root3);
      initBibliographies(root3, (li) => buildRefCard(li, li));
    }
    initQuietCitations(root3);
    initMajorFigures(root3);
    initFitWide(root3);
  }
  function init() {
    const root3 = getArticleRoot();
    if (!root3 || document.documentElement.dataset[ROOT_FLAG]) {
      return;
    }
    document.documentElement.dataset[ROOT_FLAG] = "true";
    initReadingTime(root3);
    initVectorSideMenus();
    initMarginaliaToggle();
    decorate(root3);
    initMarginHoverCards(root3);
    initMarginFigures();
    const placeSidenotes = initSidenotes(root3);
    outlineApi.onPinChange(() => {
      fitMarginFigures();
      placeSidenotes();
    });
    initInlineTags(root3);
    initOutline(root3, createOutlinePort());
    if (true) {
      initKeyboardShortcuts(outline);
    }
    initVectorToc();
    onContentReplaced(root3, (next) => {
      decorate(next);
      initInlineTags(next);
    });
  }
  onReady(init);
})();
