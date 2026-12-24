import { CATS, SCENARIOS, TOPICS, PHRASES, LIFELINES, BADGES } from './data.js';
import { Listener, speak, stopSpeaking, canListen, englishVoices } from './speech.js';
import { partnerReply, stuckOptions } from './ai.js';
import { setupCourse } from './course.js';
import { setupPatterns } from './patterns.js';

// ---------- helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = id => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
const pad = n => String(n).padStart(2, '0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const wc = s => (String(s).trim().match(/[\p{L}']+/gu) || []).length;
const view = $('#view'), layer = $('#layer');

// ---------- saved data (stays on this device) ----------
const KEY = 'bolo:app:v1';
const DEF = { profile: { name: '', goal: 10, why: '', accent: 'en-IN', rate: 1, voice: '', hands: true, level: 1, onboarded: false }, days: {}, best: { words60: 0, wpm: 0 }, saved: [], scenes: {}, badges: [] };
let D = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.profile) return { ...structuredClone(DEF), ...s, profile: { ...DEF.profile, ...s.profile }, best: { ...DEF.best, ...s.best } };
  } catch (_) {}
  return structuredClone(DEF);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (_) {} }
function today() { const k = dkey(new Date()); return (D.days[k] ||= { s: 0, w: 0, talks: 0, reps: 0, ch: 0, lessons: 0 }); }
function track({ secs = 0, words = 0, talk = 0, rep = 0, ch = 0, lesson = 0 }) {
  const t = today(); t.s += secs; t.w += words; t.talks += talk; t.reps += rep; t.ch += ch; t.lessons = (t.lessons || 0) + lesson;
  if (!t.mission && t.lessons >= 1 && t.ch >= 1 && (t.reps >= 5 || t.talks >= 1)) { t.mission = 1; toast('Daily mission complete — great speaking today!'); }
  save(); checkBadges();
}
function streak() {
  let n = 0; const d = new Date();
  if (!D.days[dkey(d)]?.s) d.setDate(d.getDate() - 1);
  while (D.days[dkey(d)]?.s > 0) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function totals() {
  const v = Object.values(D.days);
  return { secs: v.reduce((a, d) => a + d.s, 0), words: v.reduce((a, d) => a + d.w, 0), talks: v.reduce((a, d) => a + d.talks, 0) };
}
function checkBadges() {
  const ctx = { streak: streak(), total: totals(), best: D.best, scenesDone: Object.keys(D.scenes).length };
  for (const b of BADGES) if (!D.badges.includes(b.id) && b.test(ctx)) { D.badges.push(b.id); save(); toast(`Badge unlocked: ${b.name}`); }
}

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200); }
const say = (text, o = {}) => speak(text, { rate: D.profile.rate * (o.slow ? 0.75 : 1), voiceURI: D.profile.voice, who: o.who || 0 });

// Compare what the learner said with a target sentence; returns {pct, html}
const norm = s => s.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
function compare(target, said) {
  const tw = target.split(/\s+/), sw = norm(said);
  let j = 0, hit = 0;
  const out = tw.map(w => { const n = norm(w)[0] || ''; if (!n) { hit++; return esc(w); } const k = sw.indexOf(n, j); if (k >= 0 && k - j < 4) { j = k + 1; hit++; return `<span class="hit">${esc(w)}</span>`; } return `<span class="miss">${esc(w)}</span>`; });
  const pct = Math.round(hit / tw.length * 100);
  const col = pct >= 85 ? 'var(--ok)' : pct >= 60 ? 'var(--ind2)' : 'var(--cor)';
  const msg = pct >= 85 ? 'Excellent! Say it once more, a little faster.' : pct >= 60 ? 'Close! Listen once more and copy the rhythm.' : 'Listen slowly, then try again.';
  return { pct, html: `<b style="color:${col}">${pct}%</b>${out.join(' ')}<p class="mu sm" style="margin-top:8px">${msg}<br>I heard: “${esc(said)}”</p>` };
}

