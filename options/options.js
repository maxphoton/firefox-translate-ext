"use strict";

const KEYS = ["targetLang", "apiKey", "theme"];

function showMessage(text, isError = false) {
  const el = document.getElementById("message");
  if (!el) return;
  el.textContent = text;
  el.className = "message" + (isError ? " error" : "");
}

function applyTheme(theme) {
  document.body.classList.toggle("theme-dark", theme === "dark");
}

browser.storage.local.get(KEYS).then((stored) => {
  const targetLang = document.getElementById("targetLang");
  const apiKey = document.getElementById("apiKey");
  const theme = document.getElementById("theme");
  if (targetLang && stored.targetLang) targetLang.value = stored.targetLang;
  if (apiKey && stored.apiKey) apiKey.value = stored.apiKey;
  if (theme && stored.theme) theme.value = stored.theme;
  applyTheme(stored.theme || "light");
});

document.getElementById("options-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const targetLang = document.getElementById("targetLang")?.value || "en";
  const apiKey = (document.getElementById("apiKey")?.value || "").trim();
  const theme = document.getElementById("theme")?.value || "light";

  browser.storage.local
    .set({ targetLang, apiKey, theme })
    .then(() => {
      applyTheme(theme);
      showMessage("Settings saved.");
    })
    .catch((err) => {
      showMessage(err?.message || "Failed to save.", true);
    });
});
