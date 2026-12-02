// Builds every data-driven part of the page from the JSON files.
// Markup and inline styles match the design's <sc-for> templates exactly.
import config from './config.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad2 = n => String(n).padStart(2, '0');
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tab text is plain text with one bit of markup: [label](url) becomes a link. [label](#project:<id>) opens
// another project's details in the same dialog. An empty url, [label](), is a placeholder for a page that
// doesn't exist yet: it reads as a link but goes nowhere until filled in.
const LINK = "font-weight:600;color:#1d4ed8;text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:3px";
const richText = s => esc(s).replace(/\[([^\]]+)\]\(([^)]*)\)/g, (_, label, url) =>
  /^#project:[\w-]+$/.test(url)
    ? `<a href="#" data-open-project="${url.slice(9)}" style="${LINK}">${label}</a>`
    : /^(https?:\/\/|\/)/.test(url)
    ? `<a href="${url}" target="_blank" rel="noopener" style="${LINK}">${label}<span class="sr-only"> (opens in a new tab)</span></a>`
    : `<a data-link-pending="" aria-disabled="true" style="${LINK};cursor:default">${label}</a>`);

const HERO_FILTERS = {
  'Brand duotone': 'grayscale(1) contrast(1.12) brightness(1.04)',
  'Soft muted': 'saturate(.6) contrast(1.06) brightness(1.03)',
  'Black & white': 'grayscale(1)',
  'B&W high contrast': 'grayscale(1) contrast(1.25) brightness(1.05)',
  'Muted': 'saturate(.45) contrast(1.05)',
  'Warm film': 'sepia(.35) saturate(.8) contrast(1.05)',
  'None': 'none'
};

const SLOT_ICON = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';

// Chip colors come from whichever toolbelt group lists the skill (the design's tag() helper)
export const makeTag = toolbelt => label => {
  const key = ({ WCAG: 'Accessibility', SEO: 'Google Analytics', 'Cloudflare Workers': 'Cloudflare', 'Claude API': 'Claude' })[label] || label;
  const g = toolbelt.find(t => t.items.some(it => it.toLowerCase() === key.toLowerCase())) || toolbelt[2];
  return { label, bg: g.chipBg, ink: g.chipInk };
};

const chip = (k, pad, size) => `<li style="background:${k.bg};color:${k.ink};border-radius:999px;padding:${pad};font-size:${size};font-weight:500">${esc(k.label)}</li>`;

