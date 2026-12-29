/* ZENOVA Advanced Audio Visualizer & Ambient Background Engine
 * Zero heavy 3D libraries — crisp, GPU-friendly Canvas2D 3D projection tuned for 4GB RAM Windows 10
 * Modes: 3D Circular Ring, Dynamic Waves, Frequency Spectrum, Particle Nebula, Pulsing Energy Orb
 */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});

  let ambCanvas = null, ambCtx = null;
  let vizCanvas = null, vizCtx = null;
  let particles = [];
  let nebParticles = [];
  let rafId = null;
  let lastAmb = 0;
  let lastViz = 0;
  let angle = 0;

  function initParticles(count) {
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random(),
        y: Math.random(),
        r: 1 + Math.random() * 2.4,
        vx: (Math.random() - 0.5) * 0.00045,
        vy: -0.00018 - Math.random() * 0.0005,
        cIdx: i % 3,
        alpha: 0.25 + Math.random() * 0.55
      });
    }
  }

  function initNebula(count) {
    nebParticles = [];
    for (let i = 0; i < count; i++) {
      nebParticles.push({
        theta: Math.random() * Math.PI * 2,
        phi: Math.acos(2 * Math.random() - 1),
        dist: 0.25 + Math.random() * 0.72,
        size: 1.5 + Math.random() * 3.2,
        cIdx: i % 3
      });
    }
  }

  function getTrackColors() {
    const t = Z.audio.getCurrentTrack();
    return (t && t.palette) || ['#00f5ff', '#a855f7', '#00ff9d'];
  }

  function resizeCanvas(canvas, ctx) {
    if (!canvas) return { w: 0, h: 0 };
    const dpr = Z.store.state.settings.perfMode === 'ultra' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
  }

  function applyBackgroundDOM() {
    const s = Z.store.state.settings;
    const artEl = document.getElementById('ambient-art');
    const customEl = document.getElementById('ambient-custom');
    const intensity = (s.bgIntensity ?? 70) / 100;

    if (artEl) {
      artEl.style.opacity = s.bgMode === 'artwork' ? String(0.32 * intensity) : '0';
    }
    if (customEl) {
      if (s.bgMode === 'custom' && s.customBg) {
        customEl.style.backgroundImage = `url("${s.customBg}")`;
        customEl.style.opacity = String(0.45 * intensity);
      } else {
        customEl.style.opacity = '0';
      }
    }
  }

  function drawAmbient(now) {
    if (!ambCanvas || !ambCtx) return;
    const s = Z.store.state.settings;
    const perf = s.perfMode || 'balanced';
    const interval = perf === 'low' ? 120 : (perf === 'balanced' ? 40 : 20);
    if (now - lastAmb < interval) return;
    lastAmb = now;

    const { w, h } = resizeCanvas(ambCanvas, ambCtx);
    ambCtx.clearRect(0, 0, w, h);

    if (s.bgMode === 'void' || s.bgIntensity <= 0) return;

    const colors = getTrackColors();
    const intensity = (s.bgIntensity ?? 70) / 100;
    const energy = Z.audio.getAudioEnergy();
    const boost = 1 + energy.bass * 0.45;

    // Glowing Aurora Orbs
    if (s.bgMode === 'orbs' || s.bgMode === 'gradient') {
      const orbCount = perf === 'low' ? 2 : 3;
      const t = now * 0.00028;
      for (let i = 0; i < orbCount; i++) {
        const cx = w * (0.2 + i * 0.3 + Math.sin(t + i * 2.1) * 0.14);
        const cy = h * (0.32 + Math.cos(t * 0.8 + i * 1.9) * 0.22);
        const rad = Math.min(w, h) * (0.34 + i * 0.06) * boost;
        const grad = ambCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        grad.addColorStop(0, colors[i % 3] + (perf === 'low' ? '20' : '2c'));
        grad.addColorStop(1, 'transparent');
        ambCtx.globalAlpha = intensity * (s.bgMode === 'gradient' ? 0.5 : 0.85);
        ambCtx.fillStyle = grad;
        ambCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      ambCtx.globalAlpha = 1;
    }

    // Floating Particles (skip heavy count on LOW mode)
    const maxP = perf === 'low' ? 6 : (perf === 'balanced' ? 22 : 52);
    if (particles.length < maxP) initParticles(maxP);
    if (s.bgMode !== 'void') {
      const speedMult = (0.7 + energy.overall * 2.4) * intensity;
      for (let i = 0; i < Math.min(maxP, particles.length); i++) {
        const p = particles[i];
        p.x += p.vx * speedMult * 2.2;
        p.y += p.vy * speedMult * 2.2;
        if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
        if (p.x < -0.02) p.x = 1.02;
        if (p.x > 1.02) p.x = -0.02;
        ambCtx.beginPath();
        ambCtx.arc(p.x * w, p.y * h, p.r * (0.85 + energy.treble * 0.7), 0, Math.PI * 2);
        ambCtx.fillStyle = colors[p.cIdx];
        ambCtx.globalAlpha = p.alpha * intensity * (0.45 + energy.overall * 0.55);
        ambCtx.fill();
      }
      ambCtx.globalAlpha = 1;
    }
  }

  function getBandValue(energy, idx, total) {
    if (energy.mode === 'live' && energy.spectrum && energy.spectrum.length && energy.playing) {
      const sIdx = Math.floor((idx / total) * (energy.spectrum.length * 0.72));
      const v = energy.spectrum[sIdx] / 255;
      if (v > 0.01) return v;
    }
    const wave = Math.sin(angle * 3.2 + idx * 0.34) * 0.5 + 0.5;
    const harmonic = Math.cos(angle * 5.4 - idx * 0.52) * 0.5 + 0.5;
    return Math.min(1, (energy.bass * 0.45 + energy.mid * 0.35 + energy.treble * 0.2) * (0.45 + wave * 0.4 + harmonic * 0.3));
  }

  function drawVizStudio(now) {
    if (!vizCanvas || !vizCtx || !vizCanvas.isConnected) return;
    const s = Z.store.state.settings;
    const perf = s.perfMode || 'balanced';
    const interval = perf === 'low' ? 60 : (perf === 'balanced' ? 24 : 16);
    if (now - lastViz < interval) return;
    lastViz = now;

    const { w, h } = resizeCanvas(vizCanvas, vizCtx);
    vizCtx.clearRect(0, 0, w, h);

    if (!s.vizEnabled) {
      vizCtx.fillStyle = 'rgba(165, 180, 212, 0.55)';
      vizCtx.font = '600 14px "Space Grotesk", "Segoe UI", sans-serif';
      vizCtx.textAlign = 'center';
      vizCtx.fillText('Visualizer Paused — Enable in Controls Below', w / 2, h / 2);
      return;
    }

    const energy = Z.audio.getAudioEnergy();
    const intensity = Math.max(0.2, (s.vizIntensity ?? 85) / 100);
    const colors = getTrackColors();
    const cx = w / 2, cy = h / 2;
    const minDim = Math.min(w, h);
    angle += (energy.playing ? 0.018 : 0.005) * (0.7 + energy.overall * 0.9);

    // Subtle reactive center glow
    const bgGlow = vizCtx.createRadialGradient(cx, cy, 8, cx, cy, minDim * 0.56);
    bgGlow.addColorStop(0, colors[1] + '38');
    bgGlow.addColorStop(0.5, colors[0] + '14');
    bgGlow.addColorStop(1, 'transparent');
    vizCtx.fillStyle = bgGlow;
    vizCtx.fillRect(0, 0, w, h);

    const style = s.vizStyle || 'circular';

    if (style === 'circular') {
      const bars = perf === 'low' ? 40 : (perf === 'balanced' ? 64 : 84);
      const baseR = minDim * 0.22 * (1 + energy.bass * 0.14 * intensity);

      // Outer perspective rings
      vizCtx.save();
      vizCtx.translate(cx, cy);
      vizCtx.rotate(angle * 0.35);
      vizCtx.strokeStyle = colors[0] + '40';
      vizCtx.lineWidth = 1.4;
      vizCtx.beginPath();
      vizCtx.ellipse(0, 0, baseR * 1.48, baseR * 0.58, angle * 0.5, 0, Math.PI * 2);
      vizCtx.stroke();
      vizCtx.strokeStyle = colors[2] + '35';
      vizCtx.beginPath();
      vizCtx.ellipse(0, 0, baseR * 1.56, baseR * 0.62, -angle * 0.4, 0, Math.PI * 2);
      vizCtx.stroke();
      vizCtx.restore();

      for (let i = 0; i < bars; i++) {
        const theta = (i / bars) * Math.PI * 2 + angle * 0.25;
        const val = getBandValue(energy, i, bars) * intensity;
        const len = 10 + val * minDim * 0.22;
        const x1 = cx + Math.cos(theta) * baseR;
        const y1 = cy + Math.sin(theta) * baseR;
        const x2 = cx + Math.cos(theta) * (baseR + len);
        const y2 = cy + Math.sin(theta) * (baseR + len);
        const grad = vizCtx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, colors[i % 3]);
        grad.addColorStop(1, colors[(i + 1) % 3]);
        vizCtx.strokeStyle = grad;
        vizCtx.lineWidth = perf === 'low' ? 2.5 : 3.4;
        vizCtx.lineCap = 'round';
        vizCtx.beginPath();
        vizCtx.moveTo(x1, y1);
        vizCtx.lineTo(x2, y2);
        vizCtx.stroke();
      }

      // Signature inner 3-bar hologram emblem
      const coreR = baseR * 0.78;
      vizCtx.beginPath();
      vizCtx.arc(cx, cy, coreR, 0, Math.PI * 2);
      vizCtx.fillStyle = 'rgba(7, 10, 24, 0.72)';
      vizCtx.fill();
      vizCtx.strokeStyle = colors[0] + '88';
      vizCtx.lineWidth = 2;
      vizCtx.stroke();
      const bh = [energy.bass, energy.mid, energy.treble];
      const bw = Math.max(8, coreR * 0.24);
      const bgap = bw * 0.55;
      for (let b = 0; b < 3; b++) {
        const hBar = Math.max(12, bh[b] * coreR * 1.15 * intensity);
        const bx = cx + (b - 1) * (bw + bgap) - bw / 2;
        const by = cy + coreR * 0.42 - hBar;
        vizCtx.fillStyle = colors[b];
        vizCtx.beginPath();
        vizCtx.roundRect(bx, by, bw, hBar, bw / 2);
        vizCtx.fill();
      }
    } else if (style === 'waves') {
      const layers = perf === 'low' ? 2 : 4;
      for (let l = 0; l < layers; l++) {
        vizCtx.beginPath();
        const segs = 72;
        for (let i = 0; i <= segs; i++) {
          const px = (i / segs) * w;
          const v = getBandValue(energy, i, segs) * intensity;
          const py = cy + Math.sin(i * 0.14 + angle * (1.8 + l * 0.45) + l * 1.3) * (24 + v * h * 0.26) * (1 - l * 0.12);
          if (i === 0) vizCtx.moveTo(px, py);
          else vizCtx.lineTo(px, py);
        }
        vizCtx.strokeStyle = colors[l % 3];
        vizCtx.lineWidth = 3 - l * 0.4;
        vizCtx.globalAlpha = 0.85 - l * 0.16;
        vizCtx.stroke();
      }
      vizCtx.globalAlpha = 1;
    } else if (style === 'spectrum') {
      const count = perf === 'low' ? 28 : 52;
      const gap = 5;
      const bw = (w * 0.84 - gap * (count - 1)) / count;
      const startX = w * 0.08;
      const baseY = h * 0.78;
      for (let i = 0; i < count; i++) {
        const val = getBandValue(energy, i, count) * intensity;
        const bh = Math.max(6, val * h * 0.56);
        const x = startX + i * (bw + gap);
        const grad = vizCtx.createLinearGradient(x, baseY, x, baseY - bh);
        grad.addColorStop(0, colors[0]);
        grad.addColorStop(0.55, colors[1]);
        grad.addColorStop(1, colors[2]);
        vizCtx.fillStyle = grad;
        vizCtx.beginPath();
        vizCtx.roundRect(x, baseY - bh, bw, bh, 5);
        vizCtx.fill();

        // Mirror reflection
        vizCtx.globalAlpha = 0.22;
        vizCtx.beginPath();
        vizCtx.roundRect(x, baseY + 6, bw, bh * 0.28, 4);
        vizCtx.fill();
        vizCtx.globalAlpha = 1;
      }
    } else if (style === 'nebula') {
      const maxN = perf === 'low' ? 40 : 120;
      if (nebParticles.length < maxN) initNebula(maxN);
      const radius = minDim * 0.36;
      for (let i = 0; i < Math.min(maxN, nebParticles.length); i++) {
        const p = nebParticles[i];
        const th = p.theta + angle * (0.4 + p.dist * 0.4);
        const ph = p.phi;
        const r = radius * p.dist * (0.85 + energy.bass * 0.42 * intensity);
        const x3 = r * Math.sin(ph) * Math.cos(th);
        const y3 = r * Math.cos(ph);
        const z3 = r * Math.sin(ph) * Math.sin(th);
        const scale = 280 / (280 + z3 + radius);
        const sx = cx + x3 * scale;
        const sy = cy + y3 * scale;
        vizCtx.beginPath();
        vizCtx.arc(sx, sy, Math.max(1.2, p.size * scale * (1 + energy.mid * 0.9)), 0, Math.PI * 2);
        vizCtx.fillStyle = colors[p.cIdx];
        vizCtx.globalAlpha = Math.max(0.18, Math.min(0.95, scale * 0.9));
        vizCtx.fill();
      }
      vizCtx.globalAlpha = 1;
    } else if (style === 'orb') {
      const pts = 72;
      const baseR = minDim * 0.2 * (1 + energy.bass * 0.2 * intensity);
      vizCtx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const th = (i / pts) * Math.PI * 2;
        const v = getBandValue(energy, i % pts, pts) * intensity;
        const r = baseR + Math.sin(th * 6 + angle * 4) * 14 * intensity + v * minDim * 0.14;
        const x = cx + Math.cos(th) * r;
        const y = cy + Math.sin(th) * r;
        if (i === 0) vizCtx.moveTo(x, y);
        else vizCtx.lineTo(x, y);
      }
      vizCtx.closePath();
      const grad = vizCtx.createRadialGradient(cx, cy, baseR * 0.2, cx, cy, baseR * 1.8);
      grad.addColorStop(0, colors[0] + 'aa');
      grad.addColorStop(0.5, colors[1] + '88');
      grad.addColorStop(1, colors[2] + '22');
      vizCtx.fillStyle = grad;
      vizCtx.fill();
      vizCtx.strokeStyle = '#ffffff88';
      vizCtx.lineWidth = 2;
      vizCtx.stroke();
    } else if (style === 'tunnel') {
      // 3D Warp Tunnel — receding neon hexagonal rings rushing forward with bass kicks
      const rings = perf === 'low' ? 9 : 16;
      const sides = 6;
      const speed = angle * (1.8 + energy.bass * 1.4);
      for (let i = 0; i < rings; i++) {
        const depth = ((i / rings) + (speed * 0.18)) % 1;
        const scale = Math.pow(depth, 2.2);
        const r = scale * minDim * 0.72 * (1 + energy.bass * 0.16 * intensity);
        const rot = depth * 1.4 + angle * 0.45;
        vizCtx.beginPath();
        for (let sIdx = 0; sIdx <= sides; sIdx++) {
          const a = (sIdx / sides) * Math.PI * 2 + rot;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (sIdx === 0) vizCtx.moveTo(x, y);
          else vizCtx.lineTo(x, y);
        }
        vizCtx.strokeStyle = colors[i % 3];
        vizCtx.globalAlpha = Math.min(1, depth * 1.15);
        vizCtx.lineWidth = 1.2 + scale * 3.8;
        vizCtx.stroke();
      }
      vizCtx.globalAlpha = 1;
    } else if (style === 'dna') {
      // 3D Rotating DNA Double Helix synced to live frequency bands
      const nodes = perf === 'low' ? 22 : 38;
      const spanW = w * 0.78;
      const startX = (w - spanW) / 2;
      for (let i = 0; i < nodes; i++) {
        const t = i / (nodes - 1);
        const x = startX + t * spanW;
        const val = getBandValue(energy, i, nodes) * intensity;
        const amp = minDim * (0.14 + val * 0.16);
        const phase = t * Math.PI * 4.2 + angle * 2.4;
        const y1 = cy + Math.sin(phase) * amp;
        const y2 = cy + Math.sin(phase + Math.PI) * amp;
        const z1 = Math.cos(phase);

        // Glowing cross-bridge
        vizCtx.strokeStyle = colors[1];
        vizCtx.globalAlpha = 0.25 + val * 0.45;
        vizCtx.lineWidth = 1.5;
        vizCtx.beginPath();
        vizCtx.moveTo(x, y1);
        vizCtx.lineTo(x, y2);
        vizCtx.stroke();

        // Strand A node
        vizCtx.globalAlpha = 0.55 + z1 * 0.4;
        vizCtx.fillStyle = colors[0];
        vizCtx.beginPath();
        vizCtx.arc(x, y1, 3.2 + val * 4.5 + z1 * 1.6, 0, Math.PI * 2);
        vizCtx.fill();

        // Strand B node
        vizCtx.globalAlpha = 0.55 - z1 * 0.4;
        vizCtx.fillStyle = colors[2];
        vizCtx.beginPath();
        vizCtx.arc(x, y2, 3.2 + val * 4.5 - z1 * 1.6, 0, Math.PI * 2);
        vizCtx.fill();
      }
      vizCtx.globalAlpha = 1;
    } else if (style === 'galaxy') {
      // Multi-Arm Cosmic Spiral Galaxy Vortex
      const arms = 3;
      const perArm = perf === 'low' ? 24 : 52;
      for (let a = 0; a < arms; a++) {
        const armOffset = (a / arms) * Math.PI * 2;
        for (let i = 1; i <= perArm; i++) {
          const frac = i / perArm;
          const val = getBandValue(energy, i, perArm) * intensity;
          const rad = frac * minDim * 0.44 * (0.88 + energy.bass * 0.24 * intensity);
          const theta = armOffset + frac * 4.4 - angle * (0.85 - frac * 0.25);
          const x = cx + Math.cos(theta) * rad;
          const y = cy + Math.sin(theta) * rad * 0.72;
          vizCtx.beginPath();
          vizCtx.arc(x, y, Math.max(1.2, (1 - frac * 0.55) * 3.8 + val * 2.8), 0, Math.PI * 2);
          vizCtx.fillStyle = colors[a % 3];
          vizCtx.globalAlpha = Math.max(0.18, (1 - frac * 0.6) * (0.55 + val * 0.45));
          vizCtx.fill();
        }
      }
      // Bright cosmic core pulse
      vizCtx.globalAlpha = 1;
      const core = vizCtx.createRadialGradient(cx, cy, 2, cx, cy, minDim * 0.14 * (1 + energy.bass * 0.45));
      core.addColorStop(0, '#ffffffdd');
      core.addColorStop(0.4, colors[0] + 'aa');
      core.addColorStop(1, 'transparent');
      vizCtx.fillStyle = core;
      vizCtx.beginPath();
      vizCtx.arc(cx, cy, minDim * 0.16 * (1 + energy.bass * 0.45), 0, Math.PI * 2);
      vizCtx.fill();
    } else if (style === 'prism') {
      // 3D Rotating Wireframe Octahedron / Crystal Prism
      const verts = [
        [0, -1.25, 0], [0, 1.25, 0],
        [1, 0, 0], [-1, 0, 0],
        [0, 0, 1], [0, 0, -1]
      ];
      const edges = [
        [0,2],[0,3],[0,4],[0,5],
        [1,2],[1,3],[1,4],[1,5],
        [2,4],[4,3],[3,5],[5,2]
      ];
      const rx = angle * 0.9;
      const ry = angle * 1.3;
      const sc = minDim * 0.24 * (1 + energy.bass * 0.28 * intensity);
      const proj = verts.map(([x, y, z]) => {
        const y1 = y * Math.cos(rx) - z * Math.sin(rx);
        const z1 = y * Math.sin(rx) + z * Math.cos(rx);
        const x2 = x * Math.cos(ry) + z1 * Math.sin(ry);
        const z2 = -x * Math.sin(ry) + z1 * Math.cos(ry);
        const p = 3.2 / (3.2 + z2);
        return [cx + x2 * sc * p, cy + y1 * sc * p, p];
      });
      // Outer rotating halo ring
      vizCtx.strokeStyle = colors[2] + '44';
      vizCtx.lineWidth = 1.6;
      vizCtx.beginPath();
      vizCtx.ellipse(cx, cy, sc * 1.35, sc * 0.42, angle * 0.4, 0, Math.PI * 2);
      vizCtx.stroke();

      edges.forEach(([a, b], idx) => {
        const [x1, y1] = proj[a];
        const [x2, y2] = proj[b];
        const val = getBandValue(energy, idx, edges.length) * intensity;
        vizCtx.strokeStyle = colors[idx % 3];
        vizCtx.lineWidth = 2 + val * 3.5;
        vizCtx.beginPath();
        vizCtx.moveTo(x1, y1);
        vizCtx.lineTo(x2, y2);
        vizCtx.stroke();
      });
      proj.forEach(([x, y, p], idx) => {
        vizCtx.fillStyle = '#ffffff';
        vizCtx.beginPath();
        vizCtx.arc(x, y, 3.2 * p + energy.treble * 3, 0, Math.PI * 2);
        vizCtx.fill();
      });
    } else if (style === 'horizon') {
      // Synthwave Neon Sun + Receding Audio-Reactive Mountain Terrain Grid
      const horizonY = h * 0.52;
      const sunR = minDim * 0.2 * (1 + energy.bass * 0.14 * intensity);
      const sunGrad = vizCtx.createLinearGradient(cx, horizonY - sunR, cx, horizonY + sunR * 0.4);
      sunGrad.addColorStop(0, '#f0abfc');
      sunGrad.addColorStop(0.5, colors[1]);
      sunGrad.addColorStop(1, colors[0]);
      vizCtx.save();
      vizCtx.beginPath();
      vizCtx.arc(cx, horizonY - sunR * 0.15, sunR, Math.PI, 0, false);
      vizCtx.closePath();
      vizCtx.fillStyle = sunGrad;
      vizCtx.fill();
      vizCtx.restore();

      // Perspective floor grid lines
      const cols = perf === 'low' ? 10 : 18;
      vizCtx.strokeStyle = colors[0] + '88';
      vizCtx.lineWidth = 1.2;
      for (let i = -cols; i <= cols; i++) {
        vizCtx.beginPath();
        vizCtx.moveTo(cx + i * (w * 0.018), horizonY);
        vizCtx.lineTo(cx + i * (w * 0.14), h);
        vizCtx.stroke();
      }
      const rows = 9;
      for (let r = 0; r < rows; r++) {
        const d = ((r / rows) + (angle * 0.22)) % 1;
        const y = horizonY + Math.pow(d, 2.0) * (h - horizonY);
        vizCtx.globalAlpha = 0.25 + d * 0.7;
        vizCtx.strokeStyle = colors[1];
        vizCtx.beginPath();
        vizCtx.moveTo(0, y);
        vizCtx.lineTo(w, y);
        vizCtx.stroke();
      }
      vizCtx.globalAlpha = 1;

      // Audio-reactive neon mountain silhouette along the horizon
      const peaks = perf === 'low' ? 28 : 52;
      vizCtx.beginPath();
      vizCtx.moveTo(0, horizonY);
      for (let i = 0; i <= peaks; i++) {
        const x = (i / peaks) * w;
        const distCenter = Math.abs(i / peaks - 0.5) * 2;
        const val = getBandValue(energy, i, peaks) * intensity;
        const peakH = val * h * (0.14 + distCenter * 0.24);
        vizCtx.lineTo(x, horizonY - peakH);
      }
      vizCtx.lineTo(w, horizonY);
      vizCtx.strokeStyle = colors[2];
      vizCtx.lineWidth = 2.6;
      vizCtx.stroke();
    } else if (style === 'aurora') {
      // Flowing Northern Lights Neon Silk Ribbons
      const bands = perf === 'low' ? 3 : 5;
      for (let b = 0; b < bands; b++) {
        const yBase = h * (0.28 + b * 0.11);
        vizCtx.beginPath();
        const steps = 42;
        for (let i = 0; i <= steps; i++) {
          const x = (i / steps) * w;
          const v = getBandValue(energy, i, steps) * intensity;
          const y = yBase + Math.sin(i * 0.22 + angle * (1.2 + b * 0.25) + b) * (24 + v * 58);
          if (i === 0) vizCtx.moveTo(x, y);
          else vizCtx.lineTo(x, y);
        }
        vizCtx.lineTo(w, h);
        vizCtx.lineTo(0, h);
        vizCtx.closePath();
        const g = vizCtx.createLinearGradient(0, yBase - 40, 0, yBase + 130);
        g.addColorStop(0, colors[b % 3] + '66');
        g.addColorStop(1, 'transparent');
        vizCtx.fillStyle = g;
        vizCtx.fill();
        vizCtx.strokeStyle = colors[b % 3];
        vizCtx.lineWidth = 1.6;
        vizCtx.globalAlpha = 0.72;
        vizCtx.stroke();
      }
      vizCtx.globalAlpha = 1;
    } else if (style === 'lightning') {
      // Plasma Lightning Arcs radiating between 3 signature neon poles
      const poles = [
        [w * 0.26, cy + Math.sin(angle * 1.4) * 32],
        [cx, cy - 28 + Math.cos(angle * 1.9) * 28],
        [w * 0.74, cy + Math.sin(angle * 1.6 + 2) * 32]
      ];
      const drawBolt = (p1, p2, col, segs) => {
        vizCtx.beginPath();
        vizCtx.moveTo(p1[0], p1[1]);
        const jamp = (14 + energy.bass * 52) * intensity;
        for (let i = 1; i < segs; i++) {
          const f = i / segs;
          const bx = p1[0] + (p2[0] - p1[0]) * f + (Math.random() - 0.5) * jamp;
          const by = p1[1] + (p2[1] - p1[1]) * f + (Math.random() - 0.5) * jamp;
          vizCtx.lineTo(bx, by);
        }
        vizCtx.lineTo(p2[0], p2[1]);
        vizCtx.strokeStyle = col;
        vizCtx.lineWidth = 1.8 + energy.treble * 3.2;
        vizCtx.stroke();
      };
      const arcs = perf === 'low' ? 1 : 2;
      for (let k = 0; k < arcs; k++) {
        drawBolt(poles[0], poles[1], colors[0], 14);
        drawBolt(poles[1], poles[2], colors[1], 14);
        drawBolt(poles[0], poles[2], colors[2], 18);
      }
      poles.forEach(([px, py], idx) => {
        const g = vizCtx.createRadialGradient(px, py, 2, px, py, 28 + energy.bass * 36);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, colors[idx]);
        g.addColorStop(1, 'transparent');
        vizCtx.fillStyle = g;
        vizCtx.beginPath();
        vizCtx.arc(px, py, 32 + energy.bass * 36, 0, Math.PI * 2);
        vizCtx.fill();
      });
    } else if (style === 'equalizer3d') {
      // Mirrored 3D Twin Equalizer Towers fading into perspective
      const cols = perf === 'low' ? 16 : 26;
      const bw = Math.max(5, (w * 0.42) / cols - 3);
      for (let i = 0; i < cols; i++) {
        const v = getBandValue(energy, i, cols) * intensity;
        const bh = Math.max(10, v * h * 0.42);
        const depth = 1 - (i / cols) * 0.42;
        const offX = 14 + i * (bw + 4);
        const drawTower = (x, col) => {
          const th = bh * depth;
          const grad = vizCtx.createLinearGradient(x, cy - th / 2, x, cy + th / 2);
          grad.addColorStop(0, colors[2]);
          grad.addColorStop(0.5, col);
          grad.addColorStop(1, colors[0]);
          vizCtx.fillStyle = grad;
          vizCtx.globalAlpha = 0.45 + depth * 0.55;
          vizCtx.beginPath();
          vizCtx.roundRect(x, cy - th / 2, bw * depth, th, 4);
          vizCtx.fill();
        };
        drawTower(cx + offX, colors[i % 3]);
        drawTower(cx - offX - bw * depth, colors[(i + 1) % 3]);
      }
      vizCtx.globalAlpha = 1;
    } else if (style === 'rings') {
      // Expanding Concentric Shockwave Pulse Ripples
      const count = perf === 'low' ? 7 : 12;
      for (let i = 0; i < count; i++) {
        const phase = ((i / count) + angle * 0.32) % 1;
        const rad = Math.pow(phase, 1.35) * minDim * 0.62 * (0.9 + energy.bass * 0.2 * intensity);
        vizCtx.beginPath();
        vizCtx.arc(cx, cy, rad, 0, Math.PI * 2);
        vizCtx.strokeStyle = colors[i % 3];
        vizCtx.globalAlpha = Math.max(0.08, (1 - phase) * (0.45 + energy.overall * 0.55));
        vizCtx.lineWidth = 1.5 + (1 - phase) * (4 + energy.bass * 6);
        vizCtx.stroke();
      }
      vizCtx.globalAlpha = 1;
    } else if (style === 'starfield') {
      // High-Speed Warp Starfield Hyperspace Streaks
      const stars = perf === 'low' ? 40 : 90;
      const spd = 0.4 + energy.overall * 1.8 * intensity;
      for (let i = 0; i < stars; i++) {
        const seedA = (i * 2.39996) % (Math.PI * 2);
        const z = (1 - (((i * 0.073) + angle * spd) % 1)) + 0.05;
        const zPrev = z + 0.09 * spd;
        const dist = (0.35 + (i % 7) * 0.14) * minDim * 0.42;
        const x1 = cx + Math.cos(seedA) * (dist / z);
        const y1 = cy + Math.sin(seedA) * (dist / z);
        const x2 = cx + Math.cos(seedA) * (dist / zPrev);
        const y2 = cy + Math.sin(seedA) * (dist / zPrev);
        vizCtx.strokeStyle = colors[i % 3];
        vizCtx.globalAlpha = Math.min(1, (1 - z) * 1.2 + 0.18);
        vizCtx.lineWidth = Math.max(1, (1 - z) * 3.4);
        vizCtx.beginPath();
        vizCtx.moveTo(x2, y2);
        vizCtx.lineTo(x1, y1);
        vizCtx.stroke();
      }
      vizCtx.globalAlpha = 1;
    }

    // Reactive album artwork scale hook in Visualizer Studio
    if (s.vizReactiveArt) {
      const art = document.getElementById('viz-reactive-art');
      if (art) art.style.transform = `scale(${(1 + energy.bass * 0.14 * intensity).toFixed(3)})`;
    }
  }

  function loop(now) {
    rafId = requestAnimationFrame(loop);
    drawAmbient(now);
    drawVizStudio(now);
  }

  function init() {
    ambCanvas = document.getElementById('ambient-canvas');
    if (ambCanvas) ambCtx = ambCanvas.getContext('2d');
    initParticles(52);
    initNebula(120);
    applyBackgroundDOM();
    Z.bus.on('settings:changed', applyBackgroundDOM);
    Z.bus.on('player:track', applyBackgroundDOM);
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  function bindVizCanvas(canvas) {
    vizCanvas = canvas;
    vizCtx = canvas ? canvas.getContext('2d') : null;
  }

  Z.visualizer = { init, bindVizCanvas, applyBackgroundDOM };
})(window);
