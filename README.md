# Fire Translate

Firefox extension: select text on any page to add it to your dictionary with translation. Words are grouped by page; you can train per group and export to CSV.

**Requirements:** Firefox 91 or newer.

---

## Install the extension

1. Open Firefox and go to `about:debugging`.
2. Click **This Firefox** in the left sidebar.
3. Click **Load Temporary Add-on…**.
4. In the file picker, open the **fire-translate-extension** folder and select any file inside it (e.g. `manifest.json`).  
   Firefox will load the extension from that folder.

The extension stays installed until you restart Firefox or remove it from `about:debugging`. To keep it across restarts, use [web-ext](https://extensionworkshop.com/documentation/develop/web-ext-command-reference/) or sign and install via AMO.

---

## Setup

1. Click the extension icon in the toolbar (or open the extension’s options from `about:addons` → Fire Translate → **Options**).
2. Choose **Target language** (language to translate into).
3. Choose **Theme** (Light or Dark).
4. Enter your **RapidAPI key** (see below) and click **Save**.

---

## Get your RapidAPI key (OpenL Translate)

Translation uses [OpenL Translate](https://rapidapi.com/openl-translate-openl-translate-default/api/openl-translate) on RapidAPI. You need a free API key.

1. Log in at **[rapidapi.com/hub](https://rapidapi.com/hub)**.
2. Open the **[OpenL Translate](https://rapidapi.com/openl-translate-openl-translate-default/api/openl-translate)** API page and click **Subscribe to Test** (choose the **free** plan).
3. In the hub, go to **[Applications](https://rapidapi.com/developer/apps)** → your app (or **Default Application**) and copy the **Application Key**.
4. Paste that key into the **RapidAPI key** field in Fire Translate options and click **Save**.

If translation fails with “Invalid API key”, paste the key again (no spaces), save, and reload the webpage where you use the extension.

---

## Usage

- **Add to dictionary:** Select text on a page → click **Add to dictionary** in the hint. The extension translates the selection and saves it (grouped by page).
- **Dictionary panel:** Click the extension icon to open the sidebar with all entries, grouped by site.
- **Training:** Click **Training** next to a group to quiz yourself (original → translation or translation → original).
- **Export:** Click **Export CSV** in the panel header to download all words as `fire-translate-dictionary.csv`.

Init prompt:
Create firefox browser extension in fire-translate-extension folder, that realize flow:
1) User marked a word on web page
2) Appear hint "Add to dictionary"
3) When click to this point word add to dictionary with translate
4) Translate language may specify in exstension setup
5) For translating use open API, for example Google
6) All words with translate need to show in a separate window, that follow to scroll page


