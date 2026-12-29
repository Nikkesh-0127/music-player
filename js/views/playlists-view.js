/* ZENOVA Playlists Manager View (with Drag-and-Drop Reorder & Trash Recovery) */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { escapeHtml } = Z.utils;

  let selectedPlId = null;

  Z.views = Z.views || {};
  Z.views.playlists = function (container) {
    const pls = Z.store.state.playlists;
    const trash = Z.store.state.trash;
    const activePl = selectedPlId ? pls.find((p) => p.id === selectedPlId) : null;
    if (selectedPlId && !activePl) selectedPlId = null;

    if (activePl) {
      const tracks = activePl.trackIds.map((id) => Z.store.getTrack(id)).filter(Boolean);
      const ids = tracks.map((t) => t.id);
      container.innerHTML = `
        <div class="view-panel">
          <div style="margin-bottom:14px;">
            <button class="btn btn-glass btn-sm" id="pl-back">← All Playlists</button>
          </div>
          <div class="pl-header glass">
            <img class="pl-cover-lg" src="${activePl.artwork}" alt="">
            <div>
              <span class="badge badge-violet" style="margin-bottom:8px;">Playlist</span>
              <h1 style="font-size:clamp(1.6rem,3vw,2.3rem);font-weight:800;margin-bottom:6px;">${escapeHtml(activePl.name)}</h1>
              <p class="section-sub" style="margin-bottom:16px;">${escapeHtml(activePl.description || 'Personal ZENOVA collection')} • ${tracks.length} song(s)</p>
              <div class="toolbar-group">
                <button class="btn btn-primary" id="pl-play-all">${Z.ui.ICONS.play} Play All</button>
                <button class="btn btn-glass ${activePl.favorite ? 'liked' : ''}" id="pl-fav">${activePl.favorite ? Z.ui.ICONS.heartFill : Z.ui.ICONS.heart} Favorite</button>
                <button class="btn btn-glass" id="pl-edit">${Z.ui.ICONS.edit} Edit Details</button>
                <button class="btn btn-glass" id="pl-cover">Custom Artwork</button>
                <button class="btn btn-danger" id="pl-del">${Z.ui.ICONS.trash} Delete</button>
              </div>
            </div>
          </div>

          <div class="section-head">
            <h2 class="section-title">Tracks</h2>
            <span class="section-sub">Drag and drop rows to reorder</span>
          </div>
          <div class="track-list" id="pl-track-list">
            ${tracks.length ? tracks.map((t, i) => Z.ui.renderTrackRow(t, i, { draggable: true, onRemoveLabel: 'Remove from playlist' })).join('') : '<div class="empty-state"><h3>Playlist is empty</h3><p>Click the + icon on any track in Library or Home to add it here.</p></div>'}
          </div>
        </div>`;

      container.querySelector('#pl-back').onclick = () => { selectedPlId = null; Z.views.playlists(container); };
      container.querySelector('#pl-play-all').onclick = () => { if (ids.length) Z.audio.setQueue(ids, ids[0], true); };
      container.querySelector('#pl-fav').onclick = () => Z.playlists.toggleFavorite(activePl.id);
      container.querySelector('#pl-del').onclick = async () => {
        await Z.playlists.remove(activePl.id);
        selectedPlId = null;
        Z.ui.toast({ type: 'info', message: `Moved "${activePl.name}" to Recently Deleted` });
      };
      container.querySelector('#pl-edit').onclick = () => {
        Z.ui.openModal({
          title: 'Edit Playlist',
          bodyHtml: `
            <div class="field"><label>Name</label><input class="input" id="ple-name" value="${escapeHtml(activePl.name)}"></div>
            <div class="field"><label>Description</label><textarea class="textarea" id="ple-desc" style="font-family:inherit;">${escapeHtml(activePl.description || '')}</textarea></div>
          `,
          footHtml: `<button class="btn btn-glass" data-modal-close>Cancel</button><button class="btn btn-primary" id="ple-save">Save</button>`,
          onMount: (el) => {
            el.querySelector('#ple-save').onclick = async () => {
              await Z.playlists.update(activePl.id, {
                name: el.querySelector('#ple-name').value.trim() || activePl.name,
                description: el.querySelector('#ple-desc').value.trim()
              });
              Z.ui.closeModal();
            };
          }
        });
      };
      container.querySelector('#pl-cover').onclick = () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = () => {
          const f = input.files && input.files[0];
          if (!f) return;
          const fr = new FileReader();
          fr.onload = () => Z.playlists.update(activePl.id, { artwork: fr.result });
          fr.readAsDataURL(f);
        };
        input.click();
      };

      Z.ui.bindTrackRows(container, ids, {
        onRemove: (tid) => Z.playlists.removeTrack(activePl.id, tid),
        onReorder: (from, to) => Z.playlists.reorderTracks(activePl.id, from, to)
      });
      return;
    }

    // Playlists Grid Overview + Trash Recovery
    container.innerHTML = `
      <div class="view-panel">
        <div class="section-head">
          <div>
            <h1 class="section-title" style="font-size:1.5rem;">Playlists</h1>
            <div class="section-sub">${pls.length} active playlist(s) • Persistent IndexedDB storage</div>
          </div>
          <button class="btn btn-primary" id="pl-create-btn">${Z.ui.ICONS.plus} Create Playlist</button>
        </div>

        <div class="card-grid">
          ${pls.map((p) => `
            <div class="song-card tilt-3d" data-open-pl="${p.id}">
              <div class="sc-art">
                <img src="${p.artwork}" alt="${escapeHtml(p.name)}">
                <button class="sc-play-fab" data-play-pl="${p.id}">${Z.ui.ICONS.play}</button>
              </div>
              <div class="truncate sc-title">${p.favorite ? '★ ' : ''}${escapeHtml(p.name)}</div>
              <div class="truncate sc-sub">${p.trackIds.length} songs</div>
            </div>`).join('')}
        </div>

        ${trash.length ? `
          <section style="margin-top:28px;">
            <div class="section-head">
              <div><h2 class="section-title">Recently Deleted (${trash.length})</h2><div class="section-sub">Recover deleted playlists or purge permanently</div></div>
              <button class="btn btn-danger btn-sm" id="trash-clear-all">Empty Trash</button>
            </div>
            <div class="track-list">
              ${trash.map((p) => `
                <div class="track-row" style="grid-template-columns:1fr auto;">
                  <div class="tr-main">
                    <img class="tr-thumb" src="${p.artwork}" alt="">
                    <div>
                      <div class="tr-title">${escapeHtml(p.name)}</div>
                      <div class="tr-artist">${p.trackIds.length} songs • Deleted ${new Date(p.deletedAt).toLocaleDateString()}</div>
                    </div>
                  </div>
                  <div class="tr-actions" style="gap:6px;">
                    <button class="btn btn-glass btn-sm" data-restore-pl="${p.id}">${Z.ui.ICONS.restore} Restore</button>
                    <button class="btn btn-danger btn-sm" data-purge-pl="${p.id}">Delete</button>
                  </div>
                </div>`).join('')}
            </div>
          </section>` : ''}
      </div>`;

    container.querySelector('#pl-create-btn').onclick = () => {
      Z.ui.openModal({
        title: 'Create New Playlist',
        bodyHtml: `
          <div class="field"><label>Playlist Name</label><input class="input" id="new-pl-name" placeholder="e.g. Late Night Neon Drive"></div>
          <div class="field"><label>Description</label><textarea class="textarea" id="new-pl-desc" style="font-family:inherit;" placeholder="Optional vibe description…"></textarea></div>
        `,
        footHtml: `<button class="btn btn-glass" data-modal-close>Cancel</button><button class="btn btn-primary" id="new-pl-go">Create</button>`,
        onMount: (el) => {
          el.querySelector('#new-pl-go').onclick = async () => {
            const name = el.querySelector('#new-pl-name').value.trim();
            if (!name) return;
            const created = await Z.playlists.create(name, el.querySelector('#new-pl-desc').value.trim());
            selectedPlId = created.id;
            Z.ui.closeModal();
          };
        }
      });
    };

    container.querySelectorAll('[data-open-pl]').forEach((card) => {
      card.onclick = (e) => {
        if (e.target.closest('[data-play-pl]')) {
          e.stopPropagation();
          const pl = Z.playlists.getById(card.dataset.openPl);
          if (pl && pl.trackIds.length) Z.audio.setQueue(pl.trackIds, pl.trackIds[0], true);
          return;
        }
        selectedPlId = card.dataset.openPl;
        Z.views.playlists(container);
      };
    });

    container.querySelectorAll('[data-restore-pl]').forEach((b) => {
      b.onclick = () => Z.playlists.restore(b.dataset.restorePl);
    });
    container.querySelectorAll('[data-purge-pl]').forEach((b) => {
      b.onclick = () => Z.playlists.purge(b.dataset.purgePl);
    });
    const clearBtn = container.querySelector('#trash-clear-all');
    if (clearBtn) clearBtn.onclick = () => Z.playlists.purge();

    Z.ui.bindTiltCards(container);
  };
})(window);
