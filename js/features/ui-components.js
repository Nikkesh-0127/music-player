/* ZENOVA Reusable UI Components
 * Icons, Track Rows, 3D Tilt Cards, Modals, Toasts, Queue Drawer, Player Sync
 */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { escapeHtml, fmtTime, generateCover } = Z.utils;

  const ICONS = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.5"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.5"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2.5v14H6V5zm3.5 7 9.5 6.5V5.5L9.5 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 5H18v14h-2.5V5zM5 18.5 14.5 12 5 5.5v13z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m18 4 3 3-3 3"/><path d="m18 14 3 3-3 3"/><path d="M3 7h4c2 0 4 2 5 5s3 5 5 5h4"/><path d="M3 17h4c2 0 4-2 5-5s3-5 5-5h4"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7.5-4.35-9.5-9.2C.9 7.8 3.6 4 7.5 4c2.1 0 3.7 1.1 4.5 2.5C12.8 5.1 14.4 4 16.5 4c3.9 0 6.6 3.8 5 7.8C19.5 16.65 12 21 12 21z"/></svg>',
    heartFill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.35-9.5-9.2C.9 7.8 3.6 4 7.5 4c2.1 0 3.7 1.1 4.5 2.5C12.8 5.1 14.4 4 16.5 4c3.9 0 6.6 3.8 5 7.8C19.5 16.65 12 21 12 21z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h14M3 18h10"/><circle cx="19" cy="17" r="2.5"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6m0-6 6 6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>',
    expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3M8 22h8"/></svg>',
    restore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/></svg>'
  };

  /* Toasts */
  function toast({ type = 'info', message = '' }) {
    const stack = document.getElementById('toast-stack');
    if (!stack || !message) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="live-dot ${type === 'error' ? 'err' : (type === 'info' ? 'warn' : '')}"></span><span>${escapeHtml(message)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  /* Modal helper */
  function openModal({ title, bodyHtml, footHtml = '', onMount = null }) {
    closeModal();
    const wrap = document.createElement('div');
    wrap.id = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h3>${escapeHtml(title)}</h3>
          <button class="icon-btn" data-modal-close aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footHtml ? `<div class="modal-foot">${footHtml}</div>` : ''}
      </div>`;
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap || e.target.closest('[data-modal-close]')) closeModal();
    });
    document.body.appendChild(wrap);
    if (typeof onMount === 'function') onMount(wrap);
    return wrap;
  }

  function closeModal() {
    const m = document.getElementById('modal-backdrop');
    if (m) m.remove();
  }

  /* Song Metadata Editor Modal */
  function openEditTrackModal(trackId) {
    const t = Z.store.getTrack(trackId);
    if (!t) return;
    openModal({
      title: 'Edit Song Information',
      bodyHtml: `
        <div class="field"><label>Title</label><input class="input" id="ed-title" value="${escapeHtml(t.title)}"></div>
        <div class="field"><label>Artist</label><input class="input" id="ed-artist" value="${escapeHtml(t.artist)}"></div>
        <div class="field"><label>Album</label><input class="input" id="ed-album" value="${escapeHtml(t.album)}"></div>
        <div class="field"><label>Genre</label><input class="input" id="ed-genre" value="${escapeHtml(t.genre || '')}"></div>
        <div class="setting-desc">Source: ${t.source === 'cloud' ? `Cloud (${escapeHtml(t.provider)})` : 'Private Local File (IndexedDB)'} • Format: ${escapeHtml(t.format || 'AUDIO')}</div>
      `,
      footHtml: `
        <button class="btn btn-glass" data-modal-close>Cancel</button>
        <button class="btn btn-primary" id="ed-save">Save Changes</button>
      `,
      onMount: (el) => {
        el.querySelector('#ed-save').onclick = async () => {
          t.title = el.querySelector('#ed-title').value.trim() || t.title;
          t.artist = el.querySelector('#ed-artist').value.trim() || 'Unknown Artist';
          t.album = el.querySelector('#ed-album').value.trim() || 'Single';
          t.genre = el.querySelector('#ed-genre').value.trim() || 'General';
          if (t.artwork && t.artwork.startsWith('data:image/svg')) {
            t.artwork = generateCover(t.title, t.artist, t.palette);
          }
          await Z.store.upsertTrack(t);
          if (Z.audio.getCurrentTrack()?.id === t.id) Z.bus.emit('player:track', t);
          toast({ type: 'success', message: 'Song metadata updated' });
          closeModal();
        };
      }
    });
  }

  /* Song Info Modal */
  function openTrackInfoModal(trackId) {
    const t = Z.store.getTrack(trackId);
    if (!t) return;
    const sizeTxt = t.sizeBytes ? `${(t.sizeBytes / (1024 * 1024)).toFixed(2)} MB` : 'Remote Stream';
    openModal({
      title: 'Track Details',
      bodyHtml: `
        <div style="display:flex;gap:16px;align-items:center;">
          <img src="${t.artwork}" alt="" style="width:84px;height:84px;border-radius:14px;border:1px solid var(--glass-border);">
          <div>
            <div style="font-size:1.1rem;font-weight:700;">${escapeHtml(t.title)}</div>
            <div style="color:var(--text-secondary);font-size:0.9rem;">${escapeHtml(t.artist)}</div>
            <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
              <span class="badge ${t.source === 'cloud' ? 'badge-cloud' : 'badge-local'}">${t.source === 'cloud' ? 'Cloud' : 'Local'}</span>
              <span class="badge badge-violet">${escapeHtml(t.format || 'MP3')}</span>
            </div>
          </div>
        </div>
        <div class="compat-list" style="margin-top:8px;">
          <div class="compat-item"><strong>Album:</strong>&nbsp;${escapeHtml(t.album || '—')}</div>
          <div class="compat-item"><strong>Genre:</strong>&nbsp;${escapeHtml(t.genre || '—')}</div>
          <div class="compat-item"><strong>Duration:</strong>&nbsp;${fmtTime(t.duration)}</div>
          <div class="compat-item"><strong>Plays:</strong>&nbsp;${t.playCount || 0}</div>
          <div class="compat-item"><strong>Size / Source:</strong>&nbsp;${sizeTxt} (${escapeHtml(t.provider || '')})</div>
          ${t.url ? `<div class="compat-item" style="word-break:break-all;"><strong>URL:</strong>&nbsp;${escapeHtml(t.url)}</div>` : ''}
          ${t.error ? `<div class="compat-item" style="color:var(--neon-red);"><strong>Note:</strong>&nbsp;${escapeHtml(t.error)}</div>` : ''}
        </div>
      `,
      footHtml: `
        <button class="btn btn-glass" id="info-edit">Edit Metadata</button>
        <button class="btn btn-primary" data-modal-close>Done</button>
      `,
      onMount: (el) => {
        el.querySelector('#info-edit').onclick = () => openEditTrackModal(trackId);
      }
    });
  }

  /* Add Track to Playlist Modal */
  function openAddToPlaylistModal(trackId) {
    const t = Z.store.getTrack(trackId);
    if (!t) return;
    const pls = Z.store.state.playlists;
    openModal({
      title: `Add "${t.title}" to Playlist`,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${pls.length ? pls.map((p) => `
            <button class="btn btn-glass" style="justify-content:space-between;" data-pick-pl="${p.id}">
              <span>${escapeHtml(p.name)}</span>
              <span class="badge badge-violet">${p.trackIds.length} songs</span>
            </button>`).join('') : '<div class="section-sub">No playlists yet. Create one below!</div>'}
        </div>
        <div style="display:flex;gap:8px;margin-top:8px;">
          <input class="input" id="quick-pl-name" placeholder="Or create new playlist…">
          <button class="btn btn-primary btn-sm" id="quick-pl-create">Create & Add</button>
        </div>
      `,
      onMount: (el) => {
        el.querySelectorAll('[data-pick-pl]').forEach((btn) => {
          btn.onclick = async () => {
            await Z.playlists.addTrack(btn.dataset.pickPl, trackId);
            closeModal();
          };
        });
        el.querySelector('#quick-pl-create').onclick = async () => {
          const name = el.querySelector('#quick-pl-name').value.trim();
          if (!name) return;
          await Z.playlists.create(name, '', [trackId]);
          closeModal();
        };
      }
    });
  }

  /* Sleep Timer Modal */
  function openSleepTimerModal() {
    const rem = Z.audio.getSleepRemainingMin();
    openModal({
      title: 'Sleep Timer',
      bodyHtml: `
        <p class="section-sub">${rem ? `Active: pausing automatically in ~${rem} min.` : 'Automatically pause music after a selected duration.'}</p>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
          ${[5, 15, 30, 45, 60, 90].map((m) => `<button class="btn btn-glass" data-sleep-min="${m}">${m} min</button>`).join('')}
        </div>
      `,
      footHtml: `
        ${rem ? '<button class="btn btn-danger" id="sleep-cancel">Turn Off Timer</button>' : ''}
        <button class="btn btn-primary" data-modal-close>Close</button>
      `,
      onMount: (el) => {
        el.querySelectorAll('[data-sleep-min]').forEach((btn) => {
          btn.onclick = () => {
            Z.audio.setSleepTimer(Number(btn.dataset.sleepMin));
            closeModal();
          };
        });
        const cancelBtn = el.querySelector('#sleep-cancel');
        if (cancelBtn) cancelBtn.onclick = () => { Z.audio.setSleepTimer(0); toast({ type: 'info', message: 'Sleep timer cancelled' }); closeModal(); };
      }
    });
  }

  /* Reusable Song Card (with 3D Tilt) */
  function renderSongCard(track, contextIds = []) {
    const curId = Z.store.state.currentTrackId;
    const isPlaying = curId === track.id && Z.audio.isPlaying();
    return `
      <div class="song-card tilt-3d ${curId === track.id ? 'playing' : ''}" data-play-track="${track.id}" data-ctx="${escapeHtml(contextIds.join(','))}">
        <div class="sc-art">
          <img src="${track.artwork}" alt="${escapeHtml(track.title)}" loading="lazy">
          <button class="sc-play-fab" aria-label="Play ${escapeHtml(track.title)}">${isPlaying ? ICONS.pause : ICONS.play}</button>
        </div>
        <div class="truncate sc-title">${escapeHtml(track.title)}</div>
        <div class="truncate sc-sub">${escapeHtml(track.artist)}</div>
      </div>`;
  }

  /* Reusable Track Row */
  function renderTrackRow(track, idx, opts = {}) {
    const curId = Z.store.state.currentTrackId;
    const playing = curId === track.id;
    const draggableAttr = opts.draggable ? 'draggable="true"' : '';
    const statusBadge = track.status === 'error'
      ? '<span class="badge badge-err">Error</span>'
      : (track.source === 'local' ? '<span class="badge badge-local">Local</span>' : '<span class="badge badge-cloud">Cloud</span>');

    return `
      <div class="track-row ${playing ? 'playing' : ''}" data-track-row="${track.id}" data-idx="${idx}" ${draggableAttr}>
        <div class="tr-idx">${playing && Z.audio.isPlaying() ? '<span class="live-dot"></span>' : (idx + 1)}</div>
        <div class="tr-main">
          <img class="tr-thumb" src="${track.artwork}" alt="" loading="lazy">
          <div style="min-width:0;">
            <div class="truncate tr-title">${escapeHtml(track.title)}</div>
            <div class="truncate tr-artist">${escapeHtml(track.artist)}</div>
          </div>
        </div>
        <div class="truncate tr-album">${escapeHtml(track.album || track.genre || '')}</div>
        <div class="tr-badge-col">${statusBadge}</div>
        <div class="tr-dur">${track.duration ? fmtTime(track.duration) : '—'}</div>
        <div class="tr-actions">
          <button class="icon-btn ${track.favorite ? 'liked' : ''}" data-act="fav" data-id="${track.id}" title="Favorite">${track.favorite ? ICONS.heartFill : ICONS.heart}</button>
          <button class="icon-btn" data-act="pl" data-id="${track.id}" title="Add to playlist">${ICONS.plus}</button>
          <button class="icon-btn" data-act="queue" data-id="${track.id}" title="Play next">${ICONS.queue}</button>
          <button class="icon-btn" data-act="info" data-id="${track.id}" title="Info / Edit">${ICONS.info}</button>
          ${opts.onRemoveLabel ? `<button class="icon-btn" data-act="remove" data-id="${track.id}" title="${escapeHtml(opts.onRemoveLabel)}">${ICONS.trash}</button>` : ''}
        </div>
      </div>`;
  }

  /* Bind Track Row interactions cleanly */
  function bindTrackRows(container, listIds, opts = {}) {
    container.querySelectorAll('[data-track-row]').forEach((row) => {
      const id = row.dataset.trackRow;
      row.addEventListener('click', (e) => {
        const actBtn = e.target.closest('[data-act]');
        if (actBtn) {
          e.stopPropagation();
          const act = actBtn.dataset.act;
          if (act === 'fav') toggleFavorite(id);
          else if (act === 'pl') openAddToPlaylistModal(id);
          else if (act === 'queue') Z.audio.addToQueue(id, true);
          else if (act === 'info') openTrackInfoModal(id);
          else if (act === 'remove' && opts.onRemove) opts.onRemove(id);
          return;
        }
        Z.audio.setQueue(listIds, id, true);
      });

      if (opts.onReorder) {
        row.addEventListener('dragstart', (e) => {
          row.classList.add('dragging');
          e.dataTransfer.setData('text/plain', row.dataset.idx);
        });
        row.addEventListener('dragend', () => {
          row.classList.remove('dragging');
          container.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over'));
        });
        row.addEventListener('dragover', (e) => {
          e.preventDefault();
          row.classList.add('drag-over');
        });
        row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
        row.addEventListener('drop', (e) => {
          e.preventDefault();
          row.classList.remove('drag-over');
          const fromIdx = Number(e.dataTransfer.getData('text/plain'));
          const toIdx = Number(row.dataset.idx);
          if (Number.isInteger(fromIdx) && Number.isInteger(toIdx) && fromIdx !== toIdx) {
            opts.onReorder(fromIdx, toIdx);
          }
        });
      }
    });
  }

  async function toggleFavorite(trackId) {
    const t = Z.store.getTrack(trackId);
    if (!t) return;
    t.favorite = !t.favorite;
    await Z.store.upsertTrack(t);
    toast({ type: 'success', message: t.favorite ? `Added "${t.title}" to favorites` : `Removed "${t.title}" from favorites` });
    Z.bus.emit('player:state', Z.audio.getSnapshot());
  }

  /* Bind mouse-following 3D tilt hover effect on desktop cards */
  function bindTiltCards(rootEl) {
    if (Z.store.state.settings.perfMode === 'low') return;
    if (window.matchMedia('(hover: none)').matches) return;
    rootEl.querySelectorAll('.tilt-3d').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty('--rx', `${(-py * 10).toFixed(2)}deg`);
        card.style.setProperty('--ry', `${(px * 10).toFixed(2)}deg`);
      });
      card.addEventListener('mouseleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  function bindSongCards(rootEl) {
    rootEl.querySelectorAll('[data-play-track]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.playTrack;
        const ctx = card.dataset.ctx ? card.dataset.ctx.split(',').filter(Boolean) : [id];
        if (Z.store.state.currentTrackId === id && Z.audio.isPlaying()) {
          Z.audio.pause();
        } else {
          Z.audio.setQueue(ctx, id, true);
        }
      });
    });
    bindTiltCards(rootEl);
  }

  /* Render Queue Drawer */
  function renderQueueDrawer() {
    const body = document.getElementById('queue-list');
    if (!body) return;
    const q = Z.store.state.queue;
    const curId = Z.store.state.currentTrackId;
    if (!q.length) {
      body.innerHTML = '<div class="empty-state" style="padding:28px 14px;"><h3>Queue is Empty</h3><p>Pick any song from Home or Library to start.</p></div>';
      return;
    }
    body.innerHTML = q.map((id, idx) => {
      const t = Z.store.getTrack(id);
      if (!t) return '';
      return `
        <div class="track-row ${id === curId ? 'playing' : ''}" draggable="true" data-q-idx="${idx}" data-q-id="${id}" style="grid-template-columns:26px 1fr auto;padding:7px 9px;">
          <div class="tr-idx">${idx + 1}</div>
          <div class="tr-main" style="gap:9px;">
            <img class="tr-thumb" src="${t.artwork}" alt="" style="width:36px;height:36px;">
            <div style="min-width:0;">
              <div class="truncate tr-title" style="font-size:0.84rem;">${escapeHtml(t.title)}</div>
              <div class="truncate tr-artist" style="font-size:0.73rem;">${escapeHtml(t.artist)}</div>
            </div>
          </div>
          <button class="icon-btn" data-q-del="${idx}" style="width:28px;height:28px;" title="Remove">${ICONS.close}</button>
        </div>`;
    }).join('');

    body.querySelectorAll('[data-q-idx]').forEach((row) => {
      const idx = Number(row.dataset.qIdx);
      const id = row.dataset.qId;
      row.onclick = (e) => {
        if (e.target.closest('[data-q-del]')) {
          e.stopPropagation();
          Z.audio.removeFromQueue(idx);
          return;
        }
        Z.audio.loadAndPlay(id, true);
      };
      row.addEventListener('dragstart', (e) => {
        row.classList.add('dragging');
        e.dataTransfer.setData('text/plain', String(idx));
      });
      row.addEventListener('dragend', () => row.classList.remove('dragging'));
      row.addEventListener('dragover', (e) => e.preventDefault());
      row.addEventListener('drop', (e) => {
        e.preventDefault();
        const from = Number(e.dataTransfer.getData('text/plain'));
        Z.audio.reorderQueue(from, idx);
      });
    });
  }

  /* Range gradient helper */
  function syncRangePct(input) {
    if (!input) return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const val = Number(input.value || 0);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--pct', `${pct}%`);
  }

  /* Update Mini Player + Fullscreen Player */
  function syncPlayerUI() {
    const snap = Z.audio.getSnapshot();
    const s = Z.store.state.settings;
    const t = snap.track;

    const setImg = (id, src) => { const el = document.getElementById(id); if (el && src) el.src = src; };
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

    if (t) {
      setImg('mp-art', t.artwork);
      setTxt('mp-title', t.title);
      setTxt('mp-artist', t.artist);
      setImg('fs-art', t.artwork);
      setTxt('fs-title', t.title);
      setTxt('fs-artist', `${t.artist} • ${t.album || t.genre || ''}`);
      setImg('viz-art-img', t.artwork);
      setTxt('viz-track-title', t.title);
      setTxt('viz-track-artist', t.artist);

      ['mp-fav', 'fs-fav'].forEach((id) => {
        const b = document.getElementById(id);
        if (b) {
          b.innerHTML = t.favorite ? ICONS.heartFill : ICONS.heart;
          b.classList.toggle('liked', !!t.favorite);
        }
      });
    }

    ['mp-play', 'fs-play'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.innerHTML = snap.playing ? ICONS.pause : ICONS.play;
    });

    ['mp-shuffle', 'fs-shuffle'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.classList.toggle('active', !!s.shuffle);
    });

    ['mp-repeat', 'fs-repeat'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) {
        b.classList.toggle('active', s.repeat !== 'off');
        b.title = `Repeat: ${s.repeat.toUpperCase()}`;
        b.dataset.mode = s.repeat;
      }
    });

    const volIcon = s.muted || s.volume === 0 ? ICONS.mute : ICONS.vol;
    const mpMute = document.getElementById('mp-mute');
    if (mpMute) mpMute.innerHTML = volIcon;

    const mpVol = document.getElementById('mp-vol');
    if (mpVol) {
      mpVol.value = s.muted ? 0 : Math.round((s.volume ?? 0.85) * 100);
      syncRangePct(mpVol);
    }

    const vinyl = document.getElementById('fs-vinyl');
    if (vinyl) vinyl.classList.toggle('spinning', snap.playing);

    const heroVinyl = document.getElementById('hero-vinyl');
    if (heroVinyl) heroVinyl.classList.toggle('spinning', snap.playing);

    const modeBadge = document.getElementById('audio-mode-badge');
    if (modeBadge) {
      modeBadge.textContent = snap.fftMode === 'live' ? 'LIVE FFT' : 'AMBIENT SYNC';
      modeBadge.className = `badge ${snap.fftMode === 'live' ? 'badge-local' : 'badge-warn'}`;
    }

    const countBadge = document.getElementById('nav-lib-count');
    if (countBadge) countBadge.textContent = String(Z.store.state.tracks.length);

    const cloudBadge = document.getElementById('nav-cloud-count');
    if (cloudBadge) cloudBadge.textContent = String(Z.store.state.tracks.filter((x) => x.source === 'cloud').length);

    const sleepBadge = document.getElementById('sleep-indicator');
    const rem = Z.audio.getSleepRemainingMin();
    if (sleepBadge) {
      sleepBadge.textContent = rem ? `${rem}m` : '';
      sleepBadge.classList.toggle('hidden', !rem);
    }
  }

  function syncTimeUI({ currentTime, duration }) {
    const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('mp-cur', fmtTime(currentTime));
    setT('mp-dur', fmtTime(duration));
    setT('fs-cur', fmtTime(currentTime));
    setT('fs-dur', fmtTime(duration));

    ['mp-seek', 'fs-seek'].forEach((id) => {
      const r = document.getElementById(id);
      if (r && !r.dataset.dragging) {
        r.max = Math.max(1, Math.floor(duration || 100));
        r.value = Math.floor(currentTime || 0);
        syncRangePct(r);
      }
    });

    const mBar = document.getElementById('mp-seek-mobile');
    if (mBar) mBar.style.width = `${pct.toFixed(2)}%`;
  }

  Z.ui = {
    ICONS,
    toast,
    openModal,
    closeModal,
    openEditTrackModal,
    openTrackInfoModal,
    openAddToPlaylistModal,
    openSleepTimerModal,
    renderSongCard,
    renderTrackRow,
    bindTrackRows,
    bindSongCards,
    bindTiltCards,
    toggleFavorite,
    renderQueueDrawer,
    syncRangePct,
    syncPlayerUI,
    syncTimeUI
  };
})(window);
