<div align="center">

<img src="icons/icon128.png" alt="ContextPack" width="80">

# ContextPack

### Reusable Context for AI Prompts

**Set your role, preferences, and instructions once — they auto-attach to every prompt you send.**

[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Available-black?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chrome.google.com/webstore)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-black?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/)
[![License: MIT](https://img.shields.io/badge/License-MIT-black?style=for-the-badge)](LICENSE)
[![Version](https://img.shields.io/badge/Version-1.0.0-black?style=for-the-badge)](manifest.json)

</div>

---

## What It Does

Every time you start a new AI conversation, you re-type the same context: your role, your coding style, your output preferences. ContextPack eliminates this.

- **Create context packs** — reusable blocks of instructions
- **Toggle them on** — active packs auto-prepend to every prompt
- **Stack multiple packs** — combine role + style + project context
- **Works across 6 AI platforms** — one setup, everywhere

---

## Features

- Create unlimited context packs with categories
- Toggle packs on/off — active packs auto-attach to prompts
- Stack multiple packs for layered context
- Prepend or append mode
- Customizable separator between context and prompt
- Floating indicator shows active pack count on AI sites
- In-page overlay with Alt + X keyboard shortcut
- Import and export packs as JSON
- Categories for organizing packs (Role, Style, Project, Custom)
- Cross-device sync via Chrome storage
- 4 starter packs included (Developer, Writer, Concise, Step-by-Step)
- 100% local — no external APIs or servers

---

## Project Structure

```
ContextPack/
├── manifest.json
├── background/
│   └── service_worker.js         # Storage, messaging, pack management
├── content/
│   └── injector.js               # Auto-prepend, indicator, overlay
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js                  # Quick create + toggle packs
├── options/
│   ├── options.html
│   ├── options.css
│   └── options.js                # Full settings, categories, data management
├── styles/
│   └── injector.css              # Indicator + overlay styles
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## Installation

1. Clone: `git clone https://github.com/ASX-Labs/ContextPack.git`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** → select `ContextPack` folder
5. Visit any AI chatbot and create your first context pack

---

## How to Use

### Create a Pack
Open the popup or settings page. Give it a name, write your context instructions, pick a category, and save.

### Activate Packs
Toggle packs on/off. Active packs automatically prepend to your prompts when you press Enter.

### Stack Context
Enable multiple packs simultaneously. They combine in order with a configurable separator.

### Configure
- **Prepend or Append** — choose where context goes
- **Separator** — horizontal rule, newline, or custom tag
- **Auto-apply** — toggle automatic prepending on/off
- **Indicator** — show/hide the floating active count badge

---

## Privacy

- All data stored in Chrome Sync Storage
- No external API calls
- No servers or accounts required
- No tracking or analytics

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">

Made by ASX Labs

**[Report a Bug](https://github.com/ASX-Labs/ContextPack/issues) · [Request a Feature](https://github.com/ASX-Labs/ContextPack/issues)**

</div>
