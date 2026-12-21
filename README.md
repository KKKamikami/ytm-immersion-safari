# YTM-Immersion for Safari & macOS

[English](#english) | [繁體中文](#繁體中文)

---

## English

Unofficial **Safari Userscript** and **native macOS WebKit App** port of [naikaku1/YTM_Immersion](https://github.com/naikaku1/YTM_Immersion) (v3.0.7).  
Enjoy YouTube Music's immersive UI, synced lyrics, and Apple Music-style dynamic background on macOS Safari **for free** and **persistently** (no paid Apple Developer account, no re-enabling "Allow Unsigned Extensions").

### Option 1: Safari Userscript (For Safari Tabs)

1. Install a signed Safari userscript manager from the Mac App Store (**Tampermonkey** or **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)**), then enable and allow it in `Safari > Settings > Extensions`.
2. Open the one-click install link in Safari:  
   👉 **[Install `ytm-immersion-safari.user.js` (Latest Release)](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest/download/ytm-immersion-safari.user.js)**
   - *Note*: If Safari displays the raw script code directly, this is normal — simply close the tab, then refresh YouTube Music to confirm the script is active.
3. Open [YouTube Music](https://music.youtube.com/) and press **`Option + Shift + I`** (or click the **IMMERSION** button) to toggle immersive mode.

### Option 2: Native macOS WebKit App (For Standalone Dock Window)

macOS Safari's built-in "Add to Dock" Web Apps block all Safari extensions (including Tampermonkey and Userscripts).  
To use `YTM-Immersion` in a standalone Dock window, you can compile the included native `WKWebView` wrapper app directly on your Mac (requires Xcode Command Line Tools):

```bash
git clone https://github.com/KKKamikami/ytm-immersion-safari.git
cd ytm-immersion-safari
./macos-app/build-app.sh
```

- Installs `~/Applications/YTM Immersion.app` (Universal Binary: Apple Silicon + Intel) that you can drag to your Dock.
- Built-in **Always on Top** window toggle: press **`Option + Cmd + T`** (or `YTM-Immersion > Keep Window on Top` in the menu bar; state is remembered across launches).
- Remembers your last **window size and position** across restarts (supports compact sizes down to `420×320`).
- Pass `--dmg` to also package a local `.dmg` installer (`macos-app/dist/YTM-Immersion-macOS.dmg`).
- **Customizing the App Icon**: To keep this repository 100% free of third-party trademarked assets, no app icon is bundled. You can easily set your own icon by either:
  1. Selecting `YTM Immersion.app` in Finder → press **`Cmd + I`** (Get Info) → drag or paste any image onto the small icon in the top-left corner, **or**
  2. Placing your own `AppIcon.icns` at `macos-app/Resources/AppIcon.icns` before running `./macos-app/build-app.sh`.

### Security & Privacy (macOS App)

- Enforces Apple ATS (HTTPS-only).
- Injected scripts and native bridges are strictly scoped to `music.youtube.com` — **zero script injection** on `accounts.google.com` during Google sign-in.
- Cross-origin lyrics/translation requests use a strict HTTPS host allowlist with a cookie-free (`ephemeral`) `URLSession`, isolating your Google login cookies from third-party APIs.

### Build Userscript from Source

```bash
npm install
npm run sync-upstream
npm run build
npm test
```

### License & Disclaimer

- **License & Attribution**: Licensed under the **MIT License** — see [`LICENSE`](./LICENSE). All credit for the core lyrics engine, design, and features goes to **Naikaku** ([naikaku1/YTM_Immersion](https://github.com/naikaku1/YTM_Immersion)).
- **Unofficial & Non-Affiliation**: This is an independent, unofficial open-source port. It is **not** affiliated with, endorsed by, or sponsored by Google LLC, Apple Inc., or the original author.
- **Trademarks**: YouTube Music is a trademark of Google LLC. Safari, macOS, and Apple Music are trademarks of Apple Inc.
- **Scope**: This project provides purely client-side visual styling and lyrics display enhancement for your own browser/WebKit session. It does **not** bypass DRM, download copyrighted media, block ads, or circumvent YouTube Music Premium or any access control.
- **Source-Only & As-Is**: This repository distributes source code and build scripts only (**no** third-party trademarked icons and **no** prebuilt `.app`/`.dmg` binaries) and is provided **"AS IS"** without warranty of any kind under the MIT License.

---

## 繁體中文

本專案為 [naikaku1/YTM_Immersion](https://github.com/naikaku1/YTM_Immersion)（v3.0.7）的非官方 **Safari Userscript** 與 **macOS 原生 WebKit 獨立視窗 App** 移植版。  
在 macOS 上**免費且永久自動啟用**（無須付費 Apple 開發者帳號，也不必每次重開 Safari 就重新勾選「允許未簽署的延伸功能」）。

### 方式一：Safari 腳本安裝（適用於一般 Safari 分頁）

1. 從 Mac App Store 安裝 **Tampermonkey**（或免費開源的 **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)**），並在 `Safari > 設定 > 延伸功能` 中啟用並允許該延伸功能即可。
2. 在 Safari 開啟下方一鍵安裝連結：  
   👉 **[安裝 `ytm-immersion-safari.user.js`（最新版下載）](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest/download/ytm-immersion-safari.user.js)**
   - **說明**：若 Safari 點開後直接顯示腳本程式碼文字，這是正常現象；直接關閉該分頁，並重新整理 YouTube Music 確認是否已啟用即可。
3. 開啟 [YouTube Music](https://music.youtube.com/)，點擊 **IMMERSION** 按鈕或按快捷鍵 **`Option + Shift + I`** 即可切換沉浸模式。

### 方式二：原生 macOS WebKit 獨立視窗 App（適用於放 Dock 獨立開啟）

macOS Safari 內建的「加入 Dock（Safari Web App）」會強制停用所有 Safari 延伸功能（包含 Tampermonkey）。  
若想在 Dock 擁有無網址列的獨立視窗並套用 `YTM-Immersion`，可直接在本機編譯內附的純原生 `WKWebView` App（需具備 Xcode Command Line Tools）：

```bash
git clone https://github.com/KKKamikami/ytm-immersion-safari.git
cd ytm-immersion-safari
./macos-app/build-app.sh
```

- 編譯後會自動安裝通用執行檔（Apple Silicon + Intel）至 `~/Applications/YTM Immersion.app`，直接拖進 Dock 即可使用。
- 內建**視窗置頂（Always on Top）**：按 **`Option + Cmd + T`** 或在上方選單列點選 `YTM-Immersion > Keep Window on Top` 切換（會自動記憶狀態）。
- **自動記住上次關閉時的視窗大小與位置**，重新開啟即還原原本尺寸（支援縮小至 `420×320`）。
- 加上 `--dmg` 參數可一併在本機打包 `.dmg` 安裝檔（`macos-app/dist/YTM-Immersion-macOS.dmg`）。
- **自行更換 App 圖示**：為確保本公開倉庫完全合法、不包含任何第三方商標圖示，本專案預設使用 macOS 系統通用圖示。你可以透過以下任一方式輕鬆換成自己的圖示：
  1. 在 Finder 選取 `YTM Immersion.app` → 按 **`Cmd + I`**（取得資訊）→ 將任何自訂圖片拖曳或貼上到左上角的小圖示即可更換；**或**
  2. 在執行 `./macos-app/build-app.sh` 前，先將自己的 `AppIcon.icns` 放到 `macos-app/Resources/AppIcon.icns`。

### 安全性與隱私保護（macOS App）

- 全面強制 Apple ATS（HTTPS 加密連線）。
- 腳本與原生橋接嚴格鎖定僅在 `music.youtube.com` 生效，**Google 登入頁（`accounts.google.com`）零腳本注入**。
- 跨網域歌詞與翻譯 API 採用嚴格 HTTPS 網域白名單與無 Cookie（`ephemeral`）`URLSession`，徹底隔離你的 Google 登入 Cookie。

### 自行建置 Userscript

```bash
npm install
npm run sync-upstream
npm run build
npm test
```

### 授權與免責聲明

- **開源授權與致謝**：本專案採用 **MIT License** 授權，詳見 [`LICENSE`](./LICENSE)。核心功能、歌詞引擎與介面著作權歸原作者 **Naikaku**（[naikaku1/YTM_Immersion](https://github.com/naikaku1/YTM_Immersion)）所有。
- **非官方聲明**：本專案為獨立的非官方開源移植版，與 Google LLC、Apple Inc. 或原專案作者**無任何從屬、背書或贊助關係**。
- **商標聲明**：YouTube Music 為 Google LLC 之商標；Safari、macOS 與 Apple Music 為 Apple Inc. 之商標。
- **功能範圍**：本專案僅於使用者本機瀏覽器／WebKit 視窗內提供純前端視覺與歌詞顯示強化，**不具備**下載受著作權保護之音樂、繞過 DRM、攔截廣告或規避 YouTube Music Premium／存取權限等功能。
- **僅含原始碼與免責**：本公開倉庫僅包含原始碼與建置腳本（**不含**任何第三方商標圖示，亦**不含**預編譯之 `.app`／`.dmg` 執行檔），並依 MIT License 以「現狀（AS IS）」提供，不附帶任何明示或默示保證。
