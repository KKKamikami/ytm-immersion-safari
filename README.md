# YTM-Immersion for Safari, macOS & Windows

[English](#english) | [繁體中文](#繁體中文)

---

## English

Unofficial **Userscript** and **native macOS / Windows standalone App** port of [naikaku1/YTM_Immersion](https://github.com/naikaku1/YTM_Immersion) (v3.0.7).  
Enjoy YouTube Music's immersive UI, synced lyrics, and smooth **30 FPS dithered WebGL fluid background** on macOS Safari, Windows browsers, or native standalone desktop apps.

### What's Improved for Cross-Platform Background Visuals

- **30 FPS `requestAnimationFrame` WebGL Fluid Background** (upgraded from upstream 12 FPS `setTimeout`, eliminating Windows 15.6 ms timer jitter).
- **4× Sharper Mesh Resolution + GLSL Dithering** (`RES_DIV = 3` + subtle screen-space dithering to eliminate 8-bit sRGB color banding on Windows monitors).
- **Overscanned Blurred Artwork Texture** (fixes Chromium/Skia dark-edge vignette bleeding on the 64×64 artwork texture so Windows colors stay as vibrant as macOS).
- **Smooth CSS Fallback** (disables 10 FPS stepped animation quantization when WebGL is unavailable).

### Option 1: Browser Userscript (Safari / Chrome / Edge)

1. Install a userscript manager (**Tampermonkey** or **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)** on Safari; **Tampermonkey** on Chrome/Edge).
2. Open the one-click install link:  
   👉 **[Install `ytm-immersion-safari.user.js` (Latest Release)](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest/download/ytm-immersion-safari.user.js)**
   - *Safari note*: If Safari displays the raw script code directly, this is normal — simply close the tab, then refresh YouTube Music to confirm the script is active.
3. Open [YouTube Music](https://music.youtube.com/) and press **`Option + Shift + I`** (`Alt + Shift + I` on Windows) or click the **IMMERSION** button.

### Option 2: Native macOS WebKit App (For Standalone Dock Window)

macOS Safari's built-in "Add to Dock" Web Apps block all Safari extensions. To run `YTM-Immersion` in a standalone Dock window, compile the included native `WKWebView` app on your Mac (requires Xcode Command Line Tools):

```bash
git clone https://github.com/KKKamikami/ytm-immersion-safari.git
cd ytm-immersion-safari
./macos-app/build-app.sh
```

- Installs `~/Applications/YTM Immersion.app` (Universal Binary: Apple Silicon + Intel) that you can drag to your Dock.
- **Native macOS Full Screen**: click the green window button or press **`Ctrl + Cmd + F`** (automatically coordinates with Always on Top).
- **Always on Top**: press **`Option + Cmd + T`** (or `YTM-Immersion > Keep Window on Top`; remembered across launches).
- **Remembers last window size and position** across restarts (supports compact sizes down to `420×320`).
- Pass `--dmg` to also package a local `.dmg` installer (`macos-app/dist/YTM-Immersion-macOS.dmg`).
- **Customizing the App Icon**: No third-party trademarked icon is bundled. Select `YTM Immersion.app` in Finder → press **`Cmd + I`** → paste/drag any custom image onto the top-left icon, or place your own `AppIcon.icns` at `macos-app/Resources/AppIcon.icns` before building.

### Option 3: Native Windows WebView2 App (Windows 10 / 11)

Run `YTM-Immersion` in a standalone native Windows app powered by Microsoft Edge **WebView2** with GPU rasterization enabled for silky WebGL backgrounds:

- **Direct Portable Download (Recommended)**: Download **`YTM-Immersion-Windows-x64.zip`** from **[Latest Release](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest)**, extract, and double-click `YTMImmersion.exe` (self-contained — no `.NET` install needed; uses Windows' built-in WebView2 Runtime).
- **Or Build from Source on Windows** (requires [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)):
  ```powershell
  git clone https://github.com/KKKamikami/ytm-immersion-safari.git
  cd ytm-immersion-safari
  .\windows-app\build-app.ps1 -Zip
  ```
- **Shortcuts & Features**:
  - **`F11`** or **`Alt + Enter`**: Enter / Exit **Full Screen** (`Esc` also exits).
  - **`Ctrl + Alt + T`**: Toggle **Keep Window on Top** (remembered across launches).
  - **`Alt + Shift + I`**: Toggle Immersion Mode.
  - **Remembers last window size, position, and maximized state** across restarts.
  - **Customizing the App Icon**: No third-party trademarked icon is bundled. Right-click a shortcut to `YTMImmersion.exe` → **Properties → Change Icon**, or place your own `AppIcon.ico` at `windows-app/Resources/AppIcon.ico` before running `build-app.ps1`.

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
全面升級跨平台動態背景渲染，讓 Windows 與 macOS 皆享有流暢的 **30 FPS 防色階斷層 WebGL 流動背景**。

### 跨平台背景動畫畫質強化

- **30 FPS `requestAnimationFrame` 流動背景**：將原版 12 FPS `setTimeout` 升級為原生 rAF 30 FPS，消除 Windows 15.6 ms 計時器抖動與卡頓。
- **4 倍渲染解析度＋GLSL 抖色（Dithering）**：將畫布解析度從 `1/6` 提升至 `1/3` 並加入畫面抖色，徹底消除 Windows 8-bit 螢幕暗部色階斷層。
- **修正 Chromium/Skia 封面邊緣發黑問題**：對 64×64 模糊封面紋理改採過掃描繪製，避免 Windows 瀏覽器背景混入黑邊而顯得灰暗混濁。
- **移除備援模式 10 FPS 階梯卡頓**：即使在無 WebGL 的舊電腦上，CSS 備援背景仍保持順滑流暢。

### 方式一：瀏覽器腳本安裝（Safari／Chrome／Edge）

1. 安裝腳本管理器（Safari 請從 Mac App Store 安裝 **Tampermonkey** 或 **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)**；Windows Chrome/Edge 請安裝 **Tampermonkey**）。
2. 開啟下方一鍵安裝連結：  
   👉 **[安裝 `ytm-immersion-safari.user.js`（最新版下載）](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest/download/ytm-immersion-safari.user.js)**
   - **Safari 說明**：若 Safari 點開後直接顯示腳本程式碼文字，這是正常現象；直接關閉該分頁，並重新整理 YouTube Music 確認是否已啟用即可。
3. 開啟 [YouTube Music](https://music.youtube.com/)，點擊 **IMMERSION** 按鈕或按快捷鍵 **`Option + Shift + I`**（Windows 為 `Alt + Shift + I`）即可切換沉浸模式。

### 方式二：原生 macOS WebKit 獨立視窗 App（適用於放 Dock 獨立開啟）

macOS Safari 內建的「加入 Dock（Safari Web App）」會強制停用所有延伸功能。可直接在本機編譯內附的純原生 `WKWebView` App（需具備 Xcode Command Line Tools）：

```bash
git clone https://github.com/KKKamikami/ytm-immersion-safari.git
cd ytm-immersion-safari
./macos-app/build-app.sh
```

- 編譯後自動安裝通用執行檔（Apple Silicon + Intel）至 `~/Applications/YTM Immersion.app`，拖進 Dock 即可使用。
- **原生 macOS 全螢幕**：點擊視窗左上角綠色按鈕或按 **`Ctrl + Cmd + F`** 進入／離開全螢幕（與視窗置頂自動協調切換）。
- **視窗置頂（Always on Top）**：按 **`Option + Cmd + T`** 或在選單列點選 `YTM-Immersion > Keep Window on Top` 切換（自動記憶狀態）。
- **自動記住上次關閉時的視窗大小與位置**，重新開啟即還原原本尺寸（支援縮小至 `420×320`）。
- 加上 `--dmg` 參數可一併在本機打包 `.dmg` 安裝檔（`macos-app/dist/YTM-Immersion-macOS.dmg`）。
- **自行更換 App 圖示**：本公開倉庫不含第三方商標圖示；在 Finder 選取 `YTM Immersion.app` → 按 **`Cmd + I`** 即可貼上自訂圖示，或在編譯前放入 `macos-app/Resources/AppIcon.icns`。

### 方式三：原生 Windows WebView2 獨立視窗 App（Windows 10 / 11）

採用 Windows 內建 **Microsoft Edge WebView2** 原生核心，預設開啟 GPU 硬體光柵化，讓 Windows 也能擁有如 macOS 般絲滑的獨立音樂視窗：

- **免安裝直接下載（推薦）**：前往 **[Latest Release](https://github.com/KKKamikami/ytm-immersion-safari/releases/latest)** 下載 **`YTM-Immersion-Windows-x64.zip`**，解壓後直接雙擊 `YTMImmersion.exe` 即可使用（已內嵌獨立執行環境，免另外安裝 .NET，亦不含第三方商標圖示）。
- **或在 Windows 本機從原始碼編譯**（需安裝 [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)）：
  ```powershell
  git clone https://github.com/KKKamikami/ytm-immersion-safari.git
  cd ytm-immersion-safari
  .\windows-app\build-app.ps1 -Zip
  ```
- **快捷鍵與功能**：
  - **`F11`** 或 **`Alt + Enter`**：進入／離開**全螢幕**（按 `Esc` 亦可離開）。
  - **`Ctrl + Alt + T`**：開啟／關閉**視窗置頂**（自動記憶狀態）。
  - **`Alt + Shift + I`**：開啟／關閉沉浸模式。
  - **自動記住上次關閉的視窗大小、位置與最大化狀態**，並支援 Windows 10/11 原生深色標題列。
  - **自行更換圖示**：對 `YTMImmersion.exe` 建立捷徑 → 右鍵「內容 → 變更圖示」，或在編譯前將自訂圖示放至 `windows-app/Resources/AppIcon.ico`。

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