// ---------- navigation ----------
const SCREENS = [['home', 'Home', 'home'], ['course', 'Course', 'book'], ['talk', 'Talk', 'chat'], ['speak', 'Speak 60', 'timer'], ['phrases', 'Phrases', 'repeat'], ['progress', 'Progress', 'chart']];
const navHTML = SCREENS.map(([id, name, i]) => `<button data-go="${id}">${ic(i)}<span>${name}</span></button>`).join('');
$('#tabbar').innerHTML = navHTML; $('#sidenav').innerHTML = navHTML;
let current = '';
const listener = new Listener();
function go(id) { if (location.hash.slice(1) !== id) location.hash = id; else render(); }
function render() {
  const id = SCREENS.some(s => s[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  if (listener.active) listener.stop();
  if (S60.run) endChallenge(true);
  stopSpeaking();
  current = id;
  document.querySelectorAll('[data-go]').forEach(b => b.dataset.go === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  view.innerHTML = `<div class="screen">${R[id]()}</div>`;
  AFTER[id]?.();
  window.scrollTo(0, 0);
}
addEventListener('hashchange', render);

// ---------- HOME ----------
function greet() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function nextScene() { return SCENARIOS.find(s => !D.scenes[s.id] && s.level <= Math.max(1, D.profile.level)) || SCENARIOS.find(s => !D.scenes[s.id]) || SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)]; }
function phraseOfDay() { const all = Object.values(PHRASES).flat(); const n = Math.floor(Date.now() / 864e5); return all[n % all.length]; }
function ring(pct, r = 44) { const c = 2 * Math.PI * r; return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" fill="none" stroke-width="9"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--sun)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - Math.min(1, pct))).toFixed(1)}"/></svg>`; }

const R = {};
const AFTER = {};
R.home = () => {
  const t = today(), mins = Math.floor(t.s / 60), goal = D.profile.goal, nm = D.profile.name;
  const ns = nextScene(), pod = phraseOfDay(), nl = course.nextLesson();
  const tasks = [
    nl || t.lessons ? [`Today's lesson${nl ? ': Day ' + nl.day : ''}`, nl ? nl.title : 'Course finished — review your phrases', (t.lessons || 0) >= 1, nl ? `data-lesson="${nl.id}"` : 'data-go="course"'] : ['Have one conversation', `Try: ${ns.name}`, t.talks >= 1, `data-scene="${ns.id}"`],
    ['Speak non-stop for 1 minute', 'Pick any topic, just keep going', t.ch >= 1, 'data-go="speak"'],
    [`Repeat 5 phrases (${Math.min(5, t.reps)}/5)`, 'Copy the sound and rhythm', t.reps >= 5, 'data-go="phrases"'],
  ];
  return `
  <section class="hero"><div class="wrap">
    <div>
      <h1>${greet()}${nm ? ', ' + esc(nm) : ''}.<br>Ready to speak?</h1>
      <p>You already understand English. Today, just say it out loud — mistakes are welcome here.</p>
      <div class="cta">${nl ? `<button class="btn-p" data-lesson="${nl.id}">${course.doneToday() ? 'Next lesson' : "Start today's lesson"}</button><button class="btn-g" style="color:#fff;border-color:rgba(255,255,255,.4)" data-scene="${ns.id}">Just talk</button>` : `<button class="btn-p" data-scene="${ns.id}">Start talking</button>`}<button class="btn-s" id="installHome" hidden>Install app</button></div>
      <div class="statrow"><span class="pill"><b>${streak()}</b> day streak</span><span class="pill"><b>${totals().words.toLocaleString()}</b> words spoken</span></div>
    </div>
    <div class="ring">${ring(t.s / 60 / goal)}<div><b>${mins}</b><small>of ${goal} min<br>today</small></div></div>
    <svg class="wave" viewBox="0 0 200 120" aria-hidden="true"><path d="M10 60h10M35 30v60M60 10v100M85 35v50M110 20v80M135 45v30M160 25v70M185 50v20" stroke="#fff" stroke-width="12" stroke-linecap="round"/></svg>
  </div></section>
  <div class="wrap">
    <section class="sec"><h2>Today's mission</h2>
      <div class="mission">${tasks.map(([a, b, done, act]) => `
        <div class="task${done ? ' done' : ''}"><span class="check">${done ? ic('check') : ''}</span>
          <div><div class="t">${a}</div><div class="sm mu">${esc(b)}</div></div>
          <button class="${done ? 'btn-g' : 'btn-i'}" ${act}>${done ? 'Again' : 'Start'}</button></div>`).join('')}
      </div>
    </section>
    <section class="sec"><h2>Practise your way</h2>
      <button class="ctile" data-go="course"><span class="sm">Bolo Path · ${course.doneCount()}/30 days</span><h3>30-day speaking course</h3><p>Learn like a child: listen, copy, swap words, talk. With Hindi help at every step.</p><span class="hi">बच्चे की तरह सीखिए — सुनो, दोहराओ, बोलो।</span>${ic('book')}</button>
      <div class="tiles" style="margin-top:14px">
        <button class="tile t1" data-go="talk"><h3>Talk</h3><p>Real conversations with a friendly partner. 15 situations from interviews to ordering food.</p>${ic('chat')}</button>
        <button class="tile t2" data-go="speak"><h3>Speak 60</h3><p>One topic, one minute, no stopping. Build speed and confidence.</p>${ic('timer')}</button>
        <button class="tile t4" data-act="gopatterns"><h3>Sentence patterns</h3><p>All tenses, modals, have to, used to, every use of “get” — 390 sentences with Hindi.</p>${ic('book')}</button>
        <button class="tile t3" data-go="phrases"><h3>Repeat after me</h3><p>Hear natural phrases and say them back. Plus lifelines for when you get stuck.</p>${ic('repeat')}</button>
      </div>
    </section>
    <section class="sec"><div class="pod">
      <div><span class="sm"><b>Phrase of the day</b> · ${esc(pod[1])}</span><h3>${esc(pod[0])}</h3></div>
      <button data-say="${esc(pod[0])}">${ic('play')} Hear it</button>
    </div></section>
  </div>`;
};
AFTER.home = () => { const b = $('#installHome'); if (b && deferredInstall) b.hidden = false; };

