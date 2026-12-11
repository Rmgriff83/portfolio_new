// Builds every data-driven part of the page from the JSON files.
// Markup and inline styles match the design's <sc-for> templates exactly.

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

const SLOT_ICON = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';

// Chip colors come from whichever toolbelt group lists the skill (the design's tag() helper)
export const makeTag = toolbelt => label => {
  const key = ({ WCAG: 'Accessibility', SEO: 'Google Analytics', 'Cloudflare Workers': 'Cloudflare', 'Claude API': 'Claude' })[label] || label;
  const g = toolbelt.find(t => t.items.some(it => it.toLowerCase() === key.toLowerCase())) || toolbelt[2];
  return { label, bg: g.chipBg, ink: g.chipInk };
};

const chip = (k, pad, size) => `<li style="background:${k.bg};color:${k.ink};border-radius:0;padding:${pad};font-size:${size};font-weight:500">${esc(k.label)}</li>`;

// Project filters (the design's `filters` render value): 'all' or a project's `cat`
export const FILTERS = [['all', 'All'], ['wp', 'WordPress sites'], ['saas', 'SaaS'], ['mobile', 'Mobile apps']];
// Indexes of the projects a filter shows, in page order
export const visibleIdx = (projects, cat) => projects.map((p, i) => (cat === 'all' || p.cat === cat ? i : -1)).filter(i => i >= 0);

export function renderPage(projects, toolbelt) {
  const $ = s => document.querySelector(s);
  const P = $('#projects');

  applyLayout();

  // Project cards. Every card is in the track; the filter hides the ones it leaves out (showCards).
  // Card skill chips are translucent white over the image, whatever their toolbelt group.
  const onImage = s => ({ label: s, bg: 'rgba(255,255,255,.14)', ink: '#f9fafb' });
  P.querySelector('[data-track]').innerHTML = projects.map((p, i) => {
    const pos = esc(p.imagePos || '50% 50%');
    const media = p.video
      ? `<video data-card-video="" muted loop playsinline ${reduceMotion() ? '' : 'autoplay '}preload="${reduceMotion() ? 'none' : 'auto'}" poster="${esc(p.image)}" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${pos};display:block"><source src="${esc(p.video)}" type="video/mp4"></video>`
      : p.image
      // Cards sit below the first screen, so their images load as they come near rather than all at once
      ? `<img src="${esc(p.image)}" alt="${esc(p.imageAlt || p.name)}" loading="lazy" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${pos};display:block">`
      : `<div class="slot-empty" aria-hidden="true">${SLOT_ICON}<div class="cap">Drop a screenshot of ${esc(p.name)}</div><div class="ring"></div></div>`;
    // The title is the button that opens the project's details dialog (a project's link lives inside the dialog)
    const href = 'href="#" role="button" aria-haspopup="dialog" aria-controls="project-dialog"';
    return `
      <article data-card="" data-index="${i}" aria-labelledby="card-title-${i}" style="display:block;cursor:pointer;flex:none;position:relative;width:clamp(320px,62vw,960px);height:100%;border-radius:0;overflow:hidden;background:#e5e7eb;box-shadow:0 16px 40px rgba(31,41,55,.14)">
        ${media}
        <div aria-hidden="true" style="position:absolute;left:0;right:0;bottom:0;height:72%;background:linear-gradient(to top,rgba(17,24,39,.97) 0%,rgba(17,24,39,.94) 34%,rgba(17,24,39,.62) 54%,rgba(17,24,39,.18) 74%,rgba(17,24,39,0) 100%);pointer-events:none"></div>
        <div data-card-body="" style="position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;gap:12px;padding:clamp(20px,2.6vw,36px);pointer-events:none">
          <div style="display:flex;align-items:baseline;gap:14px"><span data-card-num="" aria-hidden="true" style="font:500 12px 'JetBrains Mono',monospace;color:#f3f4f6;letter-spacing:.02em">${pad2(i + 1)}</span><h3 id="card-title-${i}" class="h-reset"><a ${href} data-card-title="" class="hv-card-title" style="font:600 clamp(24px,2.6vw,38px)/1.2 'Inter';letter-spacing:-.02em;color:#ffffff;pointer-events:auto">${esc(p.name)} <span aria-hidden="true">→</span></a></h3></div>
          <p style="margin:0;font-size:17px;line-height:1.4;color:#e5e7eb">${esc(p.desc)}</p>
          <ul role="list" aria-label="Skills" style="display:flex;flex-wrap:wrap;gap:8px">${p.skills.map(s => chip(onImage(s), '5px 12px', '14px')).join('')}</ul>
        </div>
      </article>`;
  }).join('');

  renderFilters(projects, 'all');
  showCards(projects, 'all');

  // Card videos only play while they're on screen (the projects track slides them in and out sideways)
  const vids = P.querySelectorAll('[data-card-video]');
  if (vids.length && !reduceMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause())));
    vids.forEach(v => io.observe(v));
  }

  // Toolbelt: one panel per group in the grid
  $('[data-toolbelt]').innerHTML = toolbelt.map((g, i) => `
    <article data-panel="" data-reveal="" aria-labelledby="tb-title-${i}" style="min-width:0;display:flex;flex-direction:column;gap:18px;border-top:1.5px solid #111827;padding-top:18px">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><h3 id="tb-title-${i}" style="margin:0;font:600 24px/1.2 'Inter';letter-spacing:-.02em">${esc(g.title)}</h3><span style="font:500 12px 'JetBrains Mono',monospace;color:#6b7280;letter-spacing:.02em"><span aria-hidden="true">${pad2(g.items.length)}</span><span class="sr-only">${g.items.length} tools</span></span></div>
      <ul role="list" aria-label="${esc(g.title)} tools" style="display:flex;flex-wrap:wrap;gap:8px">${g.items.map(t =>
        `<li data-chip="" style="background:${g.chipBg};color:${g.chipInk};border-radius:0;padding:7px 14px;font-size:14px;font-weight:500">${esc(t)}</li>`).join('')}</ul>
    </article>`).join('');
}