export function renderPage(projects, toolbelt) {
  const tag = makeTag(toolbelt);
  const $ = s => document.querySelector(s);

  // Hero photo filter
  const heroImg = $('[data-hero-img]');
  heroImg.style.filter = HERO_FILTERS[config.heroFilter] || 'none';
  if (config.heroFilter === 'Brand duotone') heroImg.insertAdjacentHTML('afterend',
    '<div aria-hidden="true" style="position:absolute;inset:0;background:#1d4ed8;mix-blend-mode:color;opacity:.55;pointer-events:none"></div>' +
    '<div aria-hidden="true" style="position:absolute;inset:0;background:#5eead4;mix-blend-mode:soft-light;opacity:.25;pointer-events:none"></div>');

  // Projects horizontal scroller: item total for the 01 / 0N counter
  const P = $('#projects');
  P.querySelector('[data-ptotal]').textContent = pad2(projects.length);

  applyLayout();

  // Project cards
  P.querySelector('[data-track]').innerHTML = projects.map((p, i) => {
    const media = p.video
      ? `<video data-card-video="" muted loop playsinline ${reduceMotion() ? '' : 'autoplay '}preload="${reduceMotion() ? 'none' : 'auto'}" poster="${esc(p.image)}" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${esc(p.imagePos || '50% 50%')};display:block"><source src="${esc(p.video)}" type="video/mp4"></video>`
      : p.image
      ? `<img src="${esc(p.image)}" alt="${esc(p.imageAlt || p.name)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${esc(p.imagePos || '50% 50%')};display:block">`
      : `<div class="slot-empty" aria-hidden="true">${SLOT_ICON}<div class="cap">Drop a screenshot of ${esc(p.name)}</div><div class="ring"></div></div>`;
    // The title is the button that opens the project's details dialog (a project's link lives inside the dialog)
    const href = 'href="#" role="button" aria-haspopup="dialog" aria-controls="project-dialog"';
    return `
      <article data-card="" data-index="${i}" aria-labelledby="card-title-${i}" style="cursor:pointer;flex:none;position:relative;width:clamp(320px,62vw,960px);height:100%;border-radius:12px;overflow:hidden;background:#e5e7eb;box-shadow:0 16px 40px rgba(31,41,55,.14)">
        ${media}
        <div aria-hidden="true" style="position:absolute;left:0;right:0;bottom:0;height:72%;background:linear-gradient(to top,rgba(17,24,39,.97) 0%,rgba(17,24,39,.94) 34%,rgba(17,24,39,.62) 54%,rgba(17,24,39,.18) 74%,rgba(17,24,39,0) 100%);pointer-events:none"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;gap:12px;padding:clamp(20px,2.6vw,36px);pointer-events:none">
          <div style="display:flex;align-items:baseline;gap:14px"><span aria-hidden="true" style="font:500 12px 'JetBrains Mono',monospace;color:#f3f4f6">${pad2(i + 1)}</span><h3 id="card-title-${i}" class="h-reset"><a ${href} data-card-title="" class="hv-card-title" style="font:700 clamp(24px,2.6vw,38px)/1.15 'Inter';letter-spacing:-.02em;color:#ffffff;pointer-events:auto">${esc(p.name)} <span aria-hidden="true">→</span></a></h3></div>
          <p style="margin:0;font-size:17px;line-height:1.5;color:#e5e7eb">${esc(p.desc)}</p>
          <ul role="list" aria-label="Skills" style="display:flex;flex-wrap:wrap;gap:8px">${p.skills.map(s => chip(tag(s), '5px 12px', '14px')).join('')}</ul>
        </div>
      </article>`;
  }).join('');

  // Card videos only play while they're on screen (the projects track slides them in and out sideways)
  const vids = P.querySelectorAll('[data-card-video]');
  if (vids.length && !reduceMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause())));
    vids.forEach(v => io.observe(v));
  }

  // Toolbelt: one panel per group in the grid
  $('[data-toolbelt]').innerHTML = toolbelt.map((g, i) => `
    <article data-panel="" data-reveal="" aria-labelledby="tb-title-${i}" style="min-width:0;display:flex;flex-direction:column;gap:18px;border-top:1.5px solid #1f2937;padding-top:18px">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><h3 id="tb-title-${i}" style="margin:0;font:700 24px 'Inter';letter-spacing:-.01em">${esc(g.title)}</h3><span style="font:500 12px 'JetBrains Mono',monospace;color:#6b7280"><span aria-hidden="true">${pad2(g.items.length)}</span><span class="sr-only">${g.items.length} tools</span></span></div>
      <ul role="list" aria-label="${esc(g.title)} tools" style="display:flex;flex-wrap:wrap;gap:8px">${g.items.map(t =>
        `<li data-chip="" style="background:${g.chipBg};color:${g.chipInk};border-radius:999px;padding:7px 14px;font-size:15px;font-weight:500">${esc(t)}</li>`).join('')}</ul>
    </article>`).join('');
}

