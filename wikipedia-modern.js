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

  // src/adapters/articleEnd.ts
  var MAX_RELATED = 6;
  function initArticleEnd(root4, minutes, outline2) {
    const content = document.getElementById("mw-content-text");
    if (!content || document.getElementById("wm-article-end") || !outline2.hasSections()) {
      return;
    }
    const block = document.createElement("aside");
    const line = document.createElement("p");
    const related = [];
    block.id = "wm-article-end";
    block.setAttribute("aria-label", "End of article");
    line.className = "wm-end-line";
    line.textContent = minutes ? "Read in about " + minutes + " min." : "End of article.";
    block.appendChild(line);
    const seeAlso = root4.querySelector('[id="See_also"]');
    const seeAlsoHeading = seeAlso ? seeAlso.closest(".mw-heading") || seeAlso.closest("h2") || seeAlso : null;
    let node = seeAlsoHeading ? seeAlsoHeading.nextElementSibling : null;
    while (node && !/^H[1-6]$/.test(node.tagName) && !(node.classList && node.classList.contains("mw-heading"))) {
      node.querySelectorAll("li > a[href]").forEach((a) => {
        if (related.length < MAX_RELATED && !a.classList.contains("new") && (a.textContent || "").trim()) {
          related.push(a);
        }
      });
      node = node.nextElementSibling;
    }
    if (related.length) {
      const label = document.createElement("p");
      const list2 = document.createElement("ul");
      label.className = "wm-end-label";
      label.textContent = "See also";
      related.forEach((a) => {
        const li = document.createElement("li");
        const copy = document.createElement("a");
        copy.href = a.getAttribute("href") || "";
        copy.textContent = a.textContent;
        li.appendChild(copy);
        list2.appendChild(li);
      });
      block.appendChild(label);
      block.appendChild(list2);
    }
    const top = document.createElement("button");
    const topWrap = document.createElement("p");
    top.type = "button";
    top.className = "wm-end-top";
    top.textContent = "Back to top";
    top.addEventListener("click", () => {
      outline2.goHome();
    });
    topWrap.className = "wm-end-line";
    topWrap.style.marginTop = "0.9rem";
    topWrap.appendChild(top);
    block.appendChild(topWrap);
    content.insertAdjacentElement("afterend", block);
  }

  // src/core/banner.ts
  var BANNER_TEXT_RE = /donate now|maybe later|already donated|give \$[\d.,]+|contribute now/i;
  var BANNER_ORG_RE = /wikimedia foundation|donate\.wikimedia\.org|\bwikipedia\b.*\b(donat|reader|attempts to reach)/i;
  var BANNER_ROOT_STOP = /^(html|body|main|header|footer)$/i;
  var BANNER_MAX_TEXT = 4e3;
  function bannerTextMatches(text, hasDonateLink) {
    if (text.length > BANNER_MAX_TEXT) {
      return false;
    }
    if (!BANNER_TEXT_RE.test(text)) {
      return false;
    }
    return BANNER_ORG_RE.test(text) || hasDonateLink;
  }
  function isDonateControl(text, href) {
    return /^\s*donate now\b/i.test(text) || href.includes("donate.wikimedia.org");
  }
  function isRootStopTag(tagName) {
    return BANNER_ROOT_STOP.test(tagName);
  }

  // src/adapters/banner.ts
  var DONATE_LINK = 'a[href*="donate.wikimedia.org"]';
  function inArticleBody(el2) {
    return !!(el2.closest && el2.closest(".mw-parser-output, #mw-panel, .vector-header-container, .vector-page-toolbar"));
  }
  function looksLikeBanner(el2) {
    return bannerTextMatches(el2.textContent || "", !!el2.querySelector(DONATE_LINK));
  }
  function holdsPageContent(el2) {
    return el2.matches("#content, #bodyContent, #mw-content-text, .mw-body, .mw-body-content, .mw-page-container, .mw-page-container-inner, #mw-page-base, .vector-column-start, .vector-column-end") || !!el2.querySelector("#firstHeading, .mw-parser-output, #mw-content-text, h1");
  }
  function climb(from) {
    let top = from;
    while (top.parentElement && !isRootStopTag(top.parentElement.tagName) && !holdsPageContent(top.parentElement) && looksLikeBanner(top.parentElement)) {
      top = top.parentElement;
    }
    return top;
  }
  function killBanner(el2) {
    if (el2.nodeType !== 1) {
      return;
    }
    const start = el2;
    if (start.hasAttribute("data-wm-banner")) {
      return;
    }
    if (start.closest && start.closest("[data-wm-banner]")) {
      return;
    }
    const targets = [];
    if (!inArticleBody(start) && looksLikeBanner(start)) {
      targets.push(start);
    } else if (!start.closest || !start.closest(".mw-parser-output")) {
      const anchors = start.querySelectorAll ? start.querySelectorAll(DONATE_LINK + ", button, a") : [];
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        if (!isDonateControl(a.textContent || "", a.href || "")) {
          continue;
        }
        if (inArticleBody(a)) {
          continue;
        }
        targets.push(a);
        break;
      }
    }
    targets.forEach((t) => {
      let top = climb(t);
      if (top === t && !looksLikeBanner(t) && t.parentElement) {
        let p = t.parentElement;
        while (p && !isRootStopTag(p.tagName) && !holdsPageContent(p) && !looksLikeBanner(p)) {
          p = p.parentElement;
        }
        if (!p || isRootStopTag(p.tagName) || holdsPageContent(p)) {
          return;
        }
        top = climb(p);
      }
      if (holdsPageContent(top) || isRootStopTag(top.tagName)) {
        return;
      }
      top.setAttribute("data-wm-banner", "");
      top.hidden = true;
    });
  }
  function sweepTop() {
    Array.from(document.body.children).forEach(killBanner);
    const inner = document.querySelector(".mw-page-container-inner, #content, .mw-body");
    if (inner) {
      Array.from(inner.children).forEach((c) => {
        if (!c.matches(".mw-body-content, #bodyContent")) {
          killBanner(c);
        }
      });
    }
  }
  var watching = false;
  function initBannerKiller() {
    if (watching) {
      return;
    }
    watching = true;
    let pending = false;
    const queue = [];
    function flush() {
      pending = false;
      queue.splice(0).forEach((n) => {
        if (n.isConnected) {
          killBanner(n);
        }
      });
    }
    new MutationObserver((muts) => {
      muts.forEach((m) => {
        m.addedNodes.forEach((n) => {
          if (n.nodeType === 1) {
            queue.push(n);
          }
        });
        if (m.type === "characterData" && m.target.parentElement) {
          queue.push(m.target.parentElement);
        }
      });
      if (queue.length && !pending) {
        pending = true;
        (window.requestAnimationFrame || setTimeout)(flush);
      }
    }).observe(document, { childList: true, subtree: true });
    if (document.body) {
      killBanner(document.body);
      sweepTop();
    }
  }
  function sweepBannerTop() {
    if (document.body) {
      sweepTop();
    }
  }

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

  // src/core/backMatter.ts
  var STRONG = /^(see_also|notes?|footnotes?|references?|citations?|bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|external_links|external_resources|external_sources|web_links|weblinks|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|explanatory_notes|general_references|reference_list|endnotes|notes_and_references|references_and_notes|footnotes_and_references|notes_and_sources|sources_and_notes|bibliography_and_sources|related_(articles|pages))$/i;
  var WEAK = /^(works|publications|discography|filmography|further_information|links|resources)$/i;
  function normalizeSectionId(id) {
    return String(id || "").replace(/[\s-]+/g, "_");
  }
  function isStrongBackMatterId(id) {
    return STRONG.test(normalizeSectionId(id));
  }
  function isBackMatterId(id) {
    return isStrongBackMatterId(id) || WEAK.test(normalizeSectionId(id));
  }
  function backMatterStart(ids) {
    let start = ids.length;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (id && isStrongBackMatterId(id)) {
        start = i;
        break;
      }
    }
    while (start > 0) {
      const prev = ids[start - 1];
      if (!prev || !isBackMatterId(prev)) {
        break;
      }
      start--;
    }
    return start < ids.length ? start : -1;
  }

  // src/core/bibliography.ts
  var BIB_SKIP_RE = /^(see_also|related_(articles|pages))$/i;
  var BIB_LIST_RE = /^(bibliography|selected_bibliography|further_reading|additional_reading|suggested_reading|sources|works_cited|cited_works|cited_sources|sources_cited|literature_cited|general_references|bibliography_and_sources)$/i;
  var EXT_ID_RE = /^(external_links|external_resources|external_sources|web_links|weblinks)$/i;
  var ARCHIVE_HOST_RE = /(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|archive\.md|webcitation\.org|perma\.cc|archive-it\.org)$/;
  var BIB_SKIP_CLOSEST = "table, .side-box, .sistersitebox, .navbox, .infobox, .sidebar, .reflist, ol.references, .hlist, figure, .mw-references-wrap";
  var BIB_BATCH = 30;
  function classifySection(normalizedId) {
    return {
      skip: BIB_SKIP_RE.test(normalizedId),
      strict: BIB_LIST_RE.test(normalizedId),
      ext: EXT_ID_RE.test(normalizedId)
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
  function isArchiveHost(host) {
    return ARCHIVE_HOST_RE.test(host);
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
      if (!archive && isArchiveLabel(label) && isArchiveHost(hostOf(a.href)) && !isArchiveHost(titleHost)) {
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
      } else if (!original && isArchiveHost(titleHost) && isOriginalLabel(label) && !isArchiveHost(hostOf(a.href))) {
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
  function initBibliographies(root4, buildCard = noCards) {
    const lists = [];
    const seen = /* @__PURE__ */ new Set();
    root4.querySelectorAll(".mw-heading, h2, h3, h4").forEach((block) => {
      var _a;
      const head = block.matches(".mw-heading") ? block.querySelector("h1, h2, h3, h4, h5, h6") : block;
      const id = head && head.id;
      const level = headingLevel(block.className, block.tagName);
      if (!head || !id || !level || ((_a = block.parentNode) == null ? void 0 : _a.closest(".mw-heading"))) {
        return;
      }
      const kind = classifySection(normalizeSectionId(id));
      if (!isBackMatterId(id) || kind.skip) {
        return;
      }
      for (let sib = block.nextElementSibling; sib; sib = sib.nextElementSibling) {
        if (sib.matches(".mw-heading, h1, h2, h3, h4, h5, h6") && headingLevel(sib.className, sib.tagName) <= level) {
          break;
        }
        (sib.matches("ul, ol") ? [sib] : Array.from(sib.querySelectorAll("ul, ol"))).forEach((list2) => {
          if (!seen.has(list2) && !list2.closest(BIB_SKIP_CLOSEST) && !list2.matches(".references")) {
            seen.add(list2);
            lists.push({ list: list2, strict: kind.strict, ext: kind.ext });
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

  // src/core/headings.ts
  function normalizeHeadingLabel(text) {
    return (text || "").replace(/\s+/g, " ").trim();
  }
  function copyButtonAriaLabel(label) {
    return label ? "Copy link to section: " + label : "Copy section link";
  }
  function sectionUrl(origin, pathname, id) {
    return origin + pathname + "#" + encodeURIComponent(id);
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
  function initHeadingCopyLinks(root4) {
    root4.querySelectorAll("h2, h3, h4, h5, h6").forEach((heading) => {
      const id = getHeadingId(heading);
      if (!id || heading.querySelector(".wm-copy-heading-link")) {
        return;
      }
      const button = document.createElement("button");
      heading.classList.add("wm-heading-with-copy");
      button.type = "button";
      button.className = "wm-copy-heading-link";
      button.textContent = "#";
      button.setAttribute("aria-label", copyButtonAriaLabel(getHeadingLabel(heading)));
      button.title = "Copy section link";
      const copyLink = () => {
        const url = sectionUrl(window.location.origin, window.location.pathname, id);
        copyText(url).then(
          () => {
            button.textContent = "Copied";
            window.setTimeout(() => {
              button.textContent = "#";
            }, 1100);
          },
          () => {
          }
        );
      };
      button.addEventListener("click", (event) => {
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
      heading.appendChild(button);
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
  function initInlineTags(root4) {
    root4.querySelectorAll("sup.Inline-Template").forEach((sup) => {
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
        ui.focusSearch();
        return true;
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
    goHome: () => false,
    hasSections: () => false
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
  function getRem() {
    return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  }
  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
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

  // src/adapters/keyboard.ts
  var WIDGET_SELECTOR = '[role="separator"], [role="slider"], [role="listbox"], [role="menu"], [role="dialog"]';
  function focusSearch() {
    const input = document.querySelector('#searchInput, input[name="search"], input[type="search"]');
    if (!input) {
      return;
    }
    input.focus();
    if (typeof input.select === "function") {
      input.select();
    }
  }
  var keysReturnFocus = null;
  function getKeysDialog() {
    let dialog = document.getElementById("wm-keys");
    if (dialog) {
      return dialog;
    }
    const created = document.createElement("div");
    dialog = created;
    created.id = "wm-keys";
    created.setAttribute("role", "dialog");
    created.setAttribute("aria-label", "Keyboard shortcuts");
    created.tabIndex = -1;
    const title = document.createElement("p");
    const list2 = document.createElement("dl");
    title.className = "wm-keys-title";
    title.textContent = "Keyboard shortcuts";
    created.appendChild(title);
    KEY_HELP.forEach((row) => {
      const dt = document.createElement("dt");
      const kbd = document.createElement("kbd");
      const dd = document.createElement("dd");
      kbd.textContent = row[0];
      dt.appendChild(kbd);
      dd.textContent = row[1];
      list2.appendChild(dt);
      list2.appendChild(dd);
    });
    created.appendChild(list2);
    created.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        toggleKeysDialog(false);
      }
    });
    document.body.appendChild(created);
    document.addEventListener("pointerdown", (event) => {
      if (created.classList.contains("is-open") && !created.contains(event.target)) {
        toggleKeysDialog(false);
      }
    });
    return created;
  }
  function toggleKeysDialog(open) {
    const dialog = getKeysDialog();
    const isOpen = dialog.classList.contains("is-open");
    const next = open === void 0 ? !isOpen : open;
    if (next === isOpen) {
      return;
    }
    dialog.classList.toggle("is-open", next);
    if (next) {
      keysReturnFocus = document.activeElement;
      dialog.focus();
    } else if (keysReturnFocus && keysReturnFocus.focus && keysReturnFocus.isConnected) {
      keysReturnFocus.focus();
    }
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

  // src/core/margin.ts
  var MARGIN_CARD_MIN_WIDTH = 1040;
  var RESTORE_DELAY_MS = 40;
  function marginLeft(rootRight, rem) {
    return rootRight - 11 * rem;
  }
  function figureFloorRem(innerWidth) {
    return innerWidth >= 1500 ? 20 : innerWidth >= 1200 ? 17 : 13;
  }
  function marginFigureRem(innerWidth, viewportWidth, rootRight, rem) {
    if (rootRight === null || innerWidth < MARGIN_CARD_MIN_WIDTH) {
      return null;
    }
    const room = (viewportWidth - 1.5 * rem - marginLeft(rootRight, rem)) / rem;
    return Math.round(Math.min(26, Math.max(figureFloorRem(innerWidth), room)) * 4) / 4;
  }
  function cardWidth(citation, figRem, rem, viewportWidth, left) {
    return citation ? (figRem || 17) * rem : Math.min(viewportWidth - 24 - left, 40 * rem);
  }
  function cardDoesNotFit(citation, width, left, rem, innerWidth, viewportWidth) {
    return innerWidth < MARGIN_CARD_MIN_WIDTH || width < (citation ? 0 : 17 * rem) || left + width > viewportWidth - 8;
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
  function stickyCardTop(markerTop, height, innerHeight) {
    return Math.min(Math.max(markerTop - 6, 8), Math.max(8, innerHeight - 8 - height));
  }
  function stickyCardWidth(figRem, rem, viewportWidth, left) {
    return Math.min((figRem || 17) * rem, viewportWidth - left - 12);
  }
  function stickyShouldHide(rect, left, innerHeight, innerWidth, attached) {
    return !attached || rect.bottom < 0 || rect.top > innerHeight || innerWidth < MARGIN_CARD_MIN_WIDTH || rect.right > left - 2;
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
  function planRoom(figures, cardTop, cardHeight, left, width, gap) {
    const cardEnd = cardTop + cardHeight + gap;
    const result = figures.map(() => null);
    const order = figures.map((f, i) => ({ f, i })).filter(({ f }) => f.right > left && f.left < left + width).sort((a, b) => a.f.top - b.f.top);
    let floor = -Infinity;
    for (const { f, i } of order) {
      const hits = f.top < cardEnd && f.top + f.height > cardTop - gap;
      let shift = 0;
      if (hits) {
        shift = cardEnd - f.top;
      } else if (f.top < floor) {
        shift = floor - f.top;
      }
      if (shift > 0) {
        floor = f.top + shift + f.height + gap;
      }
      result[i] = Math.round(shift);
    }
    return result;
  }
  function figureCovered(r, cardTop, cardHeight, left, width) {
    return r.right > left && r.left < left + width && r.bottom > cardTop && r.top < cardTop + cardHeight;
  }
  function inMargin(r, left) {
    return r.width > 0 && r.height > 0 && r.left > left - 24;
  }
  function sidelinedBySticky(marginalia, citation, innerWidth) {
    return marginalia && citation && innerWidth >= MARGIN_CARD_MIN_WIDTH;
  }
  function cardAction(marginalia, citation, innerWidth, dismissed, fading) {
    if (sidelinedBySticky(marginalia, citation, innerWidth)) {
      return "ignore";
    }
    return !dismissed && !fading ? "place" : "restore";
  }
  function shouldRestoreFigures(cardLive, stickyUp) {
    return !cardLive && !stickyUp;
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
  var hooks = { stickyHide: () => {
  } };
  var page = {
    rem: getRem,
    viewportWidth: () => document.documentElement.clientWidth,
    innerWidth: () => window.innerWidth,
    innerHeight: () => window.innerHeight,
    rootRight: () => {
      const root4 = getArticleRoot();
      return root4 ? root4.getBoundingClientRect().right : null;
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
      this.stickyUp = false;
    }
    /** Figures stay out of the way for as long as any margin card is up. */
    setCardLive(fn) {
      this.cardLive = fn;
    }
    setStickyUp(up) {
      this.stickyUp = up;
    }
    // Marginalia mode: figures the card would cover move down; otherwise they fade back.
    makeRoom(cardTop, cardH, left, width) {
      this.timers.clear(this.restoreTimer);
      const list2 = this.figs.figures(left);
      const shifts2 = planRoom(
        list2.map((f) => {
          const r = f.rect();
          return { top: r.top - f.shift(), height: r.height, left: r.left, right: r.right };
        }),
        cardTop,
        cardH,
        left,
        width,
        this.page.rem()
      );
      shifts2.forEach((shift, i) => {
        if (shift !== null && list2[i]) {
          this.figs.setShift(list2[i], shift);
        }
      });
    }
    dimFigures(cardTop, cardH, left, width) {
      this.timers.clear(this.restoreTimer);
      if (this.isMarginalia()) {
        return this.makeRoom(cardTop, cardH, left, width);
      }
      this.figs.figures(left).forEach((f) => {
        this.figs.setCovered(f, figureCovered(f.rect(), cardTop, cardH, left, width));
      });
    }
    restoreFigures() {
      this.timers.clear(this.restoreTimer);
      this.restoreTimer = this.timers.set(() => {
        if (shouldRestoreFigures(this.cardLive(), this.stickyUp)) {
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
      if (cardDoesNotFit(card.citation, width, left, rem, page2.innerWidth(), vw)) {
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
      const action = cardAction(this.isMarginalia(), card.citation, this.page.innerWidth(), dismissed, fading);
      if (action === "place") {
        this.placeCard(card);
      } else if (action === "restore") {
        this.restoreFigures();
      }
      return action;
    }
    /**
     * Place the sticky source card level with its marker. Returns false when it should be hidden
     * (marker gone, out of sight, window too narrow, or the marker lies in the text column's gutter).
     */
    placeSticky(card) {
      const page2 = this.page;
      const rootRight = page2.rootRight();
      const rect = card.markerRect();
      if (rootRight === null || !rect) {
        return false;
      }
      const rem = page2.rem();
      const left = marginLeft(rootRight, rem);
      if (stickyShouldHide(rect, left, page2.innerHeight(), page2.innerWidth(), true)) {
        return false;
      }
      const width = stickyCardWidth(page2.figureRem(), rem, page2.viewportWidth(), left);
      card.show();
      card.setWidth(width);
      const h = card.height();
      const top = stickyCardTop(rect.top, h, page2.innerHeight());
      card.moveTo(left, top);
      this.makeRoom(top, h, left, width);
      return true;
    }
  };

  // src/adapters/marginFigures.ts
  var shifts = /* @__PURE__ */ new WeakMap();
  var ElFigure = class {
    constructor(el2) {
      this.el = el2;
    }
    rect() {
      return toRect(this.el.getBoundingClientRect());
    }
    shift() {
      return shifts.get(this.el) || 0;
    }
  };
  function unshift(el2) {
    shifts.set(el2, 0);
    el2.style.setProperty("--wm-shift", "0px");
    el2.classList.remove("wm-margin-shifted");
  }
  var figurePort = {
    // Margin figures (infobox, sidebar, pictures, sister-project box) not inside a card or each other
    figures(left) {
      const all = Array.from(document.querySelectorAll(MARGIN_OBSTACLES));
      return all.filter((el2) => !el2.closest(CARD_SELECTOR) && !all.some((other) => other !== el2 && other.contains(el2))).filter((el2) => inMargin(toRect(el2.getBoundingClientRect()), left)).map((el2) => new ElFigure(el2));
    },
    setShift(figure, px) {
      const el2 = figure.el;
      shifts.set(el2, px);
      setStyle(el2, "--wm-shift", px + "px");
      if (px) {
        el2.classList.add("wm-margin-shifted");
      }
    },
    setCovered(figure, covered) {
      const el2 = figure.el;
      if (el2.classList.contains("wm-margin-covered") !== covered) {
        el2.classList.toggle("wm-margin-covered", covered);
      }
    },
    clearAll() {
      document.querySelectorAll(".wm-margin-covered").forEach((el2) => el2.classList.remove("wm-margin-covered"));
      document.querySelectorAll(".wm-margin-shifted").forEach(unshift);
    }
  };
  function fitMarginFigures() {
    const style = document.documentElement.style;
    const rem = marginFigureRem(window.innerWidth, document.documentElement.clientWidth, page.rootRight(), getRem());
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
  function initMarginHoverCards(root4) {
    const watched = [];
    const observers = /* @__PURE__ */ new WeakMap();
    function handle(card) {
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
      card.classList.remove("wm-card-dismissed");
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
      if (a && !a.closest(CARD_SELECTOR) && root4.contains(a)) {
        pointer.link = a;
        pointer.point = { x: e.clientX, y: e.clientY };
      }
    }, true);
    document.addEventListener("focusin", (e) => {
      var _a;
      const target = e.target;
      const a = target.closest && target.closest("a[href]");
      const sup = target.closest && target.closest("sup.reference");
      if (a && !a.closest(CARD_SELECTOR) && root4.contains(a)) {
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
        if (!isFading(card) && !card.classList.contains("wm-card-dismissed") && card.classList.contains("wm-card-margin")) {
          card.classList.add("wm-card-dismissed");
          leave(card);
        }
      });
    }, true);
    window.addEventListener("resize", () => {
      fitMarginFigures();
      watched.forEach(handle);
    });
  }

  // src/adapters/marginSticky.ts
  function initMarginaliaCards(root4) {
    let card = null;
    let current = null;
    let frame = 0;
    function refText(sup) {
      const a = sup.querySelector('a[href^="#"]');
      const li = a && document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
      const text = li && li.querySelector(":scope > .reference-text, .reference-text");
      return text ? { label: (a.textContent || "").trim(), node: text } : null;
    }
    function hide() {
      if (current) {
        current.classList.remove("wm-mg-active");
      }
      current = null;
      cards.setStickyUp(false);
      if (card) {
        card.hidden = true;
      }
      cards.restoreFigures();
    }
    const view = {
      markerRect: () => current && document.contains(current) ? toRect(current.getBoundingClientRect()) : null,
      setWidth: (w) => setStyle(card, "width", w + "px"),
      height: () => card.offsetHeight,
      show: () => {
        card.hidden = false;
      },
      moveTo: (left, top) => {
        setStyle(card, "left", left + "px");
        setStyle(card, "top", top + "px");
      }
    };
    function place() {
      frame = 0;
      if (current && !cards.placeSticky(view)) {
        hide();
      }
    }
    function schedule() {
      if (current && !frame) {
        frame = window.requestAnimationFrame(place);
      }
    }
    function show(sup) {
      if (!isMarginalia() || window.innerWidth < MARGIN_CARD_MIN_WIDTH || sup === current) {
        return;
      }
      const ref = refText(sup);
      if (!ref) {
        return;
      }
      if (!card) {
        card = document.createElement("aside");
        card.className = "wm-mg-card";
        card.setAttribute("aria-label", "Source");
        card.hidden = true;
        document.body.appendChild(card);
      }
      if (current) {
        current.classList.remove("wm-mg-active");
      }
      current = sup;
      sup.classList.add("wm-mg-active");
      cards.setStickyUp(true);
      card.textContent = "";
      const n = document.createElement("span");
      const body = ref.node.cloneNode(true);
      n.className = "wm-mg-n";
      n.textContent = "Source " + ref.label;
      body.querySelectorAll("[id]").forEach((el2) => el2.removeAttribute("id"));
      card.appendChild(n);
      card.appendChild(body);
      card.scrollTop = 0;
      place();
    }
    hooks.stickyHide = hide;
    const pointAt = (e) => {
      const t = e.target;
      const sup = t.closest && t.closest("sup.reference");
      if (sup && root4.contains(sup)) {
        show(sup);
      }
    };
    document.addEventListener("mouseover", pointAt);
    document.addEventListener("focusin", pointAt);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && current) {
        hide();
      }
    });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
  }

  // src/adapters/marginToggle.ts
  var STORAGE_MARGINALIA = "wm-marginalia";
  function setMarginalia(on) {
    const button = document.getElementById("wm-marginalia-toggle");
    document.documentElement.classList.toggle("wm-marginalia", on);
    storageSet(STORAGE_MARGINALIA, on ? "1" : "0");
    if (button) {
      button.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (!on) {
      hooks.stickyHide();
      document.querySelectorAll(".wm-margin-shifted").forEach(unshift);
    }
  }
  function initMarginaliaToggle() {
    const watch = document.querySelector("#p-views .mw-watchlink, #ca-watch, #ca-unwatch");
    const list2 = watch ? watch.parentElement : document.querySelector("#p-views .vector-menu-content-list");
    if (!list2 || document.getElementById("wm-marginalia-toggle")) {
      return;
    }
    const item = document.createElement("li");
    const button = document.createElement("button");
    item.className = "wm-marginalia-item mw-list-item";
    button.id = "wm-marginalia-toggle";
    button.type = "button";
    button.textContent = "Marginalia";
    button.title = "Show each citation you point at in the right margin, moving pictures out of its way";
    item.appendChild(button);
    list2.insertBefore(item, watch ? watch.nextSibling : null);
    button.addEventListener("click", () => setMarginalia(!isMarginalia()));
    setMarginalia(storageGet(STORAGE_MARGINALIA) === "1");
  }

  // src/adapters/outlineDomState.ts
  var dom = { nav: null, handle: null };
  var rootEl = () => document.documentElement;
  var panelEl = () => document.querySelector(".vector-column-start");

  // src/core/tocWidth.ts
  var DEFAULT_TOC_REM = 14;
  var MIN_TOC_PX = 140;
  var MAX_TOC_PX = 440;
  function validTocWidth(raw, remPx) {
    const fallback = DEFAULT_TOC_REM + "rem";
    const match = raw && /^\s*(\d+(?:\.\d+)?)rem\s*$/.exec(raw);
    if (!match || !match[1]) {
      return fallback;
    }
    const rem = parseFloat(match[1]);
    const px = rem * remPx;
    if (!isFinite(px) || px < MIN_TOC_PX || px > MAX_TOC_PX) {
      return fallback;
    }
    return rem + "rem";
  }

  // src/core/outlinePanel.ts
  var ROOMY_TOC_MIN_WIDTH = 850;
  var OVERLAY_GAP_PX = 16;
  var HOVER_OPEN_MS = 220;
  var HOVER_CLOSE_MS = 380;
  var MIN_TEXT_COLUMN_REM = 30;
  var MIN_LABEL_ROOM_PX = 90;
  var shouldUseRoomyToc = (viewportW) => viewportW >= ROOMY_TOC_MIN_WIDTH;
  function gutterPx(viewportW, remPx) {
    return viewportW - MIN_TEXT_COLUMN_REM * remPx - 8 - 2 * remPx;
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
  function labelRoom(contentLeft) {
    return contentLeft === null ? 0 : contentLeft - 8 - 40 - OVERLAY_GAP_PX;
  }
  function showLabels(roomy, pinned, room) {
    return roomy && !pinned && room >= MIN_LABEL_ROOM_PX;
  }
  function clampPanelWidth(px, pinned, gutter) {
    const max = pinned ? Math.max(MIN_TOC_PX, Math.min(MAX_TOC_PX, gutter)) : MAX_TOC_PX;
    return Math.max(MIN_TOC_PX, Math.min(max, px));
  }
  var remString = (px, remPx) => (px / remPx).toFixed(2) + "rem";
  function resizeKeyTarget(key, shift, currentPx, remPx) {
    const step = shift ? 48 : 16;
    switch (key) {
      case "ArrowLeft":
        return currentPx - step;
      case "ArrowRight":
        return currentPx + step;
      case "Home":
        return DEFAULT_TOC_REM * remPx;
      case "End":
        return MAX_TOC_PX;
      default:
        return null;
    }
  }
  function needsOverlay(open, pinned, panelRight, contentLeft) {
    return open && !pinned && contentLeft !== null && panelRight + OVERLAY_GAP_PX > contentLeft;
  }
  function tipTop(rectTop, rectHeight, innerHeight) {
    return Math.max(56, Math.min(innerHeight - 40, rectTop + Math.min(rectHeight, 24) / 2 - 14));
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

  // src/adapters/outlineHeadings.ts
  function getHeadingId2(heading) {
    if (heading.id) {
      return heading.id;
    }
    const childWithId = heading.querySelector("[id]");
    return childWithId ? childWithId.id : "";
  }
  function getHeadingLabel2(heading) {
    const clone = heading.cloneNode(true);
    clone.querySelectorAll(".mw-editsection, .wm-copy-heading-link").forEach((node) => node.remove());
    return (clone.textContent || "").replace(/\s+/g, " ").trim();
  }

  // src/adapters/outlineToc.ts
  var FALLBACK_WAIT_MS = 700;
  var getToc = () => document.getElementById("vector-toc");
  function level1Items(toc) {
    return Array.prototype.slice.call(toc.querySelectorAll("li.vector-toc-level-1"));
  }
  function tocLevel1Ids() {
    const toc = getToc();
    if (!toc || toc.querySelector(".wm-toc-group")) {
      return [];
    }
    return level1Items(toc).map((li) => {
      const link = li.querySelector("a.vector-toc-link");
      return strictFragmentId(link ? link.getAttribute("href") || "" : "");
    });
  }
  function markTocMeta(from) {
    const toc = getToc();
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
    group.setAttribute("aria-hidden", "true");
    first.parentNode.insertBefore(group, first);
    for (let i = from; i < items.length; i++) {
      items[i].classList.add("wm-toc-meta");
    }
  }
  var tocObserver = null;
  var tocFallbackOn = false;
  var tocForeignChanges = 0;
  var tocActiveId;
  function expandActiveTocAncestors() {
    const toc = getToc();
    const active = toc && toc.querySelectorAll(".vector-toc-list-item-active");
    if (!active || !active.length) {
      return;
    }
    const leaf = active[active.length - 1];
    let li = leaf.parentElement && leaf.parentElement.closest("li.vector-toc-list-item");
    while (li) {
      if (!li.classList.contains("vector-toc-list-item-expanded")) {
        li.classList.add("vector-toc-list-item-expanded");
        const toggle = li.querySelector(":scope > .vector-toc-toggle");
        if (toggle) {
          toggle.setAttribute("aria-expanded", "true");
        }
      }
      li = li.parentElement && li.parentElement.closest("li.vector-toc-list-item");
    }
    if (tocObserver) {
      tocObserver.takeRecords();
    }
  }
  function centerActiveTocItem() {
    const activeLink = document.querySelector(".vector-toc-list-item-active > .vector-toc-link");
    if (!activeLink || typeof activeLink.scrollIntoView !== "function") {
      return;
    }
    activeLink.scrollIntoView({ block: "nearest" });
  }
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
    const toc = getToc();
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
    expandActiveTocAncestors();
    if (tocObserver) {
      tocObserver.takeRecords();
    }
    if (isVisible()) {
      centerActiveTocItem();
    }
  }
  function watchSectionsForToc(isVisible) {
    if (typeof IntersectionObserver === "undefined" || !getToc()) {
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
    const toc = getToc();
    if (!toc || typeof MutationObserver === "undefined") {
      return;
    }
    let scheduled = false;
    tocObserver = new MutationObserver(() => {
      tocForeignChanges++;
      if (tocFallbackOn) {
        tocFallbackOn = false;
      }
      if (scheduled) {
        return;
      }
      scheduled = true;
      window.requestAnimationFrame(() => {
        expandActiveTocAncestors();
        if (isVisible()) {
          centerActiveTocItem();
        }
        scheduled = false;
      });
    });
    tocObserver.observe(toc, { attributes: true, attributeFilter: ["class"], subtree: true });
    watchSectionsForToc(isVisible);
  }

  // src/adapters/outlinePanelDom.ts
  var root = rootEl;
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
          panel.addEventListener("mouseenter", () => handlers.panelEnter());
          panel.addEventListener("mouseleave", () => handlers.panelLeave());
          panel.addEventListener("focusout", () => handlers.panelFocusOut());
          panel.addEventListener("click", (event) => {
            const target = event.target;
            if (target && target.closest && target.closest("a.vector-toc-link")) {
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
        root().classList.toggle("wm-outline-pinned", pinned);
        root().classList.toggle("wm-pin-fits", fits);
      },
      clearPinClasses() {
        root().classList.remove("wm-toc-overlay", "wm-outline-pinned", "wm-pin-fits");
      },
      setOverlay(on) {
        root().classList.toggle("wm-toc-overlay", on);
      },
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
        const button = document.getElementById("wm-toc-pin");
        if (!button) {
          return;
        }
        button.setAttribute("aria-pressed", pinned ? "true" : "false");
        button.textContent = pinned ? "\u2039" : "\u203A";
        button.title = pinned ? "Unpin the contents (collapse to the rail)" : "Pin the contents beside the text";
        button.setAttribute("aria-label", button.title);
      }
    };
  }

  // src/adapters/outlineRailDom.ts
  var root2 = rootEl;
  var round1 = (n) => Math.round(n * 10) / 10 + "px";
  function createRailDom() {
    let sectionEls = [];
    let wrapEls = [];
    let subEls = [];
    let subWrapEls = [];
    let secRail = [];
    let subRail = [];
    let groupEl = null;
    let ticks = null;
    let tip = null;
    const refOf = /* @__PURE__ */ new Map();
    const lastPct = /* @__PURE__ */ new Map();
    const railOf = (ref) => {
      if (ref.sub === null) {
        return secRail[ref.section];
      }
      const subs = subRail[ref.section];
      return subs ? subs[ref.sub] : void 0;
    };
    const headingOf = (ref) => {
      if (ref.sub === null) {
        return sectionEls[ref.section];
      }
      const subs = subEls[ref.section];
      return subs ? subs[ref.sub] : void 0;
    };
    const absTop = (el2) => el2.getBoundingClientRect().top + window.scrollY;
    function tickRef(event) {
      const target = event.target;
      const el2 = target && target.closest ? target.closest(".wm-tick, .wm-tick-label") : null;
      return el2 && refOf.get(el2) || null;
    }
    return {
      alreadyBuilt: () => !!document.getElementById("wm-outline"),
      // Level-2 headings define the sections; section 0 is everything above the first.
      collect(articleRoot) {
        const base = articleRoot;
        const title = document.querySelector("#firstHeading");
        const seeds = [{ id: "", label: "Top", subs: [] }];
        sectionEls = [title || base];
        wrapEls = [title || base];
        subEls = [[]];
        subWrapEls = [[]];
        let last = 0;
        base.querySelectorAll("h2, h3").forEach((heading) => {
          const id = getHeadingId2(heading);
          const label = getHeadingLabel2(heading);
          if (!id || !label) {
            return;
          }
          const wrap = heading.closest(".mw-heading") || heading;
          if (heading.tagName === "H2") {
            seeds.push({ id, label, subs: [] });
            sectionEls.push(heading);
            wrapEls.push(wrap);
            subEls.push([]);
            subWrapEls.push([]);
            last = seeds.length - 1;
          } else if (last) {
            seeds[last].subs.push({ id, label });
            subEls[last].push(heading);
            subWrapEls[last].push(wrap);
          }
        });
        return seeds;
      },
      mount(seeds, metaFrom, handlers) {
        dom.nav = document.createElement("nav");
        dom.handle = document.createElement("button");
        ticks = document.createElement("div");
        tip = document.createElement("div");
        secRail = [];
        subRail = [];
        dom.nav.id = "wm-outline";
        dom.nav.setAttribute("aria-label", "Contents");
        dom.handle.type = "button";
        dom.handle.className = "wm-outline-handle";
        dom.handle.setAttribute("aria-expanded", "false");
        dom.handle.setAttribute("aria-haspopup", "true");
        if (document.getElementById("vector-toc")) {
          dom.handle.setAttribute("aria-controls", "vector-toc");
        }
        ticks.className = "wm-ticks";
        ticks.setAttribute("aria-hidden", "true");
        tip.id = "wm-outline-tip";
        tip.setAttribute("aria-hidden", "true");
        seeds.forEach((seed, index) => {
          const isMeta = metaFrom > 0 && index >= metaFrom;
          const tick = document.createElement("div");
          const label = document.createElement("div");
          tick.className = "wm-tick";
          tick.dataset.index = String(index);
          tick.classList.toggle("is-meta", isMeta);
          tick.classList.toggle("is-meta-start", index === metaFrom);
          ticks.appendChild(tick);
          label.className = "wm-tick-label";
          label.dataset.index = String(index);
          label.textContent = seed.label;
          label.classList.toggle("is-meta", isMeta);
          ticks.appendChild(label);
          secRail[index] = { tick, label };
          refOf.set(tick, { section: index, sub: null });
          refOf.set(label, { section: index, sub: null });
          subRail[index] = [];
          if (!isMeta) {
            seed.subs.forEach((sub, k) => {
              const subTick = document.createElement("div");
              const subLabel = document.createElement("div");
              subTick.className = "wm-tick wm-sub wm-sub-hidden";
              subLabel.className = "wm-tick-label wm-sub wm-sub-hidden";
              subLabel.textContent = sub.label;
              ticks.appendChild(subTick);
              ticks.appendChild(subLabel);
              subRail[index][k] = { tick: subTick, label: subLabel };
              refOf.set(subTick, { section: index, sub: k });
              refOf.set(subLabel, { section: index, sub: k });
            });
          }
          if (index === metaFrom) {
            groupEl = document.createElement("div");
            groupEl.className = "wm-tick-group";
            ticks.appendChild(groupEl);
          }
        });
        dom.nav.appendChild(dom.handle);
        dom.nav.appendChild(ticks);
        document.body.appendChild(dom.nav);
        document.body.appendChild(tip);
        ticks.addEventListener("mouseover", (event) => {
          const target = event.target;
          handlers.tickOver(tickRef(event), !!target && !!target.closest && !!target.closest(".wm-tick-group"));
        });
        ticks.addEventListener("mouseleave", () => handlers.tickLeave());
        ticks.addEventListener("click", (event) => {
          const ref = tickRef(event);
          if (ref) {
            handlers.tickClick(ref);
          }
        });
        dom.handle.addEventListener("focus", () => handlers.handleFocus());
        dom.handle.addEventListener("blur", () => handlers.handleBlur());
        dom.handle.addEventListener("click", () => handlers.handleClick());
        dom.handle.addEventListener("mouseenter", () => handlers.handleEnter());
        dom.handle.addEventListener("mouseleave", () => handlers.handleLeave());
        window.addEventListener("resize", () => handlers.remeasure());
        window.addEventListener("load", () => handlers.remeasure());
        document.addEventListener("load", () => handlers.remeasure(), true);
        if (typeof ResizeObserver !== "undefined") {
          new ResizeObserver(() => handlers.remeasure()).observe(document.body);
        }
        let tickScheduled = false;
        window.addEventListener("scroll", () => {
          if (tickScheduled) {
            return;
          }
          tickScheduled = true;
          window.requestAnimationFrame(() => {
            tickScheduled = false;
            handlers.scrolled();
          });
        }, { passive: true });
      },
      measurePage() {
        const content = document.getElementById("mw-content-text");
        const total = content ? content.getBoundingClientRect().bottom + window.scrollY : document.documentElement.scrollHeight;
        return {
          tops: wrapEls.map((el2, i) => i === 0 ? 0 : absTop(el2)),
          subTops: subWrapEls.map((els) => els.map(absTop)),
          total
        };
      },
      measureRail() {
        const first = secRail[0];
        return {
          height: ticks ? ticks.clientHeight : 0,
          lineH: first && parseFloat(getComputedStyle(first.label).lineHeight) || 16,
          labelHeights: secRail.map((r) => r ? r.label.offsetHeight : 0)
        };
      },
      viewport: () => ({
        scrollY: window.scrollY,
        height: window.innerHeight,
        scrollHeight: document.documentElement.scrollHeight
      }),
      contentLeft() {
        const content = document.querySelector(".mw-content-container");
        return content ? content.getBoundingClientRect().left : null;
      },
      /* ── rail ─────────────────────────────────────────────────────── */
      setLabelsOn(on, roomPx) {
        root2().classList.toggle("wm-labels-on", on);
        if (on) {
          root2().style.setProperty("--wm-label-w", roomPx + "px");
        }
      },
      applyRail(layout) {
        secRail.forEach((_, i) => {
          (subRail[i] || []).forEach((r) => {
            if (r) {
              r.tick.classList.add("wm-sub-hidden");
              r.label.classList.add("wm-sub-hidden");
            }
          });
        });
        layout.nodes.forEach((node) => {
          const els = railOf({ section: node.section, sub: node.sub });
          if (!els) {
            return;
          }
          if (node.lines !== void 0) {
            if (node.sub !== null) {
              els.tick.classList.remove("wm-sub-hidden");
              els.label.classList.remove("wm-sub-hidden");
            }
            els.tick.style.top = round1(node.top);
            els.tick.style.height = round1(node.h);
            els.label.classList.toggle("wm-dropped", !node.labeled);
            els.label.style.top = Math.round(node.top) + "px";
            els.label.style.setProperty("--wm-lines", String(node.lines));
          } else {
            els.tick.style.top = Math.round(node.top) + "px";
            els.tick.style.height = node.h + "px";
            els.label.style.top = Math.round(node.top) + "px";
            els.label.classList.remove("wm-dropped");
          }
        });
        if (layout.groupTop !== null && groupEl) {
          groupEl.style.top = Math.round(layout.groupTop) + "px";
        }
      },
      applyTicks(states, force) {
        states.forEach((state) => {
          const els = railOf(state.ref);
          if (!els) {
            return;
          }
          if (force || lastPct.get(els.tick) !== state.pct) {
            lastPct.set(els.tick, state.pct);
            els.tick.style.setProperty("--p", state.pct);
          }
          els.tick.classList.toggle("is-current", state.current);
          els.label.classList.toggle("is-current", state.current);
        });
      },
      setHandleLabel(label, pinHint) {
        if (!dom.handle) {
          return;
        }
        dom.handle.setAttribute("aria-label", "Contents. Now reading: " + label);
        dom.handle.title = "Contents (t) \xB7 " + label + (pinHint ? " \xB7 click to pin the contents beside the text" : "");
      },
      showTip(text, top) {
        if (!tip) {
          return false;
        }
        tip.textContent = text;
        tip.style.display = "block";
        tip.style.top = top + "px";
        return true;
      },
      tickRect(ref) {
        const els = railOf(ref);
        if (!els) {
          return null;
        }
        const rect = els.tick.getBoundingClientRect();
        return { top: rect.top, height: rect.height };
      },
      hideTip() {
        if (tip) {
          tip.style.display = "none";
        }
      },
      /* ── navigation ───────────────────────────────────────────────── */
      scrollToY(top) {
        window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      },
      replaceHash(id) {
        try {
          history.replaceState(null, "", id === null ? window.location.pathname + window.location.search : "#" + encodeURIComponent(id));
        } catch (e) {
        }
      },
      focusHeading(ref) {
        const el2 = headingOf(ref);
        if (el2 && el2.focus) {
          if (!el2.hasAttribute("tabindex")) {
            el2.setAttribute("tabindex", "-1");
          }
          el2.focus({ preventScroll: true });
        }
      }
    };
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
        grip.setAttribute("aria-valuemin", String(MIN_TOC_PX));
        grip.setAttribute("aria-valuemax", String(MAX_TOC_PX));
        grip.setAttribute("aria-valuenow", String(Math.round(DEFAULT_TOC_REM * getRem())));
        grip.setAttribute("tabindex", "0");
        panel.appendChild(grip);
        const currentPx = () => panel.getBoundingClientRect().width || DEFAULT_TOC_REM * getRem();
        grip.addEventListener("keydown", (e) => {
          const target = resizeKeyTarget(e.key, e.shiftKey, currentPx(), getRem());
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
          try {
            grip.setPointerCapture(pointerId);
          } catch (e2) {
          }
          handlers.dragStart();
          const onMove = (ev) => {
            if (ev.pointerId !== pointerId) {
              return;
            }
            handlers.setWidthPx(startPx + (ev.clientX - startX), false);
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
        const button = document.createElement("button");
        button.id = "wm-toc-pin";
        button.type = "button";
        button.addEventListener("click", () => handlers.pinClicked());
        header.appendChild(button);
        updatePinButton(false);
      }
    };
  }

  // src/adapters/outlineVectorDom.ts
  var root3 = rootEl;
  function createVectorDom() {
    return {
      hasVectorToc: () => !!document.getElementById("vector-toc"),
      placeVectorToc(roomy) {
        const toc = document.getElementById("vector-toc");
        const pinnedContainer = document.getElementById("vector-toc-pinned-container");
        const unpinnedContainer = document.getElementById("vector-page-titlebar-toc-unpinned-container") || document.getElementById("vector-toc-unpinned-container");
        const target = roomy ? pinnedContainer : unpinnedContainer;
        root3().classList.toggle("wm-roomy-vector-toc", roomy);
        if (toc && target && !target.contains(toc)) {
          target.appendChild(toc);
        }
      },
      hasTocWidth: () => !!root3().style.getPropertyValue("--wm-toc-width"),
      tocWidthVar: () => root3().style.getPropertyValue("--wm-toc-width").trim(),
      applyTocWidth: (rem) => root3().style.setProperty("--wm-toc-width", rem),
      tocLevel1Ids,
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
      rem: getRem,
      storageGet,
      storageSet,
      after: (ms, callback) => window.setTimeout(callback, ms),
      cancel: (timer) => window.clearTimeout(timer),
      frame: (callback) => {
        window.requestAnimationFrame(callback);
      }
    };
  }

  // src/adapters/outlineDom.ts
  function createOutlinePort() {
    const panel = createPanelDom();
    return __spreadValues(__spreadValues(__spreadValues(__spreadValues({}, createRailDom()), panel), createResizeDom(panel.updatePinButton)), createVectorDom());
  }

  // src/core/readingTime.ts
  function readingMinutes(text) {
    const matches = text.match(/\b[\w'-]+\b/g);
    const words = matches ? matches.length : 0;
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
  function getArticleText(root4) {
    return Array.from(root4.querySelectorAll("p, li")).filter((node) => !node.closest(EXCLUDED_TEXT_SELECTOR)).map((node) => node.textContent || "").join(" ");
  }
  function initReadingTime(root4) {
    const minutes = readingMinutes(getArticleText(root4));
    if (!minutes || document.getElementById("wm-reading-time")) {
      return minutes;
    }
    const byline = document.querySelector("#siteSub");
    const readingTime = document.createElement("span");
    readingTime.id = "wm-reading-time";
    readingTime.textContent = minutes + " min read";
    if (byline) {
      byline.appendChild(document.createTextNode(" \xB7 "));
      byline.appendChild(readingTime);
      return minutes;
    }
    const heading = document.querySelector("#firstHeading");
    if (heading) {
      readingTime.style.display = "block";
      heading.insertAdjacentElement("afterend", readingTime);
    }
    return minutes;
  }

  // src/core/references.ts
  var REF_ID_LINKS = [
    [/(^|\.)doi\.org$/, "doi"],
    [/(^|\.)jstor\.org$/, "JSTOR"],
    [/(^|\.)(pubmed\.ncbi\.nlm\.nih\.gov|ncbi\.nlm\.nih\.gov|europepmc\.org)$/, "PubMed"],
    [/(^|\.)arxiv\.org$/, "arXiv"],
    [/(^|\.)(archive\.org|archive\.today|archive\.ph|archive\.is|webcitation\.org)$/, "archive"]
  ];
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
  function refIdLabel(href) {
    const host = refHost(href);
    for (const [re, label] of REF_ID_LINKS) {
      if (re.test(host)) {
        return label;
      }
    }
    return "";
  }
  function refChips(hrefs, titleUrl) {
    const seen = {};
    const chips = [];
    hrefs.forEach((href) => {
      if (href === titleUrl) {
        return;
      }
      const label = refIdLabel(href);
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

  // src/core/doi.ts
  var DOI_CACHE_KEY = "wm-doi-cache";
  var DOI_TTL_MS = 30 * 24 * 3600 * 1e3;
  var DOI_FAIL_TTL_MS = 24 * 3600 * 1e3;
  var DOI_MAX_ACTIVE = 4;
  var DOI_START_GAP_MS = 220;
  var DOI_RETRY_BASE_MS = 2500;
  var DOI_MAX_TRIES = 3;
  var DOI_RE = /^10\.\d{4,9}\/\S+$/;
  function isTrackableDoi(doi) {
    return DOI_RE.test(doi) && doi.length <= 200;
  }
  function doiUrl(doi) {
    return "/api/rest_v1/data/citation/mediawiki/" + encodeURIComponent(doi);
  }
  function cardDoi(data, hrefs) {
    const id = (data["rft_id"] || []).filter((v) => /^info:doi\//i.test(v))[0];
    if (id) {
      return id.slice(9);
    }
    const link = hrefs.find((href) => /(^|\.)doi\.org$/.test(refHost(href)));
    if (link) {
      try {
        return decodeURIComponent(new URL(link).pathname.slice(1));
      } catch (e) {
        return "";
      }
    }
    return "";
  }
  function doiName(name) {
    return name.length > 3 && name === name.toUpperCase() && /[A-Z]/.test(name) ? name.toLowerCase().replace(new RegExp("(^|[\\s'\u2019-])(\\p{L})", "gu"), (_m, a, b) => a + b.toUpperCase()) : name;
  }
  function plainText(value, decode) {
    let s = typeof value === "string" ? value : "";
    if (s.indexOf("<") >= 0 || s.indexOf("&") >= 0) {
      s = decode(s);
    }
    return s.replace(/\s+/g, " ").replace(/\s+([:;,?!])/g, "$1").trim();
  }
  function list(v) {
    return Array.isArray(v) ? v : [];
  }
  function doiRecord(json, decode) {
    var _a;
    const m = Array.isArray(json) ? json[0] : null;
    if (!m || typeof m !== "object" || typeof m["itemType"] !== "string") {
      return null;
    }
    const text = (v) => plainText(v, decode);
    const people = (list(m["author"]).length ? list(m["author"]) : list(m["editor"])).map((p) => Array.isArray(p) ? doiName(text(p[1] || p[0])) : "").filter(Boolean);
    const date = m["date"];
    const year = typeof date === "string" ? (_a = (/\b(\d{4})\b/.exec(date) || [])[1]) != null ? _a : "" : "";
    const rec = {
      title: text(m["title"]),
      au: people.slice(0, 4),
      cont: text(m["publicationTitle"] || m["bookTitle"] || m["proceedingsTitle"] || m["encyclopediaTitle"] || m["websiteTitle"]),
      pub: text(m["publisher"]),
      vol: text(m["volume"]),
      iss: text(m["issue"]),
      yr: year && Number(year) > 1e3 && Number(year) < 3e3 ? year : "",
      pg: typeof m["pages"] === "string" ? text(m["pages"]).replace(/\s*-\s*/g, "\u2013") : "",
      art: /^(journalArticle|conferencePaper|bookSection|encyclopediaArticle|magazineArticle|newspaperArticle)$/.test(
        m["itemType"]
      )
    };
    return rec.title || rec.au.length || rec.cont || rec.pub ? rec : null;
  }
  function doiSameTitle(page2, record) {
    const key = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    return key(page2) === key(record) || key(record).length > 8 && key(page2).indexOf(key(record)) === 0;
  }
  function classifyDoiStatus(status) {
    if (status === 429 || status >= 500 && status !== 520) {
      return "retry";
    }
    return status === 200 ? "ok" : "missing";
  }
  function loadDoiCache(raw, now) {
    let saved;
    try {
      saved = JSON.parse(raw || "{}");
    } catch (e) {
      saved = {};
    }
    const store = {};
    if (saved && typeof saved === "object") {
      const entries = saved;
      Object.keys(entries).forEach((doi) => {
        const e = entries[doi];
        if (e && typeof e.t === "number" && now - e.t < DOI_TTL_MS) {
          store[doi] = e;
        }
      });
    }
    return store;
  }
  function doiCacheEntry(rec, now) {
    return { t: now - (rec ? 0 : DOI_TTL_MS - DOI_FAIL_TTL_MS), v: rec };
  }
  function nextDoiStart(state, now) {
    if (state.active >= DOI_MAX_ACTIVE || !state.queued || state.off) {
      return "idle";
    }
    const wait = state.lastStart + DOI_START_GAP_MS - now;
    return wait > 0 ? { waitMs: wait } : "start";
  }
  function doiRetryDelay(tries) {
    return tries < DOI_MAX_TRIES ? DOI_RETRY_BASE_MS * tries : null;
  }
  function planDoiApply(view, rec) {
    const names = rec.au;
    const container = rec.art ? rec.cont || rec.pub : rec.pub || rec.cont;
    const cells = [];
    if (view.pubText !== null && rec.title && (doiSameTitle(view.pubText, rec.title) || doiSameTitle(rec.title, view.pubText))) {
      return { same: true };
    }
    const title = rec.title && view.titleText !== null && !doiSameTitle(view.titleText, rec.title) ? { text: rec.title, tooltip: rec.title.length > 80 ? rec.title : "" } : null;
    if (names.length) {
      cells.push({ name: "au", text: joinAuthors(names) });
    }
    if (container) {
      cells.push({
        name: "pub",
        text: container + (rec.art && rec.cont && rec.vol ? " " + rec.vol + (rec.iss ? "(" + rec.iss + ")" : "") : "")
      });
    }
    if (rec.yr) {
      cells.push({ name: "yr", text: rec.yr });
    }
    if (rec.pg && rec.art && (/[–-]/.test(rec.pg) || !view.hasPages)) {
      cells.push({ name: "pp", text: (/[–-]/.test(rec.pg) ? "pp.\xA0" : "p.\xA0") + rec.pg });
    }
    return { title, cells };
  }
  var CELL_ORDER = ["au", "pub", "yr", "pp"];
  function cellInsertIndex(existing, name) {
    const rank = CELL_ORDER.indexOf(name);
    return existing.findIndex((c) => CELL_ORDER.indexOf(c) > rank);
  }

  // src/core/plainRef.ts
  var REF_MONTHS = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
  var REF_DATE_RE = new RegExp("\\b(?:\\d{1,2}\\s+)?" + REF_MONTHS + "\\.?(?:\\s+\\d{1,2},?)?\\s+\\d{4}\\b", "g");
  var REF_CITIES = /^(New York|London|Oxford|Cambridge|Boston|Chicago|Moscow|Paris|Berlin|Toronto|Stanford|Princeton|Washington|Basingstoke|Abingdon)$/;
  var REF_PARTICLES = /^(van|von|de|der|den|da|di|du|la|le|del|della|bin|ibn|al|el|ter|ten|zu|y|st\.)$/i;
  function refCleanTitle(s) {
    return s.replace(/^[\s"“'‘]+/, "").replace(/[\s"”'’.,;:]+$/, "").replace(/\s+/g, " ");
  }
  function refSurnames(head) {
    const h = head.replace(REF_DATE_RE, " ").replace(/\[[^\]]*\]/g, " ").replace(/\(?\b(?:1[5-9]|20)\d\d[a-z]?\b\)?/g, " ").replace(/^[\s.,;:()"“\[\]]+|[\s.,;:()"“\[\]]+$/g, "").replace(/\s+/g, " ");
    let ok = true;
    if (!h) {
      return [];
    }
    if (h.length > 90 || /[\d"“”]/.test(h)) {
      return null;
    }
    const parts = h.split(/\s*(?:;|,?\s+and\s+|\s+&\s+)\s*/).map((p) => p.replace(/^[\s,.]+|[\s,]+$/g, "")).filter(Boolean);
    parts.forEach((p) => {
      p.split(/[\s,]+/).forEach((token) => {
        if (token && !/^[\p{Lu}]/u.test(token) && !REF_PARTICLES.test(token)) {
          ok = false;
        }
      });
    });
    if (!ok || !parts.length || parts.length > 8) {
      return null;
    }
    return parts.map((p) => {
      var _a, _b;
      const name = p.indexOf(",") > 0 ? (_a = p.split(",")[0]) != null ? _a : "" : (_b = p.replace(/(?:,?\s+(?:Jr|Sr|II|III)\.?)$/, "").split(" ").pop()) != null ? _b : "";
      return name.trim();
    }).filter(Boolean);
  }
  function parsePlainRef(input) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const plain = input.text.replace(/\s+/g, " ").trim();
    const isbnLink = input.hasIsbn;
    const italics = input.italics;
    let kind;
    let title;
    let start;
    let end;
    let head;
    let tail;
    let names;
    let container = "";
    let publisher = "";
    let volume = "";
    let m;
    if (plain.length > 420 || input.blocked) {
      return null;
    }
    const ext = input.links.filter((a) => {
      const label = a.text.trim();
      return !/^archived?$/i.test(label) && !/^10\.\d{4,}\//.test(label) && !REF_ID_LINKS.some((rule) => rule[0].test(refHost(a.href)));
    });
    let link = (_a = ext[0]) != null ? _a : null;
    let node = link;
    if (link && link.italic) {
      node = link.italic;
    }
    const firstItalic = italics[0];
    if (firstItalic && (!node || !(firstItalic.pos > node.pos) && node.pos !== firstItalic.pos)) {
      node = firstItalic;
      link = null;
    }
    if (!node) {
      return null;
    }
    const contains = (n, a) => n.pos <= a.pos && a.pos <= n.end;
    title = refCleanTitle(node.text);
    if (node.kind === "i") {
      kind = "book";
      link = ext.filter((a) => contains(node, a))[0] || link;
    } else {
      kind = "article";
    }
    if (!title || title.length > 200) {
      return null;
    }
    start = plain.indexOf(title);
    end = start + title.length;
    if (kind === "book" && !(link && contains(node, link))) {
      const q = /(^|[.,:)\]]\s+|^\s*)["“]([^"”]{3,200}?)[.,]?["”]/.exec(plain);
      const qi = q ? q.index + ((_b = q[1]) != null ? _b : "").length : -1;
      if (q && qi < start) {
        title = refCleanTitle((_c = q[2]) != null ? _c : "");
        start = qi;
        end = qi + q[0].length - ((_d = q[1]) != null ? _d : "").length;
        kind = "article";
        link = null;
        container = refCleanTitle(node.text);
      }
    }
    if (start < 0) {
      return null;
    }
    head = plain.slice(0, start);
    tail = plain.slice(end);
    if (/^\s*[:,]?\s*["“]/.test(tail) && kind === "book") {
      return null;
    }
    names = refSurnames(head);
    if ((!names || !names.length) && (m = /Wayback Machine by ([^,.]+?)(?:,\s*(\d{4}))?\.?$/.exec(tail))) {
      names = refSurnames((_e = m[1]) != null ? _e : "");
      head += " " + (m[2] || "");
    }
    if (names === null) {
      return null;
    }
    let year = (head.replace(/\[[^\]]*\]/g, " ").match(/\b(?:1[5-9]|20)\d\d\b/) || [])[0];
    tail = tail.replace(/\bRetrieved\b.*$/, "").replace(/\bArchived\b.*$/, "");
    if (!year) {
      year = (tail.replace(/\[[^\]]*\]/g, " ").match(/\b(?:1[5-9]|20)\d\d\b/) || [])[0];
    }
    m = /\bpp?\.\s*(\d+(?:\s*[–-]\s*\d+)?)/.exec(tail);
    let pages = m ? ((_f = m[1]) != null ? _f : "").replace(/\s+/g, "") : "";
    if (kind === "article") {
      let after = tail;
      if (container) {
        after = plain.slice(plain.indexOf(container, Math.max(0, end - 1)) + container.length).replace(/\bRetrieved\b.*$/, "");
      } else {
        const self = node;
        const cn = italics.filter((el2) => el2.pos !== self.pos && !contains(self, el2))[0];
        if (cn) {
          container = refCleanTitle(cn.text);
          after = plain.slice(plain.indexOf(container, end) + container.length).replace(/\bRetrieved\b.*$/, "");
        }
      }
      m = /^\s*(\d+(?:[.(]\d+\)?)?)\s*(?:\(\d{4}\))?\s*:\s*(\d+\s*[–-]\s*\d+)/.exec(after);
      if (m) {
        volume = (_g = m[1]) != null ? _g : "";
        pages = pages || ((_h = m[2]) != null ? _h : "").replace(/\s+/g, "");
      }
    }
    let left = tail.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(REF_DATE_RE, " ").replace(/ISBN\s*[\dXx\- ]+/g, " ").replace(/\bdoi\s*:\s*\S+/gi, " ").replace(/\bpp?\.\s*[\d–\-, ]+/g, " ").replace(/\b(?:1[5-9]|20)\d\d\b/g, " ").replace(/\bIn\b[^.]*\./, " ");
    ext.forEach((a) => {
      left = left.replace(a.text.trim(), " ");
    });
    if (!container || kind === "book") {
      left.split(/\s*[.;]\s+|\s*[.;]$|,\s+|:\s+(?=[A-Z])/).some((raw) => {
        const chunk = raw.replace(/^[\s,.:"“”]+|[\s,.:"“”]+$/g, "");
        if (chunk.length < 2 || chunk.length > 60 || REF_CITIES.test(chunk) || /^(\d|ed\b|vol|ISBN|and\b|by\b)/i.test(chunk) || !/[A-Za-z]/.test(chunk)) {
          return false;
        }
        if (kind === "article") {
          container = chunk;
        } else {
          publisher = chunk;
        }
        return true;
      });
    }
    if (!names.length && !year && !publisher && !container && !isbnLink && !pages && !/^[\s.,;]*$/.test(tail)) {
      return null;
    }
    if (kind === "book" && !year && !publisher && !isbnLink && !pages && !/^[\s.,;]*$/.test(tail)) {
      return null;
    }
    const data = {};
    if (kind === "article") {
      data["rft.atitle"] = [title];
      data["rft.jtitle"] = container ? [container] : [];
      data["rft.volume"] = volume ? [volume] : [];
    } else {
      data["rft.btitle"] = [title];
      data["rft.pub"] = publisher ? [publisher] : [];
    }
    data["rft.aulast"] = names.slice(0, 1);
    data["rft.au"] = names.slice(1);
    data["rft.date"] = year ? [year] : [];
    data["rft.pages"] = pages ? [pages] : [];
    Object.keys(data).forEach((k) => {
      var _a2;
      if (!((_a2 = data[k]) != null ? _a2 : []).length) {
        delete data[k];
      }
    });
    return { data, url: link ? link.href : ext[0] ? ext[0].href : "" };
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
    try {
      return decodeURIComponent((hash || "").slice(1));
    } catch (e) {
      return "";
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

  // src/app/references.ts
  function createDoiService(ports) {
    let store = null;
    const waiting = {};
    const queue = [];
    const tries = {};
    let active = 0;
    let off = false;
    let lastStart = 0;
    function load() {
      return store = store || loadDoiCache(ports.readCache(), ports.now());
    }
    function remember(doi, rec) {
      load()[doi] = doiCacheEntry(rec, ports.now());
      ports.writeCache(JSON.stringify(store));
    }
    function finish(doi, outcome) {
      var _a;
      active--;
      if (outcome.off) {
        off = true;
      }
      const delay = outcome.retry ? doiRetryDelay((_a = tries[doi]) != null ? _a : 0) : null;
      if (outcome.retry && delay !== null) {
        ports.setTimer(() => {
          queue.push(doi);
          pump();
        }, delay);
        pump();
        return;
      }
      if (outcome.rec || outcome.missing) {
        remember(doi, outcome.rec);
      }
      (waiting[doi] || []).forEach((target) => {
        if (outcome.rec) {
          ports.apply(target, outcome.rec);
        }
      });
      delete waiting[doi];
      pump();
    }
    function pump() {
      const next = nextDoiStart({ active, queued: queue.length, off, lastStart }, ports.now());
      if (next === "idle") {
        return;
      }
      if (next !== "start") {
        ports.setTimer(pump, next.waitMs);
        return;
      }
      const doi = queue.shift();
      active++;
      lastStart = ports.now();
      tries[doi] = (tries[doi] || 0) + 1;
      ports.fetchDoi(doi).then(
        (outcome) => finish(doi, outcome),
        () => finish(doi, { rec: null, missing: false, off: true })
      );
      pump();
    }
    return {
      isCached: (doi) => !!load()[doi],
      want(target, doi) {
        const hit = load()[doi];
        if (hit) {
          if (hit.v) {
            ports.apply(target, hit.v);
          }
          return;
        }
        if (off) {
          return;
        }
        const list2 = waiting[doi];
        if (list2) {
          list2.push(target);
          return;
        }
        waiting[doi] = [target];
        queue.push(doi);
        pump();
      }
    };
  }

  // src/adapters/referencesDoi.ts
  function decodeHtml(html) {
    return new DOMParser().parseFromString(html, "text/html").body.textContent || "";
  }
  async function fetchDoi(doi) {
    if (typeof fetch !== "function") {
      return { rec: null, missing: false, off: true };
    }
    const r = await fetch(doiUrl(doi), { credentials: "omit", headers: { Accept: "application/json" } });
    const kind = classifyDoiStatus(r.status);
    if (kind === "retry") {
      return { rec: null, missing: false, retry: true };
    }
    if (kind === "missing") {
      return { rec: null, missing: true };
    }
    return { rec: doiRecord(await r.json(), decodeHtml), missing: true };
  }
  function doiCell(card, name, text) {
    var _a;
    let meta = card.querySelector(":scope > .wm-ref-meta");
    if (!text) {
      return;
    }
    if (!meta) {
      meta = document.createElement("span");
      meta.className = "wm-ref-meta";
      card.insertBefore(meta, card.querySelector(":scope > .wm-ref-foot"));
    }
    let cell = meta.querySelector(":scope > .wm-ref-" + name);
    if (!cell) {
      cell = document.createElement("span");
      cell.className = "wm-ref-" + name;
      const kids = Array.from(meta.children);
      const at = cellInsertIndex(kids.map((c) => c.className.replace("wm-ref-", "")), name);
      meta.insertBefore(cell, at < 0 ? null : (_a = kids[at]) != null ? _a : null);
    }
    cell.textContent = text;
    cell.title = text;
    if (name === "au") {
      meta.classList.remove("wm-no-au");
    }
  }
  function applyDoi(card, rec) {
    const head = card.querySelector(":scope > .wm-ref-title");
    const before = card.textContent;
    const pubCell = card.querySelector(":scope > .wm-ref-meta > .wm-ref-pub");
    const plan = planDoiApply(
      {
        pubText: pubCell ? pubCell.textContent || "" : null,
        titleText: head ? head.textContent || "" : null,
        hasPages: !!card.querySelector(":scope > .wm-ref-meta > .wm-ref-pp")
      },
      rec
    );
    if (plan.same) {
      card.setAttribute("data-wm-doi-state", "same");
      return;
    }
    if (plan.title && head) {
      head.textContent = plan.title.text;
      head.title = plan.title.tooltip;
    }
    plan.cells.forEach((c) => doiCell(card, c.name, c.text));
    card.setAttribute("data-wm-doi-state", card.textContent === before ? "same" : "enriched");
  }
  var service = createDoiService({
    now: () => Date.now(),
    setTimer: (fn, ms) => {
      window.setTimeout(fn, ms);
    },
    fetchDoi,
    readCache: () => storageGet(DOI_CACHE_KEY),
    writeCache: (raw) => storageSet(DOI_CACHE_KEY, raw),
    apply: applyDoi
  });
  var observer = null;
  function trackDoi(card, doi) {
    if (!isTrackableDoi(doi)) {
      return;
    }
    card.setAttribute("data-wm-doi", doi);
    if (service.isCached(doi)) {
      service.want(card, doi);
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      return;
    }
    const io = observer || (observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            io.unobserve(entry.target);
            service.want(entry.target, entry.target.getAttribute("data-wm-doi") || "");
          }
        });
      },
      { rootMargin: "400px 0px" }
    ));
    io.observe(card);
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
  function plainRefInput(text) {
    const all = Array.from(text.querySelectorAll("a.external, i"));
    const nodes = /* @__PURE__ */ new Map();
    all.forEach((node, pos) => {
      let end = pos;
      all.forEach((other, i) => {
        if (i > pos && node.contains(other)) {
          end = i;
        }
      });
      nodes.set(node, { kind: node.tagName === "I" ? "i" : "a", pos, end, text: node.textContent || "" });
    });
    const links = Array.from(text.querySelectorAll("a.external")).map((a) => {
      var _a;
      const closest = a.closest("i");
      return __spreadProps(__spreadValues({}, nodes.get(a)), { href: a.href, italic: closest ? (_a = nodes.get(closest)) != null ? _a : null : null });
    });
    const italics = [];
    text.querySelectorAll("i").forEach((i) => {
      const parent = i.parentNode;
      if (!i.closest("a") && !(parent && parent.closest && parent.closest("i"))) {
        italics.push(nodes.get(i));
      }
    });
    return {
      text: text.textContent || "",
      blocked: !!text.querySelector("ul, ol, dl, table, blockquote, cite, span.Z3988"),
      hasIsbn: !!text.querySelector('a[href*="Special:BookSources"]'),
      links,
      italics
    };
  }
  function buildRefCard(li, text) {
    var _a;
    const cites = text.querySelectorAll("cite.citation");
    let cite = cites.length === 1 ? (_a = cites[0]) != null ? _a : null : null;
    const coins = text.querySelectorAll("span.Z3988");
    let plain = null;
    let data;
    if (!cite && !coins.length) {
      plain = parsePlainRef(plainRefInput(text));
    }
    if (plain) {
      cite = text;
      data = plain.data;
    } else if (!cite || coins.length !== 1) {
      return null;
    } else {
      data = parseCoins(coins[0].getAttribute("title") || "");
    }
    const source = cite;
    const externals = Array.from(source.querySelectorAll("a.external"));
    const url = plain ? plain.url : refUrl(data, externals[0] ? externals[0].href : "");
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
    refChips(externals.map((a) => a.href), url).forEach((chip) => {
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
    trackDoi(card, cardDoi(data, externals.map((a) => a.href)));
    return card;
  }
  function enhanceReferences(root4) {
    root4.querySelectorAll("ol.references > li").forEach((li) => {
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
    root4.querySelectorAll("ol.references").forEach(groupShortCites);
  }
  function markTargetedPage() {
    const id = targetNoteId(location.hash);
    document.querySelectorAll(".wm-ref-pg.wm-ref-hit").forEach((e) => e.classList.remove("wm-ref-hit"));
    if (!id) {
      return;
    }
    const chip = document.querySelector('.wm-ref-pg[data-wm-note="' + id.replace(/["\\]/g, "\\$&") + '"]');
    if (chip) {
      chip.classList.add("wm-ref-hit");
      chip.scrollIntoView({ block: "center" });
    }
  }
  function initReferences(root4) {
    enhanceReferences(root4);
    window.addEventListener("hashchange", markTargetedPage);
    markTargetedPage();
  }
  function initQuietCitations(root4) {
    root4.querySelectorAll("sup.reference > a").forEach((a) => {
      const stripped = unbracketCitation(a.textContent || "");
      if (stripped !== null && !a.children.length) {
        a.textContent = stripped;
      }
    });
  }

  // src/core/outline.ts
  var SCROLL_OFFSET_PX = 72;
  var RAIL_STEP = 18;
  var RAIL_DIVIDER_GAP = 12;
  var clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function sectionBounds(tops, total) {
    const y0 = tops.map((top, i) => i === 0 ? 0 : Math.min(total, Math.max(0, top)));
    return y0.map((start, i) => ({ y0: start, y1: i + 1 < y0.length ? y0[i + 1] : total }));
  }
  function subBounds(tops, parent) {
    const y0 = tops.map((top) => Math.min(parent.y1, Math.max(parent.y0, top)));
    return y0.map((start, k) => ({ y0: start, y1: k + 1 < y0.length ? y0[k + 1] : parent.y1 }));
  }
  function readingPoint(scrollY, viewportH, maxScroll) {
    const f = maxScroll > 0 ? clamp(scrollY / maxScroll, 0, 1) : 0;
    return { line: scrollY + viewportH * f, probe: scrollY + viewportH * 0.3 };
  }
  function currentSectionIndex(y0s, probe, scrollY, maxScroll) {
    let index = 0;
    y0s.forEach((y0, i) => {
      if (y0 <= probe) {
        index = i;
      }
    });
    if (maxScroll > 0 && scrollY >= maxScroll - 2) {
      index = Math.max(0, y0s.length - 1);
    }
    return index;
  }
  function currentSubIndex(subY0s, probe) {
    let cur = -1;
    subY0s.forEach((y0, k) => {
      if (y0 <= probe) {
        cur = k;
      }
    });
    return cur;
  }
  function tickProgress(line, y0, y1) {
    const span = y1 - y0;
    return span > 0 ? clamp((line - y0) / span, 0, 1) : line >= y0 ? 1 : 0;
  }
  function formatPercent(p) {
    return Math.round(p * 1e3) / 10 + "%";
  }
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
  function scrollTop(y0, isTop) {
    return isTop ? 0 : Math.max(0, y0 - SCROLL_OFFSET_PX);
  }
  function layoutRail(input) {
    const { sections, currentIndex, labelsOn, lineH, metaFrom } = input;
    const hasMeta = metaFrom > 0 && metaFrom < sections.length;
    const articleCount = hasMeta ? metaFrom : sections.length;
    const labelHeight = (s) => Math.max(RAIL_STEP, s.labelH);
    let metaBlock = 0;
    if (hasMeta) {
      metaBlock = RAIL_DIVIDER_GAP * 2;
      for (let m = metaFrom; m < sections.length; m++) {
        metaBlock += labelHeight(sections[m]) + 2;
      }
    }
    const articleH = Math.max(RAIL_STEP * 3, input.height - metaBlock);
    const articleEnd = hasMeta ? sections[metaFrom].y0 : input.total;
    const nodes = [];
    let expanded = -1;
    for (let i = 0; i < articleCount; i++) {
      const section = sections[i];
      const secEnd = i + 1 < articleCount ? sections[i + 1].y0 : articleEnd;
      const open = i === currentIndex && section.subs.length > 0;
      if (open) {
        expanded = i;
        nodes.push({ section: i, sub: null, y0: section.y0, y1: Math.max(section.y0, section.subs[0].y0), len: 0, labeled: false, top: 0, h: 0 });
        section.subs.forEach((sub, k) => {
          nodes.push({ section: i, sub: k, y0: sub.y0, y1: sub.y1, len: 0, labeled: false, top: 0, h: 0 });
        });
      } else {
        nodes.push({ section: i, sub: null, y0: section.y0, y1: secEnd, len: 0, labeled: false, top: 0, h: 0 });
      }
    }
    const n = nodes.length;
    const tickMin = Math.max(1, Math.min(5, Math.floor(articleH / Math.max(1, n))));
    const minH = Math.ceil(lineH) + 2;
    let remaining = articleH - n * tickMin;
    nodes.forEach((node) => {
      node.len = Math.max(0, node.y1 - node.y0);
    });
    if (labelsOn) {
      const distance = (node) => {
        const d = Math.abs(node.section - currentIndex);
        return d === 0 ? 0 : d === 1 ? 1 : 2;
      };
      nodes.slice().sort((a, b) => distance(a) - distance(b) || b.len - a.len).forEach((node) => {
        if (minH - tickMin <= remaining) {
          node.labeled = true;
          remaining -= minH - tickMin;
        }
      });
    }
    let base = 0;
    let sumLen = 0;
    nodes.forEach((node) => {
      base += node.labeled ? minH : tickMin;
      sumLen += node.len;
    });
    const leftover = Math.max(0, articleH - base);
    let y = 0;
    nodes.forEach((node) => {
      const h = (node.labeled ? minH : tickMin) + (sumLen > 0 ? leftover * node.len / sumLen : leftover / Math.max(1, n));
      node.top = y;
      node.h = h;
      node.lines = Math.max(1, Math.floor(h / lineH));
      y += h;
    });
    let groupTop = null;
    if (hasMeta) {
      let my = articleH + RAIL_DIVIDER_GAP;
      groupTop = my;
      my += RAIL_DIVIDER_GAP;
      for (let k = metaFrom; k < sections.length; k++) {
        const meta = sections[k];
        const mh = labelHeight(meta);
        nodes.push({ section: k, sub: null, y0: meta.y0, y1: meta.y1, len: Math.max(0, meta.y1 - meta.y0), labeled: true, top: my, h: mh });
        my += mh + 2;
      }
    }
    return { nodes, expanded, groupTop };
  }

  // src/app/outlineRail.ts
  var STORAGE_TOC_W = "wm-toc-w";
  var STORAGE_TOC_PIN = "wm-toc-pin";
  var RailModel = class {
    constructor(port) {
      this.port = port;
      this.sections = [];
      this.metaFrom = -1;
      this.total = 0;
      this.layout = null;
      this.currentIndex = 0;
      this.open = false;
      this.pinned = false;
      this.hover = false;
      this.resizing = false;
      this.roomy = false;
      this.labelsOn = false;
      this.hoverTimer = 0;
      this.overMeta = false;
      this.scheduled = false;
      this.listenersAdded = false;
      this.built = false;
      this.pinPref = port.storageGet(STORAGE_TOC_PIN) !== "0";
    }
    /* ── section model ─────────────────────────────────────────────────── */
    build(root4) {
      if (this.port.alreadyBuilt()) {
        return;
      }
      const seeds = this.port.collect(root4);
      if (seeds.length < 2) {
        this.sections = [];
        return;
      }
      const metaFrom = backMatterStart(seeds.map((s) => s.id));
      this.metaFrom = metaFrom > 0 ? metaFrom : -1;
      this.sections = seeds.map((s, i) => ({
        id: s.id,
        label: s.label,
        y0: 0,
        y1: 0,
        subs: s.subs.map((sub) => ({ id: sub.id, label: sub.label, y0: 0, y1: 0 })),
        meta: metaFrom > 0 && i >= metaFrom
      }));
      this.port.mount(seeds, this.metaFrom, this.handlers);
      this.built = true;
      this.layoutOutline();
    }
    layoutOutline() {
      if (!this.sections.length || !this.built) {
        return;
      }
      const m = this.port.measurePage();
      const total = Math.max(1, m.total);
      const bounds = sectionBounds(m.tops, total);
      this.sections.forEach((section, i) => {
        const b = bounds[i];
        section.y0 = b.y0;
        section.y1 = b.y1;
      });
      this.sections.forEach((section, i) => {
        const sb = subBounds(m.subTops[i] || [], section);
        section.subs.forEach((sub, k) => {
          const b = sb[k];
          sub.y0 = b.y0;
          sub.y1 = b.y1;
        });
      });
      this.total = total;
      this.placeLabels();
      this.layoutRailSlots();
      this.updateOutline(true);
    }
    // Titles sit beside their ticks. They only show where the gutter is wide enough
    // to hold them (and the panel isn't pinned).
    placeLabels() {
      if (!this.sections.length || !this.built) {
        return;
      }
      const room = labelRoom(this.port.contentLeft());
      const show = showLabels(this.roomy, this.pinned, room);
      this.labelsOn = show;
      this.port.setLabelsOn(show, Math.floor(room));
      if (!show || !this.total) {
        return;
      }
      this.layoutRailSlots();
    }
    layoutRailSlots() {
      if (!this.sections.length || !this.built || !this.total) {
        return;
      }
      const rail = this.port.measureRail();
      const sections = this.sections.map((s, i) => ({
        y0: s.y0,
        y1: s.y1,
        subs: s.subs.map((sub) => ({ y0: sub.y0, y1: sub.y1 })),
        labelH: rail.labelHeights[i] || 0
      }));
      this.layout = layoutRail({
        sections,
        height: rail.height,
        total: this.total,
        currentIndex: this.currentIndex,
        labelsOn: this.labelsOn,
        lineH: rail.lineH,
        metaFrom: this.metaFrom
      });
      this.port.applyRail(this.layout);
    }
    updateOutline(force) {
      if (!this.sections.length || !this.total) {
        return;
      }
      const v = this.port.viewport();
      const maxScroll = v.scrollHeight - v.height;
      const { line, probe } = readingPoint(v.scrollY, v.height, maxScroll);
      const index = currentSectionIndex(this.sections.map((s) => s.y0), probe, v.scrollY, maxScroll);
      const changed = index !== this.currentIndex;
      if (changed || force) {
        this.currentIndex = index;
        this.updateHandleLabel();
      }
      if (changed && this.layout) {
        this.layoutRailSlots();
      }
      const current = this.sections[index];
      const curSub = currentSubIndex(current.subs.map((s) => s.y0), probe);
      const expanded = !!this.layout && this.layout.expanded === index;
      const nodes = this.layout ? this.layout.nodes : [];
      this.port.applyTicks(nodes.map((node) => ({
        ref: { section: node.section, sub: node.sub },
        pct: formatPercent(tickProgress(line, node.y0, node.y1)),
        current: node.section === index && (node.sub !== null ? curSub === node.sub : !expanded || curSub < 0)
      })), force);
    }
    updateHandleLabel() {
      const section = this.sections[this.currentIndex];
      if (!section || !this.built) {
        return;
      }
      this.port.setHandleLabel(section.label, this.pinFits() && !this.pinned);
    }
    goToSection(index, options) {
      const section = this.sections[index];
      if (!section) {
        return;
      }
      this.port.scrollToY(scrollTop(section.y0, index === 0));
      this.port.replaceHash(index === 0 ? null : section.id);
      if (options && options.focus) {
        this.port.focusHeading({ section: index, sub: null });
      }
    }
    goToSub(ref) {
      const sub = this.sections[ref.section].subs[ref.sub];
      this.port.scrollToY(scrollTop(sub.y0, false));
      this.port.replaceHash(sub.id);
    }
    stepSection(direction) {
      if (!this.sections.length) {
        return;
      }
      const target = stepTarget(this.sections.map((s) => s.y0), this.port.viewport().scrollY, direction);
      if (target >= 0) {
        this.goToSection(target, { focus: true });
      }
    }
  };

  // src/app/outlineEvents.ts
  var RailEvents = class extends RailModel {
    /* ── the rail's events ─────────────────────────────────────────────── */
    // Positions change with the window, with images loading and with anything that
    // grows or shrinks the page; remeasure on each, coalesced to one frame.
    remeasure() {
      if (this.scheduled) {
        return;
      }
      this.scheduled = true;
      this.port.frame(() => {
        this.scheduled = false;
        this.layoutOutline();
      });
    }
    scrolled() {
      this.updateOutline(false);
    }
    nodeFor(ref) {
      const nodes = this.layout ? this.layout.nodes : [];
      return nodes.find((n) => n.section === ref.section && n.sub === ref.sub) || null;
    }
    // The hover title for a tick. Not needed where its title is already printed beside it.
    showTip(ref) {
      if (!ref) {
        return;
      }
      const node = this.nodeFor(ref);
      const rect = this.port.tickRect(ref);
      if (!node || !rect) {
        return;
      }
      if (this.labelsOn && node.labeled) {
        return;
      }
      const section = this.sections[ref.section];
      const text = ref.sub !== null ? section.subs[ref.sub].label : section.label;
      this.port.showTip(text, tipTop(rect.top, rect.height, this.port.viewport().height), ref);
    }
    tickOver(ref, onMetaGroup) {
      const onMeta = !!ref && this.sections[ref.section].meta || onMetaGroup;
      this.showTip(ref);
      this.setOverMeta(onMeta);
    }
    tickLeave() {
      this.port.hideTip();
      this.setOverMeta(false);
    }
    tickClick(ref) {
      if (ref.sub !== null) {
        this.goToSub(ref);
      } else {
        this.goToSection(ref.section);
      }
    }
    // Moving onto the back-matter block expands it into the full outline
    setOverMeta(over) {
      if (over === this.overMeta) {
        return;
      }
      this.overMeta = over;
      this.hover = over;
      this.port.cancel(this.hoverTimer);
      if (over) {
        this.hoverTimer = this.port.after(HOVER_OPEN_MS, () => this.setOutlineOpen(true));
      } else {
        this.scheduleOutlineClose();
      }
    }
    handleFocus() {
      this.showTip({ section: this.currentIndex, sub: null });
    }
    handleBlur() {
      this.port.hideTip();
    }
    // Where the outline fits beside the text, the button pins it; otherwise it
    // opens and closes the overlay.
    handleClick() {
      if (this.pinFits()) {
        this.port.cancel(this.hoverTimer);
        this.setPinned(true);
        this.port.focusOutlinePanel();
      } else {
        this.setOutlineOpen(!this.open, { focus: true });
      }
    }
    handleEnter() {
      this.hover = true;
      this.port.cancel(this.hoverTimer);
      this.hoverTimer = this.port.after(HOVER_OPEN_MS, () => this.setOutlineOpen(true));
    }
    handleLeave() {
      this.hover = false;
      this.port.cancel(this.hoverTimer);
      this.scheduleOutlineClose();
    }
  };

  // src/app/outlineOpen.ts
  var PanelOpen = class extends RailEvents {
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
      this.port.hideTip();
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
    scheduleOutlineClose() {
      this.port.cancel(this.hoverTimer);
      this.hoverTimer = this.port.after(HOVER_CLOSE_MS, () => {
        if (!this.open || this.hover || this.resizing || this.port.focusInsideOutline()) {
          return;
        }
        this.setOutlineOpen(false);
      });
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
    panelEnter() {
      this.hover = true;
      this.port.cancel(this.hoverTimer);
    }
    panelLeave() {
      this.hover = false;
      this.scheduleOutlineClose();
    }
    panelFocusOut() {
      this.port.after(0, () => {
        if (this.open && !this.port.focusInsideOutline() && !this.hover && !this.resizing) {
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
      this.updateHandleLabel();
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
      const clamped = clampPanelWidth(px, this.pinned, this.gutterPx());
      this.port.applyTocWidth(remString(clamped, this.port.rem()));
      this.positionTocElements();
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
      this.placeLabels();
      const rect = this.port.panelRect();
      this.port.setOverlay(!!rect && needsOverlay(this.open, this.pinned, rect.right, this.port.contentLeft()));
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
      const roomy = shouldUseRoomyToc(this.port.viewportWidth());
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
      const from = backMatterStart(this.port.tocLevel1Ids());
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
    relayout: () => {
      if (controller) {
        controller.layoutOutline();
      }
    },
    onPinChange: (listener) => {
      pinListeners.push(listener);
    }
  };
  function initOutline(root4, port) {
    if (!controller || !port.alreadyBuilt()) {
      controller = new Controller(port);
    }
    controller.build(root4);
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
    },
    hasSections: () => outlineApi.hasSections()
  };
  function init() {
    const root4 = getArticleRoot();
    if (!root4 || document.documentElement.dataset[ROOT_FLAG]) {
      return;
    }
    document.documentElement.dataset[ROOT_FLAG] = "true";
    const minutes = initReadingTime(root4);
    initMarginaliaToggle();
    initHeadingCopyLinks(root4);
    initReferences(root4);
    initBibliographies(root4, (li) => buildRefCard(li, li));
    initQuietCitations(root4);
    initMarginHoverCards(root4);
    initMarginaliaCards(root4);
    initMarginFigures();
    outlineApi.onPinChange(fitMarginFigures);
    initInlineTags(root4);
    initOutline(root4, createOutlinePort());
    initArticleEnd(root4, minutes, outline);
    initKeyboardShortcuts(outline);
    initVectorToc();
  }
  initBannerKiller();
  onReady(() => {
    sweepBannerTop();
    init();
  });
})();