// ---------- TALK list ----------
let talkCat = 'All';
const LEVEL = ['', 'Easy', 'Medium', 'Harder'];
R.talk = () => `
  <div class="wrap head"><h1>Talk</h1><p class="mu">Pick a situation. Your partner speaks, you answer out loud. No grammar corrections — just a natural tip now and then.</p></div>
  <div class="wrap">
    <div class="chips">${['All', ...Object.keys(CATS)].map(c => `<button data-cat="${c}" aria-pressed="${c === talkCat}">${c}</button>`).join('')}</div>
    <div class="grid">${SCENARIOS.filter(s => talkCat === 'All' || s.cat === talkCat).map(s => `
      <button class="sc" data-scene="${s.id}" style="--c:${CATS[s.cat].color}"><span class="band"></span><span class="in">
        <span class="sm mu"><b>${s.cat}</b></span><h3>${esc(s.name)}</h3><span class="sm mu">“${esc(s.open)}”</span>
        <span class="meta"><span class="dots">${[1, 2, 3].map(i => `<i class="${i <= s.level ? 'on' : ''}"></i>`).join('')} &nbsp;${LEVEL[s.level]}</span>${D.scenes[s.id] ? `<span class="done-tag">Done</span>` : ''}</span>
      </span></button>`).join('')}</div>
  </div>`;

// ---------- CHAT ----------
let C = null;
function openChat(id, opts = {}) {
  const sc = typeof id === 'object' ? id : SCENARIOS.find(s => s.id === id); if (!sc) return;
  if (listener.active) listener.stop();
  C = { sc, msgs: [{ r: 'ai', t: sc.open }], busy: false, typing: !canListen(), opts: [], status: '', t0: Date.now(), secs: 0, words: 0, replies: 0, onDone: opts.onDone };
  layer.innerHTML = `<div class="chat" role="dialog" aria-label="${esc(sc.name)}">
    <header><button class="icon" data-act="close" aria-label="Back">${ic('back')}</button>
      <div class="ttl"><h2>${esc(sc.name)}</h2><p>Your partner: ${esc(sc.role.split(/,| who | asking | interviewing | helping /)[0].replace(/the learner's/g, 'your').replace(/the learner/g, 'you'))}</p></div>
      <button class="btn-p" data-act="finish">Finish</button></header>
    <div class="log" id="log"></div>
    <div class="dock" id="dock"></div></div>`;
  document.body.style.overflow = 'hidden';
  drawLog(); drawDock();
  afterAi(sc.open);
}
function drawLog(ghost = '') {
  if (!C) return;
  const log = $('#log');
  log.innerHTML = C.msgs.map((m, i) => m.r === 'ai'
    ? `<div class="msg ai">${esc(m.t)}<br><button class="hear" data-hear="${i}">${ic('play')} Hear again</button></div>`
    : `<div class="msg me">${esc(m.t)}</div>` + (m.tip ? `<div class="tip"><b>A more natural way to say it</b>“${esc(m.tip)}”<div class="row"><button data-tipsay="${i}">${ic('play')} Hear</button><button data-tipsave="${i}">${D.saved.includes(m.tip) ? 'Saved' : 'Save phrase'}</button></div></div>` : '')
  ).join('') + (ghost ? `<div class="msg me ghost">${esc(ghost)}</div>` : '') + (C.busy ? '<div class="msg ai typing"><i></i><i></i><i></i></div>' : '');
  log.scrollTop = log.scrollHeight;
}
function drawDock() {
  if (!C) return;
  const L = listener.active, st = C.status || (L ? 'Listening… speak now' : C.busy ? 'Your partner is thinking…' : canListen() ? 'Tap the mic and answer' : 'Type your answer — say it out loud too');
  $('#dock').innerHTML = `
    ${C.opts.length ? `<div class="opts">${C.opts.map((o, i) => `<button data-opt="${i}">${ic('play')} ${esc(o)}</button>`).join('')}</div>` : ''}
    ${C.typing ? `<form class="typerow" id="typeform"><input id="typed" placeholder="Type your answer…" autocomplete="off" enterkeyhint="send"><button class="btn-i">Send</button></form>` : ''}
    <div class="status" id="status">${esc(st)}</div>
    <div class="dockrow">
      <button class="icon btn-g" data-act="kbd" aria-label="Type instead">${ic('kbd')}</button>
      <button class="mic${L ? ' on' : C.busy ? ' wait' : ''}" data-act="mic" aria-label="${L ? 'Stop and send' : 'Speak your answer'}" ${canListen() ? '' : 'disabled'}>${ic('mic')}</button>
      <button class="btn-s" data-act="stuck">I'm stuck</button>
    </div>`;
  const f = $('#typeform');
  if (f) f.onsubmit = e => { e.preventDefault(); const v = $('#typed').value.trim(); if (v && !C.busy) sendMine(v); };
}
function setStatus(s) { if (!C) return; C.status = s; const el = $('#status'); if (el) el.textContent = s || ''; }

