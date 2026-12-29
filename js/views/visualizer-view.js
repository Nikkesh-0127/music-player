/* ZENOVA Visualizer Studio View */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { escapeHtml } = Z.utils;

  const STYLES = [
    { id: 'circular', label: '3D Circular Ring' },
    { id: 'waves', label: 'Dynamic Waves' },
    { id: 'spectrum', label: 'Frequency Spectrum' },
    { id: 'nebula', label: 'Particle Nebula' },
    { id: 'orb', label: 'Energy Orb' },
    { id: 'tunnel', label: '3D Warp Tunnel' },
    { id: 'dna', label: 'DNA Double Helix' },
    { id: 'galaxy', label: 'Spiral Galaxy' },
    { id: 'prism', label: '3D Crystal Prism' },
    { id: 'horizon', label: 'Neon Horizon' },
    { id: 'aurora', label: 'Aurora Curtains' },
    { id: 'lightning', label: 'Plasma Lightning' },
    { id: 'equalizer3d', label: '3D Twin EQ' },
    { id: 'rings', label: 'Pulse Ripples' },
    { id: 'starfield', label: 'Warp Starfield' }
  ];

  Z.views = Z.views || {};
  Z.views.visualizer = function (container) {
    const s = Z.store.state.settings;
    const t = Z.audio.getCurrentTrack();

    container.innerHTML = `
      <div class="view-panel">
        <div class="section-head">
          <div>
            <h1 class="section-title" style="font-size:1.5rem;">Audio Visualizer Studio</h1>
            <div class="section-sub">Real-time 3D-projected acoustics synced with the signature tri-band engine</div>
          </div>
          <div class="toolbar-group">
            <span class="badge ${Z.audio.getFftMode() === 'live' ? 'badge-local' : 'badge-warn'}">${Z.audio.getFftMode() === 'live' ? 'Live FFT' : 'Ambient Sync'}</span>
            <button class="btn btn-glass btn-sm" id="viz-fs-btn">${Z.ui.ICONS.expand} Fullscreen</button>
          </div>
        </div>

        <div class="viz-stage" id="viz-stage">
          <canvas id="viz-canvas"></canvas>
          <div class="viz-hud-top">
            <div style="display:flex;align-items:center;gap:12px;">
              <div class="viz-art-reactive" id="viz-reactive-art" style="display:${s.vizReactiveArt ? 'block' : 'none'};">
                <img id="viz-art-img" src="${t ? t.artwork : './assets/icon.svg'}" alt="">
              </div>
              <div>
                <div id="viz-track-title" style="font-weight:700;font-size:1rem;">${t ? escapeHtml(t.title) : 'ZENOVA Stage'}</div>
                <div id="viz-track-artist" style="font-size:0.8rem;color:var(--text-secondary);">${t ? escapeHtml(t.artist) : 'Press Play to ignite visuals'}</div>
              </div>
            </div>
            ${Z.threeBars.markup('tb-md', false)}
          </div>
        </div>

        <div class="panel-card glass" style="margin-bottom:14px;padding:12px 14px;">
          <div class="toolbar-group" style="gap:7px;">
            ${STYLES.map((st) => `<button class="chip ${s.vizStyle === st.id ? 'active' : ''}" data-viz-style="${st.id}">${st.label}</button>`).join('')}
          </div>
        </div>

        <div class="panel-card glass" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px;align-items:center;">
          <div class="setting-row" style="border:none;padding:0;">
            <div>
              <div class="setting-lbl">Visualizer Active</div>
              <div class="setting-desc">Enable or pause canvas rendering</div>
            </div>
            <label class="switch"><input type="checkbox" id="viz-toggle" ${s.vizEnabled ? 'checked' : ''}><span class="switch-slider"></span></label>
          </div>
          <div class="setting-row" style="border:none;padding:0;">
            <div>
              <div class="setting-lbl">Reactive Artwork</div>
              <div class="setting-desc">Pulse cover art with bass hits</div>
            </div>
            <label class="switch"><input type="checkbox" id="viz-art-toggle" ${s.vizReactiveArt ? 'checked' : ''}><span class="switch-slider"></span></label>
          </div>
          <div class="field">
            <label>Animation Intensity — <span id="viz-int-val" class="mono">${s.vizIntensity}%</span></label>
            <input type="range" class="neon-range" id="viz-intensity" min="15" max="100" value="${s.vizIntensity}">
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button class="btn btn-primary" id="viz-play-toggle">${Z.audio.isPlaying() ? Z.ui.ICONS.pause : Z.ui.ICONS.play} ${Z.audio.isPlaying() ? 'Pause Music' : 'Play Music'}</button>
          </div>
        </div>
      </div>`;

    const canvas = container.querySelector('#viz-canvas');
    Z.visualizer.bindVizCanvas(canvas);
    Z.ui.syncRangePct(container.querySelector('#viz-intensity'));

    container.querySelectorAll('[data-viz-style]').forEach((btn) => {
      btn.onclick = async () => {
        await Z.store.saveSettings({ vizStyle: btn.dataset.vizStyle });
        container.querySelectorAll('[data-viz-style]').forEach((b) => b.classList.toggle('active', b === btn));
      };
    });

    container.querySelector('#viz-toggle').onchange = (e) => Z.store.saveSettings({ vizEnabled: e.target.checked });
    container.querySelector('#viz-art-toggle').onchange = (e) => {
      Z.store.saveSettings({ vizReactiveArt: e.target.checked });
      const art = container.querySelector('#viz-reactive-art');
      if (art) art.style.display = e.target.checked ? 'block' : 'none';
    };

    const intSlider = container.querySelector('#viz-intensity');
    intSlider.oninput = () => {
      Z.ui.syncRangePct(intSlider);
      container.querySelector('#viz-int-val').textContent = `${intSlider.value}%`;
      Z.store.state.settings.vizIntensity = Number(intSlider.value);
    };
    intSlider.onchange = () => Z.store.saveSettings({ vizIntensity: Number(intSlider.value) });

    container.querySelector('#viz-play-toggle').onclick = () => {
      Z.audio.togglePlay();
      setTimeout(() => {
        const b = container.querySelector('#viz-play-toggle');
        if (b) b.innerHTML = `${Z.audio.isPlaying() ? Z.ui.ICONS.pause : Z.ui.ICONS.play} ${Z.audio.isPlaying() ? 'Pause Music' : 'Play Music'}`;
      }, 120);
    };

    container.querySelector('#viz-fs-btn').onclick = () => {
      const stage = container.querySelector('#viz-stage');
      if (!document.fullscreenElement && stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
      else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    };
  };
})(window);
