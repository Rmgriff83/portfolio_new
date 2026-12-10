// Contact form endpoint: POST /api/contact (Cloudflare Pages Function).
//
// Checks the message, verifies the visitor with Cloudflare Turnstile, then emails it through Resend with
// reply-to set to the visitor, so answering it in your inbox goes straight to them.
//
// Settings (Pages project › Settings › Variables and Secrets; for local dev, .dev.vars, see .dev.vars.example):
//   RESEND_API_KEY        secret   Resend API key
//   TURNSTILE_SECRET_KEY  secret   secret key of the Turnstile widget whose site key is in src/config.js
//   CONTACT_TO            secret   inbox the messages go to
//   CONTACT_FROM          variable sender on a domain verified in Resend, e.g. Portfolio <contact@rossgriffus.com>
//   CONTACT_DRY_RUN       optional "1" skips sending (local testing) and logs the message instead

const LIMITS = { name: 100, email: 200, org: 200, message: 5000 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
});
const clean = v => (typeof v === 'string' ? v.trim() : '');

export async function onRequestPost({ request, env }) {
  let data;
  try { data = await request.json(); } catch { return json({ ok: false, error: 'Please fill in the form and try again.' }, 400); }

  // Spam trap: people never see the "website" field, so anything in it came from a bot. Answer as if it worked.
  if (clean(data.website)) return json({ ok: true });

  const name = clean(data.name), email = clean(data.email), org = clean(data.org), message = clean(data.message);
  if (!name || name.length > LIMITS.name) return json({ ok: false, error: 'Please add your name.' }, 400);
  if (!EMAIL.test(email) || email.length > LIMITS.email) return json({ ok: false, error: 'Please check your email address.' }, 400);
  if (org.length > LIMITS.org) return json({ ok: false, error: 'The company or website field is too long.' }, 400);
  if (message.length < 10) return json({ ok: false, error: 'Please write a little more in your message.' }, 400);
  if (message.length > LIMITS.message) return json({ ok: false, error: 'Your message is too long. Please keep it under 5,000 characters.' }, 400);

  // Turnstile: confirm the token the widget gave this visitor
  if (!env.TURNSTILE_SECRET_KEY) { console.error('contact: TURNSTILE_SECRET_KEY is not set'); return json({ ok: false }, 500); }
  const verify = new FormData();
  verify.append('secret', env.TURNSTILE_SECRET_KEY);
  verify.append('response', clean(data.token));
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) verify.append('remoteip', ip);
  const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: verify })
    .then(r => r.json()).catch(() => ({ success: false }));
  if (!check.success) return json({ ok: false, error: "We couldn't confirm you're not a bot. Please try again." }, 403);

  const text = [
    `Name: ${name}`,
    `Email: ${email}`,
    org ? `Company or website: ${org}` : null,
    '',
    message
  ].filter(l => l !== null).join('\n');

  if (env.CONTACT_DRY_RUN === '1') {
    console.log('contact (dry run, not sent):\n' + text);
    return json({ ok: true });
  }

  if (!env.RESEND_API_KEY || !env.CONTACT_TO || !env.CONTACT_FROM) { console.error('contact: Resend settings are missing'); return json({ ok: false }, 500); }
  const sent = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.CONTACT_FROM,
      to: [env.CONTACT_TO],
      reply_to: email,
      subject: `Portfolio message from ${name}`.replace(/[\r\n]+/g, ' '),
      text
    })
  }).catch(() => null);
  if (!sent || !sent.ok) {
    console.error('contact: Resend send failed', sent && sent.status, sent && await sent.text().catch(() => ''));
    return json({ ok: false }, 502);
  }
  return json({ ok: true });
}

// Anything but POST
export const onRequest = () => json({ ok: false }, 405);
