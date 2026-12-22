# Chrome Web Store Listing — AI 书签整理助手

> Last Updated: 2026-12-22

## Store Listing

**Extension Name** [REQUIRED]
- English (`en`): AI Bookmark Organizer
- Chinese Simplified (`zh_CN`): AI 书签整理助手

**Short Description** [REQUIRED]
- English (`en`): Organize bookmarks with Chrome Built-in AI, your own LLM API, or free No-Key Web AI: editable preview, archive, dedup & snapshot undo.
- Chinese Simplified (`zh_CN`): 支持 Chrome 内置 AI、大模型 API 或免费免 Key 网页 AI：书签智能分类、历史归档、自动去重，预览可微调，支持多版本快照撤销。

**Detailed Description** [REQUIRED]
(English — Default Locale)
Organize messy browser bookmarks into clean recent categories and a structured historical archive — preview and fine-tune every change before applying, with multi-snapshot undo.

Key Features
1. Bookmark Audit Overview: Instantly count in-scope bookmarks, duplicate URLs, empty folders, and items ready for AI categorization, automatically refreshing when bookmarks change.
2. Three Flexible AI Modes (Free Options Included): Works with Chrome Built-in AI (offline, zero setup), a 100% free No-Key Web AI mode (copy sanitized prompt to ChatGPT/Claude/DeepSeek, paste JSON back), or your own API key (OpenAI, DeepSeek, Claude, Gemini, OpenRouter, Alibaba DashScope, SiliconFlow, Ollama, or custom OpenAI-compatible endpoints with isolated per-provider settings).
3. Flexible Organizing Modes & Archive: Choose between Recent via AI + Archive Older (default), Organize All via AI, or Recent Only. Focuses safely on Bookmarks Bar by default (with optional toggles for Other Bookmarks, Archive re-organization, and pinning a "Frequent" folder).
4. Custom Prompts & Presets: Includes 4 preset categorization templates and full prompt customization.
5. Transparent Editable Preview & Confirmed Multi-Snapshot Undo: Inspect every proposed folder, title cleanup diff, temporary link, duplicate removal, historical archive item, and empty folder before applying — rename folders, move bookmarks, or keep specific duplicates/temporary links inline. Every apply saves a local snapshot (keeping your last 3) with a confirmation dialog before restoring.

Privacy & Security
API keys and bookmark snapshots stay strictly in your browser. When using a cloud model, URL query parameters are stripped by default to protect sensitive tokens before sending titles and simplified URLs directly to your chosen provider.

Open Source & Feedback (MIT License):
https://github.com/huhichao/ai-bookmark-organizer

(简体中文 — `zh_CN`)
帮助你将杂乱的浏览器书签按“近期常用 + 历史归档”高效整理清楚，全程先预览确认并支持行内微调，每次执行前自动备份快照，支持随时撤销还原。

核心功能
1. 书签扫描概览：快速统计范围内书签、待 AI 归类数、重复网址与空文件夹数量，外部增删书签时自动同步刷新。
2. 三种 AI 模式（零门槛免费可用）：支持免费免 Key 网页 AI 模式（复制脱敏清单给 DeepSeek / 豆包 / ChatGPT 等网页版，粘回 JSON 即可整理）、Chrome 浏览器本地内置 AI（免配置离线可用），以及自定义大模型 API（DeepSeek、OpenAI、阿里云百炼、硅基流动、OpenRouter、Claude、Gemini、本地 Ollama 及自定义中转域名，不同提供商 Key 独立隔离保存）。
3. 三种整理策略与安全范围：支持「近期 AI 分类 + 超期归档（推荐）」「全部交由 AI 重新分类」「仅整理近期，超期保持原位」；默认安全聚焦书签栏，按需勾选「其他书签」「历史归档重排」及由 AI 智能提取置顶「常用」文件夹。
4. 预设提示词与自由定制：内置 4 套分类风格模板（综合主题、极简常用置顶、研发工程向、大众通用），支持自定义分类规则。
5. 透明可微调预览与多版本快照撤销：执行前可展开核对全部主题文件夹、标题乱码清洗对比、临时链接、重复网址、历史归档明细及空文件夹，支持直接改文件夹名、调整单条归属或保留某项重复/临时链接；每次应用自动保存本地快照（保留最近 3 份），撤销带二次确认弹窗防误触，并支持导出 JSON 备份。

隐私与安全说明
你的 API Key 与书签快照仅保存在本地浏览器中。扩展不会收集、上传或出售你的书签数据到开发者服务器；当你主动使用云端模型时，仅会发送脱敏后的书签标题与简化网址（自动剔除查询参数中的敏感字段）到你自行指定的模型服务商。

开源与反馈
本项目采用 MIT 协议开源，欢迎在 GitHub 查阅源码或提交建议与反馈：
https://github.com/huhichao/ai-bookmark-organizer

**Official Website / Homepage URL** [RECOMMENDED]
https://github.com/huhichao/ai-bookmark-organizer

**Support URL** [RECOMMENDED]
https://github.com/huhichao/ai-bookmark-organizer/issues

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Analyzes and organizes browser bookmarks into categorized recent folders and historical archives with deduplication and snapshot undo.