// Fills the modal with one project's content (the design's `modal` render values)
export function renderModal(p, i, tab, toolbelt) {
  const tag = makeTag(toolbelt);
  const m = document.querySelector('[data-modal]');
  const q = s => m.querySelector(s);
  q('[data-modal-num]').textContent = pad2(i + 1);
  q('[data-modal-name]').textContent = p.name;
  q('[data-modal-desc]').textContent = p.desc;
  q('[data-modal-role]').textContent = p.role;
  q('[data-modal-tags]').innerHTML = p.tags.map(t => chip(tag(t), '6px 13px', '14px')).join('');
  const img = q('[data-modal-img]');
  img.style.display = p.image ? 'block' : 'none';
  if (p.image) { img.src = p.image; img.alt = p.imageAlt || p.name; img.style.objectPosition = p.imagePos || '50% 50%'; } else img.removeAttribute('src');
  const vid = q('[data-modal-video]');
  if (p.video) {
    img.style.display = 'none';
    vid.poster = p.image || ''; vid.style.objectPosition = p.imagePos || '50% 50%'; vid.style.display = 'block';
    if (vid.getAttribute('src') !== p.video) vid.src = p.video;
    if (!reduceMotion()) vid.play().catch(() => {});
  } else {
    vid.pause(); vid.removeAttribute('src'); vid.removeAttribute('poster'); vid.load(); vid.style.display = 'none';
  }
  const link = q('[data-modal-link]');
  link.style.display = p.link ? 'inline-block' : 'none';
  if (p.link) link.href = p.link; else link.removeAttribute('href');
  // More links below it: pages on this site open in place, anything else in a new tab
  const extra = q('[data-modal-extra]'), more = p.moreLinks || [];
  extra.style.display = more.length ? 'flex' : 'none';
  extra.innerHTML = more.map(l => {
    const local = l.href.startsWith('/');
    return `<a href="${esc(l.href)}"${local ? '' : ' target="_blank" rel="noopener"'} class="hv-mail" style="display:inline-block;font-size:15px;font-weight:600;border-bottom:1.5px solid #1f2937;padding-bottom:1px">${esc(l.text)}${local ? ' <span aria-hidden="true">→</span>' : '<span class="sr-only"> (opens in a new tab)</span> <span aria-hidden="true">↗</span>'}</a>`;
  }).join('');

  const list = q('[data-tablist]'), panel = q('[data-tab-panel]');
  list.querySelectorAll('[data-tab]').forEach(b => b.remove());
  // A single tab isn't a choice: its label stays as decoration and the panel is ordinary content
  const single = p.tabs.length < 2;
  if (single) {
    ['role', 'aria-label'].forEach(a => list.removeAttribute(a)); list.setAttribute('aria-hidden', 'true');
    ['role', 'tabindex', 'aria-labelledby'].forEach(a => panel.removeAttribute(a));
  } else {
    list.setAttribute('role', 'tablist'); list.setAttribute('aria-label', 'Project details'); list.removeAttribute('aria-hidden');
    panel.setAttribute('role', 'tabpanel'); panel.setAttribute('tabindex', '0');
  }
  const TAB = "flex:none;white-space:nowrap;background:none;border:0;padding:0 0 6px;font:500 12px 'JetBrains Mono',monospace;letter-spacing:.1em;text-transform:uppercase;color:#6b7280";
  q('[data-tab-ink]').insertAdjacentHTML('beforebegin', p.tabs.map((t, k) => single
    ? `<span data-tab="" data-tab-index="0" style="${TAB};display:inline-block">${esc(t.label)}</span>`
    : `<button data-tab="" data-tab-index="${k}" id="tab-${k}" role="tab" aria-selected="false" aria-controls="tab-panel" class="hv-tab" style="${TAB};cursor:pointer">${esc(t.label)}</button>`).join(''));
  list.scrollLeft = 0;
  renderTab(p, tab);
  updateTabFades();
}

// Fade the edge of the tab row that has more tabs past it
export function updateTabFades() {
  const list = document.querySelector('[data-tablist]'), wrap = list && list.parentElement;
  if (!wrap) return;
  const max = list.scrollWidth - list.clientWidth;
  wrap.classList.toggle('fade-l', list.scrollLeft > 1);
  wrap.classList.toggle('fade-r', list.scrollLeft < max - 1);
}

