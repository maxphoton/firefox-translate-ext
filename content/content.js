"use strict";

(function () {
  const HINT_CLASS = "fire-translate-hint";
  const PANEL_CLASS = "fire-translate-panel";
  const PANEL_TAB_CLASS = "fire-translate-panel-tab";

  let hintEl = null;
  let panelEl = null;
  let panelTabEl = null;
  let panelCollapsed = false;
  let currentTheme = "light";
  const THEME_DARK = "fire-translate-hint--dark";
  const PANEL_DARK = "fire-translate-panel--dark";
  const TAB_DARK = "fire-translate-panel-tab--dark";

  function applyThemeToUI(theme) {
    currentTheme = theme || "light";
    const isDark = currentTheme === "dark";
    if (hintEl) {
      hintEl.classList.toggle(THEME_DARK, isDark);
    }
    if (panelEl) {
      panelEl.classList.toggle(PANEL_DARK, isDark);
    }
    if (panelTabEl) {
      panelTabEl.classList.toggle(TAB_DARK, isDark);
    }
    if (trainingContainerEl) {
      trainingContainerEl.classList.toggle("fire-translate-training--dark", isDark);
    }
  }

  function getSelectionText() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const text = sel.toString().trim();
    return text.length > 0 ? text : null;
  }

  function showHint(clientX, clientY) {
    if (!hintEl) {
      hintEl = document.createElement("div");
      hintEl.className = HINT_CLASS;
      hintEl.classList.toggle(THEME_DARK, currentTheme === "dark");
      hintEl.textContent = "Add to dictionary";
      hintEl.addEventListener("click", onHintClick);
      document.body.appendChild(hintEl);
    }
    hintEl.style.left = `${clientX}px`;
    hintEl.style.top = `${clientY}px`;
    hintEl.style.display = "block";
    hintEl.textContent = "Add to dictionary";
    hintEl.classList.remove(HINT_CLASS + "--loading");
  }

  function hideHint() {
    if (hintEl) {
      hintEl.style.display = "none";
    }
  }

  function setHintLoading() {
    if (hintEl) {
      hintEl.textContent = "Translating…";
      hintEl.classList.add(HINT_CLASS + "--loading");
    }
  }

  function onHintClick(e) {
    e.preventDefault();
    e.stopPropagation();
    const word = getSelectionText();
    if (!word) return;
    setHintLoading();
    const pageUrl = window.location.href || "";
    browser.runtime
      .sendMessage({ type: "translateAndAdd", word, pageUrl })
      .then((res) => {
        hideHint();
        if (res && res.success) {
          refreshPanel();
        } else {
          const msg = (res && res.error) ? res.error : (res ? "Translation failed (no error message)" : "Translation failed (no response)");
          showToast(msg);
        }
      })
      .catch((err) => {
        hideHint();
        const errMsg = err && (err.message || err.toString) ? (err.message || err.toString()) : String(err);
        const isConnectionError = /receiving end does not exist|could not establish connection/i.test(errMsg);
        const msg = isConnectionError
          ? "Extension connection lost. Refresh this page (F5) and try again."
          : "Translation failed: " + (errMsg || "unknown error");
        showToast(msg);
      });
  }

  function showToast(message) {
    const el = document.createElement("div");
    el.className = "fire-translate-toast";
    el.textContent = message;
    el.style.cssText =
      "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);max-width:90vw;width:max-content;padding:10px 16px;background:#333;color:#fff;border-radius:8px;font-size:13px;z-index:2147483647;font-family:system-ui,sans-serif;word-wrap:break-word;";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 5000);
  }

  function onSelectionChange() {
    const text = getSelectionText();
    if (text) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const rect = sel.getRangeAt(0).getBoundingClientRect();
        showHint(rect.left, rect.bottom + 4);
      }
    } else {
      hideHint();
    }
  }

  function handleClickOutsideHint(e) {
    if (hintEl && hintEl.contains(e.target)) return;
    hideHint();
  }

  function escapeCsvField(str) {
    const s = String(str == null ? "" : str);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function exportToCsv() {
    browser.runtime.sendMessage({ type: "getDictionary" }).then((res) => {
      if (!res || !res.success || !Array.isArray(res.words)) {
        return;
      }
      const rows = [["word", "translation", "page"]];
      for (const e of res.words) {
        rows.push([
          escapeCsvField(e.word),
          escapeCsvField(e.translation),
          escapeCsvField(e.pageUrl != null ? e.pageUrl : ""),
        ]);
      }
      const csv = rows.map((row) => row.join(",")).join("\r\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "fire-translate-dictionary.csv";
      a.click();
      URL.revokeObjectURL(url);
    }).catch(() => {});
  }

  function createPanel() {
    if (panelEl) return panelEl;
    panelEl = document.createElement("div");
    panelEl.className = PANEL_CLASS;
    panelEl.innerHTML =
      '<div class="fire-translate-panel__header">' +
      '<h2 class="fire-translate-panel__title">Dictionary</h2>' +
      '<div class="fire-translate-panel__header-actions">' +
      '<button type="button" class="fire-translate-panel__export" aria-label="Export to CSV">Export CSV</button>' +
      '<button type="button" class="fire-translate-panel__toggle" aria-label="Collapse">Hide</button>' +
      "</div></div>" +
      '<ul class="fire-translate-panel__list"></ul>';
    const toggleBtn = panelEl.querySelector(".fire-translate-panel__toggle");
    toggleBtn.addEventListener("click", togglePanel);
    panelEl.querySelector(".fire-translate-panel__export").addEventListener("click", exportToCsv);
    document.body.appendChild(panelEl);

    panelTabEl = document.createElement("div");
    panelTabEl.className = `${PANEL_TAB_CLASS} fire-translate-panel-tab--hidden`;
    panelTabEl.textContent = "Dictionary";
    panelTabEl.setAttribute("aria-label", "Show dictionary panel");
    panelTabEl.addEventListener("click", togglePanel);
    document.body.appendChild(panelTabEl);

    return panelEl;
  }

  function togglePanel() {
    panelCollapsed = !panelCollapsed;
    if (panelEl) {
      panelEl.classList.toggle("fire-translate-panel--collapsed", panelCollapsed);
    }
    if (panelTabEl) {
      panelTabEl.classList.toggle("fire-translate-panel-tab--hidden", !panelCollapsed);
    }
  }

  function pageLabel(pageUrl) {
    if (!pageUrl) return "Other";
    try {
      const u = new URL(pageUrl);
      return u.hostname || u.origin || pageUrl.slice(0, 40) + (pageUrl.length > 40 ? "…" : "");
    } catch (_) {
      return pageUrl.slice(0, 40) + (pageUrl.length > 40 ? "…" : "") || "Other";
    }
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  let trainingState = null;
  let trainingContainerEl = null;

  function endTraining() {
    const listEl = document.querySelector(".fire-translate-panel__list");
    if (listEl) listEl.style.display = "";
    if (trainingContainerEl && trainingContainerEl.parentNode) {
      trainingContainerEl.remove();
    }
    trainingContainerEl = null;
    trainingState = null;
  }

  function runConfetti() {
    if (!panelEl) return;
    const overlay = document.createElement("div");
    overlay.className = "fire-translate-confetti-overlay";
    const colors = ["#e74c3c", "#3498db", "#2ecc71", "#f1c40f", "#9b59b6", "#1abc9c", "#e67e22"];
    const count = 60;
    for (let i = 0; i < count; i++) {
      const p = document.createElement("div");
      p.className = "fire-translate-confetti-particle";
      p.style.left = Math.random() * 100 + "%";
      p.style.top = -10 + Math.random() * 20 + "%";
      p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      p.style.width = (4 + Math.random() * 6) + "px";
      p.style.height = p.style.width;
      p.style.animationDelay = Math.random() * 0.5 + "s";
      p.style.animationDuration = (2.5 + Math.random() * 1.5) + "s";
      overlay.appendChild(p);
    }
    panelEl.appendChild(overlay);
    setTimeout(() => {
      if (overlay.parentNode) overlay.remove();
    }, 4000);
  }

  function showTrainingResults() {
    if (!trainingContainerEl || !trainingState) return;
    const correct = trainingState.results.filter((r) => r.correct).length;
    const total = trainingState.results.length;
    const wrongList = [];
    trainingState.results.forEach((r, i) => {
      if (!r.correct) {
        const card = trainingState.words[i];
        const expected = trainingState.directions[i] === "originalToTranslation" ? card.translation : card.word;
        wrongList.push(escapeHtml(card.word) + " → " + escapeHtml(expected));
      }
    });
    let wrongHtml = "";
    if (wrongList.length > 0) {
      wrongHtml = '<p class="fire-translate-training-wrong">Wrong: ' + wrongList.join(", ") + "</p>";
    }
    trainingContainerEl.innerHTML =
      '<div class="fire-translate-training-results">' +
      '<h3 class="fire-translate-training-results-title">Results</h3>' +
      '<p class="fire-translate-training-results-score">' + correct + " / " + total + " correct</p>" +
      wrongHtml +
      '<button type="button" class="fire-translate-training-back">Back to dictionary</button>' +
      "</div>";
    trainingContainerEl.querySelector(".fire-translate-training-back").addEventListener("click", endTraining);
    runConfetti();
  }

  function renderTrainingCard() {
    if (!trainingContainerEl || !trainingState) return;
    const idx = trainingState.currentIndex;
    const total = trainingState.words.length;
    const card = trainingState.words[idx];
    const dir = trainingState.directions[idx];
    const isOriginalToTranslation = dir === "originalToTranslation";
    const promptText = isOriginalToTranslation
      ? "What is the translation of **" + escapeHtml(card.word) + "**?"
      : "What is the original word for **" + escapeHtml(card.translation) + "**?";
    const promptHtml = promptText.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    trainingContainerEl.innerHTML =
      "<div class=\"fire-translate-training-header\">" +
      "<span class=\"fire-translate-training-title\">Training</span>" +
      "<button type=\"button\" class=\"fire-translate-training-close\" aria-label=\"Close\">×</button>" +
      "</div>" +
      "<p class=\"fire-translate-training-progress\">" + (idx + 1) + " / " + total + "</p>" +
      "<p class=\"fire-translate-training-prompt\">" + promptHtml + "</p>" +
      "<input type=\"text\" class=\"fire-translate-training-input\" autocomplete=\"off\" placeholder=\"Your answer\">" +
      "<button type=\"button\" class=\"fire-translate-training-submit\">Submit</button>";
    const inputEl = trainingContainerEl.querySelector(".fire-translate-training-input");
    const submitBtn = trainingContainerEl.querySelector(".fire-translate-training-submit");
    trainingContainerEl.querySelector(".fire-translate-training-close").addEventListener("click", endTraining);
    function onSubmit() {
      const userAnswer = (inputEl.value || "").trim().toLowerCase();
      const correctAnswer = isOriginalToTranslation ? (card.translation || "").trim().toLowerCase() : (card.word || "").trim().toLowerCase();
      const correct = userAnswer === correctAnswer;
      trainingState.results.push({ correct });
      trainingState.currentIndex++;
      if (trainingState.currentIndex >= trainingState.words.length) {
        showTrainingResults();
      } else {
        renderTrainingCard();
      }
    }
    submitBtn.addEventListener("click", onSubmit);
    inputEl.addEventListener("keydown", (e) => { if (e.key === "Enter") onSubmit(); });
    inputEl.focus();
  }

  function startTraining(words) {
    if (!words || words.length === 0) return;
    const listEl = document.querySelector(".fire-translate-panel__list");
    if (!listEl || !panelEl) return;
    const shuffled = shuffleArray(words);
    const directions = shuffled.map(() => Math.random() < 0.5 ? "originalToTranslation" : "translationToOriginal");
    trainingState = {
      words: shuffled,
      directions,
      currentIndex: 0,
      results: [],
    };
    listEl.style.display = "none";
    trainingContainerEl = document.createElement("div");
    trainingContainerEl.className = "fire-translate-training";
    if (panelEl.classList.contains(PANEL_DARK)) {
      trainingContainerEl.classList.add("fire-translate-training--dark");
    }
    panelEl.appendChild(trainingContainerEl);
    renderTrainingCard();
  }

  function renderPanelList(words) {
    const listEl = document.querySelector(".fire-translate-panel__list");
    if (!listEl) return;
    if (!words || words.length === 0) {
      listEl.innerHTML =
        '<li class="fire-translate-panel__empty">No words yet. Select a word and click "Add to dictionary".</li>';
      return;
    }
    const byPage = {};
    for (const e of words) {
      const key = e.pageUrl != null ? e.pageUrl : "";
      if (!byPage[key]) byPage[key] = [];
      byPage[key].push(e);
    }
    const sortedPages = Object.keys(byPage).sort((a, b) => {
      if (!a) return 1;
      if (!b) return -1;
      return a.localeCompare(b);
    });
    let html = "";
    for (const pageKey of sortedPages) {
      const label = pageLabel(pageKey);
      const groupWords = byPage[pageKey];
      const pageKeyEscaped = escapeHtml(pageKey || "");
      html += "<li class=\"fire-translate-panel__group\"><div class=\"fire-translate-panel__group-head\"><span class=\"fire-translate-panel__group-title\" title=\"" + pageKeyEscaped + "\">" + escapeHtml(label) + "</span><button type=\"button\" class=\"fire-translate-panel__training\" data-page-key=\"" + pageKeyEscaped + "\">Training</button></div><ul class=\"fire-translate-panel__group-list\">";
      for (const e of groupWords) {
        const pageUrl = e.pageUrl != null ? e.pageUrl : "";
        html += "<li class=\"fire-translate-panel__entry\" data-word=\"" + escapeHtml(e.word) + "\" data-page=\"" + escapeHtml(pageUrl) + "\">" +
          "<div class=\"fire-translate-panel__entry-inner\">" +
          "<div class=\"fire-translate-panel__word\">" + escapeHtml(e.word) + "</div>" +
          "<div class=\"fire-translate-panel__translation\">" + escapeHtml(e.translation) + "</div>" +
          "</div>" +
          "<button type=\"button\" class=\"fire-translate-panel__remove\" aria-label=\"Remove\">×</button>" +
          "</li>";
      }
      html += "</ul></li>";
    }
    listEl.innerHTML = html;
    listEl.querySelectorAll(".fire-translate-panel__remove").forEach((btn) => {
      btn.addEventListener("click", function () {
        const entry = this.closest(".fire-translate-panel__entry");
        if (!entry) return;
        const word = entry.getAttribute("data-word") || "";
        const pageUrl = entry.getAttribute("data-page") || "";
        browser.runtime.sendMessage({ type: "removeWord", word, pageUrl }).then(() => refreshPanel());
      });
    });
    listEl.querySelectorAll(".fire-translate-panel__training").forEach((btn) => {
      btn.addEventListener("click", function () {
        const pageKey = this.getAttribute("data-page-key");
        const groupWords = pageKey !== null ? (byPage[pageKey] || []).map(function (e) { return { word: e.word, translation: e.translation }; }) : [];
        if (groupWords.length === 0) {
          showToast("No words in this group to train.");
          return;
        }
        startTraining(groupWords);
      });
    });
  }

  function escapeHtml(s) {
    const div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
  }

  function refreshPanel() {
    browser.runtime
      .sendMessage({ type: "getDictionary" })
      .then((res) => {
        if (res && res.success && res.words) {
          renderPanelList(res.words);
        }
      })
      .catch(() => renderPanelList([]));
  }

  function init() {
    createPanel();
    refreshPanel();

    browser.storage.local.get("theme").then((stored) => {
      applyThemeToUI(stored.theme || "light");
    });

    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("mousedown", handleClickOutsideHint);

    browser.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.dictionary) {
        const words = changes.dictionary.newValue?.words;
        if (Array.isArray(words)) {
          renderPanelList(words);
        }
      }
      if (area === "local" && changes.theme) {
        applyThemeToUI(changes.theme.newValue || "light");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
