# YTM-Immersion for Safari, macOS & Windows

[English](#english) | [繁體中文](#繁體中文)

---

## English

Unofficial **Userscript** and **native macOS / Windows standalone App** port of [naikaku1/YTM_Immersion](https://github.com/naikaku1/YTM_Immersion) (v3.0.7).  
Enjoy YouTube Music's immersive UI, synced lyrics, and smooth **dithered WebGL fluid background (with auto-detected system refresh-rate FPS up to 120 / 144 / 240+ Hz)** on macOS Safari, Windows browsers, or native standalone desktop apps.

### Two Standalone Editions + Dynamic System Refresh-Rate FPS Control

Both editions are **completely separate, standalone builds** (available as Browser Userscripts, macOS `.app`s, and Windows `.exe`s) with independent settings storage so you can install either or both side-by-side:

- **Simplified Mod Edition (`ytm-immersion-mod.user.js` / `YTM Immersion.app` / `YTMImmersion-Mod.exe`)**: Features a redesigned compact **3-tab top segmented bar** settings panel (*Appearance*, *Lyrics & Sync*, *Maintenance*) keeping the exact original dark glassmorphism, `#ff2d55` accent, and SVG icons — removing translation, sources, Discord, and non-essential clutter.
- **Author Style Edition (`ytm-immersion-safari.user.js` / `YTM Immersion Author.app` / `YTMImmersion-Author.exe`)**: Preserves the complete original 8-tab settings panel from upstream verbatim, enhanced with dynamic FPS control and upgraded cross-platform fluid background rendering.
- **Dynamic System Refresh-Rate FPS Control (`12 – System Max Hz`, included in both editions)**: Automatically detects your monitor's native refresh rate (`60 / 120 / 144 / 165 / 240+ Hz`) as the slider ceiling, with live presets and an uncapped native-VSync **Max** option.
- **Cross-Platform Fluid Background Engine**: `requestAnimationFrame` frame pacing (eliminates Windows 15.6 ms timer jitter), 4× sharper mesh (`RES_DIV = 3`), GLSL screen-space dithering (eliminates 8-bit banding on Windows monitors), crisp unblurred 64×64 artwork texture fed directly to WebGL (fixes Chromium/Skia 2D canvas blur washout so Windows matches macOS WebKit vibrancy), and smooth CSS fallback.

### Option 1: Browser Userscript (Safari / Chrome / Edge)

1. Install a userscript manager (**Tampermonkey** or **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)** on Safari; **Tampermonkey** on Chrome/Edge).
2. Choose your preferred standalone edition:
   - 👉 **[Install Simplified Mod Edition (`ytm-immersion-mod.user.js`)](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest/download/ytm-immersion-mod.user.js)** *(Redesigned 3-tab minimal UI)*
   - 👉 **[Install Author Style Edition (`ytm-immersion-safari.user.js`)](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest/download/ytm-immersion-safari.user.js)** *(Full original 8-tab UI)*
   - *Safari note*: If Safari displays the raw script code directly, this is normal — simply close the tab, then refresh YouTube Music to confirm the script is active.
3. Open [YouTube Music](https://music.youtube.com/) and press **`Option + Shift + I`** (`Alt + Shift + I` on Windows) or click the **IMMERSION** button.

### Option 2: Native macOS WebKit Apps (Both Mod & Author Editions)

macOS Safari's built-in "Add to Dock" Web Apps block all Safari extensions. To run `YTM-Immersion` in a standalone Dock window, compile the included native `WKWebView` apps on your Mac (requires Xcode Command Line Tools):

```bash
git clone https://github.com/KKKamikami/ytm-immersion-safari.git
cd ytm-immersion-safari
./macos-app/build-app.sh               # Builds BOTH Mod & Author .app editions
# Or pick one: --edition mod / --edition author
```

- Installs **both** `~/Applications/YTM Immersion.app` (Simplified Mod) and `~/Applications/YTM Immersion Author.app` (Author Style) as Universal Binaries (Apple Silicon + Intel) with independent settings storage.
- **Native macOS Full Screen**: click the green window button or press **`Ctrl + Cmd + F`** (automatically coordinates with Always on Top).
- **Always on Top**: press **`Option + Cmd + T`** (or `YTM-Immersion > Keep Window on Top`; remembered across launches).
- **Remembers last window size and position** across restarts (supports compact sizes down to `420×320`).
- Pass `--dmg` to also package local `.dmg` installers (`YTM-Immersion-Mod-macOS.dmg` & `YTM-Immersion-Author-macOS.dmg`).
- **Customizing the App Icon**: No third-party trademarked icon is bundled. Select the `.app` in Finder → press **`Cmd + I`** → paste/drag any custom image onto the top-left icon, or place your own `AppIcon.icns` at `macos-app/Resources/AppIcon.icns` before building.

### Option 3: Native Windows WebView2 Apps (Both Mod & Author Editions, Windows 10 / 11)

Run `YTM-Immersion` in a standalone native Windows app powered by Microsoft Edge **WebView2** with GPU rasterization enabled for silky WebGL backgrounds:

- **Direct Portable Download (Recommended)**: Download from **[Latest Release](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest)** (self-contained — no `.NET` install needed):
  - 👉 **`YTM-Immersion-Mod-Windows-x64.zip`** (`YTMImmersion-Mod.exe` — Redesigned 3-tab minimal UI)
  - 👉 **`YTM-Immersion-Author-Windows-x64.zip`** (`YTMImmersion-Author.exe` — Full Author Style 8-tab UI)
- **Or Build Both Editions from Source on Windows** (requires [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)):
  ```powershell
  git clone https://github.com/KKKamikami/ytm-immersion-safari.git
  cd ytm-immersion-safari
  .\windows-app\build-app.ps1 -Edition all -Zip
  ```
- **Shortcuts & Features**:
  - **`F11`** or **`Alt + Enter`**: Enter / Exit **Full Screen** (`Esc` also exits).
  - **`Ctrl + Alt + T`**: Toggle **Keep Window on Top** (remembered across launches).
  - **`Alt + Shift + I`**: Toggle Immersion Mode.
  - **Remembers last window size, position, and maximized state** across restarts.
  - **Customizing the App Icon**: No third-party trademarked icon is bundled. Drop your own `app.ico` next to `YTMImmersion-Mod.exe` / `YTMImmersion-Author.exe` to automatically apply it to the window and taskbar at launch (no rebuild needed), or right-click a shortcut → **Properties → Change Icon**.

### Security & Privacy (macOS & Windows Apps)

- Enforces HTTPS-only connections for external APIs.
- Injected scripts and native bridges are strictly scoped to `music.youtube.com` — **zero script injection** on `accounts.google.com` during Google sign-in.
- Cross-origin lyrics/translation requests use a strict HTTPS host allowlist with a cookie-free HTTP client (`ephemeral` `URLSession` on macOS / `UseCookies = false` `HttpClient` on Windows), isolating your Google login cookies from third-party APIs.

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
- **Source-Only Git Repo & As-Is**: This Git repository tracks source code and build scripts only (**no** third-party trademarked icons). Any prebuilt Windows ZIP in Releases is compiled transparently from this MIT source via GitHub Actions without third-party icons. Provided **"AS IS"** without warranty of any kind under the MIT License.

---

## 繁體中文

本專案為 [naikaku1/YTM_Immersion](https://github.com/naikaku1/YTM_Immersion)（v3.0.7）的非官方 **瀏覽器 Userscript** 與 **macOS／Windows 原生獨立視窗 App** 移植版。  
全面升級跨平台動態背景渲染，讓 Windows 與 macOS 皆享有流暢的 **防色階斷層 WebGL 流動背景（自動偵測螢幕更新率上限，支援 60 / 120 / 144 / 240+ Hz）**。

### 雙獨立版本設定介面＋自動偵測系統上限 FPS

魔改簡化版與原作者風格版為**完全分開的獨立版本**（同時提供瀏覽器腳本、macOS `.app` 與 Windows `.exe`），兩者設定檔各自獨立、無內部切換干擾，可單獨安裝或同時並存：

- **魔改簡化版（`ytm-immersion-mod.user.js`／`YTM Immersion.app`／`YTMImmersion-Mod.exe`）**：全新設計的緊湊型**頂部 3 分頁膠囊分頁列**介面（外觀與背景、歌詞與同步、維護與重設），100% 沿用原版深色玻璃擬態、`#ff2d55` 強調色與 SVG 圖標，徹底移除翻譯、來源、Discord 等較少使用的項目。
- **原作者風格版（`ytm-immersion-safari.user.js`／`YTM Immersion Author.app`／`YTMImmersion-Author.exe`）**：完整保留原作者原版 8 分頁設定介面，並同步內建全新動態 FPS 調節與跨平台流動背景畫質強化。
- **背景動畫幀率（FPS）自動偵測系統上限（`12 – 螢幕最高更新率`，雙版本皆內建）**：自動偵測本機螢幕更新率作為滑桿上限（支援 `60 / 120 / 144 / 165 / 240+ Hz`），內建動態預設鈕與「系統上限（原生滿幀）」模式，即時生效免重新整理並自動記憶。
- **跨平台流動背景畫質強化**：原生 `requestAnimationFrame` 節拍（消除 Windows 15.6 ms 計時器抖動）、4 倍畫布解析度（`RES_DIV = 3`）＋ GLSL 抖色（消除 Windows 8-bit 色階斷層）、將清晰 64×64 封面直接送入 WebGL（修復 Windows Chromium/Skia 過度模糊變灰泥的問題，完整對齊 macOS WebKit 鮮明波浪），以及順滑的 CSS 備援模式。

### 方式一：瀏覽器腳本安裝（Safari／Chrome／Edge）

1. 安裝腳本管理器（Safari 請從 Mac App Store 安裝 **Tampermonkey** 或 **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)**；Windows Chrome/Edge 請安裝 **Tampermonkey**）。
2. 依喜好選擇想安裝的獨立版本（兩版本皆內建動態系統上限 FPS）：
   - 👉 **[安裝魔改簡化版（`ytm-immersion-mod.user.js`）](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest/download/ytm-immersion-mod.user.js)** *（全新頂部 3 分頁極簡設定介面）*
   - 👉 **[安裝原作者風格版（`ytm-immersion-safari.user.js`）](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest/download/ytm-immersion-safari.user.js)** *（完整原版 8 分頁設定介面）*
   - **Safari 說明**：若 Safari 點開後直接顯示腳本程式碼文字，這是正常現象；直接關閉該分頁，並重新整理 YouTube Music 確認是否已啟用即可。
3. 開啟 [YouTube Music](https://music.youtube.com/)，點擊 **IMMERSION** 按鈕或按快捷鍵 **`Option + Shift + I`**（Windows 為 `Alt + Shift + I`）即可切換沉浸模式。

### 方式二：原生 macOS WebKit 獨立視窗 App（同時提供魔改版與原作者版）

macOS Safari 內建的「加入 Dock（Safari Web App）」會強制停用所有延伸功能。可直接在本機編譯內附的純原生 `WKWebView` App（需具備 Xcode Command Line Tools）：

```bash
git clone https://github.com/KKKamikami/ytm-immersion-safari.git
cd ytm-immersion-safari
./macos-app/build-app.sh               # 一次編譯魔改版與原作者版雙 .app
# 或單獨編譯：--edition mod / --edition author
```

- 編譯後自動安裝**雙版本**通用執行檔（Apple Silicon + Intel）至 `~/Applications/YTM Immersion.app`（魔改簡化版）與 `~/Applications/YTM Immersion Author.app`（原作者風格版），兩者設定各自獨立、可並存使用。
- **原生 macOS 全螢幕**：點擊視窗左上角綠色按鈕或按 **`Ctrl + Cmd + F`** 進入／離開全螢幕（與視窗置頂自動協調切換）。
- **視窗置頂（Always on Top）**：按 **`Option + Cmd + T`** 或在選單列點選 `YTM-Immersion > Keep Window on Top` 切換（自動記憶狀態）。
- **自動記住上次關閉時的視窗大小與位置**，重新開啟即還原原本尺寸（支援縮小至 `420×320`）。
- 加上 `--dmg` 參數可一併在本機打包雙版本 `.dmg` 安裝檔（`YTM-Immersion-Mod-macOS.dmg` 與 `YTM-Immersion-Author-macOS.dmg`）。
- **自行更換 App 圖示**：本公開倉庫不含第三方商標圖示；在 Finder 選取 `.app` → 按 **`Cmd + I`** 即可貼上自訂圖示，或在編譯前放入 `macos-app/Resources/AppIcon.icns`。

### 方式三：原生 Windows WebView2 獨立視窗 App（同時提供魔改版與原作者版，Windows 10 / 11）

採用 Windows 內建 **Microsoft Edge WebView2** 原生核心，預設開啟 GPU 硬體光柵化，讓 Windows 也能擁有如 macOS 般絲滑的獨立音樂視窗：

- **免安裝直接下載（推薦）**：前往 **[Latest Release](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest)** 依喜好下載對應版本（已內嵌獨立執行環境，免裝 .NET，亦不含第三方商標圖示）：
  - 👉 **`YTM-Immersion-Mod-Windows-x64.zip`**（`YTMImmersion-Mod.exe` — 全新頂部 3 分頁極簡介面）
  - 👉 **`YTM-Immersion-Author-Windows-x64.zip`**（`YTMImmersion-Author.exe` — 原作者完整 8 分頁介面）
- **或在 Windows 本機從原始碼一次編譯雙版本**（需安裝 [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)）：
  ```powershell
  git clone https://github.com/KKKamikami/ytm-immersion-safari.git
  cd ytm-immersion-safari
  .\windows-app\build-app.ps1 -Edition all -Zip
  ```
- **快捷鍵與功能**：
  - **`F11`** 或 **`Alt + Enter`**：進入／離開**全螢幕**（按 `Esc` 亦可離開）。
  - **`Ctrl + Alt + T`**：開啟／關閉**視窗置頂**（自動記憶狀態）。
  - **`Alt + Shift + I`**：開啟／關閉沉浸模式。
  - **自動記住上次關閉的視窗大小、位置與最大化狀態**，並支援 Windows 10/11 原生深色標題列。
  - **自行更換圖示**：本公開倉庫不含第三方商標圖示；只要將自訂的 `app.ico` 放在 `.exe` 同資料夾下，開啟時就會自動套用到視窗與工作列圖示（免重新編譯），亦可對捷徑按右鍵「內容 → 變更圖示」。

### 安全性與隱私保護（macOS & Windows App）

- 外部 API 強制 HTTPS 加密連線。
- 腳本與原生橋接嚴格鎖定僅在 `music.youtube.com` 生效，**Google 登入頁（`accounts.google.com`）零腳本注入**。
- 跨網域歌詞與翻譯 API 採用嚴格 HTTPS 網域白名單與無 Cookie HTTP 客戶端（macOS 使用 `ephemeral` `URLSession`、Windows 使用 `UseCookies = false` `HttpClient`），徹底隔離你的 Google 登入 Cookie。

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
- **僅含原始碼與免責**：本 Git 倉庫僅保存原始碼與建置腳本（**不含**任何第三方商標圖示）；Release 中若提供 Windows 攜帶版壓縮檔，皆由 GitHub Actions 直接從本 MIT 原始碼公開建置且不含第三方圖示。全專案依 MIT License 以「現狀（AS IS）」提供，不附帶任何明示或默示保證。
