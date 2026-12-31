(function () {
  "use strict";

  const STORAGE_KEY = "noctua_web_lang";
  const SUPPORTED = ["es", "en"];
  const ALLOWED_TAGS = new Set(["strong", "em", "code", "br", "a"]);

  function decodeHtmlEntities(text) {
    return text.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, function (match, entity) {
      if (entity === "amp") return "&";
      if (entity === "lt") return "<";
      if (entity === "gt") return ">";
      if (entity === "quot") return '"';
      if (entity === "apos") return "'";
      if (entity.startsWith("#x") || entity.startsWith("#X")) {
        const code = parseInt(entity.slice(2), 16);
        return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
      }
      if (entity.startsWith("#")) {
        const code = parseInt(entity.slice(1), 10);
        return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
      }
      return match;
    });
  }

  function isSafeHref(rawHref) {
    if (typeof rawHref !== "string") return false;
    const href = rawHref.trim();
    if (!href || /[\u0000-\u001F\u007F]/.test(href)) return false;
    if (href.startsWith("mailto:")) {
      return href.length > 7;
    }
    if (
      href === "https://noctuasecurity.org" ||
      href.startsWith("https://noctuasecurity.org/") ||
      href.startsWith("https://noctuasecurity.org?") ||
      href.startsWith("https://noctuasecurity.org#")
    ) {
      return true;
    }
    if (href.startsWith("https://github.com/RacostaM4/")) {
      return true;
    }
    return false;
  }

  function extractHref(attrStr) {
    let i = 0;
    const len = attrStr.length;
    while (i < len) {
      while (i < len && /\s/.test(attrStr[i])) i++;
      if (i >= len) break;

      const nameStart = i;
      while (i < len && !/[\s=/>]/.test(attrStr[i])) i++;
      const name = attrStr.slice(nameStart, i).toLowerCase();
      if (!name) {
        i++;
        continue;
      }

      while (i < len && /\s/.test(attrStr[i])) i++;
      let value = "";
      if (i < len && attrStr[i] === "=") {
        i++;
        while (i < len && /\s/.test(attrStr[i])) i++;
        if (i < len && (attrStr[i] === '"' || attrStr[i] === "'")) {
          const quote = attrStr[i++];
          const valStart = i;
          while (i < len && attrStr[i] !== quote) i++;
          value = attrStr.slice(valStart, i);
          if (i < len && attrStr[i] === quote) i++;
        } else {
          const valStart = i;
          while (i < len && !/[\s>]/.test(attrStr[i])) i++;
          value = attrStr.slice(valStart, i);
        }
      }

      if (name === "href") {
        return decodeHtmlEntities(value);
      }
    }
    return null;
  }

  function findTagEnd(input, start) {
    let quote = null;
    for (let i = start; i < input.length; i++) {
      const ch = input[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        return i;
      }
    }
    return -1;
  }

  function currentParent(stack) {
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i].node) return stack[i].node;
    }
    return stack[0].node;
  }

  function renderSafeRichText(container, raw) {
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    if (typeof raw !== "string" || !raw) return;

    const fragment = document.createDocumentFragment();
    const stack = [{ node: fragment, tagName: null }];
    let pos = 0;

    while (pos < raw.length) {
      const lt = raw.indexOf("<", pos);
      if (lt === -1) {
        currentParent(stack).appendChild(document.createTextNode(decodeHtmlEntities(raw.slice(pos))));
        break;
      }

      if (lt > pos) {
        currentParent(stack).appendChild(document.createTextNode(decodeHtmlEntities(raw.slice(pos, lt))));
      }

      const gt = findTagEnd(raw, lt + 1);
      if (gt === -1) {
        currentParent(stack).appendChild(document.createTextNode(decodeHtmlEntities(raw.slice(lt))));
        break;
      }

      const rawTag = raw.slice(lt + 1, gt);
      const closeMatch = /^\/\s*([a-zA-Z]+)\s*$/.exec(rawTag);
      if (closeMatch) {
        const closeName = closeMatch[1].toLowerCase();
        if (ALLOWED_TAGS.has(closeName) && closeName !== "br") {
          for (let i = stack.length - 1; i >= 1; i--) {
            if (stack[i].tagName === closeName) {
              stack.length = i;
              break;
            }
          }
        }
        pos = gt + 1;
        continue;
      }

      const openMatch = /^([a-zA-Z]+)(?:\s+([\s\S]*?))?\s*(\/?)$/.exec(rawTag);
      if (!openMatch) {
        currentParent(stack).appendChild(document.createTextNode("<"));
        pos = lt + 1;
        continue;
      }

      const tagName = openMatch[1].toLowerCase();
      const attrStr = openMatch[2] || "";
      const selfClosing = openMatch[3] === "/";
      pos = gt + 1;

      if (!ALLOWED_TAGS.has(tagName)) {
        continue;
      }

      if (tagName === "br") {
        currentParent(stack).appendChild(document.createElement("br"));
        continue;
      }

      if (tagName === "a") {
        const href = extractHref(attrStr);
        if (href && isSafeHref(href)) {
          const cleanHref = href.trim();
          const linkEl = document.createElement("a");
          linkEl.setAttribute("href", cleanHref);
          if (cleanHref.startsWith("https://")) {
            linkEl.setAttribute("rel", "noopener noreferrer");
            linkEl.setAttribute("target", "_blank");
          }
          currentParent(stack).appendChild(linkEl);
          if (!selfClosing) {
            stack.push({ node: linkEl, tagName: "a" });
          }
        } else if (!selfClosing) {
          stack.push({ node: null, tagName: "a" });
        }
        continue;
      }

      const el = document.createElement(tagName);
      currentParent(stack).appendChild(el);
      if (!selfClosing) {
        stack.push({ node: el, tagName: tagName });
      }
    }

    container.appendChild(fragment);
  }

  function getInitialLang() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && SUPPORTED.includes(saved)) return saved;
    } catch (_) {
      // Ignore storage access restrictions
    }
    return "es";
  }

  function applyLanguage(lang) {
    const safeLang = SUPPORTED.includes(lang) ? lang : "es";
    document.documentElement.lang = safeLang;

    document.querySelectorAll("[data-es][data-en]").forEach(function (el) {
      el.textContent = el.getAttribute("data-" + safeLang);
    });

    document.querySelectorAll("[data-es-html][data-en-html]").forEach(function (el) {
      renderSafeRichText(el, el.getAttribute("data-" + safeLang + "-html"));
    });

    document.querySelectorAll("[data-es-aria][data-en-aria]").forEach(function (el) {
      el.setAttribute("aria-label", el.getAttribute("data-" + safeLang + "-aria"));
    });

    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      const active = btn.dataset.lang === safeLang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const titleEl = document.querySelector("title[data-es][data-en]");
    if (titleEl) {
      document.title = titleEl.getAttribute("data-" + safeLang);
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, safeLang);
    } catch (_) {
      // Ignore storage access restrictions
    }
  }

  function initFilters() {
    const filterButtons = document.querySelectorAll(".filter-btn[data-filter]");
    const appCards = document.querySelectorAll(".app-card[data-group]");
    if (!filterButtons.length || !appCards.length) return;

    filterButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = btn.dataset.filter;
        filterButtons.forEach(function (other) {
          const active = other === btn;
          other.classList.toggle("active", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });

        appCards.forEach(function (card) {
          const show = target === "all" || card.dataset.group === target;
          card.classList.toggle("is-hidden", !show);
        });
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyLanguage(getInitialLang());

    document.querySelectorAll(".lang-btn[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyLanguage(btn.dataset.lang);
      });
    });

    initFilters();
  });
})();
