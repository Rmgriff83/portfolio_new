// The site's Worker. Every page, image and file is served straight from the built assets (dist/) without
// running this script; wrangler.jsonc sends only /api/* requests here first.
import { handleContact } from './contact.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/contact') {
      if (request.method !== 'POST') return new Response(JSON.stringify({ ok: false }), { status: 405, headers: { 'Content-Type': 'application/json', Allow: 'POST' } });
      return handleContact(request, env);
    }
    // Any other /api/ path: fall through to the static assets (a 404 there)
    return env.ASSETS.fetch(request);
  }
};
