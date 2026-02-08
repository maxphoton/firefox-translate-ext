# Fire Translate – Development history

Chronological history of the extension based on development discussions. Each entry summarizes what changed, with short descriptions and pointers to the code.

---

## 1. Initial implementation

**Scope:** First working version of the extension.

- **Selection + hint:** User selects text on a page; a floating “Add to dictionary” hint appears. Only single-word selections were allowed initially.
- **Translation + storage:** Background script calls a translation API, then saves `{ word, translation }` in `browser.storage.local`. Dictionary stored as `{ words: [...] }`.
- **Dictionary panel:** Fixed sidebar on the right lists all saved entries (word → translation), scrolls with the page.
- **Options:** Target language and API key; initially supporting LibreTranslate and Google Cloud Translation.

**Code:** [manifest.json](manifest.json), [background.js](background.js), [content/content.js](content/content.js), [content/content.css](content/content.css), [options/options.html](options/options.html), [options/options.js](options/options.js).

---

## 2. Google Cloud Translation – 403 handling

**Scope:** Clear error when Cloud Translation API is not enabled.

- **Issue:** 403 with message like “API has not been used in project … or it is disabled.”
- **Change:** Background parses the Google error response and returns a user-facing message that includes the enable link. Options page documents the need to enable the API.

**Code:** [background.js](background.js) – `parseGoogleError()`, error path in `translateGoogle()`; [options/options.html](options/options.html) – Google hint and link.

---

## 3. OpenL Translate (RapidAPI) added

**Scope:** New translation provider via RapidAPI.

- **Change:** New provider “OpenL Translate” using `https://openl-translate.p.rapidapi.com/translate` (single-text endpoint). Request: `POST` with `target_lang`, `text`; headers `x-rapidapi-host`, `x-rapidapi-key`. Response: `translatedText`.
- **Options:** Dropdown for API provider; API key field shown for Google and OpenL. Manifest gained host permission for `openl-translate.p.rapidapi.com`.

**Code:** [background.js](background.js) – `translateOpenL()`, `translate()` branching on `apiProvider`; [options/options.html](options/options.html) – OpenL option and API key; [manifest.json](manifest.json) – permission.

---

## 4. OpenL endpoint and request format fix

**Scope:** Align with working curl: single-text endpoint and body shape.

- **Issue:** Implementation used `/translate/bulk` and `text: [word]`; RapidAPI returned invalid API key.
- **Change:** Use `/translate` and body `{ target_lang, text }` (single string). Read `translatedText` from response.

**Code:** [background.js](background.js) – `translateOpenL()` URL and body.

---

## 5. RapidAPI key errors and debug removal

**Scope:** Better handling of “Invalid API key” and cleanup after debugging.

- **Change:** Key sanitization (trim, remove `\r\n`), XHR used for the OpenL request, user-facing error suggesting re-paste or RapidAPI blocking extensions. All temporary debug logging removed from the background script.
- **Outcome:** After reinstalling the extension, RapidAPI worked; key/context was likely resolved by reinstall.

---

## 6. Single provider and dictionary UX

**Scope:** Simplify to OpenL only; improve dictionary and grouping.

- **Remove Google and Libre:** Only OpenL remains. Background no longer has `translateGoogle`, `translateLibreTranslate`, or `parseGoogleError`. Options: only target language and RapidAPI key. Manifest permissions reduced to OpenL host.
- **Remove button:** Each dictionary entry has a “×” that sends `removeWord` (word + pageUrl); background removes that entry from storage.
- **Group by page:** Each entry stores `pageUrl`. Dictionary list is grouped by page; section headers show hostname (or “Other”). Same word on different pages are separate entries.

**Code:** [background.js](background.js) – `upsertWord()` / `removeWordFromList()` with `pageUrl`, `removeWord` message handler; [content/content.js](content/content.js) – `renderPanelList()` grouping by `pageUrl`, remove buttons; [options/options.html](options/options.html) – only target lang + API key; [manifest.json](manifest.json) – permissions.

---

## 7. Options: RapidAPI key instructions

**Scope:** Explain how to get and use the RapidAPI key.

- **Change:** Instructions block on the options page: (1) Log in at rapidapi.com/hub, (2) Subscribe to free plan for OpenL, (3) Copy API key from Applications / Default Application page. Links added for hub and applications.

**Code:** [options/options.html](options/options.html) – “How to get your RapidAPI key” block and styling.

---

## 8. Dark / light theme

**Scope:** User-selectable theme for options and panel.

- **Change:** Options: “Theme” dropdown (Light / Dark), saved as `theme` in storage. Options page and dictionary panel (including hint and tab) apply theme via CSS classes. Content script reads `theme` on load and on `storage.onChanged` and toggles `--dark` classes.

**Code:** [options/options.html](options/options.html) – theme field and dark body/field styles; [options/options.js](options/options.js) – load/save `theme`, `applyTheme()`; [content/content.js](content/content.js) – `applyThemeToUI()`, `currentTheme`, theme on hint/panel/tab and training; [content/content.css](content/content.css) – `.fire-translate-panel--dark`, `.fire-translate-hint--dark`, `.fire-translate-panel-tab--dark`, training dark overrides.

---

## 9. Training mode per group

