# ZENOVA — Installation & Usage Guide

## Quick Start (Windows 10 — Zero Dependencies)
1. Open the folder `C:\Users\lalitha\.gemini\antigravity\scratch\zenova`.
2. Double-click **`launch-zenova.bat`**.
3. Wait 1 second — ZENOVA launches in a clean standalone app window powered by Python's built-in HTTP server (`http://127.0.0.1:8420`).

*(No Node.js, no `npm install`, no database setup required!)*

## Manual Launch
```bash
cd zenova
python server.py
```
Then open `http://127.0.0.1:8420/` in Microsoft Edge, Chrome, or Firefox.

## First-Run Features Ready Immediately
- **26 Pre-loaded Cloudinary Cloud Tracks** (cleaned URLs, editable metadata, unique neon SVG album artwork).
- **2 Starter Playlists** (`High Energy & Mass Beats` & `Midnight Melodies & Chill`).
- **Signature Three-Bar Sound System** pulsing across the logo, hero, mini player, fullscreen player, and Visualizer Studio.
- **Performance Auto-Detection**: automatically chooses Balanced Mode on 4GB RAM PCs; switch between **LOW**, **BALANCED**, and **ULTRA** in Settings anytime.

## Importing Your Own Music
- **Drag & Drop** MP3, WAV, FLAC, M4A, or OGG files anywhere onto the ZENOVA window.
- Click **Import Music** in the top bar (or **Import Folder** inside *My Library*).
- Files stay **100% private** inside your browser's local IndexedDB storage and are never uploaded anywhere.

## Adding Cloud Music Links
1. Open **Cloud Hub**.
2. Paste one or multiple public direct audio URLs (spaces, newlines, or even joined `...mp3https://...` links are automatically cleaned!).
3. Click **Import Cloud Music**.

## Voice Control (Tamil & English)
1. Click the **Mic** icon in the top bar or open **Voice Control**.
2. Choose `English (India)`, `English (US)`, or `தமிழ் (Tamil)`.
3. Allow microphone access when prompted (never activates silently).
4. Or type any command into the **Text Command Fallback** box!
