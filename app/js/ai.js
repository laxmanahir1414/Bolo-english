// The conversation partner.
// 1. In a Claude artifact preview: Claude itself.
// 2. On your own website: /api/chat (functions/api/chat.js) which uses free AI models.
// 3. If neither is reachable: a built-in offline partner, so the app always works.

let claudeSample = null;
if (window.claude?.use) claude.use('sample').then(s => { claudeSample = s; }).catch(() => {});

let serverOk = true; // switched off for this visit after the server says it isn't there

export function systemPrompt(sc, level = 1) {
  const lvl = ['', 'Use very simple words and short sentences.', 'Use simple, everyday English.', 'Use natural everyday English, a little richer.'][level] || '';
  return `You are the speaking partner inside "Bolo", a free app for people who understand English but freeze when they try to speak it. Role-play: you are ${sc.role}. Stay in the role, warm and natural, like a real person.
Rules:
- Reply in 1 to 3 short spoken sentences, under 45 words. ${lvl}
- Always end with a question or something that invites the learner to keep talking.
- Never teach grammar, never explain rules, never say "mistake" or "correct". If you can understand them, just continue the conversation.
- The learner may mix Hindi, Hinglish or another language, or stop mid-sentence. Understand them and carry on in English.
- Only when it really helps, give ONE tip: a more natural English way to say what the learner just said, as one short sentence they can copy. If their line was fine, tip is "".
- Keep everything friendly and suitable for all ages.
Return only JSON: {"reply":"...","tip":"..."}`;
}

export function stuckPrompt(sc, lastLine) {
  return `A learner who understands English but freezes while speaking must reply to this line in a role-play (${sc.name}): "${lastLine}". Give 3 short, easy, natural things they could say next, each under 12 words. Some can be sentence starters ending with "…". Return only JSON: {"options":["...","...","..."]}`;
}

function parseJSON(t) {
  if (t && typeof t === 'object') return t;
  const m = String(t || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch (_) { return null; }
}

async function viaServer(body) {
  if (!serverOk || location.protocol === 'file:') return null;
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    if ([404, 405, 501].includes(r.status)) { serverOk = false; return null; }
    if (!r.ok) return null;
    return await r.json();
  } catch (_) { return null; } finally { clearTimeout(timer); }
}

// msgs: [{r:'ai'|'me', t}]
const toChat = msgs => msgs.map(m => ({ role: m.r === 'ai' ? 'assistant' : 'user', content: m.t.slice(0, 600) }));

export async function partnerReply(sc, msgs, level) {
  if (claudeSample) {
    try {
      const input = [{ role: 'user', content: systemPrompt(sc, level) + '\n\nStart the conversation.' }, ...toChat(msgs)];
      const v = parseJSON(await claudeSample.json(input, { cache: false }));
      if (v?.reply) return { reply: String(v.reply), tip: v.tip ? String(v.tip) : '', ai: true };
    } catch (e) { if (e?.code === 'not_granted') claudeSample = null; }
  }
  const v = await viaServer({ mode: 'reply', scenario: { name: sc.name, role: sc.role }, level, messages: toChat(msgs).slice(-16) });
  if (v?.reply) return { reply: String(v.reply), tip: v.tip ? String(v.tip) : '', ai: true };
  return { ...offlineReply(sc, msgs), ai: false };
}

export async function stuckOptions(sc, msgs) {
  const last = [...msgs].reverse().find(m => m.r === 'ai')?.t || sc.open;
  if (claudeSample) {
    try { const v = parseJSON(await claudeSample.json(stuckPrompt(sc, last), { cache: false })); if (v?.options?.length) return v.options.map(String).slice(0, 3); } catch (_) {}
  }
  const v = await viaServer({ mode: 'stuck', scenario: { name: sc.name, role: sc.role }, last });
  if (v?.options?.length) return v.options.map(String).slice(0, 3);
  return offlineStarters(last);
}

// ---------- offline partner ----------
const REACT = ['Oh, nice!', 'I see.', "That's interesting!", 'Got it.', 'Okay, great.', 'Oh, really?', 'Nice, thanks for telling me.'];
const pick = a => a[Math.floor(Math.random() * a.length)];

function offlineReply(sc, msgs) {
  const mine = msgs.filter(m => m.r === 'me');
  const last = mine[mine.length - 1]?.t || '';
  const words = (last.match(/\S+/g) || []).length;
  if (/[\u0900-\u0DFF]/.test(last)) return { reply: "No problem! Try saying it in English — even simple words are fine. I'll understand.", tip: '' };
  if (words > 0 && words < 4 && mine.length > 1 && !msgs[msgs.length - 2]?.more) {
    const r = { reply: pick(['Can you tell me a little more?', 'Oh? Why is that?', 'Interesting — can you explain a bit more?']), tip: '' };
    r.more = true; return r;
  }
  const asked = msgs.filter(m => m.r === 'ai' && !m.more).length - 1; // minus the opening line
  if (asked >= sc.qs.length) return { reply: "It was really nice talking to you! You did great. Tap “Finish” to see your summary, or keep talking if you like.", tip: '' };
  return { reply: `${pick(REACT)} ${sc.qs[asked]}`, tip: '' };
}

function offlineStarters(last) {
  if (/\?$/.test(last.trim()) && /^(do|did|are|is|have|can|would|will)\b/i.test(last.trim())) return ['Yes, I… ', 'No, not really. I…', 'Hmm, sometimes. I…'];
  return ['Let me think… I would say…', 'To be honest, I…', 'In my case, I…'];
}
