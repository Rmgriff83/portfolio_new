# Ross Griffus · Portfolio

Personal portfolio site. Vite + vanilla JS + GSAP 3.13 (ScrollTrigger, SplitText), ported from the Claude Design file `Portfolio.dc.html`. It's deployed as a Cloudflare Worker: the built files are served as static assets, and a small Worker script handles the contact form, which emails through Resend.

```bash
npm install
npm run dev       # local dev server
npm run build     # production build → dist/
npm run preview   # serve the production build
npm run dev:worker   # production build served by the Worker locally, including /api/contact (needs .dev.vars, see below)
```

## Editing projects

All project content lives in **`src/data/projects.json`**. Array order is display order. Numbering (01, 02…), the `0N / 0N` counter, the filter counts and scroll snap points are all computed from the array, so adding, removing, or reordering projects needs no code changes.

```json
{
  "id": "specht-properties",
  "cat": "wp",
  "name": "Specht Properties",
  "desc": "Full WordPress site build",
  "image": "/assets/projects/specht-properties.webp",
  "imageAlt": "Specht Properties home page",
  "link": "https://example.com",
  "role": "Design & development",
  "skills": ["WordPress", "PHP", "UX/UI"],
  "tags": ["WordPress", "PHP", "HTML5", "CSS3"],
  "tabs": [
    { "label": "Overview", "paras": ["First paragraph.", "Second paragraph."] },
    { "label": "Design Decisions", "paras": ["…"] }
  ]
}
```

| Field | Used for |
| --- | --- |
| `cat` | Filter group: `wp` (WordPress sites), `saas` (SaaS) or `mobile` (Mobile apps) |
| `name`, `desc` | Card and modal header |
| `image` | Card background and modal header. Put files in `public/assets/projects/`. Leave `""` for the placeholder. |
| `video` | Optional looping video in place of the image (`image` is then its poster) |
| `imageAlt` | Alt text for the image (falls back to `name`) |
| `imagePos` | Optional crop position, e.g. `"55% 45%"` |
| `link` | Optional "Visit project" link in the modal |
| `moreLinks` | Optional extra links under it: `[{ "href": "/hoop-shoot/", "text": "…" }]` |
| `role` | Modal sidebar |
| `skills` | Chips on the card (keep it to ~3) |
| `tags` | "Skills & Tools" chips in the modal |
| `tabs` | Modal tabs; each tab is a label plus paragraphs |

The modal's chip colors come from **`src/data/toolbelt.json`**: a skill takes the colors of the toolbelt group that lists it (all grey in the current design). Card chips are always translucent white over the image.

## Other settings

`src/config.js` holds card snapping on/off and the contact form's Turnstile site key.

## Structure

- `index.html`: page markup, carried over from the design
- `src/render.js`: builds cards, filters, toolbelt, and modal content from the JSON
- `src/animations.js`: all GSAP scroll/modal logic (port of the design's component), filters and the contact form
- `worker/index.js`, `worker/contact.js`: the Worker script; it only runs for `/api/*` (the contact form)
- `wrangler.jsonc`: Worker config (name, static assets folder, `CONTACT_FROM`)
- `src/styles.css`: base styles and hover states

## Deploying (Cloudflare Workers)

The GitHub repo is connected to a Cloudflare Worker (Workers Builds) with:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy` (reads `wrangler.jsonc`)

The `name` in `wrangler.jsonc` must match the Worker's name in the dashboard. `public/_redirects` still applies to
the static files. Every push to `main` deploys automatically.

## Contact form setup

The form posts to `/api/contact` (`worker/contact.js`), which checks the message, verifies the visitor with
Cloudflare Turnstile, and emails it to you through [Resend](https://resend.com) with reply-to set to the visitor.
A hidden "website" field catches simple bots. Until the steps below are done, submissions on the live site fail
with a "didn't go through" message.

1. **Resend:** create an account, then *Domains › Add domain* → `rossgriffus.com`.
2. **DNS:** add the records Resend lists (DKIM/SPF, usually a TXT and an MX on a `send` subdomain) in Cloudflare
   *DNS › Records*, then click *Verify* in Resend.
3. **API key:** in Resend, *API Keys › Create* with "Sending access" only.
4. **Turnstile:** in the Cloudflare dashboard, *Turnstile › Add widget* for `rossgriffus.com` (add `localhost` too
   for testing), mode *Managed*. Put its **site key** in `src/config.js` (`turnstileSiteKey`).
5. **Secrets:** *Workers & Pages › your Worker › Settings › Variables and Secrets › Add*, type **Secret**:
   - `RESEND_API_KEY`: the Resend API key
   - `TURNSTILE_SECRET_KEY`: the Turnstile widget's secret key
   - `CONTACT_TO`: the inbox messages go to

   The sender, `CONTACT_FROM`, is in `wrangler.jsonc` (it must be on the verified domain). Keep the three above as
   secrets: deploys keep secrets, but replace plain-text variables with what `wrangler.jsonc` lists.
6. Push or redeploy so the Worker picks up the settings, then send yourself a test message.

**Local testing:** copy `.dev.vars.example` to `.dev.vars` (git ignores it) and run `npm run dev:worker`. It uses
`CONTACT_DRY_RUN=1`, which logs messages in the terminal instead of sending them; see the file's notes on Turnstile keys
for local testing.
