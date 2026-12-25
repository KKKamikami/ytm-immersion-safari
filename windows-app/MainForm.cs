using System.Diagnostics;
using System.Drawing;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace YTMImmersion;

internal sealed class MainForm : Form
{
    private const string HomeUrl = "https://music.youtube.com/";
#if EDITION_AUTHOR
    private const string AppWindowTitle = "YTM Immersion Author";
    private const string AppDataFolderName = "YTMImmersionAuthorApp";
#else
    private const string AppWindowTitle = "YTM Immersion Mod";
    private const string AppDataFolderName = "YTMImmersionApp";
#endif
    private const int MinWindowWidth = 420;
    private const int MinWindowHeight = 320;

    // Strict HTTPS host allowlist for cross-origin lyrics, translation, and CDN assets.
    // Google login cookies are NEVER sent to these hosts (cookie-free HttpClient).
    private static readonly HashSet<string> AllowedXhrHosts = new(StringComparer.OrdinalIgnoreCase)
    {
        "lrclib.net",
        "lyricsplus-seven.vercel.app",
        "lyricsplus.prjktla.workers.dev",
        "lyricsplus.prjktla.my.id",
        "api-lyrics.simpmusic.org",
        "lrchub.coreone.work",
        "api-free.deepl.com",
        "api.deepl.com",
        "music.163.com",
        "raw.githubusercontent.com",
        "cdn.jsdelivr.net",
        "krcs.kugou.com",
        "lyrics.kugou.com",
        "api.liriqo-alfarrizi.workers.dev",
        "buaaa.buachi.work",
    };

    private static readonly HttpClient CookieFreeHttp = new(new HttpClientHandler
    {
        UseCookies = false,
        AutomaticDecompression = System.Net.DecompressionMethods.All,
    })
    {
        Timeout = TimeSpan.FromSeconds(20),
    };

    private readonly string _appDataDir;
    private readonly string _gmStoragePath;
    private readonly string _windowFramePath;
    private readonly string _settingsPath;
    private readonly object _storageLock = new();
    private JsonObject _gmStore = new();

