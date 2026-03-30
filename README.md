# 🎯 Multi-Point Auto Clicker

> A powerful Chrome Extension that lets you set multiple click points on any webpage, each with its own individual countdown timer.

![Chrome](https://img.shields.io/badge/Chrome-Extension-4285F4?style=flat&logo=googlechrome&logoColor=white)
![Manifest](https://img.shields.io/badge/Manifest-V3-orange?style=flat)
![License](https://img.shields.io/badge/License-MIT-green?style=flat)
![Version](https://img.shields.io/badge/Version-1.0.0-blue?style=flat)

---

## ✨ Features

- **Multi-Point Selection** — Click as many points as you want on any webpage in one go
- **Individual Timers** — Set separate Hours / Minutes / Seconds countdown for each point
- **Live Countdown Display** — Each marker shows a real-time countdown bubble directly on the page
- **Screen Blur Effect** — Page blurs while countdown is running so you stay focused
- **Opens in New Tab** — Each auto-click opens the target in a new tab, keeping your original page intact
- **Session Persistence** — If a page navigates away, the session automatically resumes on the new page
- **Sound Notifications** — Audio beep on each click + a completion melody when all clicks are done
- **Dark Theme UI** — Sleek, modern floating side panel with a dark interface
- **No Data Collection** — 100% local, nothing is ever sent or stored externally

---

## 📸 Preview

```
┌─────────────────────────┐
│  ● Auto Clicker         │
│  MULTI-POINT TIMER      │
│                         │
│  [ + Select Points ]    │
│                         │
│  ① Point 1   x:450 y:300│
│  HH  MM  SS             │
│  00  00  10             │
│                         │
│  ② Point 2   x:820 y:150│
│  HH  MM  SS             │
│  00  01  30             │
│                         │
│  [ ▶ Start Countdown ]  │
└─────────────────────────┘
```

---

## 🚀 Installation

### Method 1 — Load Unpacked (Developer Mode)

1. **Download** this repository as a ZIP
   - Click the green **`Code`** button → **`Download ZIP`**

2. **Extract** the ZIP file to a folder on your computer

3. **Open Chrome** and navigate to:
   ```
   chrome://extensions/
   ```

4. **Enable Developer Mode** by toggling the switch in the top-right corner

5. Click **`Load unpacked`** and select the extracted folder

6. The 🎯 **Auto Clicker** icon will appear in your Chrome toolbar

> **Tip:** Pin the extension by clicking the puzzle icon (🧩) in the toolbar and pinning Auto Clicker.

---

## 📖 How to Use

### Step 1 — Open the Panel
Click the 🎯 **Auto Clicker** icon in your Chrome toolbar. The control panel will slide open on the right side of the page.

### Step 2 — Select Your Click Points
1. Click **`+ Select Points`** — your cursor changes to a crosshair `✛`
2. Click anywhere on the page to drop a numbered marker (①, ②, ③...)
3. Keep clicking to add as many points as you need
4. Click **`✓ Done`** when finished — or just press **`▶ Start`** directly

### Step 3 — Set Timers
For each point in the sidebar, set your desired countdown:
| Field | Range | Example |
|-------|-------|---------|
| Hours | 0–99 | `1` = 1 hour delay |
| Minutes | 0–59 | `30` = 30 minutes |
| Seconds | 0–59 | `10` = 10 seconds |

### Step 4 — Start
Click **`▶ Start Countdown`**. The page will blur and each marker will display its live countdown. When a timer hits zero, the click fires and opens the link in a new tab.

### Step 5 — Stop (Optional)
Click **`■ Stop`** at any time to cancel all countdowns. Your points are preserved so you can restart.

---

## 🗂️ File Structure

```
multi-point-auto-clicker/
│
├── manifest.json          # Chrome Extension config (Manifest V3)
├── background.js          # Service worker — handles icon click & session restore
├── content.js             # Main logic — panel, markers, countdown, click simulation
├── content.css            # Styles — dark panel, markers, blur overlay, animations
├── popup.html             # (Reserved)
├── popup.js               # (Reserved)
├── privacy-policy.html    # Privacy policy for Chrome Web Store
│
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## ⚙️ How It Works

```
User clicks toolbar icon
        ↓
Side panel opens on the right
        ↓
User selects points on the page (markers ① ② ③ appear)
        ↓
User sets individual timers per point
        ↓
Start → page blurs, countdowns begin on each marker
        ↓
Timer hits 0 → click fires → link opens in new tab
        ↓
All done → sound plays, markers removed ✓
```

**Session Persistence** — If clicking a point causes page navigation, the background service worker detects the new page load, re-injects the content script, and resumes any remaining countdowns automatically.

---

## ⚠️ Limitations

| Scenario | Status |
|----------|--------|
| Regular websites & links | ✅ Works |
| SPA / dynamic pages | ✅ Works |
| Pages behind login | ✅ Works |
| `chrome://` internal pages | ❌ Blocked by Chrome (by design) |
| Chrome Web Store pages | ❌ Blocked by Chrome (by design) |
| Sites using `isTrusted` event checks | ⚠️ May not respond to simulated clicks |
| Cross-origin iframes | ❌ Not supported |

---

## 🔒 Privacy

This extension:
- ✅ Collects **zero** user data
- ✅ Makes **no** network requests
- ✅ Stores nothing beyond your current browser session
- ✅ All processing happens **locally** on your device

Full privacy policy: [privacy-policy.html](./privacy-policy.html)

---

## 🛠️ Permissions Explained

| Permission | Why It's Needed |
|------------|-----------------|
| `activeTab` | To inject the panel into the current webpage |
| `scripting` | To inject content scripts when the icon is clicked |
| `notifications` | To notify when all countdowns complete |
| `storage` | To temporarily save session state across page navigations (session only, cleared on tab close) |

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the repo
2. Create your branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "Add your feature"`
4. Push: `git push origin feature/your-feature`
5. Open a Pull Request

---

## 👨‍💻 Author

**Sharif Ahammed**
🌐 [sharif.bd](https://sharif.bd)

---

## 📄 License

This project is licensed under the **MIT License** — feel free to use, modify, and distribute.

---

<p align="center">Made with ❤️ by <a href="https://sharif.bd">Sharif Ahammed</a></p>