// Bring a tab fully into view inside the row, clear of the fades
export function revealTab(btn) {
  const list = btn.parentElement, pad = 56;
  const l = btn.offsetLeft - pad, r = btn.offsetLeft + btn.offsetWidth + pad - list.clientWidth;
  const to = list.scrollLeft > l ? l : list.scrollLeft < r ? r : null;
  if (to !== null) list.scrollTo({ left: Math.max(0, to), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

export function renderTab(p, tab) {
  const t = Math.min(tab, p.tabs.length - 1);
  document.querySelectorAll('[data-tab]').forEach((b, k) => {
    b.style.color = k === t ? '#1f2937' : '#6b7280';
    if (b.tagName !== 'BUTTON') return;  // single-tab label: decoration only
    // Every tab stays in the Tab order (arrow keys / Home / End also move between them)
    b.setAttribute('aria-selected', String(k === t));
  });
  const panel = document.querySelector('[data-tab-panel]');
  if (p.tabs.length > 1) panel.setAttribute('aria-labelledby', 'tab-' + t);
  const tb = p.tabs[t];
  panel.innerHTML = tb.paras.map(para =>
    `<p style="margin:0;font-size:17px;line-height:1.65;color:#374151;text-wrap:pretty">${richText(para)}</p>`).join('')
    // Optional link at the end of a tab, styled like the dialog's "Visit project" link
    + (tb.link ? `<p style="margin:4px 0 0"><a href="${esc(tb.link.href)}" target="_blank" rel="noopener" class="hv-mail" style="display:inline-block;font-size:15px;font-weight:600;border-bottom:1.5px solid #1f2937;padding-bottom:1px">${esc(tb.link.text)}<span class="sr-only"> (opens in a new tab)</span> <span aria-hidden="true">↗</span></a></p>` : '');
}

// Breakpoint layouts for the hero grid and About section (the design's `hero` / `about` render values)
export const bp = () => { const w = window.innerWidth; return w < 500 ? 'phone' : w <= 768 ? 'tab' : 'desk'; };
// About keeps its tablet layout (photo right, text overlapping below) up to 1024px
const aboutBp = () => { const w = window.innerWidth; return w < 500 ? 'phone' : w <= 1024 ? 'tab' : 'desk'; };
// Changes whenever either the hero or the About breakpoint changes
export const layoutKey = () => bp() + '|' + aboutBp();

const HERO = {
  desk: { cols: 'minmax(0,1fr) clamp(240px,28vw,420px)', areas: '"name photo" "desc photo" "desc btns"', rowGap: '14px', photoMin: '140px' },
  tab: { cols: 'minmax(0,1.2fr) minmax(0,1fr)', areas: '"name photo" "desc desc" "btns btns"', rowGap: '24px', photoMin: '200px' },
  phone: { cols: 'minmax(0,1fr)', areas: '"name" "desc" "photo" "btns"', rowGap: '20px', photoMin: '220px' }
};

const about = b => ({
  desk: { pad: '64px 0', cols: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: 'clamp(32px,6vw,96px)', photoW: 'min(420px,70vw)', photoML: '0', textMT: '0', textGap: '26px', pSize: '19px', badgeL: '14px', badgeR: 'auto', badge: '' },
  // Tablet (500–1024px): photo on the right, text overlapping it from below
  tab: { pad: '72px 0 28px', cols: 'minmax(0,1fr)', gap: '0', photoW: 'min(52%,360px)', photoML: 'auto', textMT: '-96px', textGap: '16px', pSize: '16px', badgeL: 'auto', badgeR: '14px', badge: '' },
  // Phone (<500px): full-width heading, full-width photo with the paragraph over its bottom (see styles.css)
  phone: { pad: '72px 0 28px', cols: 'minmax(0,1fr)', gap: '0', photoW: '100%', photoML: '0', textMT: '0', textGap: '16px', pSize: '15px', badgeL: 'auto', badgeR: '14px', badge: 'none' }
})[b];

export function applyLayout() {
  const $ = s => document.querySelector(s);
  const h = HERO[bp()], a = about(aboutBp());
  Object.assign($('[data-hero-clip]').style, { gridTemplateColumns: h.cols, gridTemplateAreas: h.areas, rowGap: h.rowGap });
  $('[data-hero-photo]').style.minHeight = h.photoMin;
  $('#about').style.padding = a.pad;
  Object.assign($('[data-about-grid]').style, { gridTemplateColumns: a.cols, gap: a.gap });
  Object.assign($('[data-about-photo]').style, { maxWidth: a.photoW, marginLeft: a.photoML });
  Object.assign($('[data-about-badge]').style, { left: a.badgeL, right: a.badgeR, display: a.badge });
  Object.assign($('[data-about-text]').style, { gap: a.textGap, marginTop: a.textMT });
  $('[data-about-p]').style.fontSize = a.pSize;
  return layoutKey();
}
