"use strict";

const DICTIONARY_KEY = "dictionary";
const SETTINGS_KEYS = ["targetLang", "apiKey"];
const MAX_ENTRIES = 500;
const DEFAULT_TARGET_LANG = "en";

async function getSettings() {
  const stored = await browser.storage.local.get(SETTINGS_KEYS);
  return {
    targetLang: stored.targetLang || DEFAULT_TARGET_LANG,
    apiKey: stored.apiKey || "",
  };
}

async function getDictionary() {
  const stored = await browser.storage.local.get(DICTIONARY_KEY);
  const dict = stored[DICTIONARY_KEY];
  const words = Array.isArray(dict?.words) ? dict.words : [];
  return words.slice().sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
}

function upsertWord(words, word, translation, pageUrl) {
  const normalized = word.trim().toLowerCase();
  const page = pageUrl || "";
  const now = Date.now();
  const existing = words.findIndex(
    (e) =>
      e.word.trim().toLowerCase() === normalized &&
      (e.pageUrl || "") === page
  );
  const entry = {
    word: word.trim(),
    translation: translation.trim(),
    pageUrl: page,
    addedAt: now,
  };
  let next;
  if (existing >= 0) {
    next = [...words];
    next[existing] = entry;
  } else {
    next = [entry, ...words];
  }
  next.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  if (next.length > MAX_ENTRIES) {
    return next.slice(0, MAX_ENTRIES);
  }
  return next;
}

function removeWordFromList(words, word, pageUrl) {
  const normalized = word.trim().toLowerCase();
  const page = pageUrl || "";
  return words.filter(
    (e) =>
      !(
        e.word.trim().toLowerCase() === normalized &&
        (e.pageUrl || "") === page
      )
  );
}

async function translateOpenL(word, targetLang, apiKey) {
  if (!apiKey) {
    throw new Error("OpenL Translate (RapidAPI) requires an API key.");
  }
  const trimmedKey = String(apiKey).trim().replace(/[\r\n]+/g, "");
  const url = "https://openl-translate.p.rapidapi.com/translate";
  const body = JSON.stringify({
    target_lang: targetLang,
    text: word,
  });

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.setRequestHeader("x-rapidapi-host", "openl-translate.p.rapidapi.com");
    xhr.setRequestHeader("x-rapidapi-key", trimmedKey);
    xhr.responseType = "text";
    xhr.onload = () => {
      const text = xhr.responseText || "";
      if (xhr.status !== 200) {
        const errMsg =
          text.indexOf("API") !== -1 && text.indexOf("ключ") !== -1
            ? "RapidAPI may block requests from extensions. Re-paste your API key in options and try again."
            : text || `OpenL Translate error: ${xhr.status}`;
        return reject(new Error(errMsg));
      }
      let data;
      try {
        data = JSON.parse(text);
      } catch (_) {
        return reject(new Error(text || "Invalid response"));
      }
      const translatedText = data?.translatedText;
      if (translatedText === undefined || translatedText === null) {
        return reject(new Error("No translatedText in response"));
      }
      resolve(String(translatedText));
    };
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.send(body);
  });
}

browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "translateAndAdd") {
    const word = typeof message.word === "string" ? message.word.trim() : "";
    const pageUrl = typeof message.pageUrl === "string" ? message.pageUrl : "";
    if (!word) {
      sendResponse({ success: false, error: "Empty word" });
      return true;
    }
    (async () => {
      try {
        const settings = await getSettings();
        const translation = await translateOpenL(
          word,
          settings.targetLang,
          settings.apiKey
        );
        const words = await getDictionary();
        const updated = upsertWord(words, word, translation, pageUrl);
        await browser.storage.local.set({
          [DICTIONARY_KEY]: { words: updated },
        });
        return sendResponse({
          success: true,
          translation,
          word: word.trim(),
        });
      } catch (err) {
        return sendResponse({
          success: false,
          error: err.message || String(err),
        });
      }
    })();
    return true;
  }
  if (message.type === "removeWord") {
    const word =
      typeof message.word === "string" ? message.word.trim() : "";
    const pageUrl =
      typeof message.pageUrl === "string" ? message.pageUrl : "";
    (async () => {
      try {
        const words = await getDictionary();
        const updated = removeWordFromList(words, word, pageUrl);
        await browser.storage.local.set({
          [DICTIONARY_KEY]: { words: updated },
        });
        return sendResponse({ success: true });
      } catch (err) {
        return sendResponse({
          success: false,
          error: err.message || String(err),
        });
      }
    })();
    return true;
  }
  if (message.type === "getDictionary") {
    getDictionary()
      .then((words) => sendResponse({ success: true, words }))
      .catch((err) =>
        sendResponse({ success: false, error: err.message || String(err) })
      );
    return true;
  }
  return false;
});
