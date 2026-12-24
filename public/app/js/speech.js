// Speech in and out, using only free features built into the browser.
// Inside a Claude artifact preview it uses Claude's dictation and voice instead,
// because browsers block the microphone there.

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let claudeDict = null, claudeTts = null;

if (window.claude?.use) {
  claude.use('dictation').then(d => { claudeDict = d; }).catch(() => {});
  claude.use('tts').then(t => { claudeTts = t; }).catch(() => {});
}

export const canListen = () => !!(claudeDict || SR);

/**
 * Listener: start({lang, continuous, onText, onEnd}) — onText(fullText, isFinal)
 * continuous=false stops by itself after the speaker pauses (good for turn-taking).
 */
export class Listener {
  constructor() { this.active = false; this.finals = []; this.partial = ''; this.lastHeard = 0; }
  get text() { return (this.finals.join(' ') + ' ' + this.partial).replace(/\s+/g, ' ').trim(); }

  start({ lang = 'en-IN', continuous = false, onText = () => {}, onEnd = () => {}, onError = () => {} } = {}) {
    this.finals = []; this.partial = ''; this.lastHeard = 0; this.active = true;
    this.onText = onText; this.onEnd = onEnd; this.continuous = continuous;
    if (claudeDict) return this._claude(onError);
    if (!SR) { this.active = false; onError('unsupported'); return false; }
    this._web(lang, onError);
    return true;
  }

  _heard(isFinal) { this.lastHeard = performance.now(); this.onText(this.text, isFinal); }

  _claude(onError) {
    const d = claudeDict;
    if (!this._wired) {
      this._wired = true;
      d.onPartial(({ text }) => { if (this.active) { this.partial = text || ''; this._heard(false); } });
      d.onFinal(({ text }) => {
        if (!this.active) return;
        if (text) this.finals.push(text);
        this.partial = ''; this._heard(true);
        if (!this.continuous) this.stop();
      });
      d.onState(({ state }) => { if (state === 'idle' && this.active) this._finish(); });
    }
    d.start().catch(e => { this.active = false; onError(e?.code || 'error'); this.onEnd(''); });
    return true;
  }

  _web(lang, onError) {
    const r = new SR();
    r.lang = lang; r.interimResults = true; r.continuous = this.continuous; r.maxAlternatives = 1;
    r.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.trim();
        if (e.results[i].isFinal) { if (t) this.finals.push(t); } else interim += ' ' + t;
      }
      this.partial = interim.trim(); this._heard(!interim);
    };
    r.onerror = e => {
      if (e.error === 'no-speech' && this.continuous) return; // keep waiting
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { this.active = false; onError('not_granted'); }
      else if (e.error !== 'aborted' && e.error !== 'no-speech') onError(e.error);
    };
    // Mobile Chrome ends continuous sessions early: restart until we are told to stop.
    r.onend = () => {
      if (this.active && this.continuous && !this._stopping) { try { r.start(); return; } catch (_) {} }
      this._finish();
    };
    this.rec = r; this._stopping = false;
    try { r.start(); } catch (_) { this.active = false; onError('busy'); }
  }

  stop() {
    if (!this.active) return;
    this._stopping = true;
    if (claudeDict) { claudeDict.stop().catch(() => {}).finally(() => this._finish()); return; }
    try { this.rec?.stop(); } catch (_) { this._finish(); }
  }

  _finish() {
    if (!this.active) return;
    this.active = false;
    this.onEnd(this.text);
  }
}

// ---------- voice out ----------
let voices = [];
function loadVoices() { try { voices = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang)); } catch (_) {} }
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

export const englishVoices = () => voices;

export function stopSpeaking() {
  try { claudeTts?.stop(); } catch (_) {}
  try { speechSynthesis.cancel(); } catch (_) {}
}

/** Speak text. Resolves when finished (or immediately if speech is unavailable). */
export async function speak(text, { rate = 1, voiceURI = '', who = 0 } = {}) {
  if (claudeTts) {
    try { await claudeTts.speak(text, { rate: Math.min(1.5, Math.max(0.7, rate)), language: 'en', ...(who ? { voice: 'airy' } : {}) }); return; }
    catch (e) { if (e?.code !== 'not_granted') return; }
  }
  if (!('speechSynthesis' in window)) return;
  return new Promise(res => {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      let v = voices.find(x => x.voiceURI === voiceURI)
        || voices.find(x => /en-IN/i.test(x.lang)) || voices.find(x => /Google/.test(x.name)) || voices[0];
      if (who && voices.length > 1) v = voices.find(x => x !== v && x.lang.slice(0, 2) === 'en' && /en-(GB|US|IN)/i.test(x.lang)) || voices.find(x => x !== v) || v;
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-IN';
      u.rate = rate;
      u.onend = u.onerror = () => res();
      speechSynthesis.speak(u);
      setTimeout(res, 2000 + text.length * 120); // safety net: some browsers never fire onend
    } catch (_) { res(); }
  });
}
