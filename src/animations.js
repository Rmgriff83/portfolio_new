// Port of the design's Component class (Portfolio.dc.html). The GSAP logic is kept line-for-line;
// only the Claude Design runtime pieces changed: setState → explicit render calls, this.props → config.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import config from './config.js';
import { renderModal, renderTab, renderFilters, showCards, visibleIdx, applyLayout, layoutKey, updateTabFades, revealTab } from './render.js';

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export default class Portfolio {
  constructor(projects, toolbelt) {
    this.projects = projects;
    this.toolbelt = toolbelt;
    this.props = config;
    this.state = { sel: 0, tab: 0, cat: 'all' };
  }

  bind() {
    document.addEventListener('click', e => {
      const t = e.target.closest ? e.target : e.target.parentElement;
      const op = t.closest('[data-open-project]');
      if (op) { e.preventDefault(); return this.switchProject(op.dataset.openProject); }
      if (t.closest('[data-modal-prev]')) return this.stepProject(-1);
      if (t.closest('[data-modal-next]')) return this.stepProject(1);
      const f = t.closest('[data-filter]');
      if (f) return this.setCat(f.dataset.filter);
      const go = t.closest('[data-go]');
      if (go) return this.go(+go.dataset.go, e);
      const tab = t.closest('[data-tab]');
      if (tab) return this.selectTab(+tab.dataset.tabIndex);
      if (t.closest('[data-modal-close]') || t.closest('[data-modal-backdrop]')) return this.closeProject();
      const card = t.closest('[data-card]');
      if (card) this.openProject(+card.dataset.index, card, e);
    });

    document.addEventListener('keydown', e => {
      const t = e.target;
      if (!t.closest) return;
      // Card titles that open the dialog are role="button" links: Space should activate them like a button
      if (e.key === ' ' && t.matches('[data-card-title][role="button"]')) { e.preventDefault(); t.click(); return; }
      // Tabs: arrow keys / Home / End move between tabs (ARIA tabs pattern, automatic activation)
      if (t.matches('button[data-tab]')) {
        const tabs = [...document.querySelectorAll('button[data-tab]')], k = tabs.indexOf(t), n = tabs.length;
        const next = { ArrowRight: (k + 1) % n, ArrowLeft: (k - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        this.selectTab(next);
        tabs[next].focus();
      }
    });
  }

  // Projects the current filter shows, and a project's 1-based position among them
  vis() { return visibleIdx(this.projects, this.state.cat); }
  num(i) { const k = this.vis().indexOf(i); return (k < 0 ? i : k) + 1; }

  openProject(i, card, e) {
    if (e) e.preventDefault();
    if (this._modalBusy || this._modalOpen) return;
    this._modalBusy = true;
    this.state = { ...this.state, sel: i, tab: 0 };
    renderModal(this.projects[i], this.num(i), 0, this.toolbelt);
    this.updateInk(); this.labelNav();
    const m = document.querySelector('[data-modal]'), media = m.querySelector('[data-modal-media]');
    const body = m.querySelector('[data-modal-body]'), close = [...m.querySelectorAll('[data-modal-close], [data-modal-prev], [data-modal-next]')];
    const bd = document.querySelector('[data-modal-backdrop]');
    const r = card.getBoundingClientRect();
    // Desktop leaves room either side for the chevrons floating beside the dialog (styles.css, same breakpoint)
    const w = matchMedia('(min-width: 1024px)').matches ? Math.min(innerWidth - 160, 1120) : Math.min(innerWidth * 0.92, 1120), h = innerHeight * 0.9;
    this._card = card; this._modalOpen = true;
    // Everything behind the dialog goes inert (unfocusable, hidden from screen readers); focus returns here on close
    this._returnFocus = card.querySelector('[data-card-title]') || document.activeElement;
    this._inert = [...document.querySelectorAll('body > :not([data-modal]):not([data-modal-backdrop]):not(script)')];
    this._inert.forEach(el => { el.inert = true; });
    this._lock = ev => { if (!(ev.target.closest && ev.target.closest('[data-modal-body]'))) ev.preventDefault(); };
    window.addEventListener('wheel', this._lock, { passive: false });
    window.addEventListener('touchmove', this._lock, { passive: false });
    this._esc = ev => { if (ev.key === 'Escape') this.closeProject(); else if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && !(ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) && !(ev.target.closest && ev.target.closest('[data-tab]'))) { ev.preventDefault(); this.stepProject(ev.key === 'ArrowLeft' ? -1 : 1); } else if ([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key) && !(ev.target.closest && ev.target.closest('[data-modal-body], button, a'))) ev.preventDefault(); };
    window.addEventListener('keydown', this._esc);
    // Keep Tab / Shift+Tab inside the dialog (the inert background also keeps focus off the page)
    const title = m.querySelector('#modal-title');
    this._trap = ev => {
      if (ev.key !== 'Tab') return;
      const f = [...m.querySelectorAll('a[href], button, [tabindex]')].filter(el => el.tabIndex >= 0 && el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (ev.shiftKey && (a === first || a === title || !m.contains(a))) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && (a === last || !m.contains(a))) { ev.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', this._trap);
    body.scrollTop = 0;
    gsap.set(m, { visibility: 'visible', left: r.left, top: r.top, width: r.width, height: r.height });
    gsap.set(media, { height: r.height }); gsap.set([body, ...close], { opacity: 0 });
    gsap.set(card, { visibility: 'hidden' });
    // Screen readers announce "<project>, dialog" and its heading as soon as it opens
    title.focus({ preventScroll: true });
    const tl = gsap.timeline({ onComplete: () => { this._modalBusy = false; this._inkSel = null; this.updateInk(); updateTabFades(); } })
      .to(bd, { autoAlpha: 1, duration: 0.4 }, 0)
      .to(m, { left: (innerWidth - w) / 2, top: (innerHeight - h) / 2, width: w, height: h, duration: 0.75, ease: 'power3.inOut' }, 0)
      // Phones get a slim title band instead of the picture header (see the 640px rules in styles.css)
      .to(media, { height: matchMedia('(max-width: 640px)').matches ? 138 : Math.round(h * 0.42), duration: 0.75, ease: 'power3.inOut' }, 0)
      .add(() => { this._inkSel = null; this.updateInk(); updateTabFades(); }, 0.55)
      .to([body, ...close], { opacity: 1, duration: 0.4, ease: 'power2.out' }, 0.55);
    // Reduced motion: no morph, the dialog simply appears
    if (reduceMotion()) tl.progress(1);
  }

  // Project filter: shows only the cards in one category ('all' shows every project)
  setCat(id) {
    if (this.state.cat === id || this._modalOpen) return;
    const refocus = document.activeElement && document.activeElement.matches('[data-filter]');
    this.applyCat(id);
    // The buttons were re-rendered: keep keyboard focus on the one just pressed
    if (refocus) document.querySelector(`[data-filter="${id}"]`).focus({ preventScroll: true });
    if (!this.hST) return;
    // Back to the first card of the filtered set
    if (window.scrollY > this.hST.start) window.scrollTo(0, this.hST.start);
    const shown = this.cards.filter(c => c.style.display !== 'none');
    if (!reduceMotion()) gsap.fromTo(shown, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.06, overwrite: 'auto' });
  }

  applyCat(id) {
    this.state = { ...this.state, cat: id };
    renderFilters(this.projects, id);
    showCards(this.projects, id);
    // The scroller's length and snap points depend on which cards are showing
    if (this.hST) ScrollTrigger.refresh();
  }

  // A link inside one project's details that opens another project (shows every project first if the filter
  // hides it). Direction follows the project order.
  switchProject(id) {
    const i = this.projects.findIndex(p => p.id === id);
    if (i < 0) return;
    if (!this.vis().includes(i)) this.applyCat('all');
    this.goToProject(i, { dir: i > this.state.sel ? 1 : -1 });
  }

  // Previous / next with wrap-around, within the projects the filter shows (chevrons and the arrow keys)
  stepProject(dir) {
    const vis = this.vis(), n = vis.length, k = vis.indexOf(this.state.sel);
    if (n < 2) return;
    this.goToProject(vis[((k < 0 ? 0 : k) + dir + n) % n], { dir });
  }

  // The chevrons are named for where they go, e.g. "Next project: Bball Sim"
  labelNav() {
    const vis = this.vis(), n = vis.length, k = Math.max(0, vis.indexOf(this.state.sel)), m = document.querySelector('[data-modal]');
    m.querySelector('[data-modal-prev]').setAttribute('aria-label', 'Previous project: ' + this.projects[vis[(k - 1 + n) % n]].name);
    m.querySelector('[data-modal-next]').setAttribute('aria-label', 'Next project: ' + this.projects[vis[(k + 1) % n]].name);
  }

  // Swap the open dialog to another project in place: the old content slides out one way and the new content
  // slides in from the other. The page behind moves to that project's card so closing lands on the right card.
  goToProject(i, { dir = 1 } = {}) {
    if (!this._modalOpen || this._modalBusy || i === this.state.sel || !this.projects[i]) return;
    this._modalBusy = true;
    const m = document.querySelector('[data-modal]'), body = m.querySelector('[data-modal-body]');
    const title = m.querySelector('#modal-title'), status = m.querySelector('[data-modal-status]');
    const parts = () => [m.querySelector('[data-modal-img]'), m.querySelector('[data-modal-video]'), m.querySelector('[data-modal-head]')];
    const inner = body.firstElementChild;
    const reduce = reduceMotion();
    // Focus that lives inside content about to be replaced (or already lost) moves to the new title afterwards;
    // the chevrons and close button survive the swap, so focus stays put on them
    const a = document.activeElement, refocus = !a || a === document.body || body.contains(a);

    const swap = () => {
      const card = this.cards[i], h = this.hs[0];
      gsap.set(this._card, { visibility: 'visible' }); gsap.set(card, { visibility: 'hidden' });
      this._card = card; this._returnFocus = card.querySelector('[data-card-title]') || this._returnFocus;
      window.scrollTo(0, h.st.start + Math.min(h.dist(), h.cardX(card)));
      this.state = { ...this.state, sel: i, tab: 0 };
      renderModal(this.projects[i], this.num(i), 0, this.toolbelt);
      body.scrollTop = 0;
      this._inkSel = null; this.updateInk(); updateTabFades(); this.labelNav();
      if (refocus) title.focus({ preventScroll: true });
      // Clear, then set on the next frame, so the same text is still announced if it repeats
      status.textContent = '';
      requestAnimationFrame(() => { status.textContent = `Project ${this.num(i)} of ${this.vis().length}: ${this.projects[i].name}`; });
    };

    if (reduce) { swap(); this._modalBusy = false; return; }
    const D = 48;
    gsap.timeline({ onComplete: () => { this._modalBusy = false; } })
      .to([...parts(), inner], { x: -dir * D, opacity: 0, duration: 0.18, ease: 'power2.in' })
      .add(swap)
      .fromTo(parts(), { x: dir * D, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, ease: 'power3.out' })
      .fromTo(inner, { x: dir * D, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, ease: 'power3.out' }, '<0.05');
  }

  selectTab(k) {
    if ((this.state?.tab ?? 0) === k) return;
    this.state = { ...this.state, tab: k };
    renderTab(this.projects[this.state.sel], k);
    this.updateInk();
    const panel = document.querySelector('[data-tab-panel]');
    if (panel && !reduceMotion()) gsap.fromTo(panel, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
  }

  // Was componentDidUpdate in the design: slides the tab underline to the active tab
  updateInk() {
    const ink = document.querySelector('[data-tab-ink]');
    const btn = document.querySelectorAll('[data-tab]')[this.state?.tab ?? 0];
    if (!ink || !btn) return;
    const first = this._inkSel !== this.state?.sel; this._inkSel = this.state?.sel;
    gsap.to(ink, { x: btn.offsetLeft, width: btn.offsetWidth, duration: first ? 0 : 0.35, ease: 'power3.out' });
    if (!first) revealTab(btn);
  }

  closeProject() {
    if (!this._modalOpen || this._modalBusy) return;
    this._modalBusy = true;
    const m = document.querySelector('[data-modal]'), media = m.querySelector('[data-modal-media]');
    const body = m.querySelector('[data-modal-body]'), close = [...m.querySelectorAll('[data-modal-close], [data-modal-prev], [data-modal-next]')];
    const bd = document.querySelector('[data-modal-backdrop]'), card = this._card;
    const r = card.getBoundingClientRect();
    window.removeEventListener('wheel', this._lock); window.removeEventListener('touchmove', this._lock);
    window.removeEventListener('keydown', this._esc); window.removeEventListener('keydown', this._trap);
    const tl = gsap.timeline({ onComplete: () => {
        gsap.set(card, { visibility: 'visible' }); gsap.set(m, { visibility: 'hidden' });
        m.querySelector('[data-modal-video]').pause();
        this._modalOpen = false; this._modalBusy = false;
        (this._inert || []).forEach(el => { el.inert = false; });
        if (this._returnFocus) this._returnFocus.focus({ preventScroll: true });
      } })
      .to([body, ...close], { opacity: 0, duration: 0.2 }, 0)
      .to(m, { left: r.left, top: r.top, width: r.width, height: r.height, duration: 0.65, ease: 'power3.inOut' }, 0.1)
      .to(media, { height: r.height, duration: 0.65, ease: 'power3.inOut' }, 0.1)
      .to(bd, { autoAlpha: 0, duration: 0.4 }, 0.35);
    if (reduceMotion()) tl.progress(1);
  }

  go(i, e) {
    if (e) e.preventDefault();
    const p = this.pos && this.pos[i];
    const sec = document.querySelector('[data-sec="' + i + '"]');
    const top = p ? p.start : sec ? sec.offsetTop : 0;
    window.scrollTo({ top, behavior: reduceMotion() ? 'auto' : 'smooth' });
    // Keyboard and screen reader users land in the section they picked
    if (sec) { if (!sec.hasAttribute('tabindex')) sec.setAttribute('tabindex', '-1'); sec.focus({ preventScroll: true }); }
  }

  // Contact form: posts to the Pages Function (functions/api/contact.js), with a Cloudflare Turnstile check
  initContact() {
    const form = document.querySelector('[data-contact-form]');
    if (!form) return;
    const sent = document.querySelector('[data-contact-sent]'), err = form.querySelector('[data-contact-error]');
    const btn = form.querySelector('[data-contact-submit]'), label = btn.innerHTML, box = form.querySelector('[data-turnstile]');
    let widget = null, loading = null;

    // Turnstile's script only loads once the form is close to the screen (or someone starts typing)
    const loadTurnstile = () => loading || (loading = new Promise((resolve, reject) => {
      if (window.turnstile) return resolve(window.turnstile);
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true; s.onload = () => resolve(window.turnstile); s.onerror = reject;
      document.head.appendChild(s);
    }).then(ts => {
      // 'interaction-only': invisible unless Cloudflare needs the visitor to click a checkbox
      widget = ts.render(box, { sitekey: this.props.turnstileSiteKey, appearance: 'interaction-only', theme: 'light', size: 'flexible' });
      return ts;
    }));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); loadTurnstile().catch(() => {}); } }, { rootMargin: '600px 0px' });
      io.observe(form);
    }
    form.addEventListener('focusin', () => loadTurnstile().catch(() => {}), { once: true });

    const busy = on => {
      btn.setAttribute('aria-disabled', String(on));
      btn.innerHTML = on ? 'Sending…' : label;
    };

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (btn.getAttribute('aria-disabled') === 'true') return;
      err.textContent = '';
      const fd = new FormData(form);
      busy(true);
      try {
        const ts = await loadTurnstile().catch(() => null);
        const token = ts && widget !== null ? ts.getResponse(widget) : '';
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            name: fd.get('name'), email: fd.get('email'), org: fd.get('org'), message: fd.get('message'),
            website: fd.get('website'), token
          })
        });
        const out = await res.json().catch(() => ({}));
        // The function's own error messages are written for visitors; anything else gets the generic one below
        if (!res.ok || !out.ok) throw Object.assign(new Error(out.error || ''), { friendly: !!out.error });
        // Thank-you panel in place of the form, with focus on it so screen readers read it out
        sent.querySelector('[data-sent-name]').textContent = String(fd.get('name') || '').trim().split(/\s+/)[0] || 'there';
        sent.querySelector('[data-sent-email]').textContent = String(fd.get('email') || '') || 'your email';
        form.hidden = true; sent.hidden = false;
        sent.focus({ preventScroll: true });
        form.reset();
      } catch (ex) {
        err.textContent = (ex.friendly && ex.message) || "Sorry, your message didn't go through. Please try again in a moment.";
      } finally {
        busy(false);
        if (window.turnstile && widget !== null) window.turnstile.reset(widget);
      }
    });

    sent.querySelector('[data-contact-reset]').addEventListener('click', () => {
      sent.hidden = true; form.hidden = false;
      form.querySelector('#c-name').focus();
    });
  }

  mount() {
    this.bind();
    this.initContact();
    // Tab row: keep the edge fades in step with its scroll position, and let a vertical mouse wheel scroll it
    // sideways while it still has room to move (at either end the wheel scrolls the dialog as usual)
    const tabList = document.querySelector('[data-tablist]');
    tabList.addEventListener('scroll', updateTabFades, { passive: true });
    tabList.addEventListener('wheel', e => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = tabList.scrollWidth - tabList.clientWidth;
      if (max <= 0 || (e.deltaY < 0 && tabList.scrollLeft <= 0) || (e.deltaY > 0 && tabList.scrollLeft >= max - 1)) return;
      e.preventDefault(); tabList.scrollLeft += e.deltaY;
    }, { passive: false });
    window.addEventListener('resize', updateTabFades);
    // Re-lay out the hero when crossing a breakpoint, then let ScrollTrigger re-measure
    this._bp = layoutKey();
    this._onResize = () => { if (layoutKey() !== this._bp) { this._bp = applyLayout(); ScrollTrigger.refresh(); } };
    window.addEventListener('resize', this._onResize);
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => this.init());
  }

  init() {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    ScrollTrigger.config({ ignoreMobileResize: true });
    const reduce = reduceMotion();
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

    this.ctx = gsap.context(() => {
      // Horizontal scroller: pins a section and slides its track sideways while the page scrolls,
      // with the 01 / 0N counter. Cards the filter hides (display:none) are left out of the counter and snapping.
      const makeHScroll = (sec, itemSel) => {
        const track = $('[data-track]', sec), clip = $('[data-clip]', sec);
        const all = $$(itemSel, track);
        const items = () => all.filter(c => c.style.display !== 'none');
        const hcount = $('[data-hcount]', sec);
        const dist = () => Math.max(0, track.scrollWidth - clip.clientWidth);
        const pad = () => parseFloat(getComputedStyle(track).paddingLeft) || 0;
        const cardX = c => c.offsetLeft - pad();
        const h = { sec, items: all, dist, cardX };

        h.tween = gsap.to(track, {
          x: () => -dist(), ease: 'none',
          onUpdate: function () {
            // Counter shows whichever item is closest to its resting position
            const pr = this.progress();
            const d = dist(), x = pr * d, off = c => Math.min(d, cardX(c));
            const list = items(); let best = 0;
            list.forEach((c, k) => { if (Math.abs(off(c) - x) < Math.abs(off(list[best]) - x)) best = k; });
            hcount.textContent = String(best + 1).padStart(2, '0');
          },
          scrollTrigger: {
            trigger: sec, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.6, invalidateOnRefresh: true
          }
        });
        h.st = h.tween.scrollTrigger;

        if (!reduce) all.forEach(c => gsap.from(c, {
          y: 40, opacity: 0.25, duration: 0.7, ease: 'power3.out',
          scrollTrigger: { containerAnimation: h.tween, trigger: c, start: 'left 92%', toggleActions: 'play none none reverse' }
        }));
        // Each card's text (title, description, skills) fades up in turn, the same reveal the section text uses.
        // Cards already in view when the section arrives reveal as it scrolls in; the rest as they slide into view.
        if (!reduce) all.forEach(c => {
          const parts = $$('[data-card-body] > *', c);
          if (!parts.length) return;
          const inView = c.offsetLeft < clip.clientWidth * 0.9;
          gsap.from(parts, {
            y: 28, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07,
            scrollTrigger: inView
              ? { trigger: sec, start: 'top 70%', once: true }
              : { containerAnimation: h.tween, trigger: c, start: 'left 85%', once: true }
          });
        });
        // Keyboard focus on an item: bring it on screen by scrolling to its snap point (the browser would
        // otherwise scroll the overflow-hidden clip sideways and desync the track)
        track.addEventListener('focusin', e => {
          const c = e.target.closest(itemSel); if (!c) return;
          clip.scrollLeft = 0; requestAnimationFrame(() => { clip.scrollLeft = 0; });
          const y = h.st.start + Math.min(dist(), cardX(c));
          if (Math.abs(window.scrollY - y) > 2) window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
        });
        // Where each item snaps into place
        h.snapPoints = () => { const d = dist(); return d > 0 ? items().map(c => h.st.start + Math.min(d, cardX(c))) : []; };
        return h;
      };

      const hs = this.hs = [makeHScroll($('[data-sec="1"]'), '[data-card]')];
      this.hST = hs[0].st; this.dist = hs[0].dist; this.cards = hs[0].items;

      // Sideways scrolling: a horizontal trackpad swipe or a sideways touch swipe over a pinned scroller moves the
      // page the same way the vertical wheel does, so the cards can be scrolled in either direction. It only takes
      // over while the section is pinned (and always stops the browser's swipe-to-go-back there); everywhere else
      // sideways gestures behave normally. The usual card snapping applies when the gesture ends.
      hs.forEach(h => {
        const pinned = () => window.scrollY >= h.st.start - 2 && window.scrollY <= h.st.end + 2;
        const moveBy = d => window.scrollTo(0, Math.min(h.st.end, Math.max(h.st.start, window.scrollY + d)));
        h.sec.addEventListener('wheel', e => {
          if (this._modalOpen || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !pinned()) return;
          e.preventDefault();
          moveBy(e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX);
        }, { passive: false });
        let x = null, y = 0, axis = null;
        h.sec.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; axis = null; }, { passive: true });
        h.sec.addEventListener('touchmove', e => {
          if (x === null || this._modalOpen || e.touches.length > 1) return;
          const t = e.touches[0], dx = t.clientX - x, dy = t.clientY - y;
          // Decide once per gesture whether it's sideways (ours) or vertical (the browser's)
          if (!axis) { if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return; axis = Math.abs(dx) > Math.abs(dy) && pinned() ? 'x' : 'y'; }
          if (axis !== 'x') return;
          e.preventDefault();
          moveBy(-dx);
          x = t.clientX; y = t.clientY;
        }, { passive: false });
        h.sec.addEventListener('touchend', () => { x = null; axis = null; }, { passive: true });
      });

      gsap.set('[data-marker]', { scaleX: 0, transformOrigin: 'left center' });

      // Hero intro: the intro line and facts slide in from the left edge, the photo from the right
      if (!reduce) {
        const clip = $('[data-hero-clip]');
        // Clip during the intro so the photo sliding in from the right doesn't widen the page. The clip is grown
        // vertically for the intro (padding offset by an equal negative margin, so nothing moves) so the tops and
        // tails of the letters aren't cut off while they slide in.
        const bleed = Math.ceil(parseFloat(getComputedStyle($('[data-hero-intro] p')).fontSize) * 0.2) + 'px';
        const introStyle = { overflow: 'hidden', paddingTop: bleed, marginTop: '-' + bleed, paddingBottom: bleed, marginBottom: '-' + bleed };
        Object.assign(clip.style, introStyle);
        const cr = clip.getBoundingClientRect();
        const left = $$('[data-hero-left]'), right = $$('[data-hero-right]');
        // The photo waits just past the clip's right edge, where its drop shadow would still bleed into view as a
        // grey strip. Drop the shadow to transparent for the slide and fade it back in as the photo lands.
        const photo = $('[data-hero-photo]'), shadow = photo.style.boxShadow, sh = { a: 0 };
        const shade = () => { photo.style.boxShadow = shadow.replace(/,\s*[\d.]+\)/, ',' + sh.a + ')'); };
        shade();
        gsap.timeline({ delay: 0.05, onComplete: () => { Object.assign(clip.style, Object.fromEntries(Object.keys(introStyle).map(k => [k, '']))); photo.style.boxShadow = shadow; } })
          .from(left, { x: i => -(left[i].getBoundingClientRect().right - cr.left), duration: 0.9, ease: 'power4.out', stagger: 0.1, immediateRender: true })
          .from(right, { x: k => cr.right - right[k].getBoundingClientRect().left, duration: 0.7, ease: 'power4.out', stagger: 0.08, immediateRender: true }, '<0.2')
          .to(sh, { a: 0.12, duration: 0.4, ease: 'power2.out', onUpdate: shade }, '<0.3');
      }
      // The from() tweens above have already moved the hero pieces off-screen (immediateRender), so the
      // pre-script hiding from index.html can come off in the same frame with nothing visible in between.
      document.documentElement.classList.remove('hero-pending');

      // Underline under "Hey, I'm Ross!" draws in once the intro has slid into place
      const heroMarker = $('[data-hero-marker]');
      if (heroMarker) gsap.to(heroMarker, { scaleX: 1, duration: 0.7, ease: 'power3.inOut', delay: reduce ? 0 : 1.0 });

      this.pos = [];
      $$('[data-sec]').forEach((sec, i) => {
        const h = i === 1 ? hs[0] : null;
        this.pos[i] = h ? h.st : ScrollTrigger.create({ trigger: sec, start: 'top top' });
        // The hero's marker draws once on load (above) rather than with the section; not every section has a
        // marker (the toolbelt's title doesn't)
        const tl = gsap.timeline({ paused: true }), marker = i === 0 ? null : $('[data-marker]', sec);
        if (marker) tl.to(marker, { scaleX: 1, duration: 0.7, ease: 'power3.inOut' }, 0.15);
        ScrollTrigger.create({
          trigger: sec, start: 'top 55%', end: h ? () => '+=' + (innerHeight * 1.1 + h.dist()) : 'bottom 45%',
          onToggle: s => (s.isActive ? tl.play() : tl.reverse())
        });
        const rev = $$('[data-reveal]', sec);
        if (rev.length && !reduce) gsap.from(rev, {
          y: 28, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07,
          delay: i === 0 ? 0.35 : 0,
          scrollTrigger: { trigger: sec, start: 'top 70%', once: true }
        });
      });

      // Highlights under the hero: same fade-up reveal as the section text, when they scroll into view
      if (!reduce) gsap.from('[data-hl]', {
        y: 28, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07,
        scrollTrigger: { trigger: '[data-highlights]', start: 'top 85%', once: true }
      });

      // Toolbelt chips
      if (!reduce) gsap.from('[data-chip]', {
        scale: 0.6, opacity: 0, duration: 0.4, ease: 'back.out(2)', stagger: 0.015,
        scrollTrigger: { trigger: '[data-sec="2"]', start: 'top 60%', once: true }
      });

      // Top bar slides in once the hero is left behind
      const topbar = $('[data-topbar]');
      let barShown = false;
      const showBar = () => gsap.to(topbar, { yPercent: 0, y: 0, duration: 0.45, ease: 'power3.out', overwrite: true });
      const hideBar = () => gsap.to(topbar, { yPercent: -100, duration: 0.35, ease: 'power3.in', overwrite: true });
      ScrollTrigger.create({ trigger: '[data-sec="0"]', start: 'bottom 60%',
        onEnter: () => { barShown = true; showBar(); },
        onLeaveBack: () => { barShown = false; if (!topbar.contains(document.activeElement)) hideBar(); } });
      gsap.set(topbar, { yPercent: -100, y: 0 });
      // Keyboard users can tab into the bar while it's tucked away: slide it in while it has focus
      topbar.addEventListener('focusin', showBar);
      topbar.addEventListener('focusout', e => { if (!barShown && !topbar.contains(e.relatedTarget)) hideBar(); });

      // Snap points: only the project cards, while the Projects section is pinned. The rest of the page scrolls freely.
      const layout = () => {
        const max = ScrollTrigger.maxScroll(window) || 1;
        hs.forEach(h => h.st.animation.vars.onUpdate.call(h.st.animation));
        const h = hs[0];
        this.snapRange = [h.st.start / max, h.st.end / max];
        this.snapPts = h.snapPoints().map(v => v / max).sort((a, b) => a - b);
      };
      ScrollTrigger.addEventListener('refresh', layout);

      // Top bar: mark the link for the section in view (nothing in the hero, where the bar is hidden)
      const navLinks = $$('[data-topbar] nav [data-go]');
      const setNav = () => {
        const y = window.scrollY + innerHeight * 0.4;
        let a = 0;
        this.pos.forEach((p, k) => { if (y >= p.start) a = k; });
        navLinks.forEach(l => {
          const on = +l.dataset.go === a;
          l.classList.toggle('is-active', on);
          on ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current');
        });
      };
      ScrollTrigger.create({ start: 0, end: 'max', onUpdate: setNav });
      ScrollTrigger.addEventListener('refresh', setNav);

      // GSAP snapping: each project card, only inside the pinned Projects section
      if (!reduce) ScrollTrigger.create({
        start: 0, end: 'max',
        snap: {
          snapTo: v => {
            if (!(this.props.snap ?? true) || !this.snapPts || !this.snapPts.length) return v;
            const [s0, s1] = this.snapRange;
            if (v < s0 || v > s1) return v;
            return this.snapPts.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
          },
          duration: { min: 0.3, max: 0.8 }, delay: 0.1, ease: 'power2.inOut'
        }
      });
    });

    ScrollTrigger.refresh();
  }
}
