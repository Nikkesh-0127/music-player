# ZENOVA Desktop Packaging Guide (Windows 10 • 4GB RAM Optimized)

## Option 1 — Zero-Bloat Native App Mode (Recommended for 4GB RAM)
Double-click `launch-zenova.bat` in the project root.
It launches `server.py` (Python stdlib, ~12 MB RAM) and opens **Microsoft Edge / Chrome in standalone `--app` mode** — no address bar, no tabs, native window controls, full Web Audio API, Voice Recognition, Service Worker & IndexedDB support!

To pin a Desktop shortcut:
```powershell
powershell -ExecutionPolicy Bypass -File .\desktop\zenova-desktop.ps1
```

## Option 2 — Install as PWA
1. Start `launch-zenova.bat` (or `python server.py`).
2. Open `http://127.0.0.1:8420/` in Edge or Chrome.
3. Click the **Install ZENOVA** icon in the address bar.
4. ZENOVA appears in your Start Menu and Taskbar as an installable desktop app.

## Option 3 — Standalone `.exe` via Tauri (Lightweight Alternative to Electron)
Because ZENOVA uses zero heavy JS bundlers, the entire web bundle is <150 KB and compiles to a tiny ~4–6 MB native Windows executable with Tauri (using Windows WebView2 instead of bundling Chromium):
1. Install Rust & Node.js LTS.
2. Run `npm init -y && npm i -D @tauri-apps/cli`.
3. Point `frontendDist` in `tauri.conf.json` to the `zenova/` root folder.
4. Build: `npx tauri build`.