**Scope:** Quiz per page group with two exercise types and confetti.

- **Training button:** Each dictionary group has a “Training” button; click starts a session for that group’s words.
- **Exercises:** For each card, random direction: (A) show original → user types translation, or (B) show translation → user types original. Answer checked by trimmed, lowercased comparison.
- **Flow:** Progress (e.g. 3/10), prompt, input, Submit. After last card: results (correct/total, optional “Wrong: …” list), “Back to dictionary” button, and confetti animation (CSS + many small divs, fall + rotation, then cleanup).
- **UI:** Training view replaces the list in the panel; header has “Training” and close (×). Early close or Back clears state and shows the list again.

**Code:** [content/content.js](content/content.js) – `shuffleArray()`, `startTraining()`, `renderTrainingCard()`, `showTrainingResults()`, `runConfetti()`, `endTraining()`, Training button and `data-words` in `renderPanelList()`; [content/content.css](content/content.css) – `.fire-translate-training`, progress/prompt/input/buttons, results, confetti overlay and particles, dark theme for training.

---

## 10. Export dictionary to CSV

**Scope:** Download all words as a CSV file.

- **Change:** “Export CSV” button in the dictionary panel header. On click: get full dictionary via `getDictionary`, build CSV with header `word,translation,page`, escape fields (quotes and commas), prepend BOM for UTF-8, trigger download as `fire-translate-dictionary.csv`.

**Code:** [content/content.js](content/content.js) – `escapeCsvField()`, `exportToCsv()`, Export button in panel header; [content/content.css](content/content.css) – `.fire-translate-panel__header-actions`, `.fire-translate-panel__export`, dark theme for export button.

---

## 11. Order by add time (newest first)

**Scope:** Show newest entries first and keep order stable.

- **Change:** Each dictionary entry has `addedAt: Date.now()` when added or updated. New entries are prepended; list is sorted by `addedAt` descending when reading and after upsert. When over `MAX_ENTRIES`, the oldest entries are dropped (slice to first `MAX_ENTRIES` after sort).

**Code:** [background.js](background.js) – `getDictionary()` returns words sorted by `(b.addedAt || 0) - (a.addedAt || 0)`; `upsertWord()` adds `addedAt`, prepends new entry, sorts by `addedAt` desc, then slices to `MAX_ENTRIES`.

---

## 12. Translate multiple words or full sentence

**Scope:** Allow any selection, not only a single word.

- **Change:** “Add to dictionary” hint appears for any non-empty selection (one word, several words, or full sentence). Replaced `isSingleWord()` / `getSelectionWord()` with `getSelectionText()` that returns trimmed selection or null. Same translate-and-add flow; OpenL and storage accept arbitrary text.

**Code:** [content/content.js](content/content.js) – `getSelectionText()`, used in selection change and hint click; removal of `isSingleWord()`.

---

## 13. SyntaxError: string literal line break

**Scope:** Fix parse error in content script (e.g. at line 291).

- **Issue:** Multi-line template literals in training/list HTML caused “String literal contains unescaped line break” in some environments.
- **Change:** Replaced multi-line template literals with single-line string concatenation (double-quoted strings and `+`); no newlines inside string literals.

**Code:** [content/content.js](content/content.js) – training card and list entry HTML built with concatenated strings.

---

## 14. Translation failed – show real error and connection message

**Scope:** User-visible error instead of generic “Translation failed”; handle extension connection loss.

- **Change:** Error popup shows the actual error from background or catch. If the error indicates connection lost (“Could not establish connection. Receiving end does not exist” or similar), show: “Extension connection lost. Refresh this page (F5) and try again.”

**Code:** [content/content.js](content/content.js) – error handling in translate-and-add flow, connection-error detection and message.

---

## 15. Training button not working

**Scope:** Training button did nothing on click; no console errors.

- **Cause:** Training stored word list in `data-words` as HTML-escaped JSON (`escapeHtml(JSON.stringify(...))`). On click, `JSON.parse(this.getAttribute("data-words"))` could fail (e.g. attribute still containing `&quot;`) and the error was swallowed by an empty `catch`.
- **Change:** Button no longer stores JSON in the attribute. It stores only the group id in `data-page-key`. On click, the handler reads `data-page-key` and gets words from the in-memory `byPage` object used to render the list, then calls `startTraining(groupWords)`. If the group has no words, show toast: “No words in this group to train.”

**Code:** [content/content.js](content/content.js) – `renderPanelList()` uses `data-page-key` and builds group HTML with concatenated strings; Training click handler uses `byPage[pageKey]` and `showToast()` when empty.

---

## File overview

| File | Role |
|------|------|
| [manifest.json](manifest.json) | WebExtension manifest, permissions, content script, background, options_ui |
| [background.js](background.js) | Settings, dictionary storage (with `addedAt`), OpenL translation, `translateAndAdd` / `removeWord` / `getDictionary` handlers |
| [content/content.js](content/content.js) | Selection, hint, panel, list grouped by page, Training, Export CSV, theme |
| [content/content.css](content/content.css) | Panel, hint, groups, training, confetti, dark theme |
| [options/options.html](options/options.html) | Target language, theme, RapidAPI key, instructions |
| [options/options.js](options/options.js) | Load/save options (targetLang, apiKey, theme) |
