# ZENOVA Android App Build Guide

## Browser Limitation Notice (Background Playback)
Mobile browsers (Chrome / Firefox on Android) may throttle timers, suspend Web Audio FFT analysis, or stop audio playback after extended lock-screen time due to OS battery optimization. Media Session controls help, **but reliable uninterrupted background playback & notification controls require a native Android Foreground Media Service.**

## Option 1 — Quick Install (PWA)
1. Host the `zenova/` folder over HTTPS (e.g., GitHub Pages, Cloudflare Pages, or Netlify).
2. Open the HTTPS URL in Chrome on Android.
3. Tap **⋮ → Add to Home screen / Install app**.
4. Launches fullscreen with touch-friendly bottom navigation, swipe gestures, and offline app shell.

## Option 2 — Native Android APK via Capacitor (Full Background Audio)
Requires **Node.js LTS** and **Android Studio**:

```bash
cd zenova/android
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap copy android
```

### Add Reliable Native Background Playback Plugin
To play audio reliably with the screen off and show rich lock-screen notification controls:
1. Install a Capacitor audio foreground plugin (or ExoPlayer / AndroidX Media3 `MediaSessionService`), such as `@capawesome/capacitor-android-edge-to-edge-support` + native `Media3` service bridge.
2. Add permissions to `android/app/src/main/AndroidManifest.xml`:
   ```xml
   <uses-permission android:name="android.permission.INTERNET" />
   <uses-permission android:name="android.permission.RECORD_AUDIO" />
   <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
   <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
   <uses-permission android:name="android.permission.WAKE_LOCK" />
   ```
3. Note: `RECORD_AUDIO` is used **only** when the user explicitly taps the Voice Assistant microphone button.
4. Build APK in Android Studio: `npx cap open android` → **Build → Build APK(s)**.
