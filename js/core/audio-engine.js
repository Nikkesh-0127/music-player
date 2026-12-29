/* ZENOVA Audio Engine
 * Dual-deck HTML5 Audio + Web Audio API 6-Band EQ + Bass/Treble + Analyser FFT
 * Smart CORS fallback so remote cloud URLs ALWAYS play cleanly
 * Supports: Crossfade, Speed, Sleep Timer, setSinkId, MediaSession API
 */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { clamp } = Z.utils;

  const EQ_FREQS = [60, 230, 910, 3600, 7500, 14000];
  const EQ_PRESETS = {
    flat:       [0, 0, 0, 0, 0, 0],
    bass:       [6, 5, 1, 0, 1, 2],
    electronic: [5, 3, -1, 2, 4, 5],
    vocal:      [-2, 0, 4, 5, 2, 0],
    cinema:     [5, 2, 0, 2, 3, 4],
    night:      [2, 1, 0, -1, -2, -3]
  };

  let ctx = null;
  let eqFilters = [];
  let bassFilter = null;
  let trebleFilter = null;
  let masterGain = null;
  let analyser = null;
  let freqData = null;
  let timeData = null;

  // Main CORS-capable element + fallback element (for cloud URLs without Access-Control-Allow-Origin)
  let mainAudio = null;
  let rawAudio = null;
  let activeEl = null;
  let fadeEl = null;
  let sourceNode = null;
  let graphConnected = false;
  let fftMode = 'live'; // 'live' | 'ambient'
  let crossfadeTimer = null;
  let sleepTimer = null;
  let sleepEndsAt = 0;
  let currentTrack = null;
  let loadToken = 0;
  let retryWithoutCors = false;
  let simPhase = 0;

  // Smoothed energy state
  let smoothBass = 0.08;
  let smoothMid = 0.08;
  let smoothTreble = 0.08;

  function createAudioElement(useCors) {
    const el = new Audio();
    el.preload = 'metadata';
    if (useCors) el.crossOrigin = 'anonymous';
    el.playsInline = true;
    return el;
  }

  function ensureGraph() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      ctx = new AC();
      eqFilters = EQ_FREQS.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : (idx === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking');
        f.frequency.value = freq;
        f.Q.value = 1.2;
        f.gain.value = (Z.store.state.settings.eqBands && Z.store.state.settings.eqBands[idx]) || 0;
        return f;
      });

      bassFilter = ctx.createBiquadFilter();
      bassFilter.type = 'lowshelf';
      bassFilter.frequency.value = 110;
      bassFilter.gain.value = Z.store.state.settings.bassBoost || 0;

      trebleFilter = ctx.createBiquadFilter();
      trebleFilter.type = 'highshelf';
      trebleFilter.frequency.value = 9000;
      trebleFilter.gain.value = Z.store.state.settings.trebleBoost || 0;

      masterGain = ctx.createGain();
      masterGain.gain.value = 1;

      analyser = ctx.createAnalyser();
      analyser.fftSize = Z.store.state.settings.perfMode === 'low' ? 128 : 256;
      analyser.smoothingTimeConstant = 0.8;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      timeData = new Uint8Array(analyser.fftSize);

      // Wire chain: eq[0..5] -> bass -> treble -> analyser -> masterGain -> destination
      let node = eqFilters[0];
      for (let i = 1; i < eqFilters.length; i++) {
        node.connect(eqFilters[i]);
        node = eqFilters[i];
      }
      node.connect(bassFilter);
      bassFilter.connect(trebleFilter);
      trebleFilter.connect(analyser);
      analyser.connect(masterGain);
      masterGain.connect(ctx.destination);

      if (mainAudio && !graphConnected) {
        sourceNode = ctx.createMediaElementSource(mainAudio);
        sourceNode.connect(eqFilters[0]);
        graphConnected = true;
      }
    } catch (err) {
      console.warn('[ZENOVA Audio] Web Audio API unavailable:', err);
    }
  }

  function applySettingsToEl(el) {
    if (!el) return;
    const s = Z.store.state.settings;
    el.volume = s.muted ? 0 : clamp(Number(s.volume ?? 0.85), 0, 1);
    el.playbackRate = clamp(Number(s.playbackRate || 1), 0.5, 2.0);
    if (s.audioSinkId && typeof el.setSinkId === 'function') {
      el.setSinkId(s.audioSinkId).catch(() => {});
    }
  }

  function wireElementEvents(el, isCorsEl) {
    el.addEventListener('timeupdate', () => {
      if (el !== activeEl) return;
      Z.bus.emit('player:time', {
        currentTime: el.currentTime || 0,
        duration: Number.isFinite(el.duration) ? el.duration : (currentTrack ? currentTrack.duration : 0)
      });
    });

    el.addEventListener('loadedmetadata', () => {
      if (el !== activeEl || !currentTrack) return;
      const dur = Number.isFinite(el.duration) ? el.duration : 0;
      if (dur > 0 && Math.abs((currentTrack.duration || 0) - dur) > 1) {
        currentTrack.duration = dur;
        currentTrack.status = 'ready';
        currentTrack.error = '';
        Z.store.upsertTrack(currentTrack);
      }
      Z.bus.emit('player:time', { currentTime: el.currentTime || 0, duration: dur });
      updateMediaSessionPosition();
    });

    el.addEventListener('playing', () => {
      if (el !== activeEl) return;
      if (currentTrack && currentTrack.status !== 'ready') {
        currentTrack.status = 'ready';
        currentTrack.error = '';
        Z.store.upsertTrack(currentTrack);
      }
      Z.bus.emit('player:state', getSnapshot());
    });

    el.addEventListener('pause', () => {
      if (el !== activeEl) return;
      Z.bus.emit('player:state', getSnapshot());
    });

    el.addEventListener('waiting', () => {
      if (el !== activeEl) return;
      Z.bus.emit('player:loading', true);
    });

    el.addEventListener('canplay', () => {
      if (el !== activeEl) return;
      Z.bus.emit('player:loading', false);
    });

    el.addEventListener('ended', () => {
      if (el !== activeEl) return;
      handleEnded();
    });

    el.addEventListener('error', async () => {
      if (el !== activeEl || !currentTrack) return;
      // Smart CORS fallback: retry remote cloud link on non-CORS audio element
      if (isCorsEl && !retryWithoutCors && currentTrack.source === 'cloud') {
        retryWithoutCors = true;
        console.info('[ZENOVA] Retrying stream without CORS for playback compatibility:', currentTrack.title);
        const token = loadToken;
        const src = await Z.store.resolveTrackSrc(currentTrack);
        if (token !== loadToken || !src) return;
        const wasPlaying = true;
        try { mainAudio.pause(); } catch {}
        activeEl = rawAudio;
        fftMode = 'ambient';
        rawAudio.src = src;
        applySettingsToEl(rawAudio);
        Z.bus.emit('player:fftMode', fftMode);
        if (wasPlaying) {
          rawAudio.play().catch((e) => {
            reportTrackError('Autoplay or stream error: ' + (e.message || 'Tap play again'));
          });
        }
        return;
      }
      const mediaErr = el.error;
      const msg = mediaErr
        ? ({ 1: 'Playback aborted', 2: 'Network error while loading audio', 3: 'Audio decode error / unsupported format', 4: 'Source unreachable or unsupported by browser' }[mediaErr.code] || 'Unable to play audio')
        : 'Unable to load audio';
      reportTrackError(msg);
    });
  }

  function reportTrackError(msg) {
    Z.bus.emit('player:loading', false);
    if (currentTrack) {
      currentTrack.status = 'error';
      currentTrack.error = msg;
      Z.store.upsertTrack(currentTrack);
    }
    Z.bus.emit('toast', { type: 'error', message: `${currentTrack ? currentTrack.title : 'Track'}: ${msg}` });
    Z.bus.emit('player:state', getSnapshot());
  }

  function handleEnded() {
    const s = Z.store.state.settings;
    if (s.repeat === 'one') {
      seek(0);
      play();
      return;
    }
    if (s.autoNext === false) {
      pause();
      return;
    }
    // If queue ended up with only 1 track (e.g. single search result), seamlessly continue into full library
    if (Z.store.state.queue.length <= 1 && Z.store.state.tracks.length > 1) {
      const allIds = Z.store.state.tracks.map((t) => t.id);
      const curId = currentTrack ? currentTrack.id : allIds[0];
      Z.store.state.queue = allIds;
      Z.store.state.queueIndex = Math.max(0, allIds.indexOf(curId));
      Z.store.persistQueue();
      Z.bus.emit('queue:changed', allIds);
    }
    next(true);
  }

  function init() {
    mainAudio = createAudioElement(true);
    rawAudio = createAudioElement(false);
    fadeEl = createAudioElement(false);
    activeEl = mainAudio;

    wireElementEvents(mainAudio, true);
    wireElementEvents(rawAudio, false);

    applySettingsToEl(mainAudio);
    applySettingsToEl(rawAudio);

    // Preload current track metadata silently without autoplaying
    const initial = Z.store.getTrack(Z.store.state.currentTrackId);
    if (initial) {
      currentTrack = initial;
      applyTrackAccent(initial);
    }

    setupMediaSession();

    Z.bus.on('settings:changed', (s) => {
      applySettingsToEl(activeEl);
      if (analyser) {
        analyser.fftSize = s.perfMode === 'low' ? 128 : 256;
        freqData = new Uint8Array(analyser.frequencyBinCount);
        timeData = new Uint8Array(analyser.fftSize);
      }
      applyEQ(s.eqBands, s.bassBoost, s.trebleBoost);
    });
  }

  function applyEQ(bands, bass, treble) {
    if (eqFilters.length && Array.isArray(bands)) {
      eqFilters.forEach((f, i) => {
        if (typeof bands[i] === 'number') f.gain.value = clamp(bands[i], -12, 12);
      });
    }
    if (bassFilter && typeof bass === 'number') bassFilter.gain.value = clamp(bass, -12, 12);
    if (trebleFilter && typeof treble === 'number') trebleFilter.gain.value = clamp(treble, -12, 12);
  }

  function applyTrackAccent(track) {
    const [c1, c2, c3] = (track && track.palette) || ['#00f5ff', '#7c3aed', '#00ff9d'];
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--song-c1', c1);
    rootStyle.setProperty('--song-c2', c2);
    rootStyle.setProperty('--song-c3', c3);
    const artEl = document.getElementById('ambient-art');
    if (artEl && track && track.artwork) {
      artEl.style.backgroundImage = `url("${track.artwork}")`;
    }
  }

  function runCrossfadeFrom(oldEl) {
    const sec = Number(Z.store.state.settings.crossfadeSec || 0);
    if (!sec || !oldEl || oldEl.paused) return;
    clearInterval(crossfadeTimer);
    try {
      fadeEl.src = oldEl.currentSrc;
      fadeEl.currentTime = oldEl.currentTime;
      fadeEl.volume = oldEl.volume;
      fadeEl.play().catch(() => {});
      const startVol = oldEl.volume;
      const steps = Math.max(8, Math.round(sec * 12));
      let step = 0;
      crossfadeTimer = setInterval(() => {
        step++;
        const ratio = step / steps;
        fadeEl.volume = Math.max(0, startVol * (1 - ratio));
        if (step >= steps) {
          clearInterval(crossfadeTimer);
          fadeEl.pause();
          fadeEl.src = '';
        }
      }, (sec * 1000) / steps);
    } catch {}
  }

  async function loadAndPlay(trackId, autoPlay = true) {
    const track = Z.store.getTrack(trackId);
    if (!track) return;

    const myToken = ++loadToken;
    retryWithoutCors = false;

    if (activeEl && !activeEl.paused && autoPlay && Z.store.state.settings.crossfadeSec > 0) {
      runCrossfadeFrom(activeEl);
    }
    try { mainAudio.pause(); rawAudio.pause(); } catch {}

    currentTrack = track;
    Z.store.state.currentTrackId = track.id;
    let qIdx = Z.store.state.queue.indexOf(track.id);
    if (qIdx === -1) {
      Z.store.state.queue.unshift(track.id);
      qIdx = 0;
    }
    Z.store.state.queueIndex = qIdx;
    Z.store.persistQueue();

    applyTrackAccent(track);
    Z.bus.emit('player:track', track);
    Z.bus.emit('player:loading', true);

    const src = await Z.store.resolveTrackSrc(track);
    if (myToken !== loadToken) return;
    if (!src) {
      reportTrackError('Audio source missing (re-import local file if browser cleared storage)');
      return;
    }

    ensureGraph();
    activeEl = mainAudio;
    fftMode = 'live';
    mainAudio.src = src;
    applySettingsToEl(mainAudio);
    Z.bus.emit('player:fftMode', fftMode);

    if (autoPlay) {
      try {
        await mainAudio.play();
        track.lastPlayedAt = Date.now();
        track.playCount = (track.playCount || 0) + 1;
        Z.store.upsertTrack(track);
      } catch (err) {
        if (myToken !== loadToken) return;
        // Let error event handle CORS fallback; only toast on autoplay block
        if (err && err.name === 'NotAllowedError') {
          Z.bus.emit('player:loading', false);
          Z.bus.emit('toast', { type: 'info', message: 'Tap Play to start audio playback.' });
        }
      }
    } else {
      Z.bus.emit('player:loading', false);
    }

    updateMediaSessionMetadata(track);
    Z.bus.emit('player:state', getSnapshot());
  }

  async function play() {
    ensureGraph();
    if (!currentTrack) {
      if (Z.store.state.queue.length) return loadAndPlay(Z.store.state.queue[0], true);
      if (Z.store.state.tracks.length) return loadAndPlay(Z.store.state.tracks[0].id, true);
      Z.bus.emit('toast', { type: 'info', message: 'Import a song or add a cloud link first.' });
      return;
    }
    if (!activeEl.src) {
      return loadAndPlay(currentTrack.id, true);
    }
    try {
      await activeEl.play();
      currentTrack.lastPlayedAt = Date.now();
      Z.store.upsertTrack(currentTrack);
    } catch (err) {
      if (currentTrack.source === 'cloud' && !retryWithoutCors) {
        activeEl.dispatchEvent(new Event('error'));
      } else {
        Z.bus.emit('toast', { type: 'error', message: err.message || 'Unable to start playback' });
      }
    }
    Z.bus.emit('player:state', getSnapshot());
  }

  function pause() {
    try { activeEl.pause(); } catch {}
    Z.bus.emit('player:state', getSnapshot());
  }

  function stop() {
    try {
      activeEl.pause();
      activeEl.currentTime = 0;
    } catch {}
    Z.bus.emit('player:time', { currentTime: 0, duration: getDuration() });
    Z.bus.emit('player:state', getSnapshot());
  }

  function togglePlay() {
    if (isPlaying()) pause();
    else play();
  }

  function seek(sec) {
    if (!activeEl || !Number.isFinite(sec)) return;
    const dur = getDuration();
    try {
      activeEl.currentTime = clamp(sec, 0, dur || sec);
    } catch {}
    Z.bus.emit('player:time', { currentTime: activeEl.currentTime || 0, duration: dur });
    updateMediaSessionPosition();
  }

  function setVolume(vol) {
    const v = clamp(vol, 0, 1);
    Z.store.saveSettings({ volume: v, muted: v === 0 ? true : false });
    if (activeEl) activeEl.volume = v;
  }

  function toggleMute() {
    const nextMuted = !Z.store.state.settings.muted;
    Z.store.saveSettings({ muted: nextMuted });
    if (activeEl) activeEl.volume = nextMuted ? 0 : clamp(Z.store.state.settings.volume, 0, 1);
  }

  function setPlaybackRate(rate) {
    const r = clamp(Number(rate) || 1, 0.5, 2.0);
    Z.store.saveSettings({ playbackRate: r });
    if (activeEl) activeEl.playbackRate = r;
  }

  function toggleShuffle() {
    const nextSh = !Z.store.state.settings.shuffle;
    Z.store.saveSettings({ shuffle: nextSh });
    Z.bus.emit('toast', { type: 'info', message: `Shuffle ${nextSh ? 'enabled' : 'disabled'}` });
  }

  function cycleRepeat() {
    const order = ['off', 'all', 'one'];
    const cur = Z.store.state.settings.repeat || 'all';
    const nxt = order[(order.indexOf(cur) + 1) % order.length];
    Z.store.saveSettings({ repeat: nxt });
    Z.bus.emit('toast', { type: 'info', message: `Repeat: ${nxt.toUpperCase()}` });
  }

  function next(fromAutoEnd = false) {
    const q = Z.store.state.queue;
    if (!q.length) return;
    const s = Z.store.state.settings;
    let nextIdx;
    if (s.shuffle && q.length > 1) {
      do { nextIdx = Math.floor(Math.random() * q.length); } while (nextIdx === Z.store.state.queueIndex);
    } else {
      nextIdx = Z.store.state.queueIndex + 1;
      if (nextIdx >= q.length) {
        if (fromAutoEnd && s.repeat === 'off') {
          pause();
          return;
        }
        nextIdx = 0;
      }
    }
    loadAndPlay(q[nextIdx], true);
  }

  function prev() {
    if (activeEl && activeEl.currentTime > 3.5) {
      seek(0);
      return;
    }
    const q = Z.store.state.queue;
    if (!q.length) return;
    const idx = Z.store.state.queueIndex <= 0 ? q.length - 1 : Z.store.state.queueIndex - 1;
    loadAndPlay(q[idx], true);
  }

  function setQueue(trackIds, startId = null, autoPlay = true) {
    const valid = trackIds.filter((id) => Z.store.getTrack(id));
    Z.store.state.queue = valid;
    if (startId && valid.includes(startId)) {
      loadAndPlay(startId, autoPlay);
    } else if (valid.length) {
      loadAndPlay(valid[0], autoPlay);
    }
    Z.store.persistQueue();
    Z.bus.emit('queue:changed', Z.store.state.queue);
  }

  function addToQueue(trackId, playNext = false) {
    const q = Z.store.state.queue;
    const idx = q.indexOf(trackId);
    if (playNext) {
      if (idx >= 0) q.splice(idx, 1);
      const insertAt = Math.min(Z.store.state.queueIndex + 1, q.length);
      q.splice(insertAt, 0, trackId);
      Z.bus.emit('toast', { type: 'success', message: 'Queued to play next' });
    } else {
      if (idx === -1) q.push(trackId);
      Z.bus.emit('toast', { type: 'success', message: 'Added to queue' });
    }
    Z.store.persistQueue();
    Z.bus.emit('queue:changed', q);
  }

  function removeFromQueue(index) {
    const q = Z.store.state.queue;
    if (index < 0 || index >= q.length) return;
    const [removed] = q.splice(index, 1);
    if (index < Z.store.state.queueIndex) Z.store.state.queueIndex--;
    else if (removed === Z.store.state.currentTrackId) Z.store.state.queueIndex = Math.min(index, q.length - 1);
    Z.store.persistQueue();
    Z.bus.emit('queue:changed', q);
  }

  function reorderQueue(fromIdx, toIdx) {
    const q = Z.store.state.queue;
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= q.length || toIdx >= q.length) return;
    const [item] = q.splice(fromIdx, 1);
    q.splice(toIdx, 0, item);
    Z.store.state.queueIndex = q.indexOf(Z.store.state.currentTrackId);
    Z.store.persistQueue();
    Z.bus.emit('queue:changed', q);
  }

  function setSleepTimer(minutes) {
    clearTimeout(sleepTimer);
    if (!minutes || minutes <= 0) {
      sleepEndsAt = 0;
      Z.bus.emit('player:sleep', 0);
      return;
    }
    sleepEndsAt = Date.now() + minutes * 60000;
    sleepTimer = setTimeout(() => {
      pause();
      sleepEndsAt = 0;
      Z.bus.emit('player:sleep', 0);
      Z.bus.emit('toast', { type: 'info', message: 'Sleep timer ended — playback paused.' });
    }, minutes * 60000);
    Z.bus.emit('player:sleep', sleepEndsAt);
    Z.bus.emit('toast', { type: 'success', message: `Sleep timer set for ${minutes} min` });
  }

  function getSleepRemainingMin() {
    if (!sleepEndsAt) return 0;
    return Math.max(0, Math.ceil((sleepEndsAt - Date.now()) / 60000));
  }

  async function listAudioOutputs() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter((d) => d.kind === 'audiooutput');
    } catch {
      return [];
    }
  }

  function setupMediaSession() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => play());
      navigator.mediaSession.setActionHandler('pause', () => pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => prev());
      navigator.mediaSession.setActionHandler('nexttrack', () => next());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details && typeof details.seekTime === 'number') seek(details.seekTime);
      });
    } catch {}
  }

  function updateMediaSessionMetadata(track) {
    if (!('mediaSession' in navigator) || !track) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title || 'ZENOVA',
        artist: track.artist || 'Unknown Artist',
        album: track.album || 'ZENOVA Library',
        artwork: track.artwork && !track.artwork.startsWith('data:image/svg')
          ? [{ src: track.artwork, sizes: '512x512', type: 'image/png' }]
          : []
      });
    } catch {}
  }

  function updateMediaSessionPosition() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    const dur = getDuration();
    if (!dur || !Number.isFinite(dur)) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate: activeEl.playbackRate || 1,
        position: clamp(activeEl.currentTime || 0, 0, dur)
      });
    } catch {}
  }

  function isPlaying() {
    return !!(activeEl && !activeEl.paused && !activeEl.ended);
  }

  function getDuration() {
    if (activeEl && Number.isFinite(activeEl.duration) && activeEl.duration > 0) return activeEl.duration;
    return (currentTrack && currentTrack.duration) || 0;
  }

  function getSnapshot() {
    return {
      track: currentTrack,
      playing: isPlaying(),
      currentTime: (activeEl && activeEl.currentTime) || 0,
      duration: getDuration(),
      fftMode,
      sleepEndsAt
    };
  }

  /* Returns normalized real-time audio energy { bass, mid, treble, overall, spectrum, waveform, mode, playing } */
  function getAudioEnergy() {
    const playing = isPlaying();
    let bass = 0.08, mid = 0.08, treble = 0.08;

    if (playing && fftMode === 'live' && analyser && freqData && ctx && ctx.state === 'running') {
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);
      const len = freqData.length;
      const bEnd = Math.max(2, Math.floor(len * 0.14));
      const mEnd = Math.max(bEnd + 2, Math.floor(len * 0.52));
      let bs = 0, ms = 0, ts = 0;
      for (let i = 0; i < len; i++) {
        const v = freqData[i] / 255;
        if (i < bEnd) bs += v;
        else if (i < mEnd) ms += v;
        else ts += v;
      }
      bass = bs / bEnd;
      mid = ms / (mEnd - bEnd);
      treble = ts / Math.max(1, len - mEnd);

      // If browser silently zeros CORS stream samples, blend gently with ambient envelope
      if (bass + mid + treble < 0.008) {
        simPhase += 0.095;
        bass = 0.34 + Math.abs(Math.sin(simPhase * 1.15)) * 0.52;
        mid = 0.28 + Math.abs(Math.sin(simPhase * 1.85 + 1.1)) * 0.58;
        treble = 0.22 + Math.abs(Math.sin(simPhase * 2.9 + 2.4)) * 0.48;
      }
    } else if (playing) {
      // Ambient beat-reactive envelope when CORS prevents raw FFT sampling
      simPhase += 0.09;
      bass = 0.28 + Math.pow(Math.abs(Math.sin(simPhase * 1.08)), 2) * 0.66;
      mid = 0.24 + Math.abs(Math.sin(simPhase * 1.7 + 0.9)) * 0.62;
      treble = 0.18 + Math.abs(Math.cos(simPhase * 2.6 + 2.0)) * 0.56;
    } else {
      // Calm breathing idle animation
      simPhase += 0.024;
      bass = 0.16 + Math.sin(simPhase) * 0.06;
      mid = 0.26 + Math.sin(simPhase + 1.2) * 0.09;
      treble = 0.19 + Math.sin(simPhase + 2.4) * 0.07;
    }

    // Smooth ballistics (fast attack, silky release)
    smoothBass += (bass - smoothBass) * (bass > smoothBass ? 0.38 : 0.16);
    smoothMid += (mid - smoothMid) * (mid > smoothMid ? 0.38 : 0.16);
    smoothTreble += (treble - smoothTreble) * (treble > smoothTreble ? 0.40 : 0.18);

    return {
      bass: clamp(smoothBass, 0.08, 1),
      mid: clamp(smoothMid, 0.1, 1),
      treble: clamp(smoothTreble, 0.08, 1),
      overall: clamp((smoothBass + smoothMid + smoothTreble) / 3, 0.08, 1),
      spectrum: freqData,
      waveform: timeData,
      mode: fftMode,
      playing
    };
  }

  Z.audio = {
    EQ_FREQS,
    EQ_PRESETS,
    init,
    loadAndPlay,
    play,
    pause,
    stop,
    togglePlay,
    seek,
    setVolume,
    toggleMute,
    setPlaybackRate,
    toggleShuffle,
    cycleRepeat,
    next,
    prev,
    setQueue,
    addToQueue,
    removeFromQueue,
    reorderQueue,
    applyEQ,
    setSleepTimer,
    getSleepRemainingMin,
    listAudioOutputs,
    isPlaying,
    getDuration,
    getSnapshot,
    getAudioEnergy,
    getCurrentTrack: () => currentTrack,
    getFftMode: () => fftMode
  };
})(window);