async function afterAi(text) {
  if (!C) return;
  const me = C;
  setStatus('Your partner is speaking…');
  await say(text);
  if (C !== me) return;
  setStatus('');
  if (D.profile.hands && canListen() && !C.busy && !listener.active) listenNow(); else drawDock();
}
function listenNow() {
  if (!C) return;
  stopSpeaking();
  const t0 = performance.now(), me = C;
  const ok = listener.start({
    lang: D.profile.accent, continuous: false,
    onText: t => { if (C === me) drawLog(t); },
    onEnd: t => {
      if (C !== me) return;
      C.secs += (performance.now() - t0) / 1000;
      track({ secs: (performance.now() - t0) / 1000 });
      C.status = ''; drawLog();
      if (t.trim()) sendMine(t.trim()); else drawDock();
    },
    onError: code => {
      if (C !== me) return;
      if (code === 'not_granted') { C.typing = true; toast('Microphone is blocked. Allow it in your browser settings, or type for now.'); }
      drawDock();
    },
  });
  if (ok) { C.status = ''; drawDock(); }
}
async function sendMine(text) {
  if (!C || C.busy) return;
  const me = C;
  C.opts = []; C.msgs.push({ r: 'me', t: text }); C.replies++; C.words += wc(text);
  track({ words: wc(text) });
  C.busy = true; C.status = ''; drawLog(); drawDock();
  const a = await partnerReply(C.sc, C.msgs.map(({ r, t, more }) => ({ r, t, more })), D.profile.level);
  if (C !== me) return;
  C.busy = false;
  if (a.tip) C.msgs[C.msgs.length - 1].tip = a.tip;
  C.msgs.push({ r: 'ai', t: a.reply, more: a.more });
  drawLog(); drawDock();
  afterAi(a.reply);
}
async function stuck() {
  if (!C) return;
  if (listener.active) { listener.stop(); }
  const me = C; setStatus('Finding easy ways to answer…');
  const o = await stuckOptions(C.sc, C.msgs);
  if (C !== me) return;
  C.opts = o; C.status = 'Tap one to hear it, then say it in your own way'; drawDock();
}
function closeChat(summary) {
  if (!C) return;
  const c = C; C = null;
  if (listener.active) listener.stop();
  stopSpeaking();
  layer.innerHTML = ''; document.body.style.overflow = '';
  if (c.replies >= 1) { if (SCENARIOS.some(s => s.id === c.sc.id)) D.scenes[c.sc.id] = true; track({ talk: 1 }); }
  if (c.onDone) { c.onDone(c.replies); return; }
  if (summary && c.replies >= 1) showSummary(c);
  if (current === 'talk' || current === 'home') render();
}
function showSummary(c) {
  const tips = c.msgs.filter(m => m.tip).map(m => m.tip);
  const mins = Math.max(1, Math.round((Date.now() - c.t0) / 60000));
  sheet(`<h2>Well done!</h2><p class="mu">You kept a real conversation going. That's exactly how speaking gets easier.</p>
    <div class="big3"><div><b>${c.replies}</b><small>replies</small></div><div><b>${c.words}</b><small>words spoken</small></div><div><b>${mins}</b><small>min</small></div></div>
    ${tips.length ? `<h3>Phrases to keep</h3><div class="saved">${tips.map(t => `<div><span>${esc(t)}</span><button class="btn-s" data-savetip="${esc(t)}">${D.saved.includes(t) ? 'Saved' : 'Save'}</button></div>`).join('')}</div>` : '<p class="mu" style="margin-bottom:18px">No tips this time — your partner understood you perfectly.</p>'}
    <div class="row"><button class="btn-p" data-scene="${c.sc.id}" data-close>Talk again</button><button class="btn-i" data-go="talk" data-close>Try another situation</button><button class="btn-g" data-close>Close</button></div>`);
}
function sheet(html) {
  layer.insertAdjacentHTML('beforeend', `<div class="sheet" id="sheet"><div role="dialog" aria-modal="true">${html}</div></div>`);
}
function saveTip(t) { if (!D.saved.includes(t)) { D.saved.push(t); save(); toast('Saved to My phrases'); } }

