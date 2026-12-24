// Sentence Patterns: browse every tense, modal, phrasal modal, "get"…
// and practise each one by speaking: hear → say → then say it from Hindi.
import { PCATS, PATTERNS } from './patterns-data.js';

export function setupPatterns(ctx) {
  const { $, esc, ic, say, stopSpeaking, listener, canListen, track, toast, compare, dkey } = ctx;
  const D = () => ctx.D();
  const best = () => (D().pat ||= {});
  const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return dkey(d); };
  const wc = s => (String(s).trim().match(/[\p{L}']+/gu) || []).length;
  const F = { cat: 'Tenses', q: '' };

  // ---------- list (inside the Phrases screen) ----------
  function cardsHTML() {
    const q = F.q.trim().toLowerCase();
    const list = PATTERNS.filter(p => q
      ? (p.name + ' ' + p.hi + ' ' + p.form + ' ' + p.ex.map(e => e[0] + ' ' + e[1]).join(' ')).toLowerCase().includes(q)
      : p.cat === F.cat);
    if (!list.length) return `<p class="mu">Nothing found for “${esc(F.q)}”. Try “had”, “get”, “would”, “काश”…</p>`;
    return list.map(p => {
      const b = best()[p.id];
      return `<button class="pcard" data-pat="${p.id}"><span class="sm mu">${esc(p.cat)}</span><h3>${esc(p.name)}</h3><span class="hi">${esc(p.hi)}</span>
        <span class="ex">“${esc(p.ex[0][0])}”</span>${b != null ? `<span class="pbest${b >= 4 ? ' ok' : ''}">${b >= 4 ? ic('check') : ''} ${b}/5 from Hindi</span>` : ''}</button>`;
    }).join('');
  }
  function renderPatterns() {
    const done = Object.values(best()).filter(v => v >= 4).length;
    return `
      <div class="pintro"><div><h2>Sentence patterns <span class="hi">· वाक्यों के ढाँचे</span></h2>
        <p class="mu">Every tense, modal, “have to”, “used to”, every use of “get” and more — ${PATTERNS.length} patterns, ${PATTERNS.length * 5} real sentences. Don't study the rule: hear the sentences, say them, then say them from Hindi.</p></div>
        <div class="pstat"><b>${done}</b><small>of ${PATTERNS.length} mastered</small></div></div>
      <input class="psearch" id="psearch" type="search" placeholder="Search: had been, get, would, काश, करवाना…" value="${esc(F.q)}" autocomplete="off">
      <div class="chips" id="pcats">${PCATS.map(([c, h]) => `<button data-pc="${esc(c)}" aria-pressed="${!F.q && c === F.cat}" title="${esc(h)}">${esc(c)}</button>`).join('')}</div>
      <div class="pgrid" id="pgrid">${cardsHTML()}</div>`;
  }
  function bindList() {
    const s = $('#psearch'); if (!s) return;
    s.oninput = () => { F.q = s.value; $('#pgrid').innerHTML = cardsHTML(); document.querySelectorAll('[data-pc]').forEach(b => b.setAttribute('aria-pressed', !F.q && b.dataset.pc === F.cat)); };
  }
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-pc]');
    if (c) { F.cat = c.dataset.pc; F.q = ''; const s = $('#psearch'); if (s) s.value = ''; $('#pgrid').innerHTML = cardsHTML(); document.querySelectorAll('[data-pc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pc === F.cat)); return; }
    const p = e.target.closest('[data-pat]');
    if (p) open(p.dataset.pat);
  });

  // ---------- detail + practice ----------
  let S = null;
  const host = document.createElement('div'); host.id = 'patLayer'; document.body.appendChild(host);

  function open(id) {
    const p = PATTERNS.find(x => x.id === id); if (!p) return;
    S = { p, mode: 'learn', res: {}, qi: 0, qres: {}, qshow: false, hiOn: true };
    document.body.style.overflow = 'hidden';
    draw();
  }
  function close() {
    if (listener.active) listener.stop(); stopSpeaking();
    S = null; host.innerHTML = ''; document.body.style.overflow = '';
    const g = $('#pgrid'); if (g) g.innerHTML = cardsHTML();
  }
  function neighbour(dir) {
    const i = PATTERNS.indexOf(S.p), n = PATTERNS[(i + dir + PATTERNS.length) % PATTERNS.length];
    open(n.id);
  }

  function draw() {
    const p = S.p;
    const body = S.mode === 'learn' ? learnHTML() : S.mode === 'quiz' ? quizHTML() : doneHTML();
    host.innerHTML = `<div class="lp pv" role="dialog" aria-label="${esc(p.name)}" style="--sc:var(--ind2)">
      <header><button class="icon" data-pv="close" aria-label="Close">${ic('x')}</button>
        <div class="ttl"><span class="kicker">${esc(p.cat)}</span></div>
        ${S.mode === 'quiz' ? `<span class="sm mu">${S.qi + 1}/5</span>` : ''}</header>
      <div class="lbody"><div class="lin">${body}</div></div>
      <footer>${S.mode === 'learn'
        ? `<button class="btn-g" data-pv="prev" aria-label="Previous pattern">${ic('back')}</button><button class="btn-p big" data-pv="quiz">Say them from Hindi</button><button class="btn-g" data-pv="next" aria-label="Next pattern" style="transform:scaleX(-1)">${ic('back')}</button>`
        : S.mode === 'quiz'
          ? `<button class="btn-g" data-pv="learn">Back to sentences</button><button class="btn-p big" data-pv="qnext" ${S.qres[S.qi] ? '' : 'disabled'}>${S.qi < 4 ? 'Next' : 'See result'}</button>`
          : `<button class="btn-g" data-pv="learn">Practise again</button><button class="btn-p big" data-pv="next">Next pattern</button>`}</footer>
    </div>`;
  }

  function learnHTML() {
    const p = S.p;
    return `<h2>${esc(p.name)} <span class="hi">· ${esc(p.hi)}</span></h2>
      <p class="tipbox hi">${esc(p.when)}</p>
      <div class="frame"><span class="mu sm">Shape of the sentence</span><h3 class="pform">${esc(p.form)}</h3></div>
      <div class="row" style="justify-content:space-between"><b>Hear each sentence, then say it</b><button class="btn-g sm" data-pv="playall">${ic('play')} Play all</button></div>
      <div class="exs">${p.ex.map(([en, hi], i) => `
        <div class="exr" id="ex${i}"><div class="ext"><b>${esc(en)}</b><span class="hi">${esc(hi)}</span><div class="score sm" id="exs${i}">${S.res[i] ? S.res[i].html : ''}</div></div>
          <div class="exb"><button class="icon btn-g" data-pv="hear:${i}" aria-label="Hear">${ic('play')}</button>
          <button class="mic sm-mic" data-pv="say:${i}" aria-label="Say it">${ic('mic')}</button></div></div>`).join('')}</div>
      <p class="sm mu">Now make your own: change one word in any sentence and say it out loud — that's how children learn patterns.</p>`;
  }
  function quizHTML() {
    const [en, hi] = S.p.ex[S.qi], r = S.qres[S.qi];
    return `<h2>Say it in English <span class="hi">· English में बोलिए</span></h2>
      <p class="mu">Pattern: <b>${esc(S.p.name)}</b> — ${esc(S.p.form)}</p>
      <div class="dots5">${S.p.ex.map((_, i) => `<i class="${S.qres[i] ? (S.qres[i].ok ? 'ok' : 'bad') : i === S.qi ? 'cur' : ''}"></i>`).join('')}</div>
      <div class="chunk"><p class="sm mu">यह English में कैसे कहेंगे?</p><h3 class="hi big">${esc(hi)}</h3>
        ${r || S.qshow ? `<p class="ans">${esc(en)} <button class="btn-g sm" data-say="${esc(en)}">${ic('play')}</button></p>` : ''}
        <div class="row"><button class="mic" data-pv="qmic" aria-label="Say it in English">${ic('mic')}</button>${r ? '' : `<button class="btn-g" data-pv="qshow">Show answer</button>`}${canListen() ? '' : `<button class="btn-g" data-pv="qself">I said it</button>`}</div>
        <div class="score" id="qsc">${r ? r.html : ''}</div></div>`;
  }
  function doneHTML() {
    const ok = Object.values(S.qres).filter(r => r.ok).length;
    return `<div class="celebrate"><b>${ok}/5</b><h2>${ok >= 4 ? 'Pattern mastered!' : ok >= 2 ? 'Getting there!' : 'Good start!'}</h2>
      <p>${ok >= 4 ? 'You can say these from memory now.' : 'Practise the sentences once more, then try again — it gets easier each time.'}</p>
      <button class="btn-s" data-pv="save">Add these 5 to my daily review</button>
      <p class="sm mu">They will come back in your Course review after 1, 3, 7, 14 and 30 days.</p></div>`;
  }

  function mic(btn, onDone, onLive) {
    if (listener.active) { listener.stop(); return; }
    if (!canListen()) { toast('Voice input needs Chrome, Edge or Safari.'); return; }
    stopSpeaking();
    const t0 = performance.now(); btn.classList.add('on');
    listener.start({
      lang: D().profile.accent, continuous: false,
      onText: t => onLive?.(t),
      onEnd: t => { btn.classList.remove('on'); track({ secs: (performance.now() - t0) / 1000, words: wc(t), rep: t ? 1 : 0 }); onDone(t.trim()); },
      onError: c => { btn.classList.remove('on'); if (c === 'not_granted') toast('Microphone is blocked. Allow it in your browser settings.'); },
    });
  }
  async function playAll() {
    const tok = (S.tok = Symbol());
    for (let i = 0; i < 5; i++) {
      if (!S || S.tok !== tok) return;
      host.querySelectorAll('.exr').forEach(x => x.classList.remove('on')); host.querySelector('#ex' + i)?.classList.add('on');
      await say(S.p.ex[i][0]);
    }
    host.querySelectorAll('.exr').forEach(x => x.classList.remove('on'));
  }

  host.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !S) return;
    if (b.dataset.say) { say(b.dataset.say); return; }
    const [a, arg] = (b.dataset.pv || '').split(':'); if (!a) return;
    switch (a) {
      case 'close': close(); break;
      case 'prev': neighbour(-1); break;
      case 'next': neighbour(1); break;
      case 'playall': playAll(); break;
      case 'hear': S.tok = null; say(S.p.ex[+arg][0]); break;
      case 'say': mic(b, t => { if (!t) return; S.res[+arg] = compare(S.p.ex[+arg][0], t); const el = host.querySelector('#exs' + arg); if (el) el.innerHTML = S.res[+arg].html; }, t => { const el = host.querySelector('#exs' + arg); if (el) el.textContent = t; }); break;
      case 'quiz': S.tok = null; stopSpeaking(); S.mode = 'quiz'; S.qi = 0; S.qres = {}; S.qshow = false; draw(); break;
      case 'learn': S.mode = 'learn'; draw(); break;
      case 'qmic': mic(b, t => { if (!t) return; const r = compare(S.p.ex[S.qi][0], t); r.ok = r.pct >= 70; S.qres[S.qi] = r; draw(); }, t => { const el = host.querySelector('#qsc'); if (el) el.textContent = t; }); break;
      case 'qshow': S.qshow = true; S.qres[S.qi] = { ok: false, html: '<p class="mu">Now say it out loud once.</p>' }; say(S.p.ex[S.qi][0]); draw(); break;
      case 'qself': S.qshow = true; S.qres[S.qi] = { ok: true, html: '<p class="okmsg">Check it against the answer above.</p>' }; draw(); break;
      case 'qnext':
        if (S.qi < 4) { S.qi++; S.qshow = false; draw(); break; }
        { const ok = Object.values(S.qres).filter(r => r.ok).length; best()[S.p.id] = Math.max(best()[S.p.id] ?? 0, ok); ctx.save(); }
        S.mode = 'done'; draw(); break;
      case 'save': {
        const srs = ((D().course ||= { done: {}, srs: {} }).srs);
        let n = 0; for (const [en, hi] of S.p.ex) if (!srs[en]) { srs[en] = { hi, b: 0, due: addDays(1) }; n++; }
        ctx.save(); toast(n ? `${n} sentences added to your daily review` : 'Already in your review'); b.disabled = true; break;
      }
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S) close(); });

  return { renderPatterns, bindList, open };
}
