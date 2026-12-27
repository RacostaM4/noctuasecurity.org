(function () {
  "use strict";

  const STORAGE_KEY = "noctua_web_lang";
  const SUPPORTED = ["es", "en"];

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
      el.innerHTML = el.getAttribute("data-" + safeLang + "-html");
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