// ---------- SPEAK 60 ----------
const S60 = { dur: 60, ti: Math.floor(Math.random() * TOPICS.length), run: false };
R.speak = () => {
  const [tp, hints] = TOPICS[S60.ti];
  return `
  <div class="wrap head"><h1>Speak 60</h1><p class="mu">Talk about the topic without stopping. Don't fix mistakes, don't go silent — use a lifeline like “let me think…” and keep going.</p></div>
  <div class="wrap chw">
    <div class="topic"><small>Your topic</small><h2 id="tp">${esc(tp)}</h2><ul>${hints.map(h => `<li>${esc(h)}</li>`).join('')}</ul>
      <div class="row" style="justify-content:flex-start"><button data-act="newtopic">New topic</button><button data-say="${esc(tp)}">${ic('play')} Hear it</button></div></div>
    <div class="timer">
      <div class="chips">${[30, 60, 90].map(d => `<button data-dur="${d}" aria-pressed="${d === S60.dur}">${d} sec</button>`).join('')}</div>
      <div class="ring" id="ring">${ringT(1)}<div><b id="tleft">${S60.dur}</b><small class="mu">seconds</small></div></div>
      <button class="btn-p" id="chgo" data-act="chgo" style="min-width:200px;min-height:56px;font-size:18px">Start speaking</button>
      <div class="live" id="live"><span class="mu">${canListen() ? 'Your words appear here as you speak.' : 'Voice input isn\'t available in this browser — speak out loud anyway, the timer still works. For full features use Chrome, Edge or Safari.'}</span></div>
      <div id="chres" style="width:100%;display:grid;gap:10px"></div>
    </div>
  </div>`;
};
function ringT(frac) { const c = 2 * Math.PI * 44; return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke-width="9"/><circle id="arc" cx="50" cy="50" r="44" fill="none" stroke="var(--cor)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - frac)).toFixed(1)}"/></svg>`; }
function setRing(left) { const c = 2 * Math.PI * 44; $('#arc')?.setAttribute('stroke-dashoffset', (c * (1 - left / S60.dur)).toFixed(1)); const t = $('#tleft'); if (t) t.textContent = Math.ceil(left); }
function startChallenge() {
  if (S60.run) return endChallenge();
  S60.run = true; S60.t0 = performance.now(); S60.longest = 0; S60.voice = false;
  $('#chgo').textContent = 'Stop'; $('#chres').innerHTML = '';
  if (canListen()) {
    S60.voice = listener.start({ lang: D.profile.accent, continuous: true, onText: t => { const l = $('#live'); if (l) l.textContent = t; }, onEnd: () => {}, onError: c => { if (c === 'not_granted') toast('Microphone is blocked — the timer still runs.'); } });
  }
  $('#live').innerHTML = S60.voice ? '<span class="mu">Listening… go!</span>' : '<span class="mu">Speak out loud — the timer is running.</span>';
  S60.iv = setInterval(() => {
    const now = performance.now(), el = (now - S60.t0) / 1000;
    if (listener.lastHeard) S60.longest = Math.max(S60.longest, (now - listener.lastHeard) / 1000);
    setRing(Math.max(0, S60.dur - el));
    if (el >= S60.dur) endChallenge();
  }, 200);
}
function endChallenge(silent) {
  if (!S60.run) return;
  S60.run = false; clearInterval(S60.iv);
  const secs = Math.min(S60.dur, (performance.now() - S60.t0) / 1000);
  const text = listener.text;
  if (listener.active) listener.stop();
  const w = S60.voice ? wc(text) : 0;
  track({ secs, words: w, ch: secs >= 25 ? 1 : 0 });
  if (silent) return;
  setRing(S60.dur); $('#chgo').textContent = 'Go again';
  if (!S60.voice) { $('#chres').innerHTML = `<p class="mu">Done — ${Math.round(secs)} seconds of speaking. Try a new topic, or the same one again faster.</p>`; return; }
  const per60 = Math.round(w / Math.max(secs, 1) * 60);
  const fill = (text.toLowerCase().match(/\b(um+|uh+|hmm+|er+|you know)\b/g) || []).length;
  const prev = D.best.words60;
  if (S60.dur === 60 && w > prev) D.best.words60 = w;
  if (secs >= 25 && per60 > D.best.wpm) D.best.wpm = per60;
  save(); checkBadges();
  const mx = Math.max(w, prev, 1);
  $('#chres').innerHTML = `
    <div class="res"><div><b>${w}</b><small>words</small></div><div><b>${per60}</b><small>words per minute</small></div><div><b>${Math.round(S60.longest)}s</b><small>longest silence</small></div><div><b>${fill}</b><small>filler sounds</small></div></div>
    ${S60.dur === 60 ? `<div class="bar"><small>This time</small><span style="width:${w / mx * 100}%"></span><small>${w}</small></div><div class="bar"><small>Best before</small><span class="p" style="width:${prev / mx * 100}%"></span><small>${prev}</small></div>` : ''}
    <p class="mu sm">${S60.dur === 60 && w > prev && prev ? '<b>New personal best!</b> ' : ''}${S60.longest > 5 ? 'Next time, fill silences with “let me think…” instead of stopping. ' : 'Great flow — you hardly stopped! '}Around 100 words a minute feels natural in conversation.</p>`;
}

// ---------- PHRASES ----------
const P = { tab: 'repeat', cat: Object.keys(PHRASES)[0], i: 0 };
function phraseList() { return P.cat === 'My phrases' ? D.saved.map(t => [t, 'Saved from your conversations.']) : PHRASES[P.cat]; }
R.phrases = () => {
  const cats = [...Object.keys(PHRASES), ...(D.saved.length ? ['My phrases'] : [])];
  if (!cats.includes(P.cat)) P.cat = cats[0];
  const list = phraseList(); if (P.i >= list.length) P.i = 0;
  const p = list[P.i];
  return `
  <div class="wrap head"><h1>Phrases</h1><p class="mu">Ready-made English you can use today, and every sentence pattern of English — tenses, modals, “get” and more. Hear it, say it back, repeat until it comes out without thinking.</p></div>
  <div class="wrap">
    <div class="chips">${[['repeat', 'Repeat after me'], ['patterns', 'Sentence patterns'], ['life', 'Stuck? Lifelines']].map(([k, n]) => `<button data-ptab="${k}" aria-pressed="${P.tab === k}">${n}</button>`).join('')}</div>
    ${P.tab === 'patterns' ? patterns.renderPatterns() : P.tab === 'repeat' ? `
    <div class="chips">${cats.map(c => `<button data-pcat="${esc(c)}" aria-pressed="${c === P.cat}">${esc(c)}</button>`).join('')}</div>
    <div class="card">
      <span class="sm mu">${P.i + 1} / ${list.length} · ${esc(P.cat)}</span>
      <h2>${esc(p[0])}</h2><p class="mu">${esc(p[1])}</p>
      <div class="row" style="margin-top:22px">
        <button class="btn-i" data-act="plisten">${ic('play')} Listen</button>
        <button class="btn-g" data-act="pslow">Slowly</button>
        <button class="mic" data-act="pmic" aria-label="Say it yourself" ${canListen() ? '' : 'disabled'}>${ic('mic')}</button>
        <button class="btn-g" data-act="pnext">Next</button>
      </div>
      <div class="score" id="score">${canListen() ? '' : '<p class="mu sm">Voice input needs Chrome, Edge or Safari. You can still listen and repeat out loud.</p>'}</div>
    </div>` : `
    <div class="lg">${LIFELINES.map(g => `<article><h3>${esc(g[0])}</h3><p>${esc(g[1])}</p>${g[2].map(x => `<button data-say="${esc(x)}">${ic('play')}${esc(x)}</button>`).join('')}</article>`).join('')}</div>`}
  </div>`;
};
function scorePhrase(said) {
  const target = phraseList()[P.i][0], tw = target.split(/\s+/), sw = norm(said);
  let j = 0, hit = 0;
  const out = tw.map(w => { const n = norm(w)[0] || ''; const k = sw.indexOf(n, j); if (k >= 0 && k - j < 4) { j = k + 1; hit++; return `<span class="hit">${esc(w)}</span>`; } return `<span class="miss">${esc(w)}</span>`; });
  const pct = Math.round(hit / tw.length * 100);
  track({ rep: 1, words: sw.length });
  $('#score').innerHTML = `<b style="color:${pct >= 85 ? 'var(--ok)' : pct >= 60 ? 'var(--ind2)' : 'var(--cor)'}">${pct}%</b>${out.join(' ')}
    <p class="mu sm" style="margin-top:8px">${pct >= 85 ? 'Excellent! Say it once more, a little faster, then go next.' : pct >= 60 ? 'Close! Listen once more and copy the rhythm.' : 'Listen slowly, then try again.'}<br>I heard: “${esc(said)}”</p>`;
}
function phraseMic(btn) {
  if (listener.active) { listener.stop(); return; }
  stopSpeaking();
  const t0 = performance.now();
  $('#score').innerHTML = '<p class="mu">Listening… say the phrase.</p>';
  btn.classList.add('on');
  listener.start({
    lang: D.profile.accent, continuous: false,
    onText: t => { const s = $('#score'); if (s) s.innerHTML = `<p class="mu">${esc(t)}</p>`; },
    onEnd: t => { btn.classList.remove('on'); track({ secs: (performance.now() - t0) / 1000 }); if (!$('#score')) return; if (t.trim()) scorePhrase(t); else $('#score').innerHTML = '<p class="mu">I didn\'t hear anything — tap the mic and try again.</p>'; },
    onError: c => { btn.classList.remove('on'); if (c === 'not_granted') toast('Microphone is blocked. Allow it in your browser settings.'); },
  });
}

// ---------- PROGRESS & SETTINGS ----------
R.progress = () => {
  const tt = totals(), days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push([d, D.days[dkey(d)]?.s || 0]); }
  const mx = Math.max(D.profile.goal * 60, ...days.map(x => x[1]));
  const pr = D.profile, voices = englishVoices();
  return `
  <div class="wrap head"><h1>Your progress</h1><p class="mu">${streak() ? `You've spoken English ${streak()} day${streak() > 1 ? 's' : ''} in a row. Keep the chain going!` : 'Speak today to start your streak.'}</p></div>
  <div class="wrap">
    <div class="kpis"><div><b>${streak()}</b><small>day streak</small></div><div><b>${Math.round(tt.secs / 60)}</b><small>minutes spoken</small></div><div><b>${tt.words.toLocaleString()}</b><small>words spoken</small></div><div><b>${D.best.words60}</b><small>best words in 1 minute</small></div></div>
    <section class="sec"><h2>Last 7 days</h2>
      <div class="week">${days.map(([d, s], i) => `<div class="${i === 6 ? 'today' : ''}"><em>${Math.round(s / 60)}m</em><span style="height:${Math.max(2, s / mx * 100)}%"></span>${i === 6 ? 'Today' : d.toLocaleDateString('en', { weekday: 'short' })}</div>`).join('')}</div>
    </section>
    <section class="sec"><h2>Badges</h2>
      <div class="badges">${BADGES.map(b => `<div class="badge${D.badges.includes(b.id) ? ' got' : ''}"><i>${ic('star')}</i>${esc(b.name)}</div>`).join('')}</div>
    </section>
    <section class="sec"><h2>Settings</h2>
      <div class="form">
        <label class="field"><span>Your name</span><input type="text" id="s-name" value="${esc(pr.name)}" maxlength="30" autocomplete="given-name"></label>
        <label class="field"><span>Daily speaking goal</span><select id="s-goal">${[5, 10, 15, 20, 30].map(g => `<option value="${g}" ${g === pr.goal ? 'selected' : ''}>${g} minutes</option>`).join('')}</select></label>
        <label class="field"><span>Partner's English<br><small class="mu">How simple your partner speaks</small></span><select id="s-level">${[1, 2, 3].map(l => `<option value="${l}" ${l === pr.level ? 'selected' : ''}>${['', 'Very simple', 'Everyday', 'Natural and richer'][l]}</option>`).join('')}</select></label>
        <label class="field"><span>Your accent<br><small class="mu">Helps the app understand you</small></span><select id="s-accent">${[['en-IN', 'Indian English'], ['en-US', 'American English'], ['en-GB', 'British English'], ['en-AU', 'Australian English'], ['en-NG', 'Nigerian English'], ['en-PH', 'Philippine English']].map(([v, n]) => `<option value="${v}" ${v === pr.accent ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="field"><span>Partner's voice</span><select id="s-voice"><option value="">Automatic</option>${voices.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === pr.voice ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select></label>
        <label class="field"><span>Voice speed: <b id="ratev">${pr.rate.toFixed(2)}×</b></span><input type="range" id="s-rate" min="0.6" max="1.3" step="0.05" value="${pr.rate}"></label>
        <div class="field"><span>Hands-free conversations<br><small class="mu">Mic turns on by itself after your partner speaks</small></span><button class="switch" role="switch" id="s-hands" aria-checked="${pr.hands}" aria-label="Hands-free conversations"></button></div>
        <div class="field"><span>Start over<br><small class="mu">Deletes your progress on this device</small></span><button class="btn-g" data-act="reset">Reset my data</button></div>
      </div>
      <p class="privacy"><b>Privacy.</b> No account, no ads. Your progress is saved only on this device. To understand your voice, your browser's own speech service turns speech into text (for example Google in Chrome, Apple in Safari). In conversations, the text of what you say is sent to an AI service to get your partner's reply. Audio is never stored by Bolo.</p>
    </section>
  </div>`;
};
AFTER.progress = () => {
  const set = (k, v) => { D.profile[k] = v; save(); };
  $('#s-name').oninput = e => set('name', e.target.value.trim());
  $('#s-goal').onchange = e => set('goal', +e.target.value);
  $('#s-level').onchange = e => set('level', +e.target.value);
  $('#s-accent').onchange = e => set('accent', e.target.value);
  $('#s-voice').onchange = e => { set('voice', e.target.value); say('Hi! This is how I sound.'); };
  $('#s-rate').oninput = e => { set('rate', +e.target.value); $('#ratev').textContent = (+e.target.value).toFixed(2) + '×'; };
  $('#s-rate').onchange = () => say('This is my new speed.');
  $('#s-hands').onclick = e => { set('hands', !D.profile.hands); e.currentTarget.setAttribute('aria-checked', D.profile.hands); };
};

// ---------- ONBOARDING ----------
const OB = { step: 0, why: '', goal: 10, name: '' };
function onboarding() {
  const s = OB.step;
  const steps = `<div class="steps">${[0, 1, 2, 3].map(i => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>`;
  const body = [
    `<svg class="art" viewBox="0 0 260 200" aria-hidden="true"><rect x="20" y="20" width="150" height="90" rx="26" fill="#ff5a36"/><path d="M50 110v34l34-34z" fill="#ff5a36"/><path d="M60 52v30m22-42v54m22-40v26m22-34v42" stroke="#ffd23f" stroke-width="9" stroke-linecap="round"/><rect x="120" y="96" width="120" height="74" rx="24" fill="#fff"/><path d="M210 170v26l-28-26z" fill="#fff"/><circle cx="156" cy="133" r="7" fill="#23307a"/><circle cx="180" cy="133" r="7" fill="#23307a"/><circle cx="204" cy="133" r="7" fill="#23307a"/></svg>
     <h1>Speak English.<br>Don't study it.</h1><p>Bolo is for people who understand English but get stuck when they talk. No grammar lessons — just a lot of speaking, every day. Free, forever.</p>
     <button class="next" data-ob="next">Let's start</button>`,
    `<h1>What happens when you speak?</h1><p>Pick the one that sounds most like you.</p>
     <div class="choices">${['My mind goes blank', 'I translate in my head first', "I'm scared of making mistakes", "I just don't get practice"].map(x => `<button data-why="${esc(x)}" aria-pressed="${OB.why === x}">${esc(x)}</button>`).join('')}</div>
     <p class="sm">Whatever you picked — it's normal, and it goes away with practice. That's what we'll do here.</p>
     <button class="next" data-ob="next" ${OB.why ? '' : 'disabled'}>Next</button>`,
    `<h1>How much can you speak each day?</h1><p>Small and daily beats long and rare.</p>
     <div class="choices">${[[5, 'Easy — 5 minutes'], [10, 'Regular — 10 minutes'], [15, 'Serious — 15 minutes'], [20, 'Intense — 20 minutes']].map(([g, n]) => `<button data-goal="${g}" aria-pressed="${OB.goal === g}">${n}</button>`).join('')}</div>
     <button class="next" data-ob="next">Next</button>`,
    `<h1>What should your partner call you?</h1><p>Optional — it stays on this phone.</p>
     <input id="ob-name" placeholder="Your first name" maxlength="30" value="${esc(OB.name)}" autocomplete="given-name">
     <p class="sm">Tip: when the mic asks for permission, tap <b>Allow</b>. Bolo needs to hear you to help you speak.</p>
     <button class="next" data-ob="done">Start speaking</button>`,
  ][s];
  layer.innerHTML = `<div class="ob"><div>${steps}${body}</div></div>`;
  const n = $('#ob-name'); if (n) n.oninput = e => (OB.name = e.target.value);
}

// ---------- one click handler for everything ----------
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if ('close' in d) { $('#sheet')?.remove(); }
  if (d.go) { if (C) closeChat(false); go(d.go); return; }
  if (d.scene) { $('#sheet')?.remove(); openChat(d.scene); return; }
  if (d.lesson) { course.openLesson(d.lesson); return; }
  if (d.say) { say(d.say); return; }
  if (d.cat) { talkCat = d.cat; render(); return; }
  if (d.hear && C) { say(C.msgs[+d.hear].t); return; }
  if (d.tipsay && C) { say(C.msgs[+d.tipsay].tip); return; }
  if (d.tipsave && C) { saveTip(C.msgs[+d.tipsave].tip); b.textContent = 'Saved'; return; }
  if (d.savetip) { saveTip(d.savetip); b.textContent = 'Saved'; return; }
  if (d.opt && C) { const o = C.opts[+d.opt]; say(o); setStatus('Now say it your way — tap the mic'); if (C.typing) { const t = $('#typed'); if (t) { t.value = o.replace(/…$/, ' '); t.focus(); } } return; }
  if (d.dur && !S60.run) { S60.dur = +d.dur; render(); return; }
  if (d.ptab) { P.tab = d.ptab; render(); return; }
  if (d.pcat) { P.cat = d.pcat; P.i = 0; render(); return; }
  if (d.why) { OB.why = d.why; onboarding(); return; }
  if (d.goal) { OB.goal = +d.goal; onboarding(); return; }
  if (d.ob === 'next') { OB.step++; onboarding(); return; }
  if (d.ob === 'done') {
    Object.assign(D.profile, { onboarded: true, why: OB.why, goal: OB.goal, name: (OB.name || '').trim() });
    save(); layer.innerHTML = ''; render(); say(`Welcome${D.profile.name ? ', ' + D.profile.name : ''}! Let's speak some English.`); return;
  }
  switch (d.act) {
    case 'close': closeChat(false); break;
    case 'finish': closeChat(true); break;
    case 'mic': if (listener.active) listener.stop(); else if (!C.busy) listenNow(); break;
    case 'kbd': C.typing = !C.typing; drawDock(); if (C.typing) $('#typed')?.focus(); break;
    case 'stuck': stuck(); break;
    case 'newtopic': if (!S60.run) { S60.ti = (S60.ti + 1 + Math.floor(Math.random() * (TOPICS.length - 1))) % TOPICS.length; render(); } break;
    case 'chgo': startChallenge(); break;
    case 'review': course.openReview(); break;
    case 'gopatterns': P.tab = 'patterns'; go('phrases'); break;
    case 'plisten': say(phraseList()[P.i][0]); break;
    case 'pslow': say(phraseList()[P.i][0], { slow: true }); break;
    case 'pnext': P.i = (P.i + 1) % phraseList().length; render(); break;
    case 'pmic': phraseMic(b); break;
    case 'reset': sheet(`<h2>Reset everything?</h2><p class="mu" style="margin:10px 0 20px">Your streak, minutes, badges and saved phrases on this device will be deleted. This can't be undone.</p><div class="row"><button class="btn-p" data-act="reset-yes">Yes, delete my data</button><button class="btn-g" data-close>Cancel</button></div>`); break;
    case 'reset-yes': D = structuredClone(DEF); save(); layer.innerHTML = ''; OB.step = 0; onboarding(); break;
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#sheet')) $('#sheet').remove(); else if (C) closeChat(false); } });

// ---------- install as an app ----------
let deferredInstall = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; $('#installSide').hidden = false; const h = $('#installHome'); if (h) h.hidden = false; });
document.addEventListener('click', async e => {
  if (!e.target.closest('#installSide,#installHome') || !deferredInstall) return;
  deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null;
  $('#installSide').hidden = true; const h = $('#installHome'); if (h) h.hidden = true;
});
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.claude) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ---------- course ----------
const course = setupCourse({ $, esc, ic, say, stopSpeaking, listener, canListen, track, toast, openChat, compare, dkey, save, D: () => D, rerender: () => render() });
R.course = course.renderCourse;
const patterns = setupPatterns({ $, esc, ic, say, stopSpeaking, listener, canListen, track, toast, compare, dkey, save, D: () => D });
AFTER.phrases = () => patterns.bindList();

// ---------- start ----------
render();
if (!D.profile.onboarded) onboarding();
