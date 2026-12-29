/* ZENOVA Professional Settings Dashboard */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { escapeHtml } = Z.utils;

  Z.views = Z.views || {};
  Z.views.settings = async function (container) {
    const s = Z.store.state.settings;
    const outputs = await Z.audio.listAudioOutputs();
    const sinkSupported = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
    const impHist = Z.store.state.importHistory || [];

    container.innerHTML = `
      <div class="view-panel">
        <div class="section-head">
          <div>
            <h1 class="section-title" style="font-size:1.5rem;">Settings Dashboard</h1>
            <div class="section-sub">Appearance, performance tuning, audio engineering, cloud data & accessibility</div>
          </div>
          <button class="btn btn-danger btn-sm" id="set-reset-btn">Reset Defaults</button>
        </div>

        <div class="settings-grid">
          <!-- Appearance & Background -->
          <div class="panel-card glass">
            <h3 style="margin-bottom:10px;">Appearance & Background</h3>
            <div class="setting-row">
              <div><div class="setting-lbl">Neon Theme</div><div class="setting-desc">Original futuristic palette</div></div>
              <select class="select" id="set-theme" style="width:155px;">
                <option value="neon" ${s.theme === 'neon' ? 'selected' : ''}>Zenova Neon</option>
                <option value="aurora" ${s.theme === 'aurora' ? 'selected' : ''}>Aurora Cyan</option>
                <option value="cyber" ${s.theme === 'cyber' ? 'selected' : ''}>Cyber Violet</option>
                <option value="emerald" ${s.theme === 'emerald' ? 'selected' : ''}>Emerald Pulse</option>
              </select>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Background Style</div><div class="setting-desc">Dynamic song-reactive backdrop</div></div>
              <select class="select" id="set-bg" style="width:155px;">
                <option value="orbs" ${s.bgMode === 'orbs' ? 'selected' : ''}>Aurora Orbs</option>
                <option value="gradient" ${s.bgMode === 'gradient' ? 'selected' : ''}>Reactive Gradient</option>
                <option value="artwork" ${s.bgMode === 'artwork' ? 'selected' : ''}>Blurred Artwork</option>
                <option value="void" ${s.bgMode === 'void' ? 'selected' : ''}>Deep Void</option>
                <option value="custom" ${s.bgMode === 'custom' ? 'selected' : ''}>Custom Image</option>
              </select>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Background Intensity</div><div class="setting-desc mono" id="set-bgi-lbl">${s.bgIntensity}%</div></div>
              <input type="range" class="neon-range" id="set-bgi" min="0" max="100" value="${s.bgIntensity}" style="width:140px;">
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Custom Background Image</div><div class="setting-desc">Stored locally on your device</div></div>
              <div style="display:flex;gap:6px;">
                <button class="btn btn-glass btn-sm" id="set-bg-upload">Upload</button>
                ${s.customBg ? '<button class="btn btn-danger btn-sm" id="set-bg-clear">Clear</button>' : ''}
              </div>
            </div>
          </div>

          <!-- Performance Modes -->
          <div class="panel-card glass">
            <h3 style="margin-bottom:10px;">Performance Mode</h3>
            <p class="section-sub" style="margin-bottom:12px;">Optimized for Windows 10 PCs with 4GB RAM and low-end mobile devices.</p>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${[
                ['low', 'LOW MODE', 'Minimal animations, no heavy glass blur, 20fps cap, lowest RAM/CPU.'],
                ['balanced', 'BALANCED MODE', 'Smooth animations, crisp glass panels, moderate particle density.'],
                ['ultra', 'ULTRA MODE', 'Full 3D vinyl, DPR visualizer, full ambient lighting & particles.']
              ].map(([k, title, desc]) => `
                <button class="compat-item" data-perf-pick="${k}" style="text-align:left;width:100%;cursor:pointer;border:1px solid ${s.perfMode === k ? 'var(--accent-1)' : 'transparent'};background:${s.perfMode === k ? 'rgba(0,245,255,0.1)' : 'rgba(255,255,255,0.03)'};">
                  <span class="live-dot ${k === 'low' ? '' : (k === 'balanced' ? 'warn' : '')}"></span>
                  <div><strong>${title}</strong><div class="setting-desc">${desc}</div></div>
                </button>`).join('')}
            </div>
          </div>

          <!-- Audio Engineering & Equalizer -->
          <div class="panel-card glass" style="grid-column:span 1;">
            <h3 style="margin-bottom:8px;">Audio Engineering & Equalizer</h3>
            <div class="setting-desc" style="margin-bottom:10px;">EQ & Bass/Treble apply to local files and CORS-enabled cloud streams.</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
              ${Object.keys(Z.audio.EQ_PRESETS).map((p) => `<button class="chip ${s.eqPreset === p ? 'active' : ''}" data-eq-preset="${p}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}
            </div>
            <div class="eq-sliders">
              ${Z.audio.EQ_FREQS.map((freq, idx) => `
                <div class="eq-col">
                  <span class="mono" style="font-size:0.68rem;color:var(--accent-1);" id="eq-v-${idx}">${s.eqBands[idx] || 0}</span>
                  <input type="range" class="neon-range" min="-12" max="12" step="1" value="${s.eqBands[idx] || 0}" data-eq-band="${idx}">
                  <span class="mono" style="font-size:0.66rem;color:var(--text-muted);">${freq >= 1000 ? (freq / 1000) + 'k' : freq}</span>
                </div>`).join('')}
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Bass Boost</div><div class="setting-desc mono" id="set-bass-lbl">${s.bassBoost} dB</div></div>
              <input type="range" class="neon-range" id="set-bass" min="-12" max="12" value="${s.bassBoost}" style="width:140px;">
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Treble Boost</div><div class="setting-desc mono" id="set-treb-lbl">${s.trebleBoost} dB</div></div>
              <input type="range" class="neon-range" id="set-treb" min="-12" max="12" value="${s.trebleBoost}" style="width:140px;">
            </div>
          </div>

          <!-- Playback Controls & Output Device -->
          <div class="panel-card glass">
            <h3 style="margin-bottom:10px;">Playback & Output</h3>
            <div class="setting-row">
              <div><div class="setting-lbl">Playback Speed</div><div class="setting-desc mono" id="set-rate-lbl">${Number(s.playbackRate).toFixed(2)}×</div></div>
              <input type="range" class="neon-range" id="set-rate" min="0.5" max="2" step="0.05" value="${s.playbackRate}" style="width:140px;">
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Crossfade (Experimental)</div><div class="setting-desc mono" id="set-xfade-lbl">${s.crossfadeSec}s</div></div>
              <input type="range" class="neon-range" id="set-xfade" min="0" max="8" step="1" value="${s.crossfadeSec}" style="width:140px;">
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Sleep Timer</div><div class="setting-desc">${Z.audio.getSleepRemainingMin() ? `Active: ~${Z.audio.getSleepRemainingMin()} min left` : 'Off'}</div></div>
              <button class="btn btn-glass btn-sm" id="set-sleep-btn">${Z.ui.ICONS.moon} Configure</button>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Audio Output Device</div><div class="setting-desc">${sinkSupported ? 'Select speakers or headphones' : 'Not supported in this browser'}</div></div>
              <select class="select" id="set-sink" style="width:155px;" ${sinkSupported ? '' : 'disabled'}>
                <option value="">System Default</option>
                ${outputs.map((d) => `<option value="${escapeHtml(d.deviceId)}" ${s.audioSinkId === d.deviceId ? 'selected' : ''}>${escapeHtml(d.label || 'Audio Output')}</option>`).join('')}
              </select>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Layout / Orientation Mode</div><div class="setting-desc">Switch between PC wide & Phone portrait layout</div></div>
              <div class="device-toggle">
                <button class="dev-btn ${s.deviceMode !== 'phone' ? 'active' : ''}" data-set-dev-s="pc">PC</button>
                <button class="dev-btn ${s.deviceMode === 'phone' ? 'active' : ''}" data-set-dev-s="phone">Phone</button>
              </div>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Auto-Play Next Song</div><div class="setting-desc">Automatically continue to next track when song ends</div></div>
              <label class="switch"><input type="checkbox" id="set-autonext" ${s.autoNext !== false ? 'checked' : ''}><span class="switch-slider"></span></label>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Hands-Free Voice Mode</div><div class="setting-desc">Listen continuously without clicking orb (after allowing mic once)</div></div>
              <label class="switch"><input type="checkbox" id="set-vhf" ${s.voiceHandsFree !== false ? 'checked' : ''}><span class="switch-slider"></span></label>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Spoken Voice Confirmation</div><div class="setting-desc">Speak confirmation after executing voice commands</div></div>
              <label class="switch"><input type="checkbox" id="set-vspeak" ${s.voiceSpeakReply !== false ? 'checked' : ''}><span class="switch-slider"></span></label>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Voice Language</div><div class="setting-desc">Tamil & English commands</div></div>
              <select class="select" id="set-vlang" style="width:155px;">
                <option value="en-IN" ${s.voiceLang === 'en-IN' ? 'selected' : ''}>English (IN)</option>
                <option value="en-US" ${s.voiceLang === 'en-US' ? 'selected' : ''}>English (US)</option>
                <option value="ta-IN" ${s.voiceLang === 'ta-IN' ? 'selected' : ''}>தமிழ் (Tamil)</option>
              </select>
            </div>
          </div>

          <!-- Accessibility & Keyboard Shortcuts -->
          <div class="panel-card glass">
            <h3 style="margin-bottom:10px;">Accessibility & Shortcuts</h3>
            <div class="setting-row">
              <div><div class="setting-lbl">High Contrast Mode</div><div class="setting-desc">Stronger borders & brighter text</div></div>
              <label class="switch"><input type="checkbox" id="set-contrast" ${s.contrast === 'high' ? 'checked' : ''}><span class="switch-slider"></span></label>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Larger Text Scale</div><div class="setting-desc">Easier readability on small displays</div></div>
              <label class="switch"><input type="checkbox" id="set-fontscale" ${s.fontScale === 'large' ? 'checked' : ''}><span class="switch-slider"></span></label>
            </div>
            <div class="setting-row">
              <div><div class="setting-lbl">Reduce Motion</div><div class="setting-desc">Minimize floating & transition effects</div></div>
              <label class="switch"><input type="checkbox" id="set-redmotion" ${s.reduceMotion === 'true' ? 'checked' : ''}><span class="switch-slider"></span></label>
            </div>
            <div class="compat-list" style="margin-top:10px;font-size:0.78rem;">
              <div class="compat-item"><code>Space</code> Play/Pause &nbsp;•&nbsp; <code>← / →</code> Seek 5s &nbsp;•&nbsp; <code>N / P</code> Next/Prev</div>
              <div class="compat-item"><code>M</code> Mute &nbsp;•&nbsp; <code>S</code> Shuffle &nbsp;•&nbsp; <code>R</code> Repeat &nbsp;•&nbsp; <code>F</code> Fullscreen</div>
            </div>
          </div>

          <!-- Data Backup, Library & History -->
          <div class="panel-card glass">
            <h3 style="margin-bottom:10px;">Data Backup & Import History</h3>
            <p class="section-sub" style="margin-bottom:12px;">Backup playlists, settings, favorites & cloud URLs as JSON. Local audio files remain private inside IndexedDB.</p>
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
              <button class="btn btn-primary btn-sm" id="set-export-btn">Export Backup JSON</button>
              <button class="btn btn-glass btn-sm" id="set-import-btn">Restore Backup</button>
              <button class="btn btn-glass btn-sm" id="set-cloud-btn">Manage Cloud</button>
            </div>
            <div class="setting-lbl" style="margin-bottom:8px;">Recent Imports (${impHist.length})</div>
            <div class="compat-list" style="max-height:150px;overflow-y:auto;">
              ${impHist.length ? impHist.slice(0, 8).map((h) => `
                <div class="compat-item" style="justify-content:space-between;">
                  <span>${escapeHtml(h.label)}</span>
                  <span class="mono" style="font-size:0.72rem;color:var(--text-muted);">${new Date(h.at).toLocaleDateString()}</span>
                </div>`).join('') : '<div class="section-sub">No import history yet.</div>'}
            </div>
          </div>
        </div>
      </div>`;

    container.querySelectorAll('input[type="range"]').forEach(Z.ui.syncRangePct);

    container.querySelector('#set-theme').onchange = (e) => Z.store.saveSettings({ theme: e.target.value });
    container.querySelector('#set-bg').onchange = (e) => Z.store.saveSettings({ bgMode: e.target.value });
    container.querySelector('#set-vlang').onchange = (e) => Z.store.saveSettings({ voiceLang: e.target.value });

    const bgi = container.querySelector('#set-bgi');
    bgi.oninput = () => {
      Z.ui.syncRangePct(bgi);
      container.querySelector('#set-bgi-lbl').textContent = `${bgi.value}%`;
      Z.store.state.settings.bgIntensity = Number(bgi.value);
      Z.visualizer.applyBackgroundDOM();
    };
    bgi.onchange = () => Z.store.saveSettings({ bgIntensity: Number(bgi.value) });

    container.querySelector('#set-bg-upload').onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        const fr = new FileReader();
        fr.onload = () => Z.store.saveSettings({ customBg: fr.result, bgMode: 'custom' });
        fr.readAsDataURL(f);
      };
      inp.click();
    };
    const clrBg = container.querySelector('#set-bg-clear');
    if (clrBg) clrBg.onclick = () => Z.store.saveSettings({ customBg: '', bgMode: 'orbs' });

    container.querySelectorAll('[data-perf-pick]').forEach((btn) => {
      btn.onclick = () => {
        Z.store.saveSettings({ perfMode: btn.dataset.perfPick });
        Z.ui.toast({ type: 'success', message: `Performance Mode: ${btn.dataset.perfPick.toUpperCase()}` });
        Z.views.settings(container);
      };
    });

    container.querySelectorAll('[data-eq-preset]').forEach((btn) => {
      btn.onclick = async () => {
        const p = btn.dataset.eqPreset;
        const bands = [...Z.audio.EQ_PRESETS[p]];
        await Z.store.saveSettings({ eqPreset: p, eqBands: bands });
        Z.views.settings(container);
      };
    });

    container.querySelectorAll('[data-eq-band]').forEach((slider) => {
      slider.oninput = () => {
        const idx = Number(slider.dataset.eqBand);
        const val = Number(slider.value);
        Z.ui.syncRangePct(slider);
        container.querySelector(`#eq-v-${idx}`).textContent = String(val);
        const bands = [...Z.store.state.settings.eqBands];
        bands[idx] = val;
        Z.store.state.settings.eqBands = bands;
        Z.audio.applyEQ(bands, Z.store.state.settings.bassBoost, Z.store.state.settings.trebleBoost);
      };
      slider.onchange = () => Z.store.saveSettings({ eqBands: Z.store.state.settings.eqBands, eqPreset: 'custom' });
    });

    const bass = container.querySelector('#set-bass');
    bass.oninput = () => {
      Z.ui.syncRangePct(bass);
      container.querySelector('#set-bass-lbl').textContent = `${bass.value} dB`;
      Z.audio.applyEQ(Z.store.state.settings.eqBands, Number(bass.value), Z.store.state.settings.trebleBoost);
    };
    bass.onchange = () => Z.store.saveSettings({ bassBoost: Number(bass.value) });

    const treb = container.querySelector('#set-treb');
    treb.oninput = () => {
      Z.ui.syncRangePct(treb);
      container.querySelector('#set-treb-lbl').textContent = `${treb.value} dB`;
      Z.audio.applyEQ(Z.store.state.settings.eqBands, Z.store.state.settings.bassBoost, Number(treb.value));
    };
    treb.onchange = () => Z.store.saveSettings({ trebleBoost: Number(treb.value) });

    const rate = container.querySelector('#set-rate');
    rate.oninput = () => {
      Z.ui.syncRangePct(rate);
      container.querySelector('#set-rate-lbl').textContent = `${Number(rate.value).toFixed(2)}×`;
      Z.audio.setPlaybackRate(Number(rate.value));
    };

    const xfade = container.querySelector('#set-xfade');
    xfade.oninput = () => {
      Z.ui.syncRangePct(xfade);
      container.querySelector('#set-xfade-lbl').textContent = `${xfade.value}s`;
    };
    xfade.onchange = () => Z.store.saveSettings({ crossfadeSec: Number(xfade.value) });

    container.querySelector('#set-sleep-btn').onclick = () => Z.ui.openSleepTimerModal();
    container.querySelector('#set-sink').onchange = (e) => Z.store.saveSettings({ audioSinkId: e.target.value });
    container.querySelector('#set-autonext').onchange = (e) => Z.store.saveSettings({ autoNext: e.target.checked });
    container.querySelector('#set-vhf').onchange = async (e) => {
      await Z.store.saveSettings({ voiceHandsFree: e.target.checked });
      if (e.target.checked) Z.voice.startListening(false);
      else Z.voice.stopListening();
    };
    container.querySelector('#set-vspeak').onchange = (e) => Z.store.saveSettings({ voiceSpeakReply: e.target.checked });
    container.querySelectorAll('[data-set-dev-s]').forEach((b) => {
      b.onclick = async () => {
        await Z.store.saveSettings({ deviceMode: b.dataset.setDevS });
        Z.bus.emit('device:mode', b.dataset.setDevS);
        Z.views.settings(container);
      };
    });

    container.querySelector('#set-contrast').onchange = (e) => Z.store.saveSettings({ contrast: e.target.checked ? 'high' : 'normal' });
    container.querySelector('#set-fontscale').onchange = (e) => Z.store.saveSettings({ fontScale: e.target.checked ? 'large' : 'normal' });
    container.querySelector('#set-redmotion').onchange = (e) => Z.store.saveSettings({ reduceMotion: e.target.checked ? 'true' : 'auto' });

    container.querySelector('#set-cloud-btn').onclick = () => Z.bus.emit('nav:go', 'cloud');
    container.querySelector('#set-export-btn').onclick = () => {
      const data = JSON.stringify(Z.store.exportBackup(), null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zenova-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      Z.ui.toast({ type: 'success', message: 'Backup exported!' });
    };
    container.querySelector('#set-import-btn').onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'application/json,.json';
      inp.onchange = async () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        try {
          const json = JSON.parse(await f.text());
          await Z.store.importBackup(json);
          Z.ui.toast({ type: 'success', message: 'Backup restored successfully!' });
          Z.views.settings(container);
        } catch (err) {
          Z.ui.toast({ type: 'error', message: 'Invalid backup file: ' + err.message });
        }
      };
      inp.click();
    };

    container.querySelector('#set-reset-btn').onclick = async () => {
      await Z.store.resetSettings();
      Z.ui.toast({ type: 'info', message: 'Settings reset to defaults' });
      Z.views.settings(container);
    };
  };
})(window);
