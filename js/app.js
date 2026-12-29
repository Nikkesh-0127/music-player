/* ZENOVA Application Bootstrapper & Router */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});

  const VIEW_ORDER = ['home', 'library', 'cloud', 'playlists', 'visualizer', 'voice', 'settings'];
  let currentView = 'home';

  let hudTimer = null;

  function showVoiceHud(text, mode = 'ok') {
    const hud = document.getElementById('voice-hud');
    const txt = document.getElementById('voice-hud-text');
    const dot = document.getElementById('voice-hud-dot');
    if (!hud || !txt) return;
    txt.textContent = text;
    hud.className = `show ${mode}`;
    if (dot) dot.className = `live-dot ${mode === 'err' ? 'err' : (mode === 'listening' ? 'warn' : '')}`;
    clearTimeout(hudTimer);
    if (mode !== 'listening') {
      hudTimer = setTimeout(() => { hud.classList.remove('show'); }, 4200);
    }
  }

  function applyDeviceMode(mode) {
    const dev = mode === 'phone' ? 'phone' : 'pc';
    document.documentElement.setAttribute('data-device', dev);
    document.querySelectorAll('[data-set-device]').forEach((b) => {
      b.classList.toggle('active', b.dataset.setDevice === dev);
    });
    // Best-effort OS screen orientation lock on mobile/PWA devices (silently ignored on desktop)
    try {
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock(dev === 'phone' ? 'portrait' : 'landscape').catch(() => {});
      }
    } catch {}
  }

  function applyHtmlAttributes(s) {
    const html = document.documentElement;
    html.setAttribute('data-theme', s.theme || 'neon');
    html.setAttribute('data-perf', s.perfMode || 'balanced');
    html.setAttribute('data-contrast', s.contrast || 'normal');
    html.setAttribute('data-font-scale', s.fontScale || 'normal');
    html.setAttribute('data-reduce-motion', s.reduceMotion || 'auto');
    applyDeviceMode(s.deviceMode || 'pc');
  }

  function renderView(viewName) {
    const target = VIEW_ORDER.includes(viewName) ? viewName : 'home';
    currentView = target;
    const stage = document.getElementById('main-stage');
    if (!stage) return;

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === target);
    });

    if (target !== 'visualizer') {
      Z.visualizer.bindVizCanvas(null);
    }

    const fn = Z.views && Z.views[target];
    if (typeof fn === 'function') {
      fn(stage);
      appendCreatorFooter(stage);
      stage.scrollTop = 0;
    }
  }

  function appendCreatorFooter(stage) {
    if (!stage) return;
    const existing = stage.querySelector('.creator-footer');
    const allow = currentView === 'home' || currentView === 'settings';
    if (!allow) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    const footer = document.createElement('footer');
    footer.className = 'creator-footer';
    footer.innerHTML = `
      <span class="creator-kicker"><span class="creator-mini-bars" aria-hidden="true"><i></i><i></i><i></i></span> ZENOVA • NEXT-GEN 3D NEON AUDIO <span class="creator-mini-bars" aria-hidden="true"><i></i><i></i><i></i></span></span>
      <div class="creator-name">CREATED BY NIKKESH G</div>
    `;
    const panel = stage.querySelector('.view-panel');
    (panel || stage).appendChild(footer);
  }

  function observeCreatorFooter() {
    const stage = document.getElementById('main-stage');
    if (!stage || typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver(() => {
      appendCreatorFooter(stage);
    });
    mo.observe(stage, { childList: true });
  }

  // Global Neon Tap & Click Ripple Feedback (mobile touch + desktop click)
  function initTapRipples() {
    document.addEventListener('pointerdown', (e) => {
      if (Z.store.state.settings.perfMode === 'low') return;
      const target = e.target.closest('.btn, .icon-btn, .song-card, .stat-card, .chip, .nav-btn, .mnav-btn, .dev-btn, .mic-orb, .track-row');
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      if (getComputedStyle(target).position === 'static') {
        target.style.position = 'relative';
      }
      const rip = document.createElement('span');
      rip.className = 'neon-ripple';
      const size = Math.max(rect.width, rect.height) * 1.15;
      rip.style.width = rip.style.height = `${size}px`;
      rip.style.left = `${e.clientX - rect.left - size / 2}px`;
      rip.style.top = `${e.clientY - rect.top - size / 2}px`;
      target.appendChild(rip);
      setTimeout(() => rip.remove(), 580);
    }, { passive: true });
  }

  function toggleFullscreenPlayer(force = null) {
    const el = document.getElementById('fs-player');
    if (!el) return;
    const next = force === null ? !el.classList.contains('open') : !!force;
    el.classList.toggle('open', next);
    if (next) Z.ui.syncPlayerUI();
  }

  function toggleQueueDrawer(force = null) {
    const el = document.getElementById('queue-drawer');
    if (!el) return;
    const next = force === null ? !el.classList.contains('open') : !!force;
    el.classList.toggle('open', next);
    if (next) Z.ui.renderQueueDrawer();
  }

  function bindGlobalControls() {
    // Navigation buttons (sidebar + mobile bottom nav)
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => renderView(btn.dataset.nav));
    });

    // Global search
    const searchIn = document.getElementById('global-search-input');
    if (searchIn) {
      searchIn.addEventListener('input', Z.utils.debounce(() => {
        Z.bus.emit('search:query', searchIn.value);
        if (currentView !== 'library' && searchIn.value.trim()) {
          renderView('library');
        } else if (currentView === 'library') {
          Z.views.library(document.getElementById('main-stage'));
        }
      }, 200));
    }

    // Topbar actions
    document.querySelectorAll('[data-set-device]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const mode = btn.dataset.setDevice;
        await Z.store.saveSettings({ deviceMode: mode });
        applyDeviceMode(mode);
        Z.ui.toast({ type: 'success', message: `✓ Switched orientation to ${mode === 'phone' ? 'Phone' : 'PC'} mode` });
      });
    });
    document.getElementById('top-import-btn')?.addEventListener('click', () => Z.importer.pickLocalFiles(false));
    document.getElementById('top-mic-btn')?.addEventListener('click', () => Z.voice.startListening());
    document.getElementById('top-sleep-btn')?.addEventListener('click', () => Z.ui.openSleepTimerModal());

    // Mini & Fullscreen transport controls
    ['mp-play', 'fs-play'].forEach((id) => document.getElementById(id)?.addEventListener('click', () => Z.audio.togglePlay()));
    ['mp-prev', 'fs-prev'].forEach((id) => document.getElementById(id)?.addEventListener('click', () => Z.audio.prev()));
    ['mp-next', 'fs-next'].forEach((id) => document.getElementById(id)?.addEventListener('click', () => Z.audio.next()));
    ['mp-shuffle', 'fs-shuffle'].forEach((id) => document.getElementById(id)?.addEventListener('click', () => Z.audio.toggleShuffle()));
    ['mp-repeat', 'fs-repeat'].forEach((id) => document.getElementById(id)?.addEventListener('click', () => Z.audio.cycleRepeat()));
    ['mp-fav', 'fs-fav'].forEach((id) => document.getElementById(id)?.addEventListener('click', () => {
      const cur = Z.audio.getCurrentTrack();
      if (cur) Z.ui.toggleFavorite(cur.id);
    }));

    document.getElementById('mp-mute')?.addEventListener('click', () => Z.audio.toggleMute());
    document.getElementById('mp-vol')?.addEventListener('input', (e) => {
      Z.audio.setVolume(Number(e.target.value) / 100);
      Z.ui.syncRangePct(e.target);
    });

    ['mp-seek', 'fs-seek'].forEach((id) => {
      const r = document.getElementById(id);
      if (!r) return;
      r.addEventListener('input', () => {
        r.dataset.dragging = '1';
        Z.ui.syncRangePct(r);
      });
      r.addEventListener('change', () => {
        delete r.dataset.dragging;
        Z.audio.seek(Number(r.value));
      });
    });

    document.getElementById('mp-art-btn')?.addEventListener('click', () => toggleFullscreenPlayer(true));
    document.getElementById('mp-info-click')?.addEventListener('click', () => toggleFullscreenPlayer(true));
    document.getElementById('mp-expand')?.addEventListener('click', () => toggleFullscreenPlayer(true));
    document.getElementById('fs-close')?.addEventListener('click', () => toggleFullscreenPlayer(false));
    document.getElementById('fs-viz-btn')?.addEventListener('click', () => {
      toggleFullscreenPlayer(false);
      renderView('visualizer');
    });
    document.getElementById('fs-sleep-btn')?.addEventListener('click', () => Z.ui.openSleepTimerModal());

    document.getElementById('mp-queue')?.addEventListener('click', () => toggleQueueDrawer());
    document.getElementById('fs-queue-btn')?.addEventListener('click', () => toggleQueueDrawer(true));
    document.getElementById('queue-close')?.addEventListener('click', () => toggleQueueDrawer(false));
    document.getElementById('queue-clear')?.addEventListener('click', () => {
      Z.store.state.queue = [];
      Z.store.state.queueIndex = -1;
      Z.store.persistQueue();
      Z.ui.renderQueueDrawer();
      Z.ui.toast({ type: 'info', message: 'Queue cleared' });
    });

    // Global Drag & Drop Local Audio Import
    const dropOverlay = document.getElementById('drop-overlay');
    let dragDepth = 0;
    window.addEventListener('dragenter', (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        dragDepth++;
        dropOverlay?.classList.remove('hidden');
      }
    });
    window.addEventListener('dragover', (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault();
    });
    window.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) dropOverlay?.classList.add('hidden');
    });
    window.addEventListener('drop', (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        e.preventDefault();
        dragDepth = 0;
        dropOverlay?.classList.add('hidden');
        Z.importer.importLocalFiles(e.dataTransfer.files);
      }
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
      if (e.code === 'Space') { e.preventDefault(); Z.audio.togglePlay(); }
      else if (e.key === 'ArrowRight') { const cur = Z.audio.getSnapshot().currentTime; Z.audio.seek(cur + 5); }
      else if (e.key === 'ArrowLeft') { const cur = Z.audio.getSnapshot().currentTime; Z.audio.seek(cur - 5); }
      else if (e.key.toLowerCase() === 'n') Z.audio.next();
      else if (e.key.toLowerCase() === 'p') Z.audio.prev();
      else if (e.key.toLowerCase() === 'm') Z.audio.toggleMute();
      else if (e.key.toLowerCase() === 's') Z.audio.toggleShuffle();
      else if (e.key.toLowerCase() === 'r') Z.audio.cycleRepeat();
      else if (e.key.toLowerCase() === 'v') Z.voice.startListening();
      else if (e.key.toLowerCase() === 'f') toggleFullscreenPlayer();
      else if (e.key === 'Escape') { toggleFullscreenPlayer(false); toggleQueueDrawer(false); Z.ui.closeModal(); }
    });

    // Mobile Swipe Navigation (horizontal swipe on main stage switches adjacent views)
    const stage = document.getElementById('main-stage');
    if (stage) {
      let sx = 0, sy = 0;
      stage.addEventListener('touchstart', (e) => {
        sx = e.changedTouches[0].clientX;
        sy = e.changedTouches[0].clientY;
      }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        if (window.innerWidth > 820) return;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 90 && Math.abs(dy) < 50) {
          const mobileTabs = ['home', 'library', 'playlists', 'visualizer', 'voice'];
          const idx = mobileTabs.indexOf(currentView);
          if (idx >= 0) {
            if (dx < 0 && idx < mobileTabs.length - 1) renderView(mobileTabs[idx + 1]);
            else if (dx > 0 && idx > 0) renderView(mobileTabs[idx - 1]);
          }
        }
      }, { passive: true });
    }
  }

  function wireEvents() {
    Z.bus.on('nav:go', renderView);
    Z.bus.on('device:mode', applyDeviceMode);
    Z.bus.on('player:fullscreen', (open) => toggleFullscreenPlayer(open));
    Z.bus.on('player:queue', (open) => toggleQueueDrawer(open));
    Z.bus.on('toast', Z.ui.toast);
    Z.bus.on('player:state', () => {
      Z.ui.syncPlayerUI();
      if (currentView === 'home' && document.querySelector('#hero-play-btn')) {
        const b = document.querySelector('#hero-play-btn');
        b.innerHTML = `${Z.audio.isPlaying() ? Z.ui.ICONS.pause : Z.ui.ICONS.play}<span>${Z.audio.isPlaying() ? 'Pause' : 'Play Now'}</span>`;
      }
      document.querySelectorAll('[data-track-row]').forEach((r) => {
        r.classList.toggle('playing', r.dataset.trackRow === Z.store.state.currentTrackId);
      });
    });
    Z.bus.on('player:track', () => {
      Z.ui.syncPlayerUI();
      if (document.getElementById('queue-drawer')?.classList.contains('open')) Z.ui.renderQueueDrawer();
      if (currentView === 'home') renderView('home');
    });
    Z.bus.on('player:time', Z.ui.syncTimeUI);
    Z.bus.on('player:fftMode', () => Z.ui.syncPlayerUI());
    Z.bus.on('player:sleep', () => Z.ui.syncPlayerUI());
    Z.bus.on('queue:changed', () => {
      if (document.getElementById('queue-drawer')?.classList.contains('open')) Z.ui.renderQueueDrawer();
    });
    Z.bus.on('settings:changed', (s) => {
      applyHtmlAttributes(s);
      Z.ui.syncPlayerUI();
    });
    Z.bus.on('library:changed', () => {
      Z.ui.syncPlayerUI();
      if (['library', 'cloud', 'home'].includes(currentView)) renderView(currentView);
    });
    Z.bus.on('playlists:changed', () => {
      if (currentView === 'playlists') renderView('playlists');
    });
    Z.bus.on('voice:state', ({ listening, transcript }) => {
      document.getElementById('top-mic-btn')?.classList.toggle('listening', listening);
      const orb = document.getElementById('voice-mic-orb');
      if (orb) orb.classList.toggle('listening', listening);
      const lbl = document.getElementById('voice-status-lbl');
      if (lbl) lbl.textContent = listening ? 'Listening… Speak Now' : 'Tap Orb to Speak';
      const tr = document.getElementById('voice-transcript');
      if (tr && transcript) tr.textContent = transcript;
      if (listening) showVoiceHud(transcript || 'Listening… Speak any command', 'listening');
    });
    Z.bus.on('voice:result', ({ command, message, ok }) => {
      const tr = document.getElementById('voice-transcript');
      if (tr) tr.textContent = command;
      const fb = document.getElementById('voice-feedback');
      if (fb) fb.textContent = message;
      showVoiceHud(message, ok ? 'ok' : 'err');
    });
    Z.bus.on('voice:perm', () => {
      if (currentView === 'voice') renderView('voice');
    });
    Z.bus.on('voice:history', () => {
      if (currentView === 'voice') renderView('voice');
    });
  }

  async function registerServiceWorker() {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      try {
        await navigator.serviceWorker.register('./sw.js');
      } catch {}
    }
  }

  async function boot() {
    try {
      await Z.store.init();
      applyHtmlAttributes(Z.store.state.settings);
      Z.audio.init();
      Z.visualizer.init();
      Z.threeBars.start();
      bindGlobalControls();
      wireEvents();
      renderView('home');
      observeCreatorFooter();
      initTapRipples();
      Z.ui.syncPlayerUI();
      registerServiceWorker();

      // Automatically keep Hands-Free Voice active once browser mic permission is granted
      Z.voice.tryAutoStartHandsFree();
      const firstGesture = () => {
        if (Z.store.state.settings.voiceHandsFree) Z.voice.tryAutoStartHandsFree();
      };
      document.addEventListener('pointerdown', firstGesture, { once: true, passive: true });
    } catch (err) {
      console.error('[ZENOVA Boot Error]', err);
    } finally {
      setTimeout(() => {
        document.getElementById('boot-splash')?.classList.add('done');
      }, 650);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
