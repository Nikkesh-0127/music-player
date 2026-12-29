/* ZENOVA Home & Smart Discovery View */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { escapeHtml } = Z.utils;

  let activeBrowseMode = 'genres'; // genres | artists | albums
  let activeFilter = 'All';

  Z.views = Z.views || {};
  Z.views.home = function (container) {
    const tracks = Z.store.state.tracks;
    const cur = Z.audio.getCurrentTrack() || tracks[0] || null;
    const favs = tracks.filter((t) => t.favorite);
    const localCount = tracks.filter((t) => t.source === 'local').length;
    const cloudCount = tracks.filter((t) => t.source === 'cloud').length;
    const recent = tracks.filter((t) => t.lastPlayedAt > 0).sort((a, b) => b.lastPlayedAt - a.lastPlayedAt).slice(0, 6);
    const recentlyAdded = [...tracks].sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)).slice(0, 6);

    // Build library-only smart suggestions (honest: based on user's own tracks)
    const suggested = [...tracks]
      .sort((a, b) => ((b.favorite ? 10 : 0) + (b.playCount || 0) * 2 + Math.random() * 4) - ((a.favorite ? 10 : 0) + (a.playCount || 0) * 2))
      .slice(0, 6);

    // Group keys for Genres / Artists / Albums
    const field = activeBrowseMode === 'artists' ? 'artist' : (activeBrowseMode === 'albums' ? 'album' : 'genre');
    const groups = Array.from(new Set(tracks.map((t) => t[field] || 'Other'))).sort();
    const filtered = activeFilter === 'All'
      ? tracks.slice(0, 12)
      : tracks.filter((t) => (t[field] || 'Other') === activeFilter);

    container.innerHTML = `
      <div class="view-panel">
        <section class="hero-card glass">
          <div>
            <div class="hero-eyebrow"><span class="live-dot"></span> ZENOVA ECOSYSTEM</div>
            <h1 class="hero-title">${cur ? escapeHtml(cur.title) : 'Your Futuristic Soundstage'}</h1>
            <p class="hero-meta">${cur ? `${escapeHtml(cur.artist)} • ${escapeHtml(cur.genre || cur.album || 'Cloud Audio')} • ${cur.source === 'cloud' ? 'Cloud Import' : 'Private Local'}` : 'Import local music or paste cloud links to awaken the stage.'}</p>
            <div class="hero-actions">
              <button class="btn btn-primary" id="hero-play-btn">${Z.audio.isPlaying() ? Z.ui.ICONS.pause : Z.ui.ICONS.play}<span>${Z.audio.isPlaying() ? 'Pause' : 'Play Now'}</span></button>
              <button class="btn btn-glass" id="hero-random-btn">${Z.ui.ICONS.shuffle}<span>Random Mix</span></button>
              <button class="btn btn-glass" id="hero-viz-btn">Visualizer Studio</button>
              <button class="btn btn-glass" id="hero-voice-btn">${Z.ui.ICONS.mic}<span>Voice</span></button>
            </div>
            <div class="hero-bars-dock">
              ${Z.threeBars.markup('tb-hero', true)}
              <div>
                <div style="font-size:0.74rem;letter-spacing:0.14em;text-transform:uppercase;color:var(--accent-1);font-weight:700;">Signature Tri-Band</div>
                <div style="font-size:0.78rem;color:var(--text-secondary);">Bass • Mids • Highs</div>
                <div style="margin-top:6px;"><span class="badge ${Z.audio.getFftMode() === 'live' ? 'badge-local' : 'badge-warn'}">${Z.audio.getFftMode() === 'live' ? 'Live FFT' : 'Ambient Sync'}</span></div>
              </div>
            </div>
          </div>
          <div class="hero-visual">
            <div class="float-stage hero-art-box">
              <div class="vinyl-disc ${Z.audio.isPlaying() ? 'spinning' : ''}" id="hero-vinyl"></div>
              <div class="float-art" style="width:100%;height:100%;">
                <img src="${cur ? cur.artwork : './assets/icon.svg'}" alt="Featured Artwork">
              </div>
            </div>
          </div>
        </section>

        <section class="stat-strip">
          <div class="stat-card glass" data-go="library">
            <div class="stat-val grad-text">${tracks.length}</div>
            <div class="stat-lbl">Total Library Tracks</div>
          </div>
          <div class="stat-card glass" data-go="cloud">
            <div class="stat-val" style="color:var(--neon-cyan);">${cloudCount}</div>
            <div class="stat-lbl">Cloud Music Sources</div>
          </div>
          <div class="stat-card glass" data-go="library">
            <div class="stat-val" style="color:var(--neon-green);">${localCount}</div>
            <div class="stat-lbl">Private Local Files</div>
          </div>
          <div class="stat-card glass" data-go="playlists">
            <div class="stat-val" style="color:var(--neon-violet);">${favs.length}</div>
            <div class="stat-lbl">Favorite Songs</div>
          </div>
        </section>

        ${recent.length ? `
          <section style="margin-bottom:26px;">
            <div class="section-head">
              <div><h2 class="section-title">Recently Played</h2><div class="section-sub">Jump back into your latest sessions</div></div>
            </div>
            <div class="card-grid">${recent.map((t) => Z.ui.renderSongCard(t, recent.map((x) => x.id))).join('')}</div>
          </section>` : ''}

        <section style="margin-bottom:26px;">
          <div class="section-head">
            <div><h2 class="section-title">Picked From Your Library</h2><div class="section-sub">Smart local & cloud discovery from tracks you own or imported</div></div>
            <button class="btn btn-glass btn-sm" id="shuffle-all-btn">${Z.ui.ICONS.shuffle} Play All</button>
          </div>
          <div class="card-grid">${suggested.map((t) => Z.ui.renderSongCard(t, tracks.map((x) => x.id))).join('')}</div>
        </section>

        <section style="margin-bottom:26px;">
          <div class="section-head">
            <div><h2 class="section-title">Recently Added</h2><div class="section-sub">Latest local imports & cloud links</div></div>
            <button class="btn btn-glass btn-sm" data-go="cloud">Manage Cloud</button>
          </div>
          <div class="card-grid">${recentlyAdded.map((t) => Z.ui.renderSongCard(t, tracks.map((x) => x.id))).join('')}</div>
        </section>

        <section>
          <div class="section-head">
            <div><h2 class="section-title">Browse Your Collection</h2><div class="section-sub">Organize instantly by genre, artist, or album</div></div>
            <div class="toolbar-group">
              ${['genres', 'artists', 'albums'].map((m) => `<button class="chip ${activeBrowseMode === m ? 'active' : ''}" data-bmode="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
            <button class="chip ${activeFilter === 'All' ? 'active' : ''}" data-bfilter="All">All</button>
            ${groups.map((g) => `<button class="chip ${activeFilter === g ? 'active' : ''}" data-bfilter="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('')}
          </div>
          <div class="card-grid">${filtered.map((t) => Z.ui.renderSongCard(t, filtered.map((x) => x.id))).join('')}</div>
        </section>
      </div>`;

    container.querySelector('#hero-play-btn').onclick = () => {
      if (cur && Z.store.state.currentTrackId === cur.id) Z.audio.togglePlay();
      else if (cur) Z.audio.setQueue(tracks.map((t) => t.id), cur.id, true);
      else Z.importer.pickLocalFiles(false);
    };
    container.querySelector('#hero-random-btn').onclick = () => {
      if (!tracks.length) return;
      const shuffled = [...tracks].sort(() => Math.random() - 0.5).map((t) => t.id);
      Z.audio.setQueue(shuffled, shuffled[0], true);
      Z.ui.toast({ type: 'success', message: 'Random mix started!' });
    };
    container.querySelector('#shuffle-all-btn').onclick = () => {
      if (!tracks.length) return;
      Z.audio.setQueue(tracks.map((t) => t.id), tracks[0].id, true);
    };
    container.querySelector('#hero-viz-btn').onclick = () => Z.bus.emit('nav:go', 'visualizer');
    container.querySelector('#hero-voice-btn').onclick = () => Z.bus.emit('nav:go', 'voice');

    container.querySelectorAll('[data-go]').forEach((el) => {
      el.onclick = () => Z.bus.emit('nav:go', el.dataset.go);
    });
    container.querySelectorAll('[data-bmode]').forEach((btn) => {
      btn.onclick = () => { activeBrowseMode = btn.dataset.bmode; activeFilter = 'All'; Z.views.home(container); };
    });
    container.querySelectorAll('[data-bfilter]').forEach((btn) => {
      btn.onclick = () => { activeFilter = btn.dataset.bfilter; Z.views.home(container); };
    });
    Z.ui.bindSongCards(container);
  };
})(window);
