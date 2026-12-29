/* ZENOVA Playlist Manager
 * Create, Rename, Delete (with Trash Recovery), Descriptions, Custom Art, DnD Reorder, Favorites
 */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { uid, generateCover, getPalette } = Z.utils;

  async function create(name, description = '', trackIds = [], customArt = null) {
    const cleanName = String(name || '').trim() || 'New Playlist';
    const palette = getPalette(cleanName + Date.now());
    const pl = {
      id: uid('pl'),
      name: cleanName,
      description: String(description || '').trim(),
      artwork: customArt || generateCover(cleanName.slice(0, 12), 'PLAYLIST', palette),
      favorite: false,
      trackIds: Array.isArray(trackIds) ? [...trackIds] : [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    await Z.store.savePlaylist(pl);
    Z.bus.emit('toast', { type: 'success', message: `Playlist "${cleanName}" created` });
    return pl;
  }

  async function update(plId, patch) {
    const pl = Z.store.state.playlists.find((p) => p.id === plId);
    if (!pl) return null;
    Object.assign(pl, patch, { updatedAt: Date.now() });
    await Z.store.savePlaylist(pl);
    return pl;
  }

  async function addTrack(plId, trackId) {
    const pl = Z.store.state.playlists.find((p) => p.id === plId);
    if (!pl) return;
    if (pl.trackIds.includes(trackId)) {
      Z.bus.emit('toast', { type: 'info', message: `Already in "${pl.name}"` });
      return;
    }
    pl.trackIds.push(trackId);
    pl.updatedAt = Date.now();
    await Z.store.savePlaylist(pl);
    Z.bus.emit('toast', { type: 'success', message: `Added to "${pl.name}"` });
  }

  async function removeTrack(plId, trackId) {
    const pl = Z.store.state.playlists.find((p) => p.id === plId);
    if (!pl) return;
    pl.trackIds = pl.trackIds.filter((id) => id !== trackId);
    pl.updatedAt = Date.now();
    await Z.store.savePlaylist(pl);
  }

  async function reorderTracks(plId, fromIdx, toIdx) {
    const pl = Z.store.state.playlists.find((p) => p.id === plId);
    if (!pl || fromIdx === toIdx) return;
    const [moved] = pl.trackIds.splice(fromIdx, 1);
    pl.trackIds.splice(toIdx, 0, moved);
    pl.updatedAt = Date.now();
    await Z.store.savePlaylist(pl);
  }

  async function toggleFavorite(plId) {
    const pl = Z.store.state.playlists.find((p) => p.id === plId);
    if (!pl) return;
    pl.favorite = !pl.favorite;
    pl.updatedAt = Date.now();
    await Z.store.savePlaylist(pl);
  }

  function getById(plId) {
    return Z.store.state.playlists.find((p) => p.id === plId) || null;
  }

  Z.playlists = {
    create,
    update,
    addTrack,
    removeTrack,
    reorderTracks,
    toggleFavorite,
    remove: (id) => Z.store.deletePlaylistToTrash(id),
    restore: (id) => Z.store.restorePlaylistFromTrash(id),
    purge: (id) => Z.store.purgeTrash(id),
    getById
  };
})(window);