**Primary Language** [REQUIRED]
English (with Chinese Simplified `zh_CN` localization)

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready (HD Anti-aliased) | `icons/icon-128.png` |
| Screenshot 1 (English) [REQUIRED] | 1280×800 | ✅ Ready (v0.2.2) | `assets/store-screenshot-1-en.png` |
| Screenshot 2 (English) [RECOMMENDED] | 1280×800 | ✅ Ready (v0.2.2) | `assets/store-screenshot-2-en.png` |
| Screenshot 1 (Chinese `zh_CN`) | 1280×800 | ✅ Ready (v0.2.2) | `assets/store-screenshot-1.png` |
| Screenshot 2 (Chinese `zh_CN`) | 1280×800 | ✅ Ready (v0.2.2) | `assets/store-screenshot-2.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 | ✅ Ready (v0.2.2) | `assets/promo-small-440x280.png` |

### Screenshot Notes
- Screenshot 1: Side panel showing bookmark audit summary + expanded editable AI categorization preview tree (folders, rename diff, temp links, duplicates, empty folders) with inline Apply action.
- Screenshot 2: Options page showing language switcher, beginner tip, AI provider selection (Built-in AI / BYOK API), organizing rules, and snapshot backup controls.
- Small Promo Tile: 440×280 store promo card highlighting Built-in AI, BYOK API, No-Key Web AI, and Editable Preview.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `bookmarks` | permissions | Required to read the user's bookmark tree for analysis, react to external bookmark edits, create organized category and archive folders, move bookmarks, update cleaned titles, remove exact duplicate URLs, and restore snapshots on undo. |
| `storage` | permissions | Required to save user AI provider settings locally and store up to 3 pre-organization bookmark tree snapshots so users can undo changes at any time. |
| `sidePanel` | permissions | Required to display the interactive bookmark analysis, editable preview, and apply/undo interface in Chrome's side panel alongside browsing. |
| Official AI API hosts (`api.openai.com`, `api.deepseek.com`, `api.anthropic.com`, `generativelanguage.googleapis.com`, `dashscope.aliyuncs.com`, `openrouter.ai`, `api.siliconflow.cn`, `localhost`, `127.0.0.1`) | host_permissions | Required so the extension can send sanitized bookmark titles and URL origins directly to the AI API endpoint chosen and configured by the user. |
| `https://*/*`, `http://*/*` | optional_host_permissions | Requested dynamically at runtime only when the user explicitly enters a custom third-party AI API Base URL in Settings and clicks to authorize that specific origin. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** Yes (only user-initiated transmission to user-configured AI endpoints; zero developer-side collection)

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | — | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | Yes (User-entered API Key stored locally) | Only as Authorization header to user-chosen AI endpoint | Authenticate user-configured AI model requests | No (only user's chosen AI provider) |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | Yes (Bookmark titles, sanitized URLs & `dateLastUsed` timestamps only) | Only when user runs cloud AI classification | Categorize bookmarks into folders | Only user's chosen AI provider |
| User activity | No | No | — | No |
| Website content | No (No webpage DOM scraping) | No | — | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used or transferred for purposes unrelated to the item's core functionality
- [x] Data is NOT used or transferred to determine creditworthiness or for lending purposes

### Privacy Policy URL
- Public URL: `https://github.com/huhichao/ai-bookmark-organizer/blob/main/PRIVACY.md` (or enable GitHub Pages and point to the rendered page before CWS submission)

## Version History

| Version | Date | Summary |
|---------|------|---------|
| 0.2.2 | 2026-12-22 | Complete UX, accessibility, visual & beginner-readiness overhaul: WCAG 2.2 AA light/dark contrast tokens, native `<dialog>` Undo confirmation with 3-snapshot history, full ARIA tablist keyboard navigation & form labeling, beginner 1-minute onboarding card with automatic Chrome Built-in AI detection, editable preview tree (rename folders, move items, keep duplicates/temp links, plus expandable historical archive & empty folder lists), strict recent-days cutoff for archived bookmarks in Recent modes, live bookmark-change sync, progress bar during AI batching, HD anti-aliased AI bookmark icons, refreshed v0.2.2 store screenshots & 440×280 promo tile, and beginner-friendly bilingual README guides. |
| 0.2.1 | 2026-11-20 | Unify 3-way organizing mode selector, default scope safely to Bookmarks Bar (optional Other Bookmarks), let AI decide the pinned "Frequent" folder, expand preview to show full folders/temp links/duplicates/rename diffs, isolate per-provider API keys, preserve all root bookmark containers & original timestamps (`dateAdded`/`dateLastUsed`) on apply and undo (including legacy snapshot URL fallback), add OpenRouter preset, and harden Anthropic/Gemini/Built-in AI compatibility. |
| 0.2.0 | 2026-11-20 | Add full English (`en`) and Chinese Simplified (`zh_CN`) localization (`_locales`, in-app language switcher, localized default folders and prompt templates). |
| 0.1.3 | 2026-11-20 | Add toggles to include archived folders / ignore date cutoff / extract recently visited bookmarks to「常用」, plus preset prompt templates and full editable classification prompt. |
| 0.1.2 | 2026-11-20 | Move Side Panel status feedback to a sticky color-coded banner below the header, add button loading states, and auto-sync settings changes from Options. |
| 0.1.1 | 2026-11-20 | Show inline AI connection/validation status directly in Options AI card, add 20s fetch timeout, and skip redundant permission prompts for pre-granted manifest hosts. |
| 0.1.0 | 2026-11-20 | Initial Manifest V3 project scaffold with side panel UI, snapshot undo, local analyzer/dedup, Built-in AI + BYOK + manual JSON modes. |
