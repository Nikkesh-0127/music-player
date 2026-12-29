/* ZENOVA Intelligent Voice Assistant (Hands-Free + Full-Website Control)
 * Supports English (en-IN / en-US), Tamil (ta-IN) & Tanglish commands
 * - Hands-Free Always-Listening Mode: once microphone permission is allowed in the browser,
 *   ZENOVA automatically listens continuously so you can speak commands WITHOUT clicking the orb!
 * - Echo guard: ignores ZENOVA's own spoken confirmation reply so speakers never self-trigger commands.
 * - Smart fuzzy "play <song_name>" matching from ANY page, queuing the full library for smooth auto-next.
 * - Explicit "✓ Command completed & executed" confirmation via HUD pill, toast, history & spoken voice reply.
 */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let recognition = null;
  let isListening = false;
  let speakingReply = false;
  let restartTimer = null;
  let manualPause = false;
  let lastTranscript = '';
  let lastFeedback = '';
  let lastReplyText = '';
  let lastCommandAt = 0;
  let micPermState = 'unknown'; // 'granted' | 'prompt' | 'denied' | 'unknown'

  function isSupported() {
    return !!SR;
  }

  async function refreshMicPermission() {
    if (!navigator.permissions || !navigator.permissions.query) return micPermState;
    try {
      const st = await navigator.permissions.query({ name: 'microphone' });
      micPermState = st.state;
      st.onchange = () => {
        micPermState = st.state;
        Z.bus.emit('voice:perm', micPermState);
        if (micPermState === 'granted' && Z.store.state.settings.voiceHandsFree && !isListening && !manualPause) {
          startListening(true);
        }
      };
      Z.bus.emit('voice:perm', micPermState);
    } catch {}
    return micPermState;
  }

  function normText(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let cur = i;
      for (let j = 1; j <= b.length; j++) {
        const tmp = prev[j];
        prev[j] = Math.min(prev[j] + 1, cur + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev[j - 1] = cur;
        cur = tmp;
      }
      prev[b.length] = cur;
    }
    return prev[b.length];
  }

  function scoreTrackMatch(track, rawQuery) {
    const q = normText(rawQuery)
      .replace(/\b(play|song|music|track|paatu|podu|the|please|by|artist|from|na|zenova|hey)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!q) return 0;

    const title = normText(track.title);
    const artist = normText(track.artist);
    const album = normText(track.album);
    const genre = normText(track.genre);
    const combined = `${title} ${artist} ${album} ${genre}`;

    if (title === q) return 120;
    if (title.startsWith(q)) return 96;
    if (title.includes(q)) return 82;
    if (artist.includes(q)) return 72;
    if (combined.includes(q)) return 58;

    const qTokens = q.split(' ').filter(Boolean);
    const tTokens = combined.split(' ').filter(Boolean);
    let score = 0;
    for (const qt of qTokens) {
      let best = 0;
      for (const tt of tTokens) {
        if (tt === qt) best = Math.max(best, 30);
        else if (tt.startsWith(qt) || qt.startsWith(tt)) best = Math.max(best, 22);
        else if (qt.length >= 3 && tt.length >= 3) {
          const dist = levenshtein(qt, tt);
          const maxLen = Math.max(qt.length, tt.length);
          if (dist <= Math.ceil(maxLen * 0.38)) best = Math.max(best, 24 - dist * 4);
        }
      }
      score += best;
    }
    if (score < 20 && q.length >= 3) {
      const dist = levenshtein(q, title);
      const maxLen = Math.max(q.length, title.length);
      const sim = 1 - dist / maxLen;
      if (sim >= 0.45) score = Math.max(score, Math.round(sim * 60));
    }
    return score;
  }

  function findBestMatches(q) {
    return Z.store.state.tracks
      .map((track) => ({ track, score: scoreTrackMatch(track, q) }))
      .filter((x) => x.score >= 22)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.track);
  }

  function playTrackWithLibraryQueue(track) {
    const rest = Z.store.state.tracks.filter((t) => t.id !== track.id).map((t) => t.id);
    Z.audio.setQueue([track.id, ...rest], track.id, true);
  }

  // Spoken voice reply with echo-guard so ZENOVA doesn't hear its own confirmation
  function speakConfirmation(text) {
    if (!Z.store.state.settings.voiceSpeakReply) return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      speakingReply = true;
      lastReplyText = normText(text);
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = Z.store.state.settings.voiceLang || 'en-IN';
      utter.rate = 1.05;
      utter.volume = 0.78;
      const done = () => {
        setTimeout(() => { speakingReply = false; }, 380);
      };
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
      setTimeout(done, 4500);
    } catch {
      speakingReply = false;
    }
  }

  // Looks like an actual ZENOVA command (used in hands-free mode to ignore random background chatter)
  const COMMAND_HINT_RE = /\b(play|pause|resume|stop|next|previous|prev|skip|volume|mute|unmute|shuffle|repeat|loop|open|go to|show|close|exit|phone|mobile|pc|desktop|theme|visualizer|circular|wave|spectrum|nebula|orb|tunnel|dna|helix|galaxy|prism|horizon|synthwave|aurora|lightning|plasma|equalizer|ripple|rings|starfield|warp|low mode|balanced|ultra|sleep|playlist|favorite|favourite|like|search|find|random|zenova|paatu|podu|niruthu|adutha|satham)\b|பாடு|நிறுத்து|இடைநிறுத்து|அடுத்த|முந்தைய|சத்தம்|மியூட்|தேடு|பிளேலிஸ்ட்|பிடித்த|ஷஃபிள்|ரிப்பீட்|போன்|பிசி|முகப்பு|நூலகம்|கிளவுட்|அமைப்புகள்/i;

  function isLikelyEcho(raw) {
    const n = normText(raw);
    if (!n) return true;
    if (n.includes('command completed') || n.includes('command executed')) return true;
    if (lastReplyText && (n.includes(lastReplyText.slice(0, 18)) || lastReplyText.includes(n))) return true;
    return false;
  }

  async function executeCommand(rawText, source = 'voice') {
    let raw = String(rawText || '').trim();
    if (!raw) return { ok: false, message: 'No command received' };

    // Strip optional wake word prefix ("Hey Zenova play ...")
    raw = raw.replace(/^(hey\s+|ok\s+|hi\s+)?zenova[,.\s]*/i, '').trim();
    if (!raw) return { ok: false, message: 'Listening — say a command after "Zenova"' };

    if (source === 'handsfree') {
      if (speakingReply || isLikelyEcho(raw)) return { ok: false, message: '' };
      if (Date.now() - lastCommandAt < 900) return { ok: false, message: '' };
      // Ignore random room speech unless it matches a command verb or a song title strongly
      const directScore = findBestMatches(raw).length > 0;
      if (!COMMAND_HINT_RE.test(raw) && !directScore) return { ok: false, message: '' };
    }

    const lower = raw.toLowerCase();
    const shortcuts = Z.store.state.settings.voiceShortcuts || {};
    let detail = '';
    let spoken = '';
    let ok = true;

    const matchCustom = (key) => {
      const s = (shortcuts[key] || '').toLowerCase().trim();
      return s && lower === s;
    };
    const hasAny = (list) => list.some((p) => lower.includes(p));

    // ---- 1. Layout / Orientation Commands (Phone / PC) ----
    if (hasAny(['phone mode', 'mobile mode', 'phone view', 'mobile view', 'portrait mode', 'switch to phone', 'போன் மோட்', 'மொபைல்'])) {
      await Z.store.saveSettings({ deviceMode: 'phone' });
      Z.bus.emit('device:mode', 'phone');
      detail = 'Switched orientation to Phone mode';
      spoken = 'Done. Switched to Phone mode.';
    } else if (hasAny(['pc mode', 'desktop mode', 'pc view', 'desktop view', 'computer mode', 'landscape mode', 'switch to pc', 'பிசி மோட்'])) {
      await Z.store.saveSettings({ deviceMode: 'pc' });
      Z.bus.emit('device:mode', 'pc');
      detail = 'Switched orientation to PC mode';
      spoken = 'Done. Switched to PC mode.';
    }

    // ---- 2. Full-Website Navigation Commands ----
    else if (hasAny(['go home', 'open home', 'show home', 'home page', 'முகப்பு'])) {
      Z.bus.emit('nav:go', 'home');
      detail = 'Navigated to Home';
      spoken = 'Opening Home.';
    } else if (hasAny(['open library', 'show library', 'my library', 'go to library', 'நூலகம்'])) {
      Z.bus.emit('nav:go', 'library');
      detail = 'Opened My Library';
      spoken = 'Opening your Library.';
    } else if (hasAny(['open cloud', 'cloud hub', 'cloud music', 'go to cloud', 'கிளவுட்'])) {
      Z.bus.emit('nav:go', 'cloud');
      detail = 'Opened Cloud Hub';
      spoken = 'Opening Cloud Hub.';
    } else if (hasAny(['open playlist', 'show playlist', 'go to playlist', 'பிளேலிஸ்ட் திற'])) {
      Z.bus.emit('nav:go', 'playlists');
      detail = 'Opened Playlists';
      spoken = 'Opening Playlists.';
    } else if (hasAny(['open visualizer', 'show visualizer', 'go to visualizer', 'visualizer studio', 'விஷுவலைசர்'])) {
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Opened Visualizer Studio';
      spoken = 'Opening Visualizer Studio.';
    } else if (hasAny(['open voice', 'voice page', 'voice control', 'voice settings'])) {
      Z.bus.emit('nav:go', 'voice');
      detail = 'Opened Voice Control';
      spoken = 'Opening Voice Control.';
    } else if (hasAny(['open setting', 'show setting', 'go to setting', 'அமைப்புகள்'])) {
      Z.bus.emit('nav:go', 'settings');
      detail = 'Opened Settings';
      spoken = 'Opening Settings.';
    } else if (hasAny(['open fullscreen', 'full screen player', 'expand player', 'maximize player'])) {
      Z.bus.emit('player:fullscreen', true);
      detail = 'Opened Fullscreen Player';
      spoken = 'Fullscreen player enabled.';
    } else if (hasAny(['close fullscreen', 'exit fullscreen', 'collapse player', 'minimize player'])) {
      Z.bus.emit('player:fullscreen', false);
      detail = 'Closed Fullscreen Player';
      spoken = 'Fullscreen player closed.';
    } else if (hasAny(['open queue', 'show queue', 'up next'])) {
      Z.bus.emit('player:queue', true);
      detail = 'Opened Play Queue';
      spoken = 'Showing your queue.';
    } else if (hasAny(['close queue', 'hide queue'])) {
      Z.bus.emit('player:queue', false);
      detail = 'Closed Play Queue';
      spoken = 'Queue closed.';
    }

    // ---- 3. Themes, Visualizer Styles & Performance Modes ----
    else if (/theme\s+(neon|aurora|cyber|emerald)/i.test(lower)) {
      const th = lower.match(/theme\s+(neon|aurora|cyber|emerald)/i)[1].toLowerCase();
      await Z.store.saveSettings({ theme: th });
      detail = `Changed theme to ${th.toUpperCase()}`;
      spoken = `Theme changed to ${th}.`;
    } else if (hasAny(['circular visualizer', '3d ring', 'circular mode'])) {
      await Z.store.saveSettings({ vizStyle: 'circular', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to 3D Circular Ring';
      spoken = '3D Circular visualizer activated.';
    } else if (hasAny(['wave visualizer', 'dynamic waves'])) {
      await Z.store.saveSettings({ vizStyle: 'waves', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Dynamic Waves';
      spoken = 'Dynamic Waves visualizer activated.';
    } else if (hasAny(['spectrum visualizer', 'spectrum mode'])) {
      await Z.store.saveSettings({ vizStyle: 'spectrum', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Frequency Spectrum';
      spoken = 'Spectrum visualizer activated.';
    } else if (hasAny(['nebula visualizer', 'particle nebula'])) {
      await Z.store.saveSettings({ vizStyle: 'nebula', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Particle Nebula';
      spoken = 'Particle Nebula visualizer activated.';
    } else if (hasAny(['orb visualizer', 'energy orb'])) {
      await Z.store.saveSettings({ vizStyle: 'orb', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Energy Orb';
      spoken = 'Energy Orb visualizer activated.';
    } else if (hasAny(['tunnel visualizer', 'warp tunnel'])) {
      await Z.store.saveSettings({ vizStyle: 'tunnel', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to 3D Warp Tunnel';
      spoken = '3D Warp Tunnel visualizer activated.';
    } else if (hasAny(['dna visualizer', 'double helix', 'helix visualizer'])) {
      await Z.store.saveSettings({ vizStyle: 'dna', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to DNA Double Helix';
      spoken = 'DNA Double Helix visualizer activated.';
    } else if (hasAny(['galaxy visualizer', 'spiral galaxy'])) {
      await Z.store.saveSettings({ vizStyle: 'galaxy', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Spiral Galaxy';
      spoken = 'Spiral Galaxy visualizer activated.';
    } else if (hasAny(['prism visualizer', 'crystal prism'])) {
      await Z.store.saveSettings({ vizStyle: 'prism', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to 3D Crystal Prism';
      spoken = '3D Crystal Prism visualizer activated.';
    } else if (hasAny(['horizon visualizer', 'neon horizon', 'synthwave'])) {
      await Z.store.saveSettings({ vizStyle: 'horizon', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Neon Horizon';
      spoken = 'Neon Horizon visualizer activated.';
    } else if (hasAny(['aurora visualizer', 'northern lights'])) {
      await Z.store.saveSettings({ vizStyle: 'aurora', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Aurora Curtains';
      spoken = 'Aurora Curtains visualizer activated.';
    } else if (hasAny(['lightning visualizer', 'plasma lightning'])) {
      await Z.store.saveSettings({ vizStyle: 'lightning', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Plasma Lightning';
      spoken = 'Plasma Lightning visualizer activated.';
    } else if (hasAny(['equalizer visualizer', 'twin equalizer', '3d eq'])) {
      await Z.store.saveSettings({ vizStyle: 'equalizer3d', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to 3D Twin Equalizer';
      spoken = '3D Twin Equalizer visualizer activated.';
    } else if (hasAny(['ripple visualizer', 'pulse ripple', 'rings visualizer'])) {
      await Z.store.saveSettings({ vizStyle: 'rings', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Pulse Ripples';
      spoken = 'Pulse Ripples visualizer activated.';
    } else if (hasAny(['starfield visualizer', 'warp starfield'])) {
      await Z.store.saveSettings({ vizStyle: 'starfield', vizEnabled: true });
      Z.bus.emit('nav:go', 'visualizer');
      detail = 'Switched visualizer to Warp Starfield';
      spoken = 'Warp Starfield visualizer activated.';
    } else if (hasAny(['low mode', 'battery saver'])) {
      await Z.store.saveSettings({ perfMode: 'low' });
      detail = 'Switched performance to LOW mode';
      spoken = 'Low performance mode enabled.';
    } else if (hasAny(['balanced mode'])) {
      await Z.store.saveSettings({ perfMode: 'balanced' });
      detail = 'Switched performance to BALANCED mode';
      spoken = 'Balanced performance mode enabled.';
    } else if (hasAny(['ultra mode'])) {
      await Z.store.saveSettings({ perfMode: 'ultra' });
      detail = 'Switched performance to ULTRA mode';
      spoken = 'Ultra 3D mode enabled.';
    }

    // ---- 4. Sleep Timer ----
    else if (/sleep\s+(?:timer\s+)?(\d+)/i.test(lower)) {
      const mins = Number(lower.match(/sleep\s+(?:timer\s+)?(\d+)/i)[1]);
      Z.audio.setSleepTimer(mins);
      detail = `Sleep timer set for ${mins} minutes`;
      spoken = `Sleep timer set for ${mins} minutes.`;
    } else if (hasAny(['cancel sleep', 'stop sleep timer', 'sleep off'])) {
      Z.audio.setSleepTimer(0);
      detail = 'Sleep timer cancelled';
      spoken = 'Sleep timer cancelled.';
    }

    // ---- 5. Playlist & Favorites ----
    else if (/^(create|make|new)\s+(a\s+)?playlist\s+(.+)/i.test(raw) || lower.includes('பிளேலிஸ்ட் உருவாக்கு')) {
      const m = raw.match(/(?:playlist|உருவாக்கு)\s+(.+)/i);
      const name = (m && m[1] ? m[1] : `Voice Mix ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`).trim();
      await Z.playlists.create(name, 'Created via ZENOVA Voice Assistant');
      Z.bus.emit('nav:go', 'playlists');
      detail = `Created playlist "${name}"`;
      spoken = `Playlist ${name} created.`;
    } else if (hasAny(['play favorites', 'play favourite', 'play liked', 'பிடித்த பாடல்களை', 'பிடித்தவை பாடு'])) {
      const favs = Z.store.state.tracks.filter((t) => t.favorite);
      if (!favs.length) {
        ok = false;
        detail = 'No favorite songs yet. Say "add to favorites" while a song plays.';
        spoken = 'You have no favorite songs yet.';
      } else {
        Z.audio.setQueue(favs.map((t) => t.id), favs[0].id, true);
        detail = `Playing ${favs.length} favorite song(s)`;
        spoken = `Playing your ${favs.length} favorite songs.`;
      }
    } else if (matchCustom('fav') || hasAny(['add to favorite', 'add to favourite', 'like this song', 'favorite this', 'பிடித்ததில் சேர்', 'பிடித்தவை சேர்'])) {
      const cur = Z.audio.getCurrentTrack();
      if (!cur) { ok = false; detail = 'No active song to favorite'; }
      else {
        cur.favorite = true;
        await Z.store.upsertTrack(cur);
        detail = `Added "${cur.title}" to favorites`;
        spoken = `Added ${cur.title} to favorites.`;
      }
    }

    // ---- 6. Random Mix / Volume Percentage ----
    else if (hasAny(['random mix', 'play random', 'surprise me'])) {
      const tracks = Z.store.state.tracks;
      if (tracks.length) {
        const shuffled = [...tracks].sort(() => Math.random() - 0.5).map((t) => t.id);
        Z.audio.setQueue(shuffled, shuffled[0], true);
        detail = `Started random mix (${shuffled.length} songs)`;
        spoken = 'Starting a random mix.';
      } else {
        ok = false; detail = 'Your library is empty';
      }
    } else if (/(?:set\s+)?volume\s+(?:to\s+)?(\d{1,3})\s*%?/i.test(lower)) {
      const pct = Math.min(100, Math.max(0, Number(lower.match(/volume\s+(?:to\s+)?(\d{1,3})/i)[1])));
      Z.audio.setVolume(pct / 100);
      detail = `Volume set to ${pct}%`;
      spoken = `Volume set to ${pct} percent.`;
    }

    // ---- 7. Core Playback Controls ----
    else if (hasAny(['stop music', 'stop playback', 'stop song']) || lower === 'stop' || hasAny(['நிறுத்து', 'பாட்டு நிறுத்து'])) {
      Z.audio.stop();
      detail = 'Stopped playback';
      spoken = 'Playback stopped.';
    } else if (matchCustom('pause') || hasAny(['pause', 'இடைநிறுத்து', 'பாஸ்', 'niruthu'])) {
      Z.audio.pause();
      detail = 'Paused playback';
      spoken = 'Paused.';
    } else if (matchCustom('play') || ['play', 'play music', 'resume', 'start music', 'பாடு', 'பாடல் பாடு', 'தொடர்', 'paatu podu', 'podu'].includes(lower)) {
      Z.audio.play();
      const cur = Z.audio.getCurrentTrack();
      detail = cur ? `Playing "${cur.title}"` : 'Playing music';
      spoken = cur ? `Playing ${cur.title}.` : 'Playing music.';
    } else if (matchCustom('next') || hasAny(['next', 'skip', 'அடுத்த', 'adutha'])) {
      Z.audio.next();
      detail = 'Skipped to next song';
      spoken = 'Playing next song.';
    } else if (matchCustom('prev') || hasAny(['previous', 'prev', 'back song', 'last song', 'முந்தைய', 'munnadhi'])) {
      Z.audio.prev();
      detail = 'Returned to previous song';
      spoken = 'Playing previous song.';
    } else if (hasAny(['unmute', 'மியூட் நீக்கு'])) {
      if (Z.store.state.settings.muted) Z.audio.toggleMute();
      detail = 'Audio unmuted';
      spoken = 'Unmuted.';
    } else if (hasAny(['mute', 'silence', 'மியூட்'])) {
      if (!Z.store.state.settings.muted) Z.audio.toggleMute();
      detail = 'Audio muted';
      spoken = 'Muted.';
    } else if (hasAny(['volume up', 'increase volume', 'louder', 'சத்தம் அதிகம்', 'சத்தம் ஏற்று', 'satham jasthi', 'sound up'])) {
      const nextVol = Math.min(1, (Z.store.state.settings.volume ?? 0.85) + 0.15);
      Z.audio.setVolume(nextVol);
      detail = `Volume increased to ${Math.round(nextVol * 100)}%`;
      spoken = `Volume at ${Math.round(nextVol * 100)} percent.`;
    } else if (hasAny(['volume down', 'decrease volume', 'quieter', 'lower volume', 'சத்தம் குறை', 'satham kammi', 'sound down'])) {
      const nextVol = Math.max(0, (Z.store.state.settings.volume ?? 0.85) - 0.15);
      Z.audio.setVolume(nextVol);
      detail = `Volume decreased to ${Math.round(nextVol * 100)}%`;
      spoken = `Volume at ${Math.round(nextVol * 100)} percent.`;
    } else if (hasAny(['shuffle', 'ஷஃபிள்', 'கலக்கு'])) {
      Z.audio.toggleShuffle();
      detail = `Shuffle ${Z.store.state.settings.shuffle ? 'ON' : 'OFF'}`;
      spoken = `Shuffle turned ${Z.store.state.settings.shuffle ? 'on' : 'off'}.`;
    } else if (hasAny(['repeat', 'loop', 'ரிப்பீட்', 'மீண்டும்'])) {
      Z.audio.cycleRepeat();
      detail = `Repeat mode set to ${Z.store.state.settings.repeat.toUpperCase()}`;
      spoken = `Repeat ${Z.store.state.settings.repeat}.`;
    }

    // ---- 8. Search ----
    else if (/^(search|find|தேடு)\s+(.+)/i.test(raw)) {
      const query = raw.replace(/^(search|find|தேடு)(\s+for)?\s+/i, '').trim();
      const input = document.getElementById('global-search-input');
      if (input) input.value = query;
      Z.bus.emit('search:query', query);
      Z.bus.emit('nav:go', 'library');
      detail = `Searching library for "${query}"`;
      spoken = `Searching for ${query}.`;
    }

    // ---- 9. Smart Fuzzy "play <song_name>" from ANY page (with auto-next queue!) ----
    else if (/^(play|பாடு)\s+(.+)/i.test(raw)) {
      const query = raw.replace(/^(play|பாடு)\s+(song|track|music|artist|by)?\s*/i, '').trim();
      const hits = findBestMatches(query);
      if (hits.length) {
        playTrackWithLibraryQueue(hits[0]);
        detail = `Playing "${hits[0].title}" by ${hits[0].artist} (auto-next enabled)`;
        spoken = `Command completed. Playing ${hits[0].title}.`;
      } else {
        ok = false;
        detail = `Could not find a song matching "${query}" in your library`;
        spoken = `Sorry, I could not find ${query}.`;
      }
    }

    // ---- 10. Direct Song Title Fallback ----
    else {
      const hits = findBestMatches(raw);
      if (hits.length) {
        playTrackWithLibraryQueue(hits[0]);
        detail = `Playing "${hits[0].title}" by ${hits[0].artist} (auto-next enabled)`;
        spoken = `Command completed. Playing ${hits[0].title}.`;
      } else {
        ok = false;
        detail = `Command not recognized: "${raw}". Try "play Putaapu Gang", "phone mode", or "open visualizer".`;
        spoken = 'Sorry, I did not recognize that command.';
      }
    }

    lastCommandAt = Date.now();
    const confirmMsg = ok
      ? `✓ Command completed & executed: ${detail}`
      : `✗ ${detail}`;

    lastTranscript = raw;
    lastFeedback = confirmMsg;

    await Z.store.addVoiceHistory({ command: raw, result: confirmMsg, ok, lang: Z.store.state.settings.voiceLang, source });
    Z.bus.emit('voice:result', { command: raw, message: confirmMsg, detail, ok });
    Z.bus.emit('toast', { type: ok ? 'success' : 'error', message: confirmMsg });

    if (source !== 'quick-silent') {
      speakConfirmation(spoken || (ok ? `Command executed. ${detail}` : detail));
    }
    return { ok, message: confirmMsg };
  }

  function scheduleRestart() {
    clearTimeout(restartTimer);
    if (!Z.store.state.settings.voiceHandsFree || manualPause || micPermState === 'denied') return;
    restartTimer = setTimeout(() => {
      if (!isListening && !manualPause && Z.store.state.settings.voiceHandsFree && micPermState === 'granted') {
        startListening(true);
      }
    }, 650);
  }

  async function startListening(silentAuto = false) {
    if (isListening) {
      if (!silentAuto) {
        manualPause = true;
        stopListening();
      }
      return;
    }
    if (!isSupported()) {
      if (!silentAuto) {
        Z.bus.emit('toast', { type: 'info', message: 'Voice API unavailable in this browser. Use Chrome/Edge or the Text Command bar.' });
        Z.bus.emit('nav:go', 'voice');
      }
      return;
    }

    await refreshMicPermission();
    if (micPermState === 'denied') {
      if (!silentAuto) {
        Z.bus.emit('toast', { type: 'error', message: 'Microphone blocked. Click the lock icon in your browser address bar → Allow.' });
      }
      return;
    }
    if (silentAuto && micPermState !== 'granted') return;

    manualPause = false;
    clearTimeout(restartTimer);

    try {
      recognition = new SR();
      recognition.lang = Z.store.state.settings.voiceLang || 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      // Continuous mode keeps hands-free listening active without clicking the orb again!
      recognition.continuous = !!Z.store.state.settings.voiceHandsFree;

      recognition.onstart = () => {
        isListening = true;
        micPermState = 'granted';
        Z.bus.emit('voice:state', {
          listening: true,
          handsFree: !!Z.store.state.settings.voiceHandsFree,
          transcript: Z.store.state.settings.voiceHandsFree ? 'Hands-Free Active — Speak Anytime…' : 'Listening… Speak any command'
        });
      };

      recognition.onresult = (event) => {
        if (speakingReply) return;
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += t;
          else interim += t;
        }
        if (interim && !isLikelyEcho(interim)) {
          Z.bus.emit('voice:state', { listening: true, handsFree: !!Z.store.state.settings.voiceHandsFree, transcript: interim });
        }
        if (finalText) {
          const cleaned = finalText.trim();
          const mode = Z.store.state.settings.voiceHandsFree ? 'handsfree' : 'voice';
          executeCommand(cleaned, mode);
        }
      };

      recognition.onerror = (event) => {
        isListening = false;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          micPermState = 'denied';
          if (!silentAuto) {
            Z.bus.emit('toast', { type: 'error', message: 'Mic permission needed: click Allow once in browser popup.' });
          }
          Z.bus.emit('voice:state', { listening: false, transcript: 'Mic permission needed — click Allow in browser popup.' });
          return;
        }
        if (event.error === 'no-speech' || event.error === 'aborted') {
          scheduleRestart();
          return;
        }
        if (!silentAuto) {
          Z.bus.emit('toast', { type: 'error', message: `Voice error: ${event.error}` });
        }
        scheduleRestart();
      };

      recognition.onend = () => {
        isListening = false;
        Z.bus.emit('voice:state', { listening: false, handsFree: !!Z.store.state.settings.voiceHandsFree, transcript: lastTranscript });
        scheduleRestart();
      };

      recognition.start();
    } catch (err) {
      isListening = false;
      if (!silentAuto) {
        Z.bus.emit('toast', { type: 'error', message: 'Could not start microphone: ' + err.message });
      }
    }
  }

  function stopListening() {
    manualPause = true;
    clearTimeout(restartTimer);
    if (recognition) {
      try { recognition.stop(); } catch {}
    }
    isListening = false;
    Z.bus.emit('voice:state', { listening: false, handsFree: false, transcript: lastTranscript });
  }

  async function tryAutoStartHandsFree() {
    if (!Z.store.state.settings.voiceHandsFree || !isSupported() || isListening || manualPause) return;
    await refreshMicPermission();
    if (micPermState === 'granted') {
      startListening(true);
    }
  }

  refreshMicPermission();

  Z.voice = {
    isSupported,
    isListening: () => isListening,
    getMicPermState: () => micPermState,
    refreshMicPermission,
    getLastTranscript: () => lastTranscript,
    getLastFeedback: () => lastFeedback,
    startListening,
    stopListening,
    tryAutoStartHandsFree,
    executeCommand,
    findBestMatches
  };
})(window);
