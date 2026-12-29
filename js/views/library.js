/* ZENOVA Personal Music Library View */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { escapeHtml } = Z.utils;

  let filterSource = 'all'; // all | local | cloud | fav
  let sortBy = 'added';     // added | title | artist | album | duration
  let searchQ = '';

  Z.bus.on('search:query', (q) => { searchQ = String(q || ''); });

  Z.views = Z.views || {};
  Z.views.library = function (container) {
    const all = Z.store.state.tracks;
    const q = searchQ.trim().toLowerCase();

    let list = all.filter((t) => {
      if (filterSource === 'local' && t.source !== 'local') return false;
      if (filterSource === 'cloud' && t.source !== 'cloud') return false;
      if (filterSource === 'fav' && !t.favorite) return false;
      if (q) {
        const hay = `${t.title} ${t.artist} ${t.album} ${t.genre} ${t.provider}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
      if (sortBy === 'artist') return (a.artist || '').localeCompare(b.artist || '');
      if (sortBy === 'album') return (a.album || '').localeCompare(b.album || '');
      if (sortBy === 'duration') return (b.duration || 0) - (a.duration || 0);
      return (b.addedAt || 0) - (a.addedAt || 0);
    });

    const ids = list.map((t) => t.id);

    container.innerHTML = `
      <div class="view-panel">
        <div class="section-head">
          <div>
            <h1 class="section-title" style="font-size:1.5rem;">Personal Music Library</h1>
            <div class="section-sub">Private IndexedDB storage for local files • ${all.length} total track(s)</div>
          </div>
          <div class="toolbar-group">
            <button class="btn btn-primary btn-sm" id="lib-import-files">${Z.ui.ICONS.upload} Import Files</button>
            <button class="btn btn-glass btn-sm" id="lib-import-folder">${Z.ui.ICONS.folder} Import Folder</button>
            <button class="btn btn-glass btn-sm" id="lib-add-cloud">${Z.ui.ICONS.cloud} Add Cloud URL</button>
          </div>
        </div>

        <div class="drop-banner">
          <div>
            <div style="font-weight:700;margin-bottom:4px;">Drag & Drop Audio Files Anywhere</div>
            <div class="section-sub">Supports MP3, WAV, FLAC, M4A, OGG & AAC (browser dependent). Files remain 100% private on your device.</div>
          </div>
          <button class="btn btn-glass btn-sm" id="lib-play-filtered">${Z.ui.ICONS.play} Play Shown (${list.length})</button>
        </div>

        <div class="toolbar">
          <div class="toolbar-group">
            ${[
              ['all', 'All'],
              ['cloud', 'Cloud'],
              ['local', 'Local'],
              ['fav', 'Favorites']
            ].map(([k, lbl]) => `<button class="chip ${filterSource === k ? 'active' : ''}" data-src="${k}">${lbl}</button>`).join('')}
          </div>
          <div class="toolbar-group">
            <input class="input" id="lib-filter-input" placeholder="Filter songs, artists…" value="${escapeHtml(searchQ)}" style="width:200px;height:34px;padding:0 12px;">
            <select class="select" id="lib-sort" style="width:140px;height:34px;padding:0 10px;">
              <option value="added" ${sortBy === 'added' ? 'selected' : ''}>Recently Added</option>
              <option value="title" ${sortBy === 'title' ? 'selected' : ''}>Title A–Z</option>
              <option value="artist" ${sortBy === 'artist' ? 'selected' : ''}>Artist A–Z</option>
              <option value="album" ${sortBy === 'album' ? 'selected' : ''}>Album A–Z</option>
              <option value="duration" ${sortBy === 'duration' ? 'selected' : ''}>Duration</option>
            </select>
          </div>
        </div>

        <div class="track-list" id="lib-track-list">
          ${list.length
            ? list.map((t, i) => Z.ui.renderTrackRow(t, i, { onRemoveLabel: 'Remove from library' })).join('')
            : `<div class="empty-state"><h3>No matching songs</h3><p>Try clearing your filter or import MP3, WAV, FLAC, or M4A files.</p></div>`
          }
        </div>
      </div>`;

    container.querySelector('#lib-import-files').onclick = () => Z.importer.pickLocalFiles(false);
    container.querySelector('#lib-import-folder').onclick = () => Z.importer.pickLocalFiles(true);
    container.querySelector('#lib-add-cloud').onclick = () => Z.bus.emit('nav:go', 'cloud');
    container.querySelector('#lib-play-filtered').onclick = () => {
      if (ids.length) Z.audio.setQueue(ids, ids[0], true);
    };

    container.querySelectorAll('[data-src]').forEach((b) => {
      b.onclick = () => { filterSource = b.dataset.src; Z.views.library(container); };
    });

    const sortSel = container.querySelector('#lib-sort');
    sortSel.onchange = () => { sortBy = sortSel.value; Z.views.library(container); };

    const filterIn = container.querySelector('#lib-filter-input');
    filterIn.oninput = Z.utils.debounce(() => {
      searchQ = filterIn.value;
      Z.views.library(container);
      const next = container.querySelector('#lib-filter-input');
      if (next) { next.focus(); next.setSelectionRange(searchQ.length, searchQ.length); }
    }, 180);

    Z.ui.bindTrackRows(container, ids, {
      onRemove: async (id) => {
        const t = Z.store.getTrack(id);
        await Z.store.removeTrack(id);
        Z.ui.toast({ type: 'info', message: `Removed "${t ? t.title : 'song'}"` });
      }
    });
  };
})(window);
