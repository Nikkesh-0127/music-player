/* ZENOVA Persistent Store — IndexedDB (with Audio Blob Storage) + Safe Defaults */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});

  const DB_NAME = 'zenova_music_db';
  const DB_VERSION = 1;
  const STORES = ['tracks', 'blobs', 'playlists', 'trash', 'meta'];

  // Auto-detect lightweight mode for low-RAM PCs (e.g. Windows 10 4GB RAM)
  const lowRam = (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
                 (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);

  const DEFAULT_SETTINGS = {
    theme: 'neon',               // neon | aurora | cyber | emerald
    perfMode: lowRam ? 'balanced' : 'ultra', // low | balanced | ultra
    bgMode: 'orbs',              // gradient | orbs | artwork | void | custom
    customBg: '',                // data URL for custom background image
    bgIntensity: 70,             // 0-100
    vizEnabled: true,
    vizStyle: 'circular',        // circular | waves | spectrum | nebula | orb
    vizIntensity: 85,            // 10-100
    vizReactiveArt: true,
    voiceLang: 'en-IN',          // en-IN | en-US | ta-IN
    voiceHandsFree: true,        // Continuous auto-listening when mic permission is granted
    voiceSpeakReply: true,       // Speak confirmation aloud when supported
    deviceMode: 'pc',            // pc | phone (explicit layout/orientation toggle)
    autoNext: true,              // Automatically advance to next song when current finishes
    voiceShortcuts: {
      play: 'play music',
      pause: 'pause',
      next: 'next song',
      prev: 'previous song',
      fav: 'add to favorites'
    },
    volume: 0.85,
    muted: false,
    playbackRate: 1.0,
    crossfadeSec: 0,
    eqPreset: 'flat',
    eqBands: [0, 0, 0, 0, 0, 0], // 60, 230, 910, 3600, 7500, 14000 Hz
    bassBoost: 0,                // -12 to +12 dB
    trebleBoost: 0,              // -12 to +12 dB
    shuffle: false,
    repeat: 'all',               // off | all | one
    audioSinkId: '',
    contrast: 'normal',          // normal | high
    fontScale: 'normal',         // normal | large
    reduceMotion: 'auto',        // auto | true | false
    seededV1: false
  };

  let db = null;
  const blobUrlCache = new Map();

  const state = {
    tracks: [],
    playlists: [],
    trash: [],
    importHistory: [],
    voiceHistory: [],
    queue: [],
    queueIndex: -1,
    settings: { ...DEFAULT_SETTINGS },
    currentTrackId: null
  };

  function openDB() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) return resolve(null);
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const d = e.target.result;
          STORES.forEach((name) => {
            if (!d.objectStoreNames.contains(name)) {
              const keyPath = name === 'meta' ? 'key' : 'id';
              d.createObjectStore(name, { keyPath });
            }
          });
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  function idbGetAll(storeName) {
    return new Promise((resolve) => {
      if (!db) return resolve([]);
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  function idbPut(storeName, value) {
    return new Promise((resolve) => {
      if (!db) return resolve(false);
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(value);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  function idbDelete(storeName, key) {
    return new Promise((resolve) => {
      if (!db) return resolve(false);
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  function idbClear(storeName) {
    return new Promise((resolve) => {
      if (!db) return resolve(false);
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  function idbGet(storeName, key) {
    return new Promise((resolve) => {
      if (!db) return resolve(null);
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  function saveFastSettings() {
    try {
      localStorage.setItem('zenova_fast_settings', JSON.stringify({
        theme: state.settings.theme,
        perfMode: state.settings.perfMode,
        contrast: state.settings.contrast,
        fontScale: state.settings.fontScale,
        reduceMotion: state.settings.reduceMotion
      }));
    } catch {}
  }

  async function init() {
    db = await openDB();
    const [tracks, playlists, trash, metaRows] = await Promise.all([
      idbGetAll('tracks'),
      idbGetAll('playlists'),
      idbGetAll('trash'),
      idbGetAll('meta')
    ]);

    const meta = {};
    metaRows.forEach((m) => { meta[m.key] = m.value; });

    state.settings = { ...DEFAULT_SETTINGS, ...(meta.settings || {}) };
    state.importHistory = Array.isArray(meta.importHistory) ? meta.importHistory : [];
    state.voiceHistory = Array.isArray(meta.voiceHistory) ? meta.voiceHistory : [];
    state.tracks = tracks;
    state.playlists = playlists;
    state.trash = trash;

    // Seed all 26 user-provided Cloudinary cloud tracks on first run (never overwrite user deletions later)
    if (!state.settings.seededV1 && state.tracks.length === 0) {
      const seedTracks = Z.buildSeedTracks();
      const seedPlaylists = Z.buildSeedPlaylists();
      state.tracks = seedTracks;
      state.playlists = seedPlaylists;
      state.settings.seededV1 = true;

      state.importHistory.unshift({
        id: Z.utils.uid('imp'),
        type: 'cloud',
        label: 'Initial Cloudinary Cloud Collection',
        count: seedTracks.length,
        at: Date.now()
      });

      await Promise.all([
        ...seedTracks.map((t) => idbPut('tracks', t)),
        ...seedPlaylists.map((p) => idbPut('playlists', p)),
        idbPut('meta', { key: 'settings', value: state.settings }),
        idbPut('meta', { key: 'importHistory', value: state.importHistory })
      ]);
    }

    // Auto-sync any newly added starter cloud tracks (e.g. Putaapu Gang) without wiping user library
    if (state.settings.seededV1 && state.tracks.length > 0) {
      const existingUrls = new Set(state.tracks.map((t) => t.url).filter(Boolean));
      const newSeeds = Z.buildSeedTracks().filter((t) => t.url && !existingUrls.has(t.url));
      if (newSeeds.length && !state.settings.seededV27) {
        for (const nt of newSeeds) {
          state.tracks.unshift(nt);
          await idbPut('tracks', nt);
        }
        state.settings.seededV27 = true;
        await idbPut('meta', { key: 'settings', value: state.settings });
      }
    }

    // Restore queue cleanly (filter out missing IDs)
    const validIds = new Set(state.tracks.map((t) => t.id));
    state.queue = Array.isArray(meta.queue) ? meta.queue.filter((id) => validIds.has(id)) : [];
    if (!state.queue.length && state.tracks.length) {
      state.queue = state.tracks.map((t) => t.id);
    }
    state.currentTrackId = meta.currentTrackId && validIds.has(meta.currentTrackId)
      ? meta.currentTrackId
      : (state.queue[0] || null);
    state.queueIndex = state.queue.indexOf(state.currentTrackId);

    saveFastSettings();
    return state;
  }

  async function saveSettings(patch) {
    state.settings = { ...state.settings, ...patch };
    saveFastSettings();
    await idbPut('meta', { key: 'settings', value: state.settings });
    Z.bus.emit('settings:changed', state.settings);
    return state.settings;
  }

  async function upsertTrack(track, blob = null) {
    const idx = state.tracks.findIndex((t) => t.id === track.id);
    if (idx >= 0) state.tracks[idx] = track;
    else state.tracks.unshift(track);
    if (blob) {
      await idbPut('blobs', { id: track.id, blob });
      if (blobUrlCache.has(track.id)) {
        URL.revokeObjectURL(blobUrlCache.get(track.id));
        blobUrlCache.delete(track.id);
      }
    }
    await idbPut('tracks', track);
    Z.bus.emit('library:changed', state.tracks);
    return track;
  }

  async function removeTrack(trackId) {
    state.tracks = state.tracks.filter((t) => t.id !== trackId);
    state.queue = state.queue.filter((id) => id !== trackId);
    if (state.currentTrackId === trackId) {
      state.currentTrackId = state.queue[0] || null;
      state.queueIndex = state.currentTrackId ? 0 : -1;
    }
    state.playlists.forEach((p) => {
      p.trackIds = p.trackIds.filter((id) => id !== trackId);
      idbPut('playlists', p);
    });
    if (blobUrlCache.has(trackId)) {
      URL.revokeObjectURL(blobUrlCache.get(trackId));
      blobUrlCache.delete(trackId);
    }
    await Promise.all([idbDelete('tracks', trackId), idbDelete('blobs', trackId)]);
    Z.bus.emit('library:changed', state.tracks);
    Z.bus.emit('playlists:changed', state.playlists);
    Z.bus.emit('queue:changed', state.queue);
  }

  async function resolveTrackSrc(track) {
    if (!track) return null;
    if (track.source === 'local') {
      if (blobUrlCache.has(track.id)) return blobUrlCache.get(track.id);
      const rec = await idbGet('blobs', track.id);
      if (rec && rec.blob) {
        const url = URL.createObjectURL(rec.blob);
        blobUrlCache.set(track.id, url);
        return url;
      }
      return null;
    }
    return track.url || null;
  }

  async function savePlaylist(pl) {
    const idx = state.playlists.findIndex((p) => p.id === pl.id);
    if (idx >= 0) state.playlists[idx] = pl;
    else state.playlists.unshift(pl);
    await idbPut('playlists', pl);
    Z.bus.emit('playlists:changed', state.playlists);
    return pl;
  }

  async function deletePlaylistToTrash(plId) {
    const pl = state.playlists.find((p) => p.id === plId);
    if (!pl) return;
    state.playlists = state.playlists.filter((p) => p.id !== plId);
    const trashed = { ...pl, deletedAt: Date.now() };
    state.trash.unshift(trashed);
    await Promise.all([idbDelete('playlists', plId), idbPut('trash', trashed)]);
    Z.bus.emit('playlists:changed', state.playlists);
  }

  async function restorePlaylistFromTrash(plId) {
    const pl = state.trash.find((p) => p.id === plId);
    if (!pl) return;
    state.trash = state.trash.filter((p) => p.id !== plId);
    const restored = { ...pl };
    delete restored.deletedAt;
    state.playlists.unshift(restored);
    await Promise.all([idbDelete('trash', plId), idbPut('playlists', restored)]);
    Z.bus.emit('playlists:changed', state.playlists);
  }

  async function purgeTrash(plId = null) {
    if (plId) {
      state.trash = state.trash.filter((p) => p.id !== plId);
      await idbDelete('trash', plId);
    } else {
      state.trash = [];
      await idbClear('trash');
    }
    Z.bus.emit('playlists:changed', state.playlists);
  }

  async function addImportHistory(entry) {
    state.importHistory.unshift({ id: Z.utils.uid('imp'), at: Date.now(), ...entry });
    state.importHistory = state.importHistory.slice(0, 60);
    await idbPut('meta', { key: 'importHistory', value: state.importHistory });
  }

  async function addVoiceHistory(entry) {
    state.voiceHistory.unshift({ id: Z.utils.uid('vh'), at: Date.now(), ...entry });
    state.voiceHistory = state.voiceHistory.slice(0, 40);
    await idbPut('meta', { key: 'voiceHistory', value: state.voiceHistory });
    Z.bus.emit('voice:history', state.voiceHistory);
  }

  async function clearVoiceHistory() {
    state.voiceHistory = [];
    await idbPut('meta', { key: 'voiceHistory', value: [] });
    Z.bus.emit('voice:history', state.voiceHistory);
  }

  async function persistQueue() {
    await Promise.all([
      idbPut('meta', { key: 'queue', value: state.queue }),
      idbPut('meta', { key: 'currentTrackId', value: state.currentTrackId })
    ]);
  }

  function exportBackup() {
    return {
      app: 'ZENOVA',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      playlists: state.playlists,
      cloudTracks: state.tracks.filter((t) => t.source === 'cloud'),
      favorites: state.tracks.filter((t) => t.favorite).map((t) => t.id),
      note: 'Local audio binary blobs are kept private inside your browser IndexedDB and are not included in JSON backups.'
    };
  }

  async function importBackup(data) {
    if (!data || data.app !== 'ZENOVA') throw new Error('Invalid ZENOVA backup file');
    if (Array.isArray(data.cloudTracks)) {
      const existingUrls = new Set(state.tracks.map((t) => t.url).filter(Boolean));
      for (const ct of data.cloudTracks) {
        if (ct.url && !existingUrls.has(ct.url)) {
          await upsertTrack({ ...ct, id: ct.id || Z.utils.uid('trk') });
        }
      }
    }
    if (Array.isArray(data.playlists)) {
      for (const pl of data.playlists) {
        if (pl && pl.name) {
          await savePlaylist({ ...pl, id: pl.id || Z.utils.uid('pl') });
        }
      }
    }
    if (Array.isArray(data.favorites)) {
      const favSet = new Set(data.favorites);
      for (const t of state.tracks) {
        if (favSet.has(t.id) && !t.favorite) {
          t.favorite = true;
          await idbPut('tracks', t);
        }
      }
    }
    if (data.settings) {
      await saveSettings(data.settings);
    }
    Z.bus.emit('library:changed', state.tracks);
    Z.bus.emit('playlists:changed', state.playlists);
  }

  async function restoreSeedCloud() {
    const seed = Z.buildSeedTracks();
    const existingUrls = new Set(state.tracks.map((t) => t.url).filter(Boolean));
    let added = 0;
    for (const t of seed) {
      if (!existingUrls.has(t.url)) {
        await upsertTrack(t);
        added++;
      }
    }
    return added;
  }

  async function resetSettings() {
    const keepSeed = state.settings.seededV1;
    state.settings = { ...DEFAULT_SETTINGS, seededV1: keepSeed };
    saveFastSettings();
    await idbPut('meta', { key: 'settings', value: state.settings });
    Z.bus.emit('settings:changed', state.settings);
    return state.settings;
  }

  function getTrack(id) {
    return state.tracks.find((t) => t.id === id) || null;
  }

  Z.store = {
    state,
    DEFAULT_SETTINGS,
    init,
    getTrack,
    saveSettings,
    upsertTrack,
    removeTrack,
    resolveTrackSrc,
    savePlaylist,
    deletePlaylistToTrash,
    restorePlaylistFromTrash,
    purgeTrash,
    addImportHistory,
    addVoiceHistory,
    clearVoiceHistory,
    persistQueue,
    exportBackup,
    importBackup,
    restoreSeedCloud,
    resetSettings
  };
})(window);
