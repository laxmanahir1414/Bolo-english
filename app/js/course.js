// Course screen ("Bolo Path") and the step-by-step lesson player.
import { STAGES, LESSONS, PRINCIPLES } from './course-data.js';

const SRS_GAPS = [1, 3, 7, 14, 30]; // days until the next review, per box

export function setupCourse(ctx) {
  const { $, esc, ic, say, stopSpeaking, listener, canListen, track, toast, openChat, compare, dkey } = ctx;
  const D = () => ctx.D();
  const C = () => (D().course ||= { done: {}, srs: {} });
  const today = () => dkey(new Date());
  const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return dkey(d); };
  const wc = s => (String(s).trim().match(/[\p{L}']+/gu) || []).length;

  const isDone = l => !!C().done[l.id];
  const doneCount = () => LESSONS.filter(isDone).length;
  const nextLesson = () => LESSONS.find(l => !isDone(l)) || null;
  const unlocked = l => l.day === 1 || isDone(LESSONS[l.day - 2]);
  const dueItems = () => Object.entries(C().srs).filter(([, v]) => v.due <= today()).map(([en, v]) => ({ en, ...v }));
  const doneToday = () => Object.values(C().done).filter(d => d === today()).length;

  // ---------- course page ----------
  function renderCourse() {
    const n = doneCount(), nx = nextLesson(), due = dueItems().length;
    const st = STAGES[(nx || LESSONS[29]).stage - 1];
    return `
    <section class="chero" style="--sc:${st.color}"><div class="wrap">
      <span class="sm">Bolo Path · 30-day speaking course for Hindi speakers</span>
      <h1>Learn to speak the way a child does.</h1>
      <p>सुनो → नकल करो → छोटे टुकड़े जोड़ो → बोलो। No grammar rules. 15 minutes a day.</p>
      <div class="cprog"><span style="width:${n / LESSONS.length * 100}%"></span></div>
      <p class="sm"><b>${n} of ${LESSONS.length}</b> days done${n ? ' — keep going!' : ''}</p>
      ${nx ? `<div class="today">
        <div><span class="sm">Day ${nx.day} · Stage ${nx.stage}: ${esc(st.en)}</span><h2>${esc(nx.title)}</h2><p>${esc(nx.can)}<br><span class="hi">${esc(nx.hiGoal)}</span></p></div>
        <div class="row" style="justify-content:flex-start">
          <button class="btn-p big" data-lesson="${nx.id}">${doneToday() ? 'Do one more lesson' : "Start today's lesson"}</button>
          ${due ? `<button class="btn-s" data-act="review">Review ${due} phrase${due > 1 ? 's' : ''}</button>` : ''}
        </div></div>` : `<div class="today"><div><h2>You finished all 30 days!</h2><p>Keep your phrases alive with daily review, and keep talking in Talk and Speak 60.</p></div>${due ? `<button class="btn-s" data-act="review">Review ${due} phrases</button>` : ''}</div>`}
    </div></section>
    <div class="wrap">
      <section class="sec promise">
        <h2>Our honest promise <span class="hi">· हमारा वादा</span></h2>
        <p>No app can truthfully guarantee fluency in 30 days — anyone who says so is selling. What Bolo guarantees is <b>the practice that makes speaking easier</b>: finish one lesson a day and in 30 days you will have said <b>150 everyday phrases</b> out loud, built <b>120 of your own sentences</b>, answered <b>90 questions about your life</b> and held <b>30 real conversations</b> — with nobody laughing at a mistake.</p>
        <p class="hi">कोई भी ऐप 30 दिन में धाराप्रवाह बोलने की सच्ची गारंटी नहीं दे सकता। हम गारंटी देते हैं अभ्यास की: रोज़ एक पाठ, और 30 दिन में आप सैकड़ों वाक्य ख़ुद बोल चुके होंगे।</p>
      </section>
      ${STAGES.map(s => `
      <section class="stage" style="--sc:${s.color}">
        <header><b>Stage ${s.n}</b><h2>${esc(s.en)} <span class="hi">· ${esc(s.hi)}</span></h2><p>${esc(s.baby)}</p></header>
        <ol class="path">${LESSONS.filter(l => l.stage === s.n).map((l, i) => {
          const done = isDone(l), open = unlocked(l), cur = nx && nx.id === l.id;
          return `<li class="${done ? 'done' : cur ? 'cur' : open ? '' : 'lock'}" style="--x:${[0, 1, 2, 1, 0][i]}">
            <button data-lesson="${l.id}" ${open ? '' : 'disabled'} aria-label="Day ${l.day}: ${esc(l.title)}">${done ? ic('check') : l.day}</button>
            <div><b>${esc(l.title)}</b><span class="sm mu">${esc(l.can)}</span>${l.sound ? `<span class="tag">Sound: ${esc(l.sound.name)}</span>` : ''}</div></li>`;
        }).join('')}</ol>
      </section>`).join('')}
      <section class="sec"><h2>Why this works <span class="hi">· यह तरीका क्यों काम करता है</span></h2>
        <div class="why">${PRINCIPLES.map(([en, hi, txt], i) => `<article><span class="num">${i + 1}</span><h3>${esc(en)}</h3><p class="hi">${esc(hi)}</p><p>${esc(txt)}</p></article>`).join('')}</div>
      </section>
    </div>`;
  }

  // ---------- lesson player ----------
  let S = null;
  const host = document.createElement('div'); host.id = 'lessonLayer'; document.body.appendChild(host);

  function openLesson(id) {
    const l = LESSONS.find(x => x.id === id); if (!l || !unlocked(l)) return;
    const rev = dueItems().slice(0, 5);
    const steps = ['listen', ...(l.sound ? ['sound'] : []), 'chunks', 'build', 'answer', 'talk', ...(rev.length ? ['review'] : []), 'mission'];
    S = { l, steps, i: 0, played: false, show: false, gist: false, ci: 0, cres: {}, fi: 0, fres: {}, qi: 0, qres: {}, sres: {}, replies: 0, rev, ri: 0, rres: {}, rshow: false, words: 0 };
    document.body.style.overflow = 'hidden';
    draw();
  }
  function openReview() {
    const rev = dueItems().slice(0, 10); if (!rev.length) return;
    S = { l: null, steps: ['review', 'revdone'], i: 0, rev, ri: 0, rres: {}, rshow: false, words: 0 };
    document.body.style.overflow = 'hidden';
    draw();
  }
  function close() {
    if (listener.active) listener.stop();
    stopSpeaking(); S = null; host.innerHTML = ''; document.body.style.overflow = '';
    ctx.rerender();
  }

  const STEP_NAME = { listen: ['Just listen', 'सिर्फ़ सुनिए'], sound: ['Sound focus', 'आवाज़ पर ध्यान'], chunks: ['Copy the phrases', 'वाक्यांश दोहराइए'], build: ['Swap one word', 'एक शब्द बदलिए'], answer: ['About you', 'आपके बारे में'], talk: ['Real conversation', 'असली बातचीत'], review: ['Remember', 'याद कीजिए'], mission: ["Today's mission", 'आज का मिशन'], revdone: ['Done', 'हो गया'] };

  function canContinue() {
    const s = S.steps[S.i];
    if (s === 'listen') return S.played;
    if (s === 'chunks') return Object.keys(S.cres).length >= S.l.chunks.length;
    if (s === 'build') return Object.keys(S.fres).length >= S.l.frame.fills.length;
    if (s === 'answer') return Object.keys(S.qres).length >= 1;
    if (s === 'talk') return S.replies >= 1;
    if (s === 'review') return Object.keys(S.rres).length >= S.rev.length;
    return true;
  }

  function draw() {
    if (!S) return;
    const s = S.steps[S.i], [en, hi] = STEP_NAME[s];
    const st = S.l ? STAGES[S.l.stage - 1] : STAGES[0];
    host.innerHTML = `<div class="lp" role="dialog" aria-label="${S.l ? 'Day ' + S.l.day + ' lesson' : 'Review'}" style="--sc:${st.color}">
      <header><button class="icon" data-l="close" aria-label="Close lesson">${ic('x')}</button>
        <div class="pbar"><span style="width:${(S.i / S.steps.length) * 100}%"></span></div>
        <span class="sm mu">${S.i + 1}/${S.steps.length}</span></header>
      <div class="lbody"><div class="lin">
        <span class="kicker">${S.l ? `Day ${S.l.day} · ${esc(S.l.title)}` : 'Daily review'}</span>
        <h2>${en} <span class="hi">· ${hi}</span></h2>
        ${BODY[s]()}
      </div></div>
      <footer>${s === 'mission' ? `<button class="btn-p big" data-l="finish">Finish Day ${S.l.day}</button>` : s === 'revdone' ? `<button class="btn-p big" data-l="close">Done</button>` :
        `<button class="btn-g" data-l="skip">Skip</button><button class="btn-p big" data-l="next" ${canContinue() ? '' : 'disabled'}>Continue</button>`}</footer>
    </div>`;
    host.querySelector('.lbody').scrollTop = 0;
  }
  const refreshFooter = () => { const b = host.querySelector('[data-l=next]'); if (b) b.disabled = !canContinue(); };

  // generic mic helper
  function mic(btn, onDone, onLive) {
    if (listener.active) { listener.stop(); return; }
    if (!canListen()) { toast('Voice input needs Chrome, Edge or Safari. Speak out loud anyway, then tap “I said it”.'); return; }
    stopSpeaking();
    const t0 = performance.now();
    btn.classList.add('on');
    listener.start({
      lang: D().profile.accent, continuous: false,
      onText: t => onLive?.(t),
      onEnd: t => { btn.classList.remove('on'); track({ secs: (performance.now() - t0) / 1000, words: wc(t) }); S && (S.words += wc(t)); onDone(t.trim()); },
      onError: c => { btn.classList.remove('on'); if (c === 'not_granted') toast('Microphone is blocked. Allow it in your browser settings.'); },
    });
  }
  const micBtn = (act, label = 'Speak') => `<button class="mic" data-l="${act}" aria-label="${label}">${ic('mic')}</button>`;
  const noMic = act => canListen() ? '' : `<button class="btn-g" data-l="${act}">I said it out loud</button>`;

  const BODY = {
    listen() {
      const l = S.l;
      return `<p class="lead">Babies listen for months before they speak. Listen to this conversation <b>twice</b> before you read it.</p>
        <p class="hi">पहले दो बार सिर्फ़ सुनिए। समझ न आए तो भी ठीक है — दिमाग़ आवाज़ें पकड़ रहा है।</p>
        <div class="row lrow"><button class="playbig" data-l="play" aria-label="Play conversation">${ic('play')}</button><button class="btn-g" data-l="playslow">Play slowly</button></div>
        <div class="dlg${S.show ? '' : ' blur'}">${l.listen.lines.map(([w, t], i) => `<div class="dl ${w === 'A' ? 'a' : 'b'}" id="dl${i}"><span>${w === 'A' ? 'A' : 'B'}</span>${esc(t)}</div>`).join('')}</div>
        <div class="row" style="justify-content:flex-start">
          <button class="btn-g" data-l="show" ${S.played ? '' : 'disabled'}>${S.show ? 'Hide words' : 'Show words'}</button>
          <button class="btn-g" data-l="gist">${S.gist ? 'Hide Hindi' : 'Hindi meaning'}</button></div>
        ${S.gist ? `<p class="gist hi">${esc(l.listen.gist)}</p>` : ''}`;
    },
    sound() {
      const s = S.l.sound;
      return `<p class="lead">English has a few sounds Hindi doesn't. Hear the difference, then say both words.</p>
        <p class="tipbox hi">${esc(s.hi)}</p>
        <div class="pairs">${s.pairs.map((p, i) => `<div class="pair"><button data-say="${esc(p[0])}">${ic('play')}${esc(p[0])}</button><span class="mu">vs</span><button data-say="${esc(p[1])}">${ic('play')}${esc(p[1])}</button>
          ${micBtn('spair:' + i, 'Say both words')}<span class="res" id="sp${i}">${S.sres[i] ? S.sres[i] : ''}</span></div>`).join('')}</div>`;
    },
    chunks() {
      const l = S.l, c = l.chunks[S.ci], r = S.cres[S.ci];
      return `<p class="lead">Children learn whole pieces like “what's that?” before any grammar. Hear it, then say it — copy the rhythm.</p>
        <div class="dots5">${l.chunks.map((_, i) => `<i class="${S.cres[i] ? 'ok' : i === S.ci ? 'cur' : ''}"></i>`).join('')}</div>
        <div class="chunk"><p class="hi">${esc(c[1])}</p><h3>${esc(c[0])}</h3>
          <div class="row"><button class="btn-i" data-l="chear">${ic('play')} Listen</button><button class="btn-g" data-l="cslow">Slowly</button>${micBtn('cmic', 'Say the phrase')}${noMic('cself')}</div>
          <div class="score" id="cs">${r ? r.html : ''}</div>
          ${r ? `<div class="row"><button class="btn-g" data-l="cagain">Say it again</button>${S.ci < l.chunks.length - 1 ? `<button class="btn-i" data-l="cnext">Next phrase</button>` : ''}</div>` : ''}
        </div>`;
    },
    build() {
      const f = S.l.frame, fill = f.fills[S.fi], r = S.fres[S.fi];
      const pat = esc(f.pat).replace('___', `<mark>${esc(fill[0])}</mark>`);
      return `<p class="lead">Toddlers say “more milk, more ball, more biscuit”. Keep the frame, change one word, and say the <b>whole sentence</b>.</p>
        <div class="frame"><span class="mu sm">Frame</span><h3>${esc(f.pat).replace('___', '<u>&nbsp;___&nbsp;</u>')}</h3></div>
        <div class="dots5">${f.fills.map((_, i) => `<i class="${S.fres[i] ? 'ok' : i === S.fi ? 'cur' : ''}"></i>`).join('')}</div>
        <div class="chunk"><p class="hi">${esc(fill[1])}</p><h3>${r ? pat : `… <mark>${esc(fill[0])}</mark> …`}</h3>
          <div class="row">${micBtn('bmic', 'Say the full sentence')}${noMic('bself')}<button class="btn-g" data-l="bhear">${ic('play')} Hear the answer</button></div>
          <div class="score" id="bs">${r ? r.html : ''}</div>
          ${r && S.fi < f.fills.length - 1 ? `<div class="row"><button class="btn-i" data-l="bnext">Next word</button></div>` : ''}
        </div>`;
    },
    answer() {
      const q = S.l.qs[S.qi], r = S.qres[S.qi];
      return `<p class="lead">Now talk about <b>your</b> life. Any English is fine — short, broken, mixed with Hindi words. Just keep talking.</p>
        <div class="dots5">${S.l.qs.map((_, i) => `<i class="${S.qres[i] ? 'ok' : i === S.qi ? 'cur' : ''}"></i>`).join('')}</div>
        <div class="chunk"><h3>${esc(q)}</h3>
          <div class="row"><button class="btn-g" data-l="qhear">${ic('play')} Hear question</button>${micBtn('qmic', 'Answer')}${noMic('qself')}</div>
          <div class="score" id="qs">${r || ''}</div>
          ${r && S.qi < S.l.qs.length - 1 ? `<div class="row"><button class="btn-i" data-l="qnext">Next question</button></div>` : ''}
        </div>
        <p class="sm mu">Stuck? Use a lifeline: “Let me think…”, “Well, the thing is…”, “How can I say…”</p>`;
    },
    talk() {
      const l = S.l;
      return `<p class="lead">Babies learn best from real people talking with them. Have a short conversation and try to use today's phrases.</p>
        <div class="roleCard"><span class="sm">Your partner</span><h3>${esc(l.role.split(/,| who | asking | interviewing | helping /)[0].replace(/the learner's/g, 'your').replace(/the learner/g, 'you').replace(/^./, c => c.toUpperCase()))}</h3><p>“${esc(l.open)}”</p>
          <p class="sm">Today's phrases: ${l.chunks.slice(0, 3).map(c => `<b>${esc(c[0])}</b>`).join(' · ')}</p></div>
        <div class="row" style="justify-content:flex-start;margin-top:16px"><button class="btn-p big" data-l="talk">${S.replies ? 'Talk again' : 'Start conversation'}</button>
        ${S.replies ? `<span class="okmsg">${ic('check')} You replied ${S.replies} time${S.replies > 1 ? 's' : ''}. Great!</span>` : ''}</div>
        <p class="sm mu" style="margin-top:12px">Aim for at least 3 replies. Tap “Finish” in the chat to come back here.</p>`;
    },
    review() {
      const it = S.rev[S.ri], r = S.rres[S.ri];
      return `<p class="lead">Read the Hindi and say the English <b>from memory</b>. Pulling a phrase out of memory is what makes it stick.</p>
        <div class="dots5">${S.rev.map((_, i) => `<i class="${S.rres[i] ? (S.rres[i].ok ? 'ok' : 'bad') : i === S.ri ? 'cur' : ''}"></i>`).join('')}</div>
        <div class="chunk"><p class="sm mu">English में कैसे बोलेंगे?</p><h3 class="hi big">${esc(it.hi)}</h3>
          ${r || S.rshow ? `<p class="ans">${esc(it.en)} <button class="btn-g sm" data-say="${esc(it.en)}">${ic('play')}</button></p>` : ''}
          <div class="row">${micBtn('rmic', 'Say it in English')}${!r ? `<button class="btn-g" data-l="rshow">Show answer</button>` : ''}</div>
          <div class="score" id="rs">${r ? r.html : ''}</div>
          ${r && S.ri < S.rev.length - 1 ? `<div class="row"><button class="btn-i" data-l="rnext">Next</button></div>` : ''}
        </div>`;
    },
    mission() {
      const l = S.l;
      return `<p class="lead">A baby uses new words at home the same day. Your mission takes today's English into real life.</p>
        <div class="mission-card"><span class="sm">Real-life mission</span><p class="hi big">${esc(l.mission)}</p></div>
        <h3 style="margin-top:20px">Phrases you learned today</h3>
        <div class="learned">${l.chunks.map(c => `<button data-say="${esc(c[0])}">${ic('play')}<span><b>${esc(c[0])}</b><small class="hi">${esc(c[1])}</small></span></button>`).join('')}</div>
        <p class="sm mu">These come back for review tomorrow, then after 3, 7, 14 and 30 days.</p>`;
    },
    revdone() {
      const ok = Object.values(S.rres).filter(r => r.ok).length;
      return `<div class="celebrate"><b>${ok}/${S.rev.length}</b><p>remembered. The ones you missed come back tomorrow — that's how memory grows.</p></div>`;
    },
  };

  // ---------- actions ----------
  async function playDialog(slow) {
    const tok = (S.tok = Symbol());
    const lines = S.l.listen.lines;
    for (let i = 0; i < lines.length; i++) {
      if (!S || S.tok !== tok) return;
      host.querySelectorAll('.dl').forEach(d => d.classList.remove('on')); host.querySelector('#dl' + i)?.classList.add('on');
      await say(lines[i][1], { slow, who: lines[i][0] === 'A' ? 0 : 1 });
    }
    if (!S || S.tok !== tok) return;
    host.querySelectorAll('.dl').forEach(d => d.classList.remove('on'));
    S.plays = (S.plays || 0) + 1;
    if (!S.played) { S.played = true; draw(); } else if (S.plays === 2 && !S.show) toast('Now tap “Show words” and listen once more while reading.');
  }
  function srsUpdate(en, ok) {
    const it = C().srs[en]; if (!it) return;
    it.b = ok ? Math.min(SRS_GAPS.length - 1, it.b + 1) : 0;
    it.due = addDays(ok ? SRS_GAPS[it.b] : 1);
    ctx.save();
  }
  function finishLesson() {
    const l = S.l;
    C().done[l.id] = today();
    for (const [en, hi] of l.chunks) if (!C().srs[en]) C().srs[en] = { hi, b: 0, due: addDays(1) };
    ctx.save(); track({ lesson: 1 });
    const n = doneCount(), next = nextLesson();
    host.querySelector('.lbody').innerHTML = `<div class="lin"><div class="celebrate"><b>Day ${l.day}</b><h2>complete!</h2>
      <p>You spoke about ${S.words} words today. ${n} of 30 days done.</p><p class="hi">शाबाश! बच्चा भी ऐसे ही — रोज़ थोड़ा-थोड़ा — बोलना सीखता है।</p>
      ${next ? `<p class="sm mu">Tomorrow: Day ${next.day} — ${esc(next.title)}</p>` : '<p><b>You finished the whole course!</b></p>'}</div></div>`;
    host.querySelector('footer').innerHTML = `<button class="btn-p big" data-l="close">Back to course</button>`;
    host.querySelector('.pbar span').style.width = '100%';
    say(`Day ${l.day} complete. Well done!`);
  }

  host.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !S) return;
    const a = b.dataset.l; if (!a) return;
    const l = S.l;
    const [act, arg] = a.split(':');
    switch (act) {
      case 'close': close(); break;
      case 'next': case 'skip': if (listener.active) listener.stop(); stopSpeaking(); S.tok = null; S.i++; if (S.i >= S.steps.length) close(); else draw(); break;
      case 'finish': finishLesson(); break;
      case 'play': playDialog(false); break;
      case 'playslow': playDialog(true); break;
      case 'show': S.show = !S.show; draw(); break;
      case 'gist': S.gist = !S.gist; draw(); break;
      case 'spair': {
        const p = l.sound.pairs[+arg];
        mic(b, t => { const w = t.toLowerCase(); const ok = w.includes(p[0]) && w.includes(p[1]); S.sres[+arg] = ok ? '✓ Clear!' : `Heard: “${esc(t || '…')}” — try again, slowly`; const el = host.querySelector('#sp' + arg); if (el) el.innerHTML = S.sres[+arg]; });
        break;
      }
      case 'chear': say(l.chunks[S.ci][0]); break;
      case 'cslow': say(l.chunks[S.ci][0], { slow: true }); break;
      case 'cmic': mic(b, t => { if (!t) return; S.cres[S.ci] = compare(l.chunks[S.ci][0], t); draw(); refreshFooter(); }, t => { const el = host.querySelector('#cs'); if (el) el.textContent = t; }); break;
      case 'cself': S.cres[S.ci] = { pct: 100, html: '<p class="okmsg">Great — say it two more times!</p>' }; draw(); break;
      case 'cagain': delete S.cres[S.ci]; draw(); break;
      case 'cnext': S.ci++; draw(); break;
      case 'bhear': say(l.frame.pat.replace('___', l.frame.fills[S.fi][0])); break;
      case 'bmic': {
        const target = l.frame.pat.replace('___', l.frame.fills[S.fi][0]);
        mic(b, t => { if (!t) return; S.fres[S.fi] = compare(target, t); draw(); }, t => { const el = host.querySelector('#bs'); if (el) el.textContent = t; });
        break;
      }
      case 'bself': S.fres[S.fi] = { pct: 100, html: `<p class="okmsg">Great! The sentence: <b>${esc(l.frame.pat.replace('___', l.frame.fills[S.fi][0]))}</b></p>` }; draw(); break;
      case 'bnext': S.fi++; draw(); break;
      case 'qhear': say(l.qs[S.qi]); break;
      case 'qmic': mic(b, t => {
        if (!t) return;
        const n = wc(t);
        S.qres[S.qi] = `<p>“${esc(t)}”</p><p class="okmsg">${n >= 12 ? `Wonderful — ${n} words!` : n >= 4 ? `Good — ${n} words. Next time add one more detail.` : `You started — that's the hardest part! Try adding “because…”.`}</p>`;
        draw();
      }, t => { const el = host.querySelector('#qs'); if (el) el.textContent = t; }); break;
      case 'qself': S.qres[S.qi] = '<p class="okmsg">Great — speaking out loud is what counts.</p>'; draw(); break;
      case 'qnext': S.qi++; draw(); break;
      case 'talk':
        openChat({ id: 'lesson-' + l.id, name: `Day ${l.day}: ${l.title}`, role: l.role, open: l.open, qs: l.qs }, {
          onDone: n => { if (!S) return; S.replies = Math.max(S.replies, n); draw(); },
        });
        break;
      case 'rmic': {
        const it = S.rev[S.ri];
        mic(b, t => { if (!t) return; const r = compare(it.en, t); r.ok = r.pct >= 70; S.rres[S.ri] = r; srsUpdate(it.en, r.ok); draw(); }, t => { const el = host.querySelector('#rs'); if (el) el.textContent = t; });
        break;
      }
      case 'rshow': { const it = S.rev[S.ri]; S.rshow = true; S.rres[S.ri] = { ok: false, html: '<p class="mu">No problem — say it out loud now. It will come back tomorrow.</p>' }; srsUpdate(it.en, false); say(it.en); draw(); break; }
      case 'rnext': S.ri++; S.rshow = false; draw(); break;
    }
    refreshFooter();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S && !document.querySelector('.chat')) close(); });

  return { renderCourse, openLesson, openReview, nextLesson, doneCount, doneToday, dueItems };
}
