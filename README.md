# AI Bookmark Organizer

[English](README.md) | [简体中文](README.zh-CN.md)

Organize hundreds of messy browser bookmarks in **3 minutes** right from Chrome's Side Panel.  
**Works 100% free with zero coding or API key required** — preview & fine-tune every folder before applying, with automatic multi-snapshot undo so you never lose a single bookmark.

---

## ✨ Screenshots

| Side Panel (Overview · Editable Preview · Apply & Undo) | Settings (Language · AI Provider · Rules · Snapshots) |
| :---: | :---: |
| ![Side Panel](assets/store-screenshot-1-en.png) | ![Settings](assets/store-screenshot-2-en.png) |

---

## 🚀 3-Minute Beginner Installation Guide (No Coding Needed)

> Works on **Google Chrome**, **Microsoft Edge**, **Brave**, **Arc**, and other Chromium browsers.

### Step 1: Download & Unzip
1. Go to the [Releases page](https://github.com/huhichao/ai-bookmark-organizer/releases) and download the latest **`ai-bookmark-organizer-v*.zip`**.
2. **Right-click the `.zip` file → Extract All** into a permanent folder you won't accidentally delete (for example, `Documents/ai-bookmark-organizer`).
   - ⚠️ **Important**: Always unzip first, and keep that extracted folder in place after installing.

### Step 2: Load in Chrome / Edge
1. Open your browser and paste this into the address bar, then press Enter:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
2. Turn on the **Developer mode** toggle in the top-right corner.
3. Click **Load unpacked**.
4. Select the extracted folder (**the folder that directly contains `manifest.json`**) and click **Select Folder**.

### Step 3: Pin to Your Toolbar
1. Click the **puzzle icon 🧩** next to your address bar.
2. Find **AI Bookmark Organizer** and click the **pin icon 📌** next to it.
3. Click the blue bookmark-sparkle icon anytime to open the Side Panel!

---

## 💡 Quick Start: Pick Your Mode (Free Options Included)

Open the Side Panel and follow the **1 → 2 → 3** cards. Choose whichever mode fits you best:

| Mode | Best For | API Key Required? | How It Works |
| :--- | :--- | :---: | :--- |
| **🌟 No-Key Web AI Mode (Recommended for Beginners)** | Anyone who already uses ChatGPT, Claude, DeepSeek, or Gemini on the web | ❌ No (100% Free) | Click **Try Free No-Key Mode** → copy the sanitized prompt → paste into your web AI chat → paste JSON back → preview & apply |
| **⚡ Chrome Built-in AI** | Recent Chrome builds on devices supporting local Gemini Nano | ❌ No (Free & Offline) | If your browser supports it, click **Enable Chrome Built-in AI** directly in the Side Panel |
| **🚀 Auto via API (BYOK)** | Large bookmark libraries (100+ items) for one-click automatic batching | ✅ Your own key | Open **Settings**, pick a provider (OpenAI, DeepSeek, Anthropic Claude, Google Gemini, OpenRouter, Alibaba DashScope, SiliconFlow, Ollama, or Custom), paste your key & click **Test Connection** |

### 30-Second Free Walkthrough (No-Key Mode)
1. Click **Try Free No-Key Mode** in the Side Panel.
2. Click **Copy Prompt & Bookmark List** (URL query parameters like `?token=...` are automatically stripped for privacy).
3. Open any web AI chat (ChatGPT, Claude, DeepSeek, etc.), **paste and send**.
4. Copy the JSON `{ ... }` reply from the AI, paste it into the Side Panel box, and click **Parse JSON Preview**.
5. Review & fine-tune right inside the preview:
   - Click **Rename** on any folder to edit its title inline.
   - Use the dropdown beside any bookmark to reassign folders, or click **Keep** to exclude a temporary/duplicate item.
6. Click **Apply Changes** — done!

---

## 🛡️ Built for Safety & Privacy

- **Bookmarks Bar First**: Organizes your Bookmarks Bar by default while leaving Other Bookmarks and Mobile Bookmarks untouched (optional toggle available).
- **Nothing Lost**: Default "Recent via AI + Archive older" mode categorizes recent bookmarks and neatly archives older items into an `Archive` folder.
- **Full Transparency**: Expand every proposed topic folder, title cleanup diff, temporary link, duplicate removal, historical archive item, and empty folder before clicking Apply.
- **Multi-Snapshot Undo with Confirmation**: Automatically saves a local snapshot before every apply (**keeps your last 3 snapshots**) with a confirmation dialog before restoring, plus JSON export.
- **Privacy First**: Zero developer servers or tracking. API keys and snapshots stay strictly in your browser; URL query strings are stripped before sending to AI. See [PRIVACY.md](PRIVACY.md).
- **Chrome Sync Safe**: Uses Chrome's native `chrome.bookmarks` API cleanly without sync conflicts.

---

## ❓ FAQ

<details>
<summary><strong>1. Chrome says "Manifest file is missing or unreadable" when loading unpacked?</strong></summary>

Your unzip tool likely created an extra wrapper folder. Open that folder and select the inner directory that directly contains `manifest.json`.
</details>

<details>
<summary><strong>2. My web AI chat truncated the JSON output because I have hundreds of bookmarks?</strong></summary>

Web chats have single-response output limits (best for ≤100 bookmarks). Either lower **Recent Activity Window (Days)** in Settings (e.g., `90` or `180` days) so older items archive automatically without AI, or switch to **Auto via API** mode for automatic batching.
</details>

<details>
<summary><strong>3. What if I don't like the organized result?</strong></summary>

Click **Undo Last Apply** in Step 3. A confirmation dialog lets you safely restore any of your last 3 saved snapshots (preserving original timestamps).
</details>

<details>
<summary><strong>4. Does it support Dark Mode and bilingual UI?</strong></summary>

Yes! It automatically follows your OS light/dark theme with WCAG 2.2 AA contrast, and supports instant switching between **Auto / English / 简体中文** in Settings.
</details>

---

## 🛠️ For Developers

```bash
git clone https://github.com/huhichao/ai-bookmark-organizer.git
cd ai-bookmark-organizer

# Run unit & integration tests
npm test

# Run real Chromium E2E verification (requires Playwright Chromium)
npm run test:e2e

# Regenerate anti-aliased extension icons (16/48/128px)
npm run icons

# Scan against Chrome Modern Web Guidance rules
npm run scan:mwg

# Build Chrome Web Store ZIP package
npm run package
```

### Project Structure
- `manifest.json` — Manifest V3 manifest with minimal permissions (`bookmarks`, `storage`, `sidePanel`)
- `_locales/` — Chrome native localization bundles (`en`, `zh_CN`)
- `src/background/service-worker.js` — Opens Side Panel on action click without mutable globals
- `src/core/` — Core engine (`analyzer`, `sanitizer`, `ai-client`, `planner`, `applier`, `snapshot`, `i18n`, `permissions`)
- `src/sidepanel/` — Side Panel UI (`Onboarding → Overview → Editable Preview → Apply / Confirmed Undo`)
- `src/options/` — Settings UI (`Language`, `AI Provider`, `Rules & 4 Prompt Templates`, `Snapshots`)
- `CHROMEWEBSTORE.md` & `PRIVACY.md` — Store listing metadata, permission justifications, and privacy policy

## License

[MIT](LICENSE)
