# ZENOVA — Future Update & Extension Guide

## Architecture Highlights
- Zero bundler, zero external runtime dependencies.
- Clean module namespace `window.Zenova`:
  - `core/` — `bus.js`, `utils.js`, `store.js`, `audio-engine.js`
  - `data/` — `seed-library.js`
  - `features/` — `three-bars.js`, `visualizer.js`, `voice-assistant.js`, `importer.js`, `playlists.js`, `ui-components.js`
  - `views/` — `home.js`, `library.js`, `cloud.js`, `playlists-view.js`, `visualizer-view.js`, `voice-view.js`, `settings-view.js`

## Adding New Features
- **New Visualizer Style**: Add an option button in `js/views/visualizer-view.js` and a draw branch inside `drawVizStudio()` in `js/features/visualizer.js`.
- **New Theme**: Define a `html[data-theme="yourtheme"]` token block in `css/tokens.css` and add the `<option>` in `js/views/settings-view.js`.
- **New Voice Language / Commands**: Add phrases to `executeCommand()` in `js/features/voice-assistant.js`.
- **Synced Lyrics (.lrc)**: Add an `lrc` text field to track objects in `store.js` and render current line inside `fs-player` on `player:time` events.
- **Native Android Background Audio**: Integrate AndroidX Media3 Foreground Service via Capacitor (see `android/README-ANDROID.md`).

## Updating the Service Worker
After modifying CSS or JS files, bump `CACHE_NAME` in `sw.js` (e.g. `zenova-shell-v1.0.1`) so installed PWAs refresh cleanly.
