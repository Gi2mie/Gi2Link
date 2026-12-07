(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const translations = JSON.parse($("page-translations").textContent);
  const languagePicker = $("language-picker");
  const languageTrigger = $("site-language");
  const languageMenu = $("language-options");
  const languageOptions = Array.from(languageMenu.querySelectorAll("button"));
  const languageLabels = new Map(languageOptions
    .filter((option) => option.dataset.short)
    .map((option) => [option.dataset.language, option.dataset.short]));
  const languageStorageKey = "gi2mie.language";
  let language = "en";

  function browserLanguage() {
    const preferred = navigator.language || navigator.languages?.[0] || "";
    const [base, ...subtags] = preferred.toLowerCase().split("-");
    if (base === "zh") {
      if (subtags.includes("hans")) return "zh-Hans";
      if (subtags.some((tag) => ["hant", "tw", "hk", "mo"].includes(tag))) return "en";
      return "zh-Hans";
    }
    return languageLabels.has(base) ? base : "en";
  }

  function savedLanguage() {
    try {
      const saved = localStorage.getItem(languageStorageKey);
      if (languageLabels.has(saved)) return saved;
    } catch {
      // The browser can block storage for local files or in private mode.
    }
    return "auto";
  }

  const readText = (key) => translations[language][key];

  function applyText(binding, write) {
    for (const element of document.querySelectorAll("[" + binding + "]")) {
      const value = readText(element.getAttribute(binding));
      if (value !== undefined) write(element, value);
    }
  }

  const tabs = $("link-tabs");
  const linkTabs = Array.from(tabs.querySelectorAll("[role=tab]"));
  const linkPanels = linkTabs.map((tab) => $(tab.getAttribute("aria-controls")));
  const linksContent = document.querySelector(".link-panels");
  const contactSection = linksContent.querySelector(".contact-section");
  function activateTab(activeIndex) {
    linkTabs.forEach((tab, index) => {
      const selected = index === activeIndex;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      linkPanels[index].inert = !selected;
    });
  }

  linkTabs.forEach((tab, index) => {
    const panel = linkPanels[index];
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    tab.addEventListener("click", () => activateTab(index));
  });

  tabs.addEventListener("keydown", (event) => {
    const index = linkTabs.indexOf(event.target);
    if (index < 0) return;
    let next;
    switch (event.key) {
      case "ArrowLeft": next = (index + linkTabs.length - 1) % linkTabs.length; break;
      case "ArrowRight": next = (index + 1) % linkTabs.length; break;
      case "Home": next = 0; break;
      case "End": next = linkTabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    activateTab(next);
    linkTabs[next].focus();
  });

  activateTab(0);
  tabs.hidden = false;

  const linksObserver = new ResizeObserver(() => {
    const tallestPanel = Math.max(...linkPanels.map((panel) => panel.getBoundingClientRect().height));
    const contactHeight = contactSection.getBoundingClientRect().height + parseFloat(getComputedStyle(contactSection).marginTop);
    linksContent.style.minHeight = `${tallestPanel + contactHeight}px`;
  });
  for (const element of [...linkPanels, contactSection]) linksObserver.observe(element);

  const veilHeading = document.querySelector(".veil-heading");
  const veilTagline = veilHeading.querySelector(".veil-tagline");
  const taglineObserver = new ResizeObserver(() => {
    const heading = veilHeading.getBoundingClientRect();
    const tagline = veilTagline.getBoundingClientRect();
    veilTagline.classList.toggle("is-too-wide", tagline.right > heading.right);
  });
  taglineObserver.observe(veilHeading);
  taglineObserver.observe(veilTagline);

  const contact = $("contact-button");
  const contactUrl = new URL(contact.href);

  function applyLanguage(preference) {
    language = preference === "auto" ? browserLanguage() : preference;
    document.documentElement.lang = language;
    $("language-label").textContent = languageLabels.get(language);
    for (const option of languageOptions) {
      option.setAttribute("aria-pressed", String(option.dataset.language === preference));
    }

    applyText("data-text", (element, value) => { element.textContent = value; });
    for (const attribute of ["aria-label", "title", "content"]) {
      applyText("data-text-" + attribute, (element, value) => element.setAttribute(attribute, value));
    }
    contactUrl.searchParams.set("su", readText("contact.subject"));
    contactUrl.searchParams.set("body", readText("contact.body"));
    contact.href = contactUrl.href;
  }

  applyLanguage(savedLanguage());
  languagePicker.hidden = false;

  function setLanguageMenu(open) {
    languageMenu.hidden = !open;
    languageTrigger.setAttribute("aria-expanded", String(open));
  }

  languageTrigger.addEventListener("click", () => setLanguageMenu(languageMenu.hidden));
  languagePicker.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !languagePicker.contains(event.relatedTarget)) setLanguageMenu(false);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!languageMenu.hidden && !languagePicker.contains(event.target)) setLanguageMenu(false);
  });
  languagePicker.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !languageMenu.hidden) {
      event.preventDefault();
      setLanguageMenu(false);
      languageTrigger.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    event.preventDefault();
    const current = languageOptions.indexOf(event.target);
    const last = languageOptions.length - 1;
    const next = event.key === "ArrowDown"
      ? (current + 1) % languageOptions.length
      : (current <= 0 ? last : current - 1);
    setLanguageMenu(true);
    languageOptions[next].focus();
  });
  for (const option of languageOptions) {
    option.addEventListener("click", () => {
      const preference = option.dataset.language;
      applyLanguage(preference);
      setLanguageMenu(false);
      languageTrigger.focus();
      try {
        if (preference === "auto") localStorage.removeItem(languageStorageKey);
        else localStorage.setItem(languageStorageKey, preference);
      } catch {
        // Language switching still works for the current page.
      }
    });
  }

  const dialog = $("share-dialog");
  const shareUrl = $("share-url");
  const shareQr = $("share-qr");
  const shareNote = $("share-note");
  const shareStatus = $("share-status");

  function getShareUrl() {
    if (!/^https?:$/.test(location.protocol)) return "";
    const url = new URL(location.href);
    url.hash = "";
    return url.href;
  }

  function renderShareQr(url) {
    const code = window.makeQrCode(url);
    const margin = 4;
    const modules = code.getModuleCount();
    const size = modules + margin * 2;
    const squares = [];
    for (let row = 0; row < modules; row++) {
      for (let column = 0; column < modules; column++) {
        if (code.isDark(row, column)) squares.push(`M${column + margin} ${row + margin}h1v1h-1z`);
      }
    }
    shareQr.setAttribute("viewBox", `0 0 ${size} ${size}`);
    shareQr.querySelector("path").setAttribute("d", squares.join(""));
  }

  const shareButton = document.querySelector(".share-button");
  shareButton.addEventListener("click", () => {
    const url = getShareUrl();
    shareUrl.value = url;
    shareStatus.textContent = "";
    shareQr.setAttribute("hidden", "");
    $("share-link").hidden = !url;
    shareNote.hidden = true;
    if (url) {
      try {
        renderShareQr(url);
        shareQr.removeAttribute("hidden");
      } catch {
        shareNote.textContent = readText("text.share.qrUnavailable");
        shareNote.hidden = false;
      }
    } else {
      shareNote.textContent = readText("text.share.offline");
      shareNote.hidden = false;
    }
    dialog.showModal();
  });
  shareButton.hidden = false;

  $("close-share").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  });

  shareUrl.addEventListener("click", () => shareUrl.select());
  $("copy-link").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(shareUrl.value);
    } catch {
      shareUrl.focus();
      shareUrl.select();
      if (!document.execCommand("copy")) {
        shareStatus.textContent = readText("text.share.copyManually");
        return;
      }
      $("copy-link").focus();
    }
    shareStatus.textContent = readText("text.share.copied");
  });

  const pageLoaded = document.readyState === "complete"
    ? Promise.resolve()
    : new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
  const pageReady = pageLoaded.then(() => document.fonts?.ready);
  Promise.allSettled([loaderMinimum, pageReady]).then(endLoading);
})();