// Segmented filter buttons under the Recent Projects title, with a count per filter
export function renderFilters(projects, cat) {
  document.querySelector('[data-filters]').innerHTML = FILTERS.map(([id, label], k) => {
    const on = id === cat, count = id === 'all' ? projects.length : projects.filter(p => p.cat === id).length;
    return `<button type="button" data-filter="${id}" class="hv-filter" aria-pressed="${on}" style="cursor:pointer;display:flex;align-items:baseline;gap:7px;border:0;border-left:${k ? '1.5px solid #111827' : '0'};padding:9px 16px;background:${on ? '#111827' : '#ffffff'};color:${on ? '#ffffff' : '#111827'};font:500 14px/1.2 'Inter';letter-spacing:-.01em;white-space:nowrap">${esc(label)}<span class="f-count" style="font:500 11px 'JetBrains Mono',monospace;letter-spacing:.02em;opacity:.65">${count}</span></button>`;
  }).join('');
}

// Shows the cards a filter keeps, numbers them 01, 02… in order, and updates the 01 / 0N total
export function showCards(projects, cat) {
  const vis = visibleIdx(projects, cat);
  document.querySelectorAll('[data-track] [data-card]').forEach(card => {
    const i = +card.dataset.index, k = vis.indexOf(i);
    card.style.display = k < 0 ? 'none' : 'block';
    if (k >= 0) card.querySelector('[data-card-num]').textContent = pad2(k + 1);
  });
  document.querySelector('[data-ptotal]').textContent = pad2(vis.length);
  return vis;
}

