/* ZENOVA Signature THREE-BAR Sound System
 * EXACTLY THREE vertical neon bars mapped independently to Bass (Cyan), Mids (Violet), Highs (Neon Green)
 * Synchronized smoothly across Logo, Hero Centerpiece, Mini Player, Fullscreen Player & Visualizer
 */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});

  let rafId = null;
  let lastFrame = 0;

  function markup(sizeClass = 'tb-md', withReflection = true) {
    return `
      <div class="three-bars ${sizeClass} ${withReflection ? 'with-reflection' : ''}" aria-hidden="true" data-zenova-bars="3">
        <div class="tb-bar-wrap">
          <div class="tb-bar b1"></div>
          ${withReflection ? '<div class="tb-reflect b1"></div>' : ''}
        </div>
        <div class="tb-bar-wrap">
          <div class="tb-bar b2"></div>
          ${withReflection ? '<div class="tb-reflect b2"></div>' : ''}
        </div>
        <div class="tb-bar-wrap">
          <div class="tb-bar b3"></div>
          ${withReflection ? '<div class="tb-reflect b3"></div>' : ''}
        </div>
      </div>`;
  }

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const perf = Z.store.state.settings.perfMode || 'balanced';
    const minInterval = perf === 'low' ? 55 : (perf === 'balanced' ? 24 : 16);
    if (now - lastFrame < minInterval) return;
    lastFrame = now;

    const nodes = document.querySelectorAll('[data-zenova-bars="3"]');
    if (!nodes.length) return;

    const energy = Z.audio.getAudioEnergy();
    const intensity = Math.max(0.25, (Z.store.state.settings.vizIntensity || 85) / 100);
    const l1 = Math.min(1, 0.14 + energy.bass * 0.92 * intensity);
    const l2 = Math.min(1, 0.18 + energy.mid * 0.98 * intensity);
    const l3 = Math.min(1, 0.14 + energy.treble * 0.90 * intensity);

    const b1Str = l1.toFixed(3);
    const b2Str = l2.toFixed(3);
    const b3Str = l3.toFixed(3);

    for (let i = 0; i < nodes.length; i++) {
      const wraps = nodes[i].children;
      if (wraps.length === 3) {
        wraps[0].style.setProperty('--lvl', b1Str);
        wraps[1].style.setProperty('--lvl', b2Str);
        wraps[2].style.setProperty('--lvl', b3Str);
      }
    }
  }

  function start() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  Z.threeBars = { markup, start, stop };
})(window);
