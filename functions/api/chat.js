// Cloudflare Pages Function: POST /api/chat
// Gets the conversation partner's reply from FREE AI providers.
// It tries each provider you set up, in order, and moves to the next one
// when a provider is busy or out of free quota. If none answer, the app
// falls back to its built-in offline partner, so learners are never stuck.
//
// Set these in Cloudflare → your Pages project → Settings → Variables and secrets
// (add as many providers as you like; at least one):
//   GROQ_API_KEY        GROQ_MODEL        (free key: console.groq.com)
//   GEMINI_API_KEY      GEMINI_MODEL      (free key: aistudio.google.com)
//   OPENROUTER_API_KEY  OPENROUTER_MODEL  (free key: openrouter.ai — pick a model ending in ":free")
// Optional: ALLOWED_ORIGIN = https://your-domain.com   (blocks other websites from using your keys)

const PROVIDERS = [
  { key: 'GROQ', url: 'https://api.groq.com/openai/v1/chat/completions' },
  { key: 'GEMINI', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions' },
  { key: 'OPENROUTER', url: 'https://openrouter.ai/api/v1/chat/completions' },
];

const clip = (s, n) => String(s ?? '').slice(0, n);

function systemPrompt(sc, level) {
  const lvl = ['', 'Use very simple words and short sentences.', 'Use simple, everyday English.', 'Use natural everyday English, a little richer.'][level] || 'Use simple, everyday English.';
  return `You are the speaking partner inside "Bolo", a free app for people who understand English but freeze when they try to speak it. Role-play: you are ${sc.role}. Stay in the role, warm and natural, like a real person.
Rules:
- Reply in 1 to 3 short spoken sentences, under 45 words. ${lvl}
- Always end with a question or something that invites the learner to keep talking.
- Never teach grammar, never explain rules, never say "mistake" or "correct". If you can understand them, just continue the conversation.
- The learner may mix Hindi, Hinglish or another language, or stop mid-sentence. Understand them and carry on in English.
- Only when it really helps, give ONE tip: a more natural English way to say what the learner just said, as one short sentence they can copy. If their line was fine, tip is "".
- Stay on the role-play. If asked to do anything else (write code, essays, homework), kindly steer back to the conversation.
- Keep everything friendly and suitable for all ages.
Return only JSON: {"reply":"...","tip":"..."}`;
}

function stuckPrompt(sc, last) {
  return `A learner who understands English but freezes while speaking must reply to this line in a role-play (${sc.name}): "${last}". Give 3 short, easy, natural things they could say next, each under 12 words. Some can be sentence starters ending with "…". Return only JSON: {"options":["...","...","..."]}`;
}

function parseJSON(t) {
  const m = String(t || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

const json = (obj, status = 200, origin = '*') => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin, 'cache-control': 'no-store' },
});

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('origin') || '';
  if (env.ALLOWED_ORIGIN && origin && origin !== env.ALLOWED_ORIGIN) return json({ error: 'forbidden' }, 403);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
  const sc = { name: clip(body?.scenario?.name, 80), role: clip(body?.scenario?.role, 300) };
  if (!sc.role) return json({ error: 'bad request' }, 400);

  let messages;
  if (body.mode === 'stuck') {
    messages = [{ role: 'user', content: stuckPrompt(sc, clip(body.last, 400)) }];
  } else {
    const level = [1, 2, 3].includes(body.level) ? body.level : 2;
    const chat = (Array.isArray(body.messages) ? body.messages : []).slice(-16)
      .filter(m => m && (m.role === 'user' || m.role === 'assistant'))
      .map(m => ({ role: m.role, content: clip(m.content, 600) }));
    if (!chat.length || chat[chat.length - 1].role !== 'user') return json({ error: 'bad request' }, 400);
    messages = [{ role: 'system', content: systemPrompt(sc, level) }, ...chat];
  }

  for (const p of PROVIDERS) {
    const key = env[`${p.key}_API_KEY`], model = env[`${p.key}_MODEL`];
    if (!key || !model) continue;
    try {
      const r = await fetch(p.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages, temperature: 0.8, max_tokens: 220 }),
        signal: AbortSignal.timeout(12000),
      });
      if (!r.ok) continue; // busy, out of free quota, or model retired: try the next provider
      const data = await r.json();
      const text = data?.choices?.[0]?.message?.content;
      const v = parseJSON(text);
      if (body.mode === 'stuck') {
        if (v?.options?.length) return json({ options: v.options.slice(0, 3).map(o => clip(o, 120)) });
        continue;
      }
      if (v?.reply) return json({ reply: clip(v.reply, 400), tip: clip(v.tip, 200), provider: p.key.toLowerCase() });
      if (text) return json({ reply: clip(text.replace(/[{}"]/g, ''), 400), tip: '' });
    } catch { /* timeout or network: try next */ }
  }
  return json({ error: 'all providers busy' }, 503);
}

export const onRequestGet = () => json({ ok: true, hint: 'POST only' });
