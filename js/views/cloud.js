/* ZENOVA My Cloud Music System View */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { escapeHtml } = Z.utils;

  Z.views = Z.views || {};
  Z.views.cloud = function (container) {
    const cloudTracks = Z.store.state.tracks.filter((t) => t.source === 'cloud');
    const readyCount = cloudTracks.filter((t) => t.status === 'ready').length;
    const errCount = cloudTracks.filter((t) => t.status === 'error').length;
    const ids = cloudTracks.map((t) => t.id);

    container.innerHTML = `
      <div class="view-panel">
        <div class="section-head">
          <div>
            <h1 class="section-title" style="font-size:1.5rem;">My Cloud Music System</h1>
            <div class="section-sub">${cloudTracks.length} cloud track(s) • ${readyCount} ready • ${errCount} error(s)</div>
          </div>
          <div class="toolbar-group">
            <button class="btn btn-glass btn-sm" id="cloud-restore-seed">${Z.ui.ICONS.restore} Restore Starter 27</button>
            <button class="btn btn-glass btn-sm" id="cloud-probe-all">Re-check All Status</button>
          </div>
        </div>

        <div class="cloud-grid">
          <div class="panel-card glass">
            <h3 style="margin-bottom:6px;">Import Public Direct Audio URLs</h3>
            <p class="section-sub" style="margin-bottom:14px;">Paste one or multiple URLs separated by spaces or newlines. ZENOVA automatically trims pasted <code>%20</code> spaces and splits joined links.</p>
            <div class="field" style="margin-bottom:10px;">
              <label for="cloud-url-box">Cloud Audio URL(s)</label>
              <textarea class="textarea" id="cloud-url-box" placeholder="https://res.cloudinary.com/.../song1.mp3&#10;https://example.com/audio/song2.m4a"></textarea>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
              <div class="field"><label for="cloud-title-in">Optional Title (single link)</label><input class="input" id="cloud-title-in" placeholder="Auto-detected from URL"></div>
              <div class="field"><label for="cloud-artist-in">Optional Artist (single link)</label><input class="input" id="cloud-artist-in" placeholder="Auto-detected"></div>
            </div>
            <button class="btn btn-primary" id="cloud-import-btn">${Z.ui.ICONS.cloud} Import Cloud Music</button>
            <div id="cloud-import-report" style="margin-top:12px;font-size:0.82rem;color:var(--text-secondary);"></div>
          </div>

          <div class="panel-card glass">
            <h3 style="margin-bottom:10px;">Compatibility & CORS Guide</h3>
            <div class="compat-list">
              <div class="compat-item"><span class="live-dot"></span><div><strong>Supported Direct Streams:</strong> Cloudinary, Internet Archive, AWS S3, Supabase, GitHub Raw, public direct MP3/WAV/FLAC/M4A links.</div></div>
              <div class="compat-item"><span class="live-dot warn"></span><div><strong>Smart CORS Handling:</strong> ZENOVA tries live FFT mode first for real equalizer & visualizer sync. If a host blocks CORS headers, ZENOVA transparently switches to safe playback mode with Ambient Sync so your music still plays.</div></div>
              <div class="compat-item"><span class="live-dot err"></span><div><strong>Unsupported Share Pages:</strong> Google Drive preview pages, Spotify, Apple Music, or YouTube links require authentication or block direct streaming. Download your own audio file and import locally instead.</div></div>
            </div>
          </div>
        </div>

        <div class="section-head">
          <h2 class="section-title">Saved Cloud Sources (${cloudTracks.length})</h2>
          ${cloudTracks.length ? `<button class="btn btn-glass btn-sm" id="cloud-play-all">${Z.ui.ICONS.play} Play Cloud Queue</button>` : ''}
        </div>
        <div class="track-list">
          ${cloudTracks.length ? cloudTracks.map((t, i) => `
            <div class="track-row ${Z.store.state.currentTrackId === t.id ? 'playing' : ''}" data-track-row="${t.id}" data-idx="${i}">
              <div class="tr-idx">${i + 1}</div>
              <div class="tr-main">
                <img class="tr-thumb" src="${t.artwork}" alt="" loading="lazy">
                <div style="min-width:0;">
                  <div class="truncate tr-title">${escapeHtml(t.title)}</div>
                  <div class="truncate tr-artist">${escapeHtml(t.provider || 'Cloud')} • ${escapeHtml(t.error || t.url)}</div>
                </div>
              </div>
              <div class="truncate tr-album">${escapeHtml(t.genre || t.album || '')}</div>
              <div class="tr-badge-col">
                <span class="badge ${t.status === 'error' ? 'badge-err' : (t.status === 'loading' ? 'badge-warn' : 'badge-cloud')}">
                  ${t.status === 'error' ? 'Error' : (t.status === 'loading' ? 'Loading…' : 'Ready')}
                </span>
              </div>
              <div class="tr-dur">${t.duration ? Z.utils.fmtTime(t.duration) : '—'}</div>
              <div class="tr-actions">
                <button class="icon-btn" data-recheck="${t.id}" title="Re-check status">${Z.ui.ICONS.restore}</button>
                <button class="icon-btn" data-act="info" data-id="${t.id}" title="Info / Edit">${Z.ui.ICONS.info}</button>
                <button class="icon-btn" data-act="remove" data-id="${t.id}" title="Remove source">${Z.ui.ICONS.trash}</button>
              </div>
            </div>`).join('') : '<div class="empty-state"><h3>No cloud links yet</h3><p>Paste a direct MP3/WAV/M4A link above or restore the starter 26 Cloudinary songs.</p></div>'}
        </div>
      </div>`;

    container.querySelector('#cloud-import-btn').onclick = async () => {
      const box = container.querySelector('#cloud-url-box');
      const report = container.querySelector('#cloud-import-report');
      const res = await Z.importer.importCloudUrls(
        box.value,
        container.querySelector('#cloud-title-in').value,
        container.querySelector('#cloud-artist-in').value
      );
      if (res.added > 0) box.value = '';
      report.innerHTML = `Added: <strong>${res.added}</strong> • Skipped duplicates: <strong>${res.skipped}</strong>` +
        (res.errors.length ? `<div style="color:var(--neon-red);margin-top:6px;">${res.errors.map(escapeHtml).join('<br>')}</div>` : '');
    };

    container.querySelector('#cloud-restore-seed').onclick = async () => {
      const n = await Z.store.restoreSeedCloud();
      Z.ui.toast({ type: 'success', message: n ? `Restored ${n} starter cloud track(s)` : 'All 27 starter cloud tracks are already in your library!' });
    };

    container.querySelector('#cloud-probe-all').onclick = () => {
      Z.ui.toast({ type: 'info', message: `Probing ${cloudTracks.length} cloud links…` });
      cloudTracks.slice(0, 12).forEach((t, i) => setTimeout(() => Z.importer.probeCloudTrack(t.id), i * 180));
    };

    const playAll = container.querySelector('#cloud-play-all');
    if (playAll) playAll.onclick = () => Z.audio.setQueue(ids, ids[0], true);

    container.querySelectorAll('[data-recheck]').forEach((btn) => {
      btn.onclick = (e) => { e.stopPropagation(); Z.importer.probeCloudTrack(btn.dataset.recheck); };
    });

    Z.ui.bindTrackRows(container, ids, {
      onRemove: async (id) => {
        await Z.store.removeTrack(id);
        Z.ui.toast({ type: 'info', message: 'Cloud source removed' });
      }
    });
  };
})(window);
