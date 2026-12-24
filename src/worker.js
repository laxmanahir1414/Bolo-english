// Cloudflare Worker entry: serves the website from /public
// and runs the free AI partner at /api/chat.
import { onRequestPost } from '../functions/api/chat.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/chat') {
      if (request.method === 'POST') return onRequestPost({ request, env });
      return new Response(JSON.stringify({ ok: true, hint: 'POST only' }), { headers: { 'content-type': 'application/json' } });
    }
    return env.ASSETS.fetch(request);
  },
};
