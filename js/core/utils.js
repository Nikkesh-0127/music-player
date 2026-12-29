/* ZENOVA Utilities — Security, Formatting, Generative Art & Basic ID3v2 Parser */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});

  const PALETTES = [
    ['#00f5ff', '#7c3aed', '#00ff9d'],
    ['#38bdf8', '#a855f7', '#2dd4bf'],
    ['#f472b6', '#6366f1', '#00f5ff'],
    ['#00ff9d', '#0ea5e9', '#a855f7'],
    ['#22d3ee', '#3b82f6', '#e879f9'],
    ['#a855f7', '#ec4899', '#00f5ff'],
    ['#34d399', '#06b6d4', '#818cf8'],
    ['#60a5fa', '#c084fc', '#4ade80']
  ];

  function hashStr(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function throttle(fn, wait) {
    let last = 0;
    return function (...args) {
      const now = performance.now();
      if (now - last >= wait) {
        last = now;
        fn.apply(this, args);
      }
    };
  }

  function debounce(fn, wait) {
    let t = null;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function cleanUrl(raw) {
    if (!raw) return '';
    let u = String(raw).trim();
    // Strip trailing encoded spaces (%20) pasted from messages/docs
    u = u.replace(/(?:%20|\s)+$/gi, '').replace(/^(?:%20|\s)+/gi, '');
    return u;
  }

  function validateAudioUrl(raw) {
    const cleaned = cleanUrl(raw);
    if (!cleaned) return { ok: false, error: 'URL is empty' };
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, error: 'Only http:// and https:// URLs are allowed' };
      }
      const lower = parsed.pathname.toLowerCase();
      const host = parsed.hostname.toLowerCase();
      const isDirectExt = /\.(mp3|wav|flac|m4a|ogg|aac|opus|webm)$/i.test(lower);
      const isCloudAudioHost =
        host.includes('res.cloudinary.com') ||
        host.includes('archive.org') ||
        host.includes('dropboxusercontent.com') ||
        host.includes('supabase.co') ||
        host.includes('amazonaws.com');
      const isSharePage =
        (host.includes('drive.google.com') && lower.includes('/file/d/')) ||
        host.includes('spotify.com') ||
        host.includes('youtube.com') ||
        host.includes('youtu.be') ||
        host.includes('music.apple.com') ||
        host.includes('soundcloud.com');

      if (isSharePage) {
        return {
          ok: false,
          url: cleaned,
          error: 'Webpage/streaming link is not a direct audio file. Provide a direct .mp3/.wav/.flac/.m4a URL or import the file locally.'
        };
      }

      // Auto-suggest direct Dropbox download if user pasted ?dl=0
      if (host.includes('dropbox.com') && parsed.searchParams.get('dl') === '0') {
        parsed.searchParams.set('dl', '1');
        return { ok: true, url: parsed.toString(), note: 'Converted Dropbox link to direct download (?dl=1)' };
      }

      return {
        ok: true,
        url: parsed.toString(),
        note: isDirectExt || isCloudAudioHost ? '' : 'No audio extension detected — playback depends on server Content-Type & CORS headers.'
      };
    } catch {
      return { ok: false, error: 'Invalid URL format' };
    }
  }

  function extractMultipleUrls(text) {
    if (!text) return [];
    // Handle concatenated URLs like "...mp3https://..." and %20 padding cleanly
    const normalized = String(text).replace(/(https?:\/\/)/gi, '\n$1');
    const lines = normalized.split(/[\r\n,;\s]+/).map(cleanUrl).filter(Boolean);
    const seen = new Set();
    const out = [];
    for (const part of lines) {
      if (!/^https?:\/\//i.test(part)) continue;
      // Trim trailing %20 chunks inside single tokens if any slipped through
      const fixed = part.replace(/(%20)+$/gi, '');
      if (!seen.has(fixed)) {
        seen.add(fixed);
        out.push(fixed);
      }
    }
    return out;
  }

  function parseFilenameMeta(rawName) {
    let name = decodeURIComponent(String(rawName || 'Untitled Track'));
    // Strip path and extension
    name = name.split(/[\\/]/).pop().replace(/\.(mp3|wav|flac|m4a|ogg|aac|opus|webm)$/i, '');
    // Remove common distribution tags cleanly
    name = name
      .replace(/[_-]?(KoshalWorld\.Com|MassTamilan\.io|MassTamilan\.com|MassTamilan|Isaimini|320_?Kbps|128_?Kbps|192_?Kbps|HQ)/gi, '')
      .replace(/_/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    let artist = 'Unknown Artist';
    if (name.includes(' - ')) {
      const parts = name.split(' - ');
      if (parts.length >= 2) {
        artist = parts[0].trim();
        name = parts.slice(1).join(' - ').trim();
      }
    } else if (/-(?!\d)/.test(name) && !/^Yendi/i.test(name)) {
      name = name.replace(/-/g, ' ');
    } else if (/^Yendi/i.test(name)) {
      name = name.replace(/-/g, ' ');
    }

    return {
      title: name.replace(/\s{2,}/g, ' ').trim() || 'Untitled Track',
      artist
    };
  }

  function getPalette(seed) {
    return PALETTES[hashStr(seed) % PALETTES.length];
  }

  function getInitials(title) {
    const words = String(title || 'ZN').replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/);
    if (!words.length || !words[0]) return 'ZN';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  /* Bespoke futuristic neon SVG cover data URI (works 100% offline, tiny footprint) */
  function generateCover(title, artist = '', palette = null, styleIdx = null) {
    const seed = hashStr(`${title}|${artist}`);
    const [c1, c2, c3] = palette || PALETTES[seed % PALETTES.length];
    const mode = styleIdx != null ? styleIdx % 4 : seed % 4;
    const initials = escapeHtml(getInitials(title));
    const safeSub = escapeHtml((artist || 'ZENOVA').toUpperCase().slice(0, 18));
    const cx = 140 + (seed % 80);
    const cy = 120 + ((seed >> 4) % 90);
    const rot = (seed % 360);

    let motif = '';
    if (mode === 0) {
      motif = `
        <circle cx="${cx}" cy="${cy}" r="130" fill="${c2}" opacity="0.28"/>
        <circle cx="200" cy="200" r="118" fill="none" stroke="${c1}" stroke-width="2" opacity="0.65" stroke-dasharray="18 10"/>
        <circle cx="200" cy="200" r="88" fill="none" stroke="${c3}" stroke-width="1.5" opacity="0.5"/>
        <g transform="translate(200 200)">
          <rect x="-42" y="-32" width="16" height="68" rx="8" fill="${c1}" opacity="0.88"/>
          <rect x="-8" y="-58" width="16" height="94" rx="8" fill="${c2}" opacity="0.95"/>
          <rect x="26" y="-42" width="16" height="78" rx="8" fill="${c3}" opacity="0.88"/>
        </g>`;
    } else if (mode === 1) {
      motif = `
        <g transform="rotate(${rot} 200 200)" opacity="0.45">
          <polygon points="200,40 340,280 60,280" fill="none" stroke="${c1}" stroke-width="3"/>
          <polygon points="200,82 310,270 90,270" fill="none" stroke="${c2}" stroke-width="2"/>
          <polygon points="200,124 280,256 120,256" fill="${c3}" opacity="0.22"/>
        </g>`;
    } else if (mode === 2) {
      motif = `
        <path d="M0 240 Q 100 ${150 + (seed % 50)} 200 220 T 400 200 L400 400 L0 400 Z" fill="${c2}" opacity="0.28"/>
        <path d="M0 270 Q 110 190 210 260 T 400 245" fill="none" stroke="${c1}" stroke-width="3" opacity="0.85"/>
        <path d="M0 295 Q 130 225 220 285 T 400 275" fill="none" stroke="${c3}" stroke-width="2" opacity="0.72"/>
        <circle cx="${cx}" cy="128" r="54" fill="${c1}" opacity="0.24"/>`;
    } else {
      motif = `
        <rect x="52" y="52" width="296" height="296" rx="48" fill="none" stroke="${c1}" stroke-width="2" opacity="0.4" transform="rotate(12 200 200)"/>
        <rect x="86" y="86" width="228" height="228" rx="40" fill="none" stroke="${c3}" stroke-width="2" opacity="0.35" transform="rotate(-14 200 200)"/>
        <circle cx="200" cy="200" r="82" fill="${c2}" opacity="0.25"/>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#070a1c"/>
          <stop offset="52%" stop-color="#0f1533"/>
          <stop offset="100%" stop-color="#050712"/>
        </linearGradient>
        <radialGradient id="r1" cx="22%" cy="20%" r="65%">
          <stop offset="0%" stop-color="${c1}" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#050712" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="r2" cx="82%" cy="80%" r="65%">
          <stop offset="0%" stop-color="${c2}" stop-opacity="0.48"/>
          <stop offset="100%" stop-color="#050712" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="400" fill="url(#g)"/>
      <rect width="400" height="400" fill="url(#r1)"/>
      <rect width="400" height="400" fill="url(#r2)"/>
      ${motif}
      <text x="200" y="328" text-anchor="middle" fill="#f1f5ff" font-family="Segoe UI,system-ui,sans-serif" font-weight="800" font-size="38" letter-spacing="6" opacity="0.92">${initials}</text>
      <text x="200" y="358" text-anchor="middle" fill="${c1}" font-family="Segoe UI,system-ui,sans-serif" font-weight="600" font-size="13" letter-spacing="4" opacity="0.8">${safeSub}</text>
    </svg>`;

    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /* Lightweight ID3v2 header parser for imported local MP3 files (zero dependencies) */
  async function parseID3v2(file) {
    try {
      const slice = file.slice(0, Math.min(file.size, 256 * 1024));
      const buf = await slice.arrayBuffer();
      const view = new DataView(buf);
      if (view.byteLength < 10) return null;
      if (view.getUint8(0) !== 0x49 || view.getUint8(1) !== 0x44 || view.getUint8(2) !== 0x33) return null;

      const version = view.getUint8(3);
      const tagSize =
        ((view.getUint8(6) & 0x7f) << 21) |
        ((view.getUint8(7) & 0x7f) << 14) |
        ((view.getUint8(8) & 0x7f) << 7) |
        (view.getUint8(9) & 0x7f);

      const limit = Math.min(buf.byteLength, 10 + tagSize);
      const meta = {};
      let pos = 10;

      const readText = (start, len) => {
        if (len <= 1) return '';
        const enc = view.getUint8(start);
        const bytes = new Uint8Array(buf, start + 1, len - 1);
        let txt = '';
        if (enc === 1 || enc === 2) {
          txt = new TextDecoder('utf-16').decode(bytes);
        } else if (enc === 3) {
          txt = new TextDecoder('utf-8').decode(bytes);
        } else {
          txt = new TextDecoder('iso-8859-1').decode(bytes);
        }
        return txt.replace(/\0/g, '').trim();
      };

      while (pos + 10 <= limit) {
        const frameId = String.fromCharCode(
          view.getUint8(pos),
          view.getUint8(pos + 1),
          view.getUint8(pos + 2),
          view.getUint8(pos + 3)
        );
        if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

        let frameSize;
        if (version === 4) {
          frameSize =
            ((view.getUint8(pos + 4) & 0x7f) << 21) |
            ((view.getUint8(pos + 5) & 0x7f) << 14) |
            ((view.getUint8(pos + 6) & 0x7f) << 7) |
            (view.getUint8(pos + 7) & 0x7f);
        } else {
          frameSize = view.getUint32(pos + 4);
        }
        if (frameSize <= 0 || pos + 10 + frameSize > limit) break;

        const dataStart = pos + 10;
        if (frameId === 'TIT2') meta.title = readText(dataStart, frameSize);
        else if (frameId === 'TPE1') meta.artist = readText(dataStart, frameSize);
        else if (frameId === 'TALB') meta.album = readText(dataStart, frameSize);
        else if (frameId === 'TCON') meta.genre = readText(dataStart, frameSize).replace(/^\(\d+\)/, '').trim();
        else if (frameId === 'TYER' || frameId === 'TDRC') meta.year = readText(dataStart, frameSize).slice(0, 4);
        else if (frameId === 'APIC' && !meta.artwork) {
          const enc = view.getUint8(dataStart);
          let i = dataStart + 1;
          while (i < dataStart + frameSize && view.getUint8(i) !== 0) i++;
          const mime = new TextDecoder('iso-8859-1').decode(new Uint8Array(buf, dataStart + 1, i - (dataStart + 1))) || 'image/jpeg';
          i += 2; // skip null + picture type
          if (enc === 1 || enc === 2) {
            while (i + 1 < dataStart + frameSize && !(view.getUint8(i) === 0 && view.getUint8(i + 1) === 0)) i += 2;
            i += 2;
          } else {
            while (i < dataStart + frameSize && view.getUint8(i) !== 0) i++;
            i += 1;
          }
          if (i < dataStart + frameSize && mime.startsWith('image/')) {
            const imgBytes = new Uint8Array(buf, i, dataStart + frameSize - i);
            const blob = new Blob([imgBytes], { type: mime });
            if (blob.size < 180 * 1024) {
              meta.artwork = await new Promise((resolve) => {
                const fr = new FileReader();
                fr.onload = () => resolve(fr.result);
                fr.onerror = () => resolve(null);
                fr.readAsDataURL(blob);
              });
            }
          }
        }
        pos += 10 + frameSize;
      }
      return Object.keys(meta).length ? meta : null;
    } catch {
      return null;
    }
  }

  Z.utils = {
    hashStr,
    escapeHtml,
    uid,
    fmtTime,
    clamp,
    throttle,
    debounce,
    cleanUrl,
    validateAudioUrl,
    extractMultipleUrls,
    parseFilenameMeta,
    getPalette,
    generateCover,
    parseID3v2
  };
})(window);
