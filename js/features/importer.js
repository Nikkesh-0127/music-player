/* ZENOVA Local & Cloud Music Importer
 * Local: Multi-file, Folder (webkitdirectory), Drag & Drop, MP3/WAV/FLAC/M4A/OGG + ID3v2 + IndexedDB
 * Cloud: Validated URL import, Bulk paste, Provider detection, Audio probe & CORS diagnostics
 */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { uid, parseFilenameMeta, getPalette, generateCover, parseID3v2, validateAudioUrl, extractMultipleUrls } = Z.utils;

  const SUPPORTED_EXT = /\.(mp3|wav|flac|m4a|ogg|aac|opus|webm)$/i;

  function detectProvider(url) {
    try {
      const h = new URL(url).hostname.toLowerCase();
      if (h.includes('cloudinary')) return 'Cloudinary';
      if (h.includes('dropbox')) return 'Dropbox';
      if (h.includes('archive.org')) return 'Internet Archive';
      if (h.includes('supabase')) return 'Supabase';
      if (h.includes('amazonaws')) return 'AWS S3';
      if (h.includes('github')) return 'GitHub';
      return h.replace(/^www\./, '');
    } catch {
      return 'Cloud Link';
    }
  }

  function getFormatFromName(name) {
    const m = String(name || '').match(/\.(mp3|wav|flac|m4a|ogg|aac|opus|webm)(?:$|[?#])/i);
    return m ? m[1].toUpperCase() : 'AUDIO';
  }

  async function importLocalFiles(fileList) {
    const files = Array.from(fileList || []).filter(
      (f) => f.type.startsWith('audio/') || SUPPORTED_EXT.test(f.name)
    );
    if (!files.length) {
      Z.bus.emit('toast', { type: 'error', message: 'No supported audio files found (MP3, WAV, FLAC, M4A, OGG).' });
      return 0;
    }

    Z.bus.emit('toast', { type: 'info', message: `Importing ${files.length} local audio file(s)…` });
    let count = 0;

    for (const file of files) {
      try {
        const fallbackMeta = parseFilenameMeta(file.name);
        const id3 = /\.mp3$/i.test(file.name) ? await parseID3v2(file) : null;
        const title = (id3 && id3.title) || fallbackMeta.title;
        const artist = (id3 && id3.artist) || fallbackMeta.artist;
        const album = (id3 && id3.album) || (file.webkitRelativePath ? file.webkitRelativePath.split('/')[0] : 'Local Library');
        const genre = (id3 && id3.genre) || 'Local Audio';
        const palette = getPalette(title + artist);
        const artwork = (id3 && id3.artwork) || generateCover(title, artist, palette);

        const track = {
          id: uid('loc'),
          title,
          artist,
          album,
          genre,
          format: getFormatFromName(file.name),
          source: 'local',
          provider: 'This Device',
          url: '',
          sizeBytes: file.size,
          duration: 0,
          palette,
          artwork,
          status: 'ready',
          error: '',
          addedAt: Date.now(),
          lastPlayedAt: 0,
          playCount: 0,
          favorite: false
        };

        await Z.store.upsertTrack(track, file);
        if (!Z.store.state.queue.includes(track.id)) {
          Z.store.state.queue.push(track.id);
        }
        count++;
      } catch (err) {
        console.warn('[ZENOVA Import] Failed file:', file.name, err);
      }
    }

    if (count > 0) {
      Z.store.persistQueue();
      await Z.store.addImportHistory({ type: 'local', label: `Local Files (${count})`, count });
      Z.bus.emit('queue:changed', Z.store.state.queue);
      Z.bus.emit('toast', { type: 'success', message: `Imported ${count} local song(s) privately to IndexedDB!` });
    }
    return count;
  }

  async function importCloudUrls(rawText, customTitle = '', customArtist = '') {
    const urls = extractMultipleUrls(rawText);
    if (!urls.length) {
      // Try single URL check for helpful error message
      const check = validateAudioUrl(rawText);
      Z.bus.emit('toast', { type: 'error', message: check.error || 'Paste one or more valid https:// direct audio URLs.' });
      return { added: 0, skipped: 0, errors: [check.error || 'Invalid URL'] };
    }

    const existing = new Set(Z.store.state.tracks.map((t) => t.url).filter(Boolean));
    let added = 0;
    let skipped = 0;
    const errors = [];

    for (const raw of urls) {
      const check = validateAudioUrl(raw);
      if (!check.ok) {
        errors.push(`${raw.slice(0, 48)}… — ${check.error}`);
        continue;
      }
      if (existing.has(check.url)) {
        skipped++;
        continue;
      }

      const meta = parseFilenameMeta(check.url);
      const title = (urls.length === 1 && customTitle.trim()) || meta.title;
      const artist = (urls.length === 1 && customArtist.trim()) || meta.artist;
      const palette = getPalette(title + check.url);
      const track = {
        id: uid('cld'),
        title,
        artist,
        album: 'Cloud Import',
        genre: 'Cloud Audio',
        format: getFormatFromName(check.url),
        source: 'cloud',
        provider: detectProvider(check.url),
        url: check.url,
        duration: 0,
        palette,
        artwork: generateCover(title, artist, palette),
        status: 'pending',
        error: check.note || '',
        addedAt: Date.now(),
        lastPlayedAt: 0,
        playCount: 0,
        favorite: false
      };

      await Z.store.upsertTrack(track);
      existing.add(check.url);
      if (!Z.store.state.queue.includes(track.id)) {
        Z.store.state.queue.push(track.id);
      }
      probeCloudTrack(track.id);
      added++;
    }

    if (added > 0) {
      Z.store.persistQueue();
      await Z.store.addImportHistory({ type: 'cloud', label: `Cloud Import (${added} URLs)`, count: added });
      Z.bus.emit('queue:changed', Z.store.state.queue);
      Z.bus.emit('toast', { type: 'success', message: `Added ${added} cloud track(s)${skipped ? ` (${skipped} duplicates skipped)` : ''}` });
    } else if (skipped > 0 && !errors.length) {
      Z.bus.emit('toast', { type: 'info', message: `All ${skipped} link(s) are already in your library.` });
    } else if (errors.length) {
      Z.bus.emit('toast', { type: 'error', message: errors[0] });
    }

    return { added, skipped, errors };
  }

  /* Lightweight metadata/reachability probe using HTMLAudio (does not download full file) */
  function probeCloudTrack(trackId) {
    const track = Z.store.getTrack(trackId);
    if (!track || track.source !== 'cloud') return;
    track.status = 'loading';
    Z.bus.emit('library:changed', Z.store.state.tracks);

    const tester = new Audio();
    tester.preload = 'metadata';
    const done = () => {
      tester.src = '';
      Z.store.upsertTrack(track);
    };
    const timer = setTimeout(() => {
      if (track.status === 'loading') {
        track.status = 'ready';
        done();
      }
    }, 6500);

    tester.onloadedmetadata = () => {
      clearTimeout(timer);
      if (Number.isFinite(tester.duration)) track.duration = tester.duration;
      track.status = 'ready';
      track.error = '';
      done();
    };
    tester.onerror = () => {
      clearTimeout(timer);
      track.status = 'error';
      track.error = 'Stream failed to load metadata (check link permissions, format, or network).';
      done();
    };
    tester.src = track.url;
  }

  function pickLocalFiles(folderMode = false) {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'audio/*,.mp3,.wav,.flac,.m4a,.ogg,.aac,.opus';
    if (folderMode) {
      input.setAttribute('webkitdirectory', '');
      input.setAttribute('directory', '');
    }
    input.onchange = () => {
      if (input.files && input.files.length) importLocalFiles(input.files);
    };
    input.click();
  }

  Z.importer = {
    importLocalFiles,
    importCloudUrls,
    probeCloudTrack,
    pickLocalFiles,
    detectProvider
  };
})(window);
