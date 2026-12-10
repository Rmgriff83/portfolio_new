# Ross Griffus · Portfolio

Personal portfolio site. Vite + vanilla JS + GSAP 3.13 (ScrollTrigger, SplitText), ported from the Claude Design file `Portfolio.dc.html`. The contact form posts to a Cloudflare Pages Function that emails through Resend.

```bash
npm install
npm run dev       # local dev server
npm run build     # production build → dist/
npm run preview   # serve the production build
npm run dev:functions   # production build + the contact form's /api/contact (needs .dev.vars, see below)
```

## Editing projects

All project content lives in **`src/data/projects.json`**. Array order is display order. Numbering (01, 02…), the `0N / 0N` counter, the filter counts and scroll snap points are all computed from the array, so adding, removing, or reordering projects needs no code changes.

```json
{
  "id": "specht-properties",
  "cat": "wp",
  "name": "Specht Properties",
  "desc": "Full WordPress site build",
  "image": "/assets/projects/specht-properties.jpg",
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
- `functions/api/contact.js`: the contact form's endpoint (Cloudflare Pages Function)
- `src/styles.css`: base styles and hover states

## Deploying (Cloudflare Pages)

Connect the GitHub repo in the Cloudflare Pages dashboard with:

- Build command: `npm run build`
- Build output directory: `dist`
- Environment variable: `NODE_VERSION` = `20` (or newer)

Every push to `main` deploys automatically.

## Contact form setup

The form posts to `/api/contact` (`functions/api/contact.js`), which checks the message, verifies the visitor with
Cloudflare Turnstile, and emails it to you through [Resend](https://resend.com) with reply-to set to the visitor.
A hidden "website" field catches simple bots. Until the steps below are done, submissions on the live site fail
with a "didn't go through" message.

1. **Resend:** create an account, then *Domains › Add domain* → `rossgriffus.com`.
2. **DNS:** add the records Resend lists (DKIM/SPF, usually a TXT and an MX on a `send` subdomain) in Cloudflare
   *DNS › Records*, then click *Verify* in Resend.
3. **API key:** in Resend, *API Keys › Create* with "Sending access" only.
4. **Turnstile:** in the Cloudflare dashboard, *Turnstile › Add widget* for `rossgriffus.com` (add `localhost` too
   for testing), mode *Managed*. Put its **site key** in `src/config.js` (`turnstileSiteKey`).
5. **Pages settings:** *Workers & Pages › your project › Settings › Variables and Secrets* (Production):
   - `RESEND_API_KEY` (secret): the Resend API key
   - `TURNSTILE_SECRET_KEY` (secret): the Turnstile widget's secret key
   - `CONTACT_TO` (secret): the inbox messages go to
   - `CONTACT_FROM` (text): e.g. `Portfolio <contact@rossgriffus.com>` (must be on the verified domain)
6. Push or redeploy so the function picks up the settings, then send yourself a test message.

**Local testing:** copy `.dev.vars.example` to `.dev.vars` (git ignores it) and run `npm run dev:functions`. It uses
Cloudflare's always-pass Turnstile test keys and `CONTACT_DRY_RUN=1`, which logs messages in the terminal instead of
sending them.