// Fills the modal with one project's content (the design's `modal` render values). `num` is the project's
// position among the cards the filter shows.
export function renderModal(p, num, tab, toolbelt) {
  const tag = makeTag(toolbelt);
  const m = document.querySelector('[data-modal]');
  const q = s => m.querySelector(s);
  q('[data-modal-num]').textContent = pad2(num);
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
    return `<a href="${esc(l.href)}"${local ? '' : ' target="_blank" rel="noopener"'} class="hv-mail" style="display:inline-block;font-size:15px;font-weight:600;border-bottom:1.5px solid #111827;padding-bottom:1px">${esc(l.text)}${local ? ' <span aria-hidden="true">→</span>' : '<span class="sr-only"> (opens in a new tab)</span> <span aria-hidden="true">↗</span>'}</a>`;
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
  const TAB = "flex:none;white-space:nowrap;background:none;border:0;padding:0 0 6px;font:500 12px 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:#6b7280";
  q('[data-tab-ink]').insertAdjacentHTML('beforebegin', p.tabs.map((t, k) => single
    ? `<span data-tab="" data-tab-index="0" style="${TAB};display:inline-block">${esc(t.label)}</span>`
    : `<button type="button" data-tab="" data-tab-index="${k}" id="tab-${k}" role="tab" aria-selected="false" aria-controls="tab-panel" class="hv-tab" style="${TAB};cursor:pointer">${esc(t.label)}</button>`).join(''));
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
  if (to !== null) list.scrollTo({ left: Math.max(0, to), behavior: reduceMotion() ? 'auto' : 'smooth' });
}

export function renderTab(p, tab) {
  const t = Math.min(tab, p.tabs.length - 1);
  document.querySelectorAll('[data-tab]').forEach((b, k) => {
    b.style.color = k === t ? '#111827' : '#6b7280';
    if (b.tagName !== 'BUTTON') return;  // single-tab label: decoration only
    // Every tab stays in the Tab order (arrow keys / Home / End also move between them)
    b.setAttribute('aria-selected', String(k === t));
  });
  const panel = document.querySelector('[data-tab-panel]');
  if (p.tabs.length > 1) panel.setAttribute('aria-labelledby', 'tab-' + t);
  const tb = p.tabs[t];
  panel.innerHTML = tb.paras.map(para =>
    `<p style="margin:0;font-size:17px;line-height:1.5;color:#374151;text-wrap:pretty">${richText(para)}</p>`).join('')
    // Optional link at the end of a tab, styled like the dialog's "Visit project" link
    + (tb.link ? `<p style="margin:4px 0 0"><a href="${esc(tb.link.href)}" target="_blank" rel="noopener" class="hv-mail" style="display:inline-block;font-size:15px;font-weight:600;border-bottom:1.5px solid #111827;padding-bottom:1px">${esc(tb.link.text)}<span class="sr-only"> (opens in a new tab)</span> <span aria-hidden="true">↗</span></a></p>` : '');
}

// Breakpoint layouts for the hero grid (the design's `hero` render value)
export const bp = () => { const w = window.innerWidth; return w < 500 ? 'phone' : w <= 768 ? 'tab' : 'desk'; };
export const layoutKey = bp;

const HERO = {
  desk: { cols: 'minmax(0,1fr) clamp(240px,28vw,420px)', areas: '"text photo"', rowGap: '24px', photoMin: '140px', photoRatio: '3/4' },
  tab: { cols: 'minmax(0,1.2fr) minmax(0,1fr)', areas: '"text photo"', rowGap: '24px', photoMin: '200px', photoRatio: '3/4' },
  // Phone: the intro sits above the photo and the facts lie over the photo's bottom edge (styles.css)
  phone: { cols: 'minmax(0,1fr)', areas: '"intro" "photo"', rowGap: '28px', photoMin: '220px', photoRatio: '4/5' }
};

export function applyLayout() {
  const $ = s => document.querySelector(s);
  const h = HERO[bp()];
  Object.assign($('[data-hero-clip]').style, { gridTemplateColumns: h.cols, gridTemplateAreas: h.areas, rowGap: h.rowGap });
  Object.assign($('[data-hero-photo]').style, { aspectRatio: h.photoRatio, minHeight: h.photoMin });
  return layoutKey();
}
