/* ZENOVA Pre-Loaded Cloud Music Seed
 * All 26 Cloudinary MP3 URLs provided by the user, cleaned of trailing %20 & concatenated delimiters.
 * Tagged transparently as Cloud Import • Cloudinary with editable metadata and bespoke neon covers.
 */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { generateCover, getPalette } = Z.utils;

  const RAW_SEED = [
    { id: 'seed_01', title: 'Veezha Veera', artist: 'Tamil Edition', album: 'Cloud Collection', genre: 'Tamil Anthem', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1798469803/Veezha_Veera_Tamil_KoshalWorld.Com.mp3' },
    { id: 'seed_02', title: 'FA FA FA', artist: 'Cloud Release', album: 'Cloud Collection', genre: 'Energy', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1798469328/FA_FA_FA_KoshalWorld.Com.mp3' },
    { id: 'seed_03', title: 'KANAGA', artist: 'Cloud Release', album: 'Cloud Collection', genre: 'Tamil Beats', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791724182/KANAGA_KoshalWorld.Com.mp3' },
    { id: 'seed_04', title: 'Pattampoochi', artist: 'Tamil Melodies', album: 'Cloud Collection', genre: 'Melody', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791724162/Pattampoochi.mp3' },
    { id: 'seed_05', title: 'Pookal Pookum', artist: 'Tamil Classics', album: 'Cloud Collection', genre: 'Romantic', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723911/Pookal_Pookum.mp3' },
    { id: 'seed_06', title: 'Thangapoovey', artist: 'Tamil Melodies', album: 'Cloud Collection', genre: 'Melody', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723885/Thangapoovey.mp3' },
    { id: 'seed_07', title: 'Salambala', artist: 'Tamil Vibes', album: 'Cloud Collection', genre: 'Folk Fusion', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723885/Salambala.mp3' },
    { id: 'seed_08', title: 'Aura 10-10', artist: 'Cloud Release', album: 'Cloud Collection', genre: 'Electronic', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723479/Aura_10-10.mp3' },
    { id: 'seed_09', title: 'Alaakaa Loova', artist: 'Tamil Vibes', album: 'Cloud Collection', genre: 'Dance', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723516/Alaakaa_Loova.mp3' },
    { id: 'seed_10', title: 'Bum Baa Diga Diga', artist: 'Party Mix', album: 'Cloud Collection', genre: 'Dance', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723533/Bum_Baa_Diga_Diga.mp3' },
    { id: 'seed_11', title: 'Vaathi Coming', artist: 'Tamil Hits', album: 'Cloud Collection', genre: 'Mass Beats', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723540/Vaathi-Coming-MassTamilan.io.mp3' },
    { id: 'seed_12', title: 'Putta Bomma', artist: 'South Hits', album: 'Cloud Collection', genre: 'Pop', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723845/Putta_Bomma.mp3' },
    { id: 'seed_13', title: 'Pavazha Malli', artist: 'Tamil Melodies', album: 'Cloud Collection', genre: 'Melody', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723474/Pavazha_Malli.mp3' },
    { id: 'seed_14', title: 'Kaamaatchi Mama', artist: 'Folk Beats', album: 'Cloud Collection', genre: 'Folk Fusion', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723460/Kaamaatchi_Mama.mp3' },
    { id: 'seed_15', title: 'Safari', artist: 'Serena', album: 'Global Cloud', genre: 'Pop', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723074/Safari_Serena_320_Kbps.mp3' },
    { id: 'seed_16', title: 'Yumabaibesa', artist: 'Cloud Release', album: 'Cloud Collection', genre: 'Energy', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723064/Yumabaibesa.mp3' },
    { id: 'seed_17', title: 'Thalapathy Kacheri', artist: 'Tamil Hits', album: 'Cloud Collection', genre: 'Mass Beats', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723060/Thalapathy_Kacheri.mp3' },
    { id: 'seed_18', title: 'Yendi Unna Na Love Panren', artist: 'Tamil Vibes', album: 'Cloud Collection', genre: 'Romantic', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791723021/Yendi-Unna-Na-Love-Panren.mp3' },
    { id: 'seed_19', title: 'Singari', artist: 'Tamil Beats', album: 'Cloud Collection', genre: 'Dance', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791720015/Singari.mp3' },
    { id: 'seed_20', title: 'Raga of Revenge', artist: 'OST Score', album: 'Cloud Collection', genre: 'Cinematic', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791719956/Raga_of_Revenge.mp3' },
    { id: 'seed_21', title: 'Nallaru Po', artist: 'Tamil Melodies', album: 'Cloud Collection', genre: 'Melody', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791719899/Nallaru_Po.mp3' },
    { id: 'seed_22', title: 'Radhimaa', artist: 'Tamil Vibes', album: 'Cloud Collection', genre: 'Melody', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791719859/Radhimaa.mp3' },
    { id: 'seed_23', title: 'Pasoori', artist: 'Shae Gill', album: 'Global Cloud', genre: 'Fusion', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791719852/Pasoori_Shae_Gill_320_Kbps.mp3' },
    { id: 'seed_24', title: 'Oru Pere Varalaaru', artist: 'Tamil Anthem', album: 'Cloud Collection', genre: 'Cinematic', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791719851/Oru_Pere_Varalaaru.mp3' },
    { id: 'seed_25', title: 'Oorum Blood', artist: 'Tamil Beats', album: 'Cloud Collection', genre: 'Mass Beats', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791719839/Oorum_Blood.mp3' },
    { id: 'seed_26', title: 'Raavana Mavandaa', artist: 'Tamil Anthem', album: 'Cloud Collection', genre: 'Mass Beats', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1791719663/Raavana_Mavandaa.mp3' },
    { id: 'seed_27', title: 'Putaapu Gang', artist: 'Tamil Beats', album: 'Cloud Collection', genre: 'Mass Beats', url: 'https://res.cloudinary.com/dxjkhoseh/video/upload/v1798517300/Putaapu_Gang_KoshalWorld.Com.mp3' }
  ];

  Z.buildSeedTracks = function () {
    const now = Date.now();
    return RAW_SEED.map((item, idx) => {
      const palette = getPalette(item.title + idx);
      return {
        id: item.id,
        title: item.title,
        artist: item.artist,
        album: item.album,
        genre: item.genre,
        format: 'MP3',
        source: 'cloud',
        provider: 'Cloudinary',
        url: item.url,
        duration: 0,
        palette,
        artwork: generateCover(item.title, item.artist, palette, idx),
        status: 'ready',
        error: '',
        addedAt: now - (RAW_SEED.length - idx) * 60000,
        lastPlayedAt: 0,
        playCount: 0,
        favorite: false
      };
    });
  };

  Z.buildSeedPlaylists = function () {
    const now = Date.now();
    return [
      {
        id: 'pl_mass_energy',
        name: 'High Energy & Mass Beats',
        description: 'Bass-heavy anthems from your imported cloud library.',
        artwork: generateCover('MASS', 'ZENOVA MIX', ['#00f5ff', '#7c3aed', '#00ff9d'], 0),
        favorite: true,
        trackIds: ['seed_27', 'seed_11', 'seed_17', 'seed_26', 'seed_25', 'seed_01', 'seed_20', 'seed_02', 'seed_08'],
        createdAt: now - 3600000,
        updatedAt: now - 3600000
      },
      {
        id: 'pl_cloud_melodies',
        name: 'Midnight Melodies & Chill',
        description: 'Smooth Tamil & global fusion tracks for late-night listening.',
        artwork: generateCover('CHILL', 'MELODIES', ['#a855f7', '#3b82f6', '#00f5ff'], 2),
        favorite: false,
        trackIds: ['seed_05', 'seed_04', 'seed_06', 'seed_13', 'seed_21', 'seed_22', 'seed_23', 'seed_15'],
        createdAt: now - 3500000,
        updatedAt: now - 3500000
      }
    ];
  };
})(window);