    private readonly WebView2 _webView = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black };
    private readonly MenuStrip _menuStrip = new();
    private ToolStripMenuItem _alwaysOnTopMenuItem = null!;
    private ToolStripMenuItem _fullScreenMenuItem = null!;

    private CoreWebView2Environment? _webViewEnv;
    private string _userscriptSource = string.Empty;
    private bool _isAlwaysOnTop;
    private bool _isFullScreen;
    private bool _isReadyForFrameSaving;
    private FormBorderStyle _savedBorderStyle = FormBorderStyle.Sizable;
    private FormWindowState _savedWindowState = FormWindowState.Normal;
    private Rectangle _savedNormalBounds = new(120, 80, 1280, 800);

    public MainForm()
    {
        _appDataDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            AppDataFolderName
        );
        Directory.CreateDirectory(_appDataDir);
        _gmStoragePath = Path.Combine(_appDataDir, "gm-storage.json");
        _windowFramePath = Path.Combine(_appDataDir, "window-frame.json");
        _settingsPath = Path.Combine(_appDataDir, "settings.json");

        LoadGmStorage();
        LoadSettings();
        LoadUserscript();

        Text = AppWindowTitle;
        BackColor = Color.Black;
        ForeColor = Color.White;
        MinimumSize = new Size(MinWindowWidth, MinWindowHeight);
        KeyPreview = true;
        LoadCustomIconIfPresent();

        RestoreInitialWindowFrame();
        SetupMenuStrip();

        Controls.Add(_webView);
        Controls.Add(_menuStrip);
        MainMenuStrip = _menuStrip;

        TopMost = _isAlwaysOnTop;
        _alwaysOnTopMenuItem.Checked = _isAlwaysOnTop;

        HandleCreated += (_, _) => EnableDarkTitleBar(Handle);
        Load += async (_, _) => await OnFormLoadAsync();
        ResizeEnd += (_, _) => SaveWindowFrame();
        Move += (_, _) => SaveWindowFrame();
        Resize += (_, _) =>
        {
            if (!_isFullScreen && WindowState == FormWindowState.Normal)
            {
                _savedNormalBounds = Bounds;
            }
            SaveWindowFrame();
        };
        FormClosing += (_, _) => SaveWindowFrame();
    }

    // MARK: - Dark Title Bar (Windows 10/11)

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

    private static void EnableDarkTitleBar(IntPtr hwnd)
    {
        try
        {
            int enabled = 1;
            if (DwmSetWindowAttribute(hwnd, 20, ref enabled, sizeof(int)) != 0)
            {
                DwmSetWindowAttribute(hwnd, 19, ref enabled, sizeof(int));
            }
        }
        catch
        {
            // Ignore on older Windows versions
        }
    }

    // MARK: - Menu & Shortcuts

    private void SetupMenuStrip()
    {
        _menuStrip.Renderer = new DarkMenuRenderer();
        _menuStrip.BackColor = Color.FromArgb(18, 18, 22);
        _menuStrip.ForeColor = Color.FromArgb(230, 230, 235);
        _menuStrip.Padding = new Padding(4, 2, 4, 2);

        var appMenu = new ToolStripMenuItem("YTM-Immersion");

        var toggleImmersionItem = new ToolStripMenuItem("Toggle Immersion Mode (Alt+Shift+I)");
        toggleImmersionItem.Click += (_, _) => ToggleImmersionMode();
        appMenu.DropDownItems.Add(toggleImmersionItem);

        _alwaysOnTopMenuItem = new ToolStripMenuItem("Keep Window on Top (Ctrl+Alt+T)")
        {
            CheckOnClick = false,
        };
        _alwaysOnTopMenuItem.Click += (_, _) => SetAlwaysOnTop(!_isAlwaysOnTop);
        appMenu.DropDownItems.Add(_alwaysOnTopMenuItem);

        _fullScreenMenuItem = new ToolStripMenuItem("Enter Full Screen (F11)");
        _fullScreenMenuItem.Click += (_, _) => ToggleFullScreen();
        appMenu.DropDownItems.Add(_fullScreenMenuItem);

        appMenu.DropDownItems.Add(new ToolStripSeparator());

        var reloadItem = new ToolStripMenuItem("Reload (Ctrl+R)");
        reloadItem.Click += (_, _) => _webView.CoreWebView2?.Reload();
        appMenu.DropDownItems.Add(reloadItem);

        var backItem = new ToolStripMenuItem("Back (Alt+Left)");
        backItem.Click += (_, _) => { if (_webView.CoreWebView2?.CanGoBack == true) _webView.CoreWebView2.GoBack(); };
        appMenu.DropDownItems.Add(backItem);

        var forwardItem = new ToolStripMenuItem("Forward (Alt+Right)");
        forwardItem.Click += (_, _) => { if (_webView.CoreWebView2?.CanGoForward == true) _webView.CoreWebView2.GoForward(); };
        appMenu.DropDownItems.Add(forwardItem);

        var homeItem = new ToolStripMenuItem("YouTube Music Home");
        homeItem.Click += (_, _) => _webView.CoreWebView2?.Navigate(HomeUrl);
        appMenu.DropDownItems.Add(homeItem);

        appMenu.DropDownItems.Add(new ToolStripSeparator());

        var exitItem = new ToolStripMenuItem("Exit");
        exitItem.Click += (_, _) => Close();
        appMenu.DropDownItems.Add(exitItem);

        _menuStrip.Items.Add(appMenu);
    }

    protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
    {
        if (keyData == Keys.F11 || keyData == (Keys.Alt | Keys.Enter))
        {
            ToggleFullScreen();
            return true;
        }
        if (keyData == Keys.Escape && _isFullScreen)
        {
            SetFullScreen(false);
            return true;
        }
        if (keyData == (Keys.Control | Keys.Alt | Keys.T))
        {
            SetAlwaysOnTop(!_isAlwaysOnTop);
            return true;
        }
        if (keyData == (Keys.Control | Keys.R) || keyData == Keys.F5)
        {
            _webView.CoreWebView2?.Reload();
            return true;
        }
        if (keyData == (Keys.Alt | Keys.Left))
        {
            if (_webView.CoreWebView2?.CanGoBack == true) _webView.CoreWebView2.GoBack();
            return true;
        }
        if (keyData == (Keys.Alt | Keys.Right))
        {
            if (_webView.CoreWebView2?.CanGoForward == true) _webView.CoreWebView2.GoForward();
            return true;
        }
        return base.ProcessCmdKey(ref msg, keyData);
    }

    private void ToggleImmersionMode()
    {
        if (_webView.CoreWebView2 == null) return;
        _ = _webView.CoreWebView2.ExecuteScriptAsync("""
            (() => {
              const m = (window.__ytmiNativeMenus || [])[0];
              if (m && typeof m.fn === 'function') m.fn();
            })();
            """);
    }

    private void SetAlwaysOnTop(bool enabled)
    {
        _isAlwaysOnTop = enabled;
        if (!_isFullScreen)
        {
            TopMost = enabled;
        }
        _alwaysOnTopMenuItem.Checked = enabled;
        SaveSettings();
    }

    private void ToggleFullScreen() => SetFullScreen(!_isFullScreen);

    private void SetFullScreen(bool enter)
    {
        if (_isFullScreen == enter) return;

        if (enter)
        {
            SaveWindowFrame();
            _savedBorderStyle = FormBorderStyle;
            _savedWindowState = WindowState;
            if (WindowState == FormWindowState.Normal)
            {
                _savedNormalBounds = Bounds;
            }
            _isFullScreen = true;
            SuspendLayout();
            _menuStrip.Visible = false;
            TopMost = false;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = Screen.FromControl(this).Bounds;
            ResumeLayout(true);
            _fullScreenMenuItem.Text = "Exit Full Screen (F11 / Esc)";
        }
        else
        {
            _isFullScreen = false;
            SuspendLayout();
            FormBorderStyle = _savedBorderStyle;
            _menuStrip.Visible = true;
            if (_savedWindowState == FormWindowState.Maximized)
            {
                Bounds = _savedNormalBounds;
                WindowState = FormWindowState.Maximized;
            }
            else
            {
                WindowState = FormWindowState.Normal;
                Bounds = _savedNormalBounds;
            }
            TopMost = _isAlwaysOnTop;
            ResumeLayout(true);
            _fullScreenMenuItem.Text = "Enter Full Screen (F11)";
        }
    }

    // MARK: - Window Frame & Settings Persistence

    private void RestoreInitialWindowFrame()
    {
        try
        {
            if (File.Exists(_windowFramePath))
            {
                var doc = JsonNode.Parse(File.ReadAllText(_windowFramePath))?.AsObject();
                if (doc != null
                    && doc["x"]?.GetValue<int>() is int x
                    && doc["y"]?.GetValue<int>() is int y
                    && doc["width"]?.GetValue<int>() is int w
                    && doc["height"]?.GetValue<int>() is int h
                    && w >= MinWindowWidth && h >= MinWindowHeight)
                {
                    var rect = ClampToAvailableScreens(new Rectangle(x, y, w, h));
                    _savedNormalBounds = rect;
                    StartPosition = FormStartPosition.Manual;
                    Bounds = rect;
                    if (doc["maximized"]?.GetValue<bool>() == true)
                    {
                        WindowState = FormWindowState.Maximized;
                    }
                    return;
                }
            }
        }
        catch
        {
            // Fall back to default centered size
        }

        StartPosition = FormStartPosition.CenterScreen;
        Size = new Size(1280, 800);
        _savedNormalBounds = Bounds;
    }

    private static Rectangle ClampToAvailableScreens(Rectangle rect)
    {
        foreach (var screen in Screen.AllScreens)
        {
            if (screen.WorkingArea.IntersectsWith(rect))
            {
                return rect;
            }
        }
        var area = Screen.PrimaryScreen?.WorkingArea ?? new Rectangle(0, 0, 1280, 800);
        int w = Math.Min(rect.Width, area.Width);
        int h = Math.Min(rect.Height, area.Height);
        int x = area.X + (area.Width - w) / 2;
        int y = area.Y + (area.Height - h) / 2;
        return new Rectangle(x, y, w, h);
    }

    private void SaveWindowFrame()
    {
        if (!_isReadyForFrameSaving || _isFullScreen) return;
        if (WindowState == FormWindowState.Minimized) return;

        var rect = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        if (rect.Width < MinWindowWidth || rect.Height < MinWindowHeight) return;

        var payload = new JsonObject
        {
            ["x"] = rect.X,
            ["y"] = rect.Y,
            ["width"] = rect.Width,
            ["height"] = rect.Height,
            ["maximized"] = WindowState == FormWindowState.Maximized,
        };
        WriteAtomicText(_windowFramePath, payload.ToJsonString());
    }

    private void LoadSettings()
    {
        try
        {
            if (File.Exists(_settingsPath))
            {
                var doc = JsonNode.Parse(File.ReadAllText(_settingsPath))?.AsObject();
                _isAlwaysOnTop = doc?["alwaysOnTop"]?.GetValue<bool>() ?? false;
            }
        }
        catch
        {
            _isAlwaysOnTop = false;
        }
    }

    private void SaveSettings()
    {
        var payload = new JsonObject
        {
            ["alwaysOnTop"] = _isAlwaysOnTop,
        };
        WriteAtomicText(_settingsPath, payload.ToJsonString());
    }

    // MARK: - GM Storage

    private void LoadGmStorage()
    {
        lock (_storageLock)
        {
            try
            {
                if (File.Exists(_gmStoragePath))
                {
                    _gmStore = JsonNode.Parse(File.ReadAllText(_gmStoragePath))?.AsObject() ?? new JsonObject();
                    return;
                }
            }
            catch
            {
                // Ignore corrupted file and start fresh
            }
            _gmStore = new JsonObject();
        }
    }

    private string SnapshotGmStorageJson()
    {
        lock (_storageLock)
        {
            return _gmStore.ToJsonString();
        }
    }

    private void SetGmValue(string key, JsonNode? value)
    {
        lock (_storageLock)
        {
            if (value == null)
            {
                _gmStore.Remove(key);
            }
            else
            {
                _gmStore[key] = value.DeepClone();
            }
            WriteAtomicText(_gmStoragePath, _gmStore.ToJsonString());
        }
    }

    private void DeleteGmValue(string key)
    {
        lock (_storageLock)
        {
            _gmStore.Remove(key);
            WriteAtomicText(_gmStoragePath, _gmStore.ToJsonString());
        }
    }

    private static void WriteAtomicText(string path, string content)
    {
        try
        {
            string tmp = path + ".tmp";
            File.WriteAllText(tmp, content, Encoding.UTF8);
            File.Move(tmp, path, overwrite: true);
        }
        catch
        {
            // Ignore transient IO failures
        }
    }

    private void LoadUserscript()
    {
        string baseDir = AppContext.BaseDirectory;
        string[] candidates =
        [
            Path.Combine(baseDir, "ytm-immersion-safari.user.js"),
            Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "dist", "ytm-immersion-safari.user.js")),
        ];

        foreach (string candidate in candidates)
        {
            if (File.Exists(candidate))
            {
                _userscriptSource = File.ReadAllText(candidate, Encoding.UTF8);
                return;
            }
        }
    }

    // MARK: - WebView2 Setup & Native Bridge

    private async Task OnFormLoadAsync()
    {
        _isReadyForFrameSaving = true;

        try
        {
            string userDataDir = Path.Combine(_appDataDir, "WebView2Data");
            // Enable clean Windows D3D11 GPU rasterization for smooth WebGL fluid background
            var options = new CoreWebView2EnvironmentOptions(
                additionalBrowserArguments:
                    "--enable-gpu-rasterization --ignore-gpu-blocklist --autoplay-policy=no-user-gesture-required"
            );
            _webViewEnv = await CoreWebView2Environment.CreateAsync(null, userDataDir, options);
            await _webView.EnsureCoreWebView2Async(_webViewEnv);

            var core = _webView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = true;
            core.Settings.AreDevToolsEnabled = true;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsWebMessageEnabled = true;

            core.WebMessageReceived += OnWebMessageReceived;
            core.NewWindowRequested += OnNewWindowRequested;
            core.ContainsFullScreenElementChanged += (_, _) =>
            {
                SetFullScreen(core.ContainsFullScreenElement);
            };
            core.DOMContentLoaded += async (_, _) => await InjectUserscriptIfMusicOriginAsync(core);

            // Inject native GM_* bridge at document creation (strictly guarded to music.youtube.com)
            await core.AddScriptToExecuteOnDocumentCreatedAsync(BuildNativeGmBridgeJs());

            core.Navigate(HomeUrl);
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"Failed to initialize Microsoft Edge WebView2 Runtime.\nPlease install WebView2 Runtime from Microsoft.\n\nDetails: {ex.Message}",
                "YTM Immersion",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
        }
    }

    private async Task InjectUserscriptIfMusicOriginAsync(CoreWebView2 core)
    {
        if (string.IsNullOrEmpty(_userscriptSource)) return;
        if (!Uri.TryCreate(core.Source, UriKind.Absolute, out var uri)) return;
        if (!string.Equals(uri.Host, "music.youtube.com", StringComparison.OrdinalIgnoreCase)) return;

        string wrapped = $$"""
            (() => {
              if (location.hostname !== 'music.youtube.com') return;
              if (window.__YTMI_WIN_SCRIPT_INJECTED__) return;
              window.__YTMI_WIN_SCRIPT_INJECTED__ = true;
              try {
                {{_userscriptSource}}
              } catch (err) {
                console.error('[YTMImmersionWin] Userscript error:', err);
              }
            })();
            """;

        try
        {
            await core.ExecuteScriptAsync(wrapped);
        }
        catch
        {
            // Ignore navigation-in-progress script cancellation
        }
    }

    private string BuildNativeGmBridgeJs()
    {
        string initialJson = SnapshotGmStorageJson();
        return $$"""
            (() => {
              if (location.hostname !== 'music.youtube.com') return;
              if (window.__YTMI_NATIVE_BRIDGE_INSTALLED__) return;
              window.__YTMI_NATIVE_BRIDGE_INSTALLED__ = true;

              const nativeWebView = window.chrome && window.chrome.webview;
              const MIRROR_PREFIX = '__ytmi_native_gm__:';
              const initialData = {{initialJson}};
              const cache = new Map(Object.entries(initialData || {}));

              try {
                for (let i = 0; i < localStorage.length; i++) {
                  const k = localStorage.key(i);
                  if (!k || !k.startsWith(MIRROR_PREFIX)) continue;
                  const shortKey = k.slice(MIRROR_PREFIX.length);
                  const raw = localStorage.getItem(k);
                  if (raw === '__DELETED__') {
                    cache.delete(shortKey);
                  } else if (raw !== null) {
                    try { cache.set(shortKey, JSON.parse(raw)); } catch { cache.set(shortKey, raw); }
                  }
                }
              } catch {}

              window.GM_getValue = function(key, defaultValue) {
                return cache.has(key) ? cache.get(key) : defaultValue;
              };

              window.GM_setValue = function(key, value) {
                cache.set(key, value);
                try { localStorage.setItem(MIRROR_PREFIX + key, JSON.stringify(value)); } catch {}
                try {
                  nativeWebView?.postMessage({ type: 'ytmiStorage', op: 'set', key, value });
                } catch {}
              };

              window.GM_deleteValue = function(key) {
                cache.delete(key);
                try { localStorage.setItem(MIRROR_PREFIX + key, '__DELETED__'); } catch {}
                try {
                  nativeWebView?.postMessage({ type: 'ytmiStorage', op: 'delete', key });
                } catch {}
              };

              window.GM_listValues = function() {
                return Array.from(cache.keys());
              };

              window.GM_addStyle = function(css) {
                const style = document.createElement('style');
                style.textContent = css;
                const attach = () => {
                  const parent = document.head || document.documentElement;
                  if (parent) { parent.appendChild(style); return true; }
                  return false;
                };
                if (!attach()) {
                  const obs = new MutationObserver(() => { if (attach()) obs.disconnect(); });
                  obs.observe(document, { childList: true, subtree: true });
                }
                return style;
              };

              window.__ytmiNativeMenus = [];
              window.GM_registerMenuCommand = function(title, fn) {
                window.__ytmiNativeMenus.push({ title, fn });
              };

              const pendingXhr = new Map();
              let nextXhrId = 1;

              nativeWebView?.addEventListener('message', (event) => {
                const msg = event.data;
                if (!msg || msg.type !== 'ytmiXhrResponse') return;
                const entry = pendingXhr.get(msg.id);
                if (!entry) return;
                pendingXhr.delete(msg.id);
                entry(msg.payload);
              });

              window.GM_xmlhttpRequest = function(opts) {
                let aborted = false;
                const id = nextXhrId++;
                const payload = {
                  type: 'ytmiXhr',
                  id,
                  url: String(opts.url || ''),
                  method: String(opts.method || 'GET').toUpperCase(),
                  headers: opts.headers || {},
                  data: typeof opts.data === 'string' ? opts.data : '',
                };

                pendingXhr.set(id, (res) => {
                  if (aborted) return;
                  if (!res || res.error) {
                    opts.onerror?.({ error: res?.error || 'Native XHR failed' });
                    return;
                  }
                  const b64 = res.bodyBase64 || '';
                  const bin = b64 ? atob(b64) : '';
                  const bytes = new Uint8Array(bin.length);
                  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                  let responseText = '';
                  try { responseText = new TextDecoder('utf-8').decode(bytes); } catch {}
                  opts.onload?.({
                    status: res.status || 200,
                    statusText: res.statusText || '',
                    responseHeaders: res.responseHeaders || '',
                    finalUrl: res.finalUrl || payload.url,
                    response: opts.responseType === 'arraybuffer' ? bytes.buffer : responseText,
                    responseText,
                  });
                });

                try {
                  nativeWebView?.postMessage(payload);
                } catch (err) {
                  pendingXhr.delete(id);
                  opts.onerror?.({ error: String(err?.message || err) });
                }

                return {
                  abort() {
                    aborted = true;
                    pendingXhr.delete(id);
                    opts.onabort?.();
                  },
                };
              };

              window.unsafeWindow = window;
            })();
            """;
    }

    private async void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        // Strictly allow bridge messages only from music.youtube.com
        if (!Uri.TryCreate(e.Source, UriKind.Absolute, out var sourceUri)
            || !string.Equals(sourceUri.Host, "music.youtube.com", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        JsonObject? body;
        try
        {
            body = JsonNode.Parse(e.WebMessageAsJson)?.AsObject();
        }
        catch
        {
            return;
        }
        if (body == null) return;

        string? type = body["type"]?.GetValue<string>();
        if (type == "ytmiStorage")
        {
            string? op = body["op"]?.GetValue<string>();
            string? key = body["key"]?.GetValue<string>();
            if (string.IsNullOrEmpty(key)) return;

            if (op == "set")
            {
                SetGmValue(key, body["value"]);
            }
            else if (op == "delete")
            {
                DeleteGmValue(key);
            }
        }
        else if (type == "ytmiXhr")
        {
            int id = body["id"]?.GetValue<int>() ?? 0;
            JsonObject responsePayload = await HandleNativeXhrAsync(body);
            var envelope = new JsonObject
            {
                ["type"] = "ytmiXhrResponse",
                ["id"] = id,
                ["payload"] = responsePayload,
            };
            try
            {
                _webView.CoreWebView2?.PostWebMessageAsJson(envelope.ToJsonString());
            }
            catch
            {
                // Ignore if page navigated away
            }
        }
    }

    private static async Task<JsonObject> HandleNativeXhrAsync(JsonObject body)
    {
        string urlStr = body["url"]?.GetValue<string>() ?? string.Empty;
        if (!Uri.TryCreate(urlStr, UriKind.Absolute, out var uri)
            || !string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)
            || !AllowedXhrHosts.Contains(uri.Host))
        {
            return new JsonObject { ["error"] = "Blocked host or non-HTTPS URL" };
        }

        string methodStr = (body["method"]?.GetValue<string>() ?? "GET").ToUpperInvariant();
        using var req = new HttpRequestMessage(new HttpMethod(methodStr), uri);

        if (body["headers"] is JsonObject headers)
        {
            foreach (var kv in headers)
            {
                string? val = kv.Value?.GetValue<string>();
                if (val == null) continue;
                if (!req.Headers.TryAddWithoutValidation(kv.Key, val) && req.Content != null)
                {
                    req.Content.Headers.TryAddWithoutValidation(kv.Key, val);
                }
            }
        }

        string dataStr = body["data"]?.GetValue<string>() ?? string.Empty;
        if (!string.IsNullOrEmpty(dataStr))
        {
            string contentType = "application/x-www-form-urlencoded";
            if (body["headers"] is JsonObject hdrs)
            {
                foreach (var kv in hdrs)
                {
                    if (string.Equals(kv.Key, "Content-Type", StringComparison.OrdinalIgnoreCase)
                        && kv.Value?.GetValue<string>() is string ct && !string.IsNullOrWhiteSpace(ct))
                    {
                        contentType = ct.Split(';')[0].Trim();
                    }
                }
            }
            req.Content = new StringContent(dataStr, Encoding.UTF8, contentType);
        }

        try
        {
            using var resp = await CookieFreeHttp.SendAsync(req);
            byte[] bytes = await resp.Content.ReadAsByteArrayAsync();
            var rawHeaders = new StringBuilder();
            foreach (var h in resp.Headers)
            {
                rawHeaders.Append(h.Key).Append(": ").Append(string.Join(", ", h.Value)).Append("\r\n");
            }
            foreach (var h in resp.Content.Headers)
            {
                rawHeaders.Append(h.Key).Append(": ").Append(string.Join(", ", h.Value)).Append("\r\n");
            }

            return new JsonObject
            {
                ["status"] = (int)resp.StatusCode,
                ["statusText"] = resp.ReasonPhrase ?? string.Empty,
                ["responseHeaders"] = rawHeaders.ToString(),
                ["finalUrl"] = resp.RequestMessage?.RequestUri?.AbsoluteUri ?? urlStr,
                ["bodyBase64"] = Convert.ToBase64String(bytes),
            };
        }
        catch (Exception ex)
        {
            return new JsonObject { ["error"] = ex.Message };
        }
    }

    // MARK: - Google OAuth Popup Handling

    private async void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        if (Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri))
        {
            string host = uri.Host.ToLowerInvariant();
            bool isGoogleAuth =
                host.EndsWith("google.com")
                || host.EndsWith("youtube.com")
                || host.EndsWith("gstatic.com");

            if (!isGoogleAuth)
            {
                e.Handled = true;
                try
                {
                    Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
                }
                catch
                {
                    // Ignore shell launch errors
                }
                return;
            }
        }

        if (_webViewEnv == null) return;
        var deferral = e.GetDeferral();
        try
        {
            var popupForm = new Form
            {
                Text = "Sign In — YTM Immersion",
                Size = new Size(520, 680),
                StartPosition = FormStartPosition.CenterParent,
                BackColor = Color.Black,
                TopMost = TopMost,
                Icon = Icon,
            };
            popupForm.HandleCreated += (_, _) => EnableDarkTitleBar(popupForm.Handle);

            var popupWebView = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black };
            popupForm.Controls.Add(popupWebView);
            popupForm.Show(this);

            await popupWebView.EnsureCoreWebView2Async(_webViewEnv);
            popupWebView.CoreWebView2.WindowCloseRequested += (_, _) => popupForm.Close();
            e.NewWindow = popupWebView.CoreWebView2;
            e.Handled = true;
        }
        finally
        {
            deferral.Complete();
        }
    }

    private void LoadCustomIconIfPresent()
    {
        try
        {
            string iconPath = Path.Combine(AppContext.BaseDirectory, "app.ico");
            if (File.Exists(iconPath))
            {
                Icon = new Icon(iconPath);
            }
        }
        catch
        {
            // Ignore malformed or unreadable user-supplied icon files.
        }
    }

    // MARK: - Dark Menu Styling

    private sealed class DarkMenuRenderer : ToolStripProfessionalRenderer
    {
        public DarkMenuRenderer() : base(new DarkColorTable()) { }
    }

    private sealed class DarkColorTable : ProfessionalColorTable
    {
        private static readonly Color Bg = Color.FromArgb(24, 24, 28);
        private static readonly Color Hover = Color.FromArgb(52, 52, 62);
        private static readonly Color Border = Color.FromArgb(60, 60, 70);

        public override Color ToolStripDropDownBackground => Bg;
        public override Color ImageMarginGradientBegin => Bg;
        public override Color ImageMarginGradientMiddle => Bg;
        public override Color ImageMarginGradientEnd => Bg;
        public override Color MenuBorder => Border;
        public override Color MenuItemBorder => Border;
        public override Color MenuItemSelected => Hover;
        public override Color MenuItemSelectedGradientBegin => Hover;
        public override Color MenuItemSelectedGradientEnd => Hover;
        public override Color MenuItemPressedGradientBegin => Hover;
        public override Color MenuItemPressedGradientEnd => Hover;
        public override Color SeparatorDark => Border;
        public override Color SeparatorLight => Border;
    }
}
