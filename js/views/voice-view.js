/* ZENOVA Tamil & English Voice Assistant View */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});
  const { escapeHtml } = Z.utils;

  const QUICK_CMDS = {
    en: [
      'Play music', 'Pause', 'Next song', 'Previous song',
      'Play Putaapu Gang', 'Play Vaathi Coming', 'Play Pasoori', 'Random mix',
      'Volume up', 'Volume 60%', 'Mute', 'Shuffle', 'Repeat',
      'Add to favorites', 'Play favorites', 'Create playlist Night Drive',
      'Open library', 'Open cloud', 'Open playlists', 'Open visualizer',
      'Open settings', 'Open fullscreen', 'Open queue',
      'Switch to phone mode', 'Switch to pc mode',
      'Theme cyber', 'Wave visualizer', 'Sleep timer 15', 'Stop playback'
    ],
    ta: [
      'பாடு', 'இடைநிறுத்து', 'அடுத்த பாடல்', 'முந்தைய பாடல்',
      'சத்தம் அதிகம்', 'சத்தம் குறை', 'மியூட்', 'பிடித்ததில் சேர்',
      'பிடித்தவை பாடு', 'ஷஃபிள்', 'ரிப்பீட்', 'நிறுத்து',
      'paatu podu', 'adutha paatu'
    ]
  };

  Z.views = Z.views || {};
  Z.views.voice = function (container) {
    const s = Z.store.state.settings;
    const supported = Z.voice.isSupported();
    const listening = Z.voice.isListening();
    const perm = Z.voice.getMicPermState();
    const permLabel = perm === 'granted' ? 'Mic Allowed — Click Orb to Speak Immediately'
      : (perm === 'denied' ? 'Mic Blocked — Allow in Browser Lock Icon' : 'Tap Orb to Speak (Allow Once in Browser)');
    const history = Z.store.state.voiceHistory || [];
    const sc = s.voiceShortcuts || {};

    container.innerHTML = `
      <div class="view-panel">
        <div class="section-head">
          <div>
            <h1 class="section-title" style="font-size:1.5rem;">Intelligent Voice Assistant</h1>
            <div class="section-sub">Controls the entire ZENOVA website • Says & shows completion confirmation after every command</div>
          </div>
          <div class="toolbar-group">
            <label class="chip" style="gap:6px;" title="Speak commands anytime without clicking the orb (after allowing mic once)">
              <input type="checkbox" id="voice-hf-chk" ${s.voiceHandsFree !== false ? 'checked' : ''} style="accent-color:var(--neon-green);">
              Hands-Free
            </label>
            <label class="chip" style="gap:6px;">
              <input type="checkbox" id="voice-reply-chk" ${s.voiceSpeakReply ? 'checked' : ''} style="accent-color:var(--accent-1);">
              Voice Reply
            </label>
            <select class="select" id="voice-lang-sel" style="width:180px;height:36px;">
              <option value="en-IN" ${s.voiceLang === 'en-IN' ? 'selected' : ''}>English (India)</option>
              <option value="en-US" ${s.voiceLang === 'en-US' ? 'selected' : ''}>English (US)</option>
              <option value="ta-IN" ${s.voiceLang === 'ta-IN' ? 'selected' : ''}>தமிழ் (Tamil)</option>
            </select>
          </div>
        </div>

        <div class="voice-hero">
          <div class="mic-stage glass">
            <button class="mic-orb ${listening ? 'listening' : ''}" id="voice-mic-orb" aria-label="Start voice command">
              ${Z.ui.ICONS.mic}
            </button>
            <div>
              <div style="font-weight:700;font-size:1.05rem;" id="voice-status-lbl">${listening ? 'Listening… Speak Now' : (supported ? permLabel : 'Speech API Unavailable — Use Text Fallback')}</div>
              <div class="section-sub" style="margin-top:4px;">Tip: Press <code>V</code> anywhere to trigger voice control • Say <code>"play &lt;song name&gt;"</code> from any page</div>
            </div>
            <div class="voice-transcript" id="voice-transcript">${escapeHtml(Z.voice.getLastTranscript() || 'Recognized speech appears here…')}</div>
            <div style="font-size:0.84rem;color:var(--neon-green);" id="voice-feedback">${escapeHtml(Z.voice.getLastFeedback() || '')}</div>
          </div>

          <div class="panel-card glass" style="display:flex;flex-direction:column;gap:16px;">
            <div>
              <h3 style="margin-bottom:6px;">Text Command Fallback</h3>
              <p class="section-sub" style="margin-bottom:10px;">Type any English, Tamil, or Tanglish command directly:</p>
              <form id="voice-text-form" style="display:flex;gap:8px;">
                <input class="input" id="voice-text-in" placeholder='Try "play Pasoori", "volume up", or "அடுத்த பாடல்"'>
                <button class="btn btn-primary" type="submit">Run</button>
              </form>
            </div>

            <div>
              <div class="setting-lbl" style="margin-bottom:8px;">Quick English Commands</div>
              <div class="cmd-chips">${QUICK_CMDS.en.map((c) => `<button class="chip" data-qcmd="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}</div>
            </div>

            <div>
              <div class="setting-lbl" style="margin-bottom:8px;">தமிழ் & Tanglish Commands</div>
              <div class="cmd-chips">${QUICK_CMDS.ta.map((c) => `<button class="chip" data-qcmd="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}</div>
            </div>
          </div>
        </div>

        <div class="cloud-grid">
          <div class="panel-card glass">
            <h3 style="margin-bottom:10px;">Custom Voice Shortcuts</h3>
            <p class="section-sub" style="margin-bottom:12px;">Personalize trigger phrases for core player actions.</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              ${[['play', 'Play Phrase'], ['pause', 'Pause Phrase'], ['next', 'Next Phrase'], ['prev', 'Previous Phrase'], ['fav', 'Favorite Phrase']].map(([k, lbl]) => `
                <div class="field"><label>${lbl}</label><input class="input" data-vsc="${k}" value="${escapeHtml(sc[k] || '')}"></div>
              `).join('')}
            </div>
            <button class="btn btn-glass btn-sm" id="vsc-save" style="margin-top:12px;">Save Custom Shortcuts</button>
          </div>

          <div class="panel-card glass">
            <div class="section-head" style="margin-bottom:10px;">
              <h3>Command History (${history.length})</h3>
              ${history.length ? '<button class="btn btn-glass btn-sm" id="vh-clear">Clear</button>' : ''}
            </div>
            <div class="compat-list" style="max-height:240px;overflow-y:auto;">
              ${history.length ? history.map((h) => `
                <div class="compat-item" style="justify-content:space-between;">
                  <div>
                    <strong style="color:var(--accent-1);">“${escapeHtml(h.command)}”</strong>
                    <div style="font-size:0.78rem;color:${h.ok ? 'var(--text-secondary)' : 'var(--neon-red)'};">${escapeHtml(h.result)}</div>
                  </div>
                  <span class="badge badge-violet">${escapeHtml(h.source || 'voice')}</span>
                </div>`).join('') : '<div class="section-sub">No commands yet. Tap the mic orb or type a command above.</div>'}
            </div>
          </div>
        </div>
      </div>`;

    container.querySelector('#voice-lang-sel').onchange = (e) => {
      Z.store.saveSettings({ voiceLang: e.target.value });
      Z.ui.toast({ type: 'info', message: `Voice language set to ${e.target.selectedOptions[0].text}` });
    };

    const hfChk = container.querySelector('#voice-hf-chk');
    if (hfChk) hfChk.onchange = async (e) => {
      await Z.store.saveSettings({ voiceHandsFree: e.target.checked });
      if (e.target.checked) Z.voice.startListening(false);
      else Z.voice.stopListening();
    };
    const replyChk = container.querySelector('#voice-reply-chk');
    if (replyChk) replyChk.onchange = (e) => Z.store.saveSettings({ voiceSpeakReply: e.target.checked });

    container.querySelector('#voice-mic-orb').onclick = () => Z.voice.startListening();

    container.querySelector('#voice-text-form').onsubmit = async (e) => {
      e.preventDefault();
      const input = container.querySelector('#voice-text-in');
      const val = input.value.trim();
      if (!val) return;
      input.value = '';
      await Z.voice.executeCommand(val, 'text');
    };

    container.querySelectorAll('[data-qcmd]').forEach((b) => {
      b.onclick = () => Z.voice.executeCommand(b.dataset.qcmd, 'quick');
    });

    container.querySelector('#vsc-save').onclick = async () => {
      const nextSc = {};
      container.querySelectorAll('[data-vsc]').forEach((i) => { nextSc[i.dataset.vsc] = i.value.trim(); });
      await Z.store.saveSettings({ voiceShortcuts: nextSc });
      Z.ui.toast({ type: 'success', message: 'Custom voice shortcuts saved!' });
    };

    const clr = container.querySelector('#vh-clear');
    if (clr) clr.onclick = () => Z.store.clearVoiceHistory();
  };
})(window);
