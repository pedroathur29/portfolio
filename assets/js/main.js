(() => {
  'use strict';
  window.__mainReady = true;

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  let lang = 'pt';
  let menuOpen = false;
  const scrambleStops = new Set();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());

  /* One rAF loop shared by every smoothed effect; it sleeps once nothing moves. */
  const tickers = new Set();
  let ticking = false;
  const wake = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  function frame() {
    let busy = false;
    tickers.forEach((fn) => { if (fn()) busy = true; });
    if (busy) requestAnimationFrame(frame); else ticking = false;
  }

  /* ---------- statement: words light up as the section scrolls ---------- */
  const statement = $('[data-fill]');
  let words = [];

  function buildStatement() {
    if (!statement) return;
    const text = statement.getAttribute('data-' + lang) || statement.textContent;
    statement.textContent = '';
    const frag = document.createDocumentFragment();
    text.split(/\s+/).forEach((raw, i, arr) => {
      const span = document.createElement('span');
      span.className = raw.startsWith('*') ? 'w w-accent' : 'w';
      span.textContent = raw.replace(/\*/g, '');
      frag.appendChild(span);
      if (i < arr.length - 1) frag.appendChild(document.createTextNode(' '));
    });
    statement.appendChild(frag);
    words = $$('.w', statement);
    updateFill();
  }

  function updateFill() {
    if (!words.length) return;
    if (reduced) { words.forEach((w) => w.classList.add('is-lit')); return; }
    const r = statement.getBoundingClientRect();
    const start = innerHeight * 0.85;
    const end = innerHeight * 0.35;
    const p = clamp((start - r.top) / (r.height + start - end), 0, 1);
    const lit = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle('is-lit', i < lit));
  }

  /* ---------- both languages reserve the same space, so switching moves nothing ---------- */
  function lockLangSizes() {
    const items = $$('[data-pt]').filter((el) => !el.closest('.marquee, .mobile-menu, .palette-menu'));
    // Inline labels reserve width on their box; blocks reserve height.
    const boxes = items.map((el) => {
      const roll = el.parentElement.classList.contains('roll') ? el.parentElement : null;
      const box = roll || el;
      const inline = !!roll || getComputedStyle(el).display === 'inline';
      return { el, box, inline, w: 0, h: 0 };
    });
    boxes.forEach((b) => { b.box.style.minWidth = ''; b.box.style.minHeight = ''; if (b.inline) b.box.style.display = 'inline-block'; });
    ['pt', 'en'].forEach((l) => {
      boxes.forEach((b) => { const v = b.el.getAttribute('data-' + l); if (v != null) b.el.textContent = v.replace(/\*/g, ''); });
      boxes.forEach((b) => { b.w = Math.max(b.w, b.box.offsetWidth); b.h = Math.max(b.h, b.box.offsetHeight); });
    });
    boxes.forEach((b) => {
      const v = b.el.getAttribute('data-' + lang);
      if (v != null && !b.el.hasAttribute('data-fill')) b.el.textContent = v;
      if (b.inline) b.box.style.minWidth = b.w ? b.w + 'px' : '';
      else b.box.style.minHeight = b.h ? b.h + 'px' : '';
    });
    buildStatement();
  }

  /* ---------- i18n ---------- */
  const TITLES = {
    pt: 'Arthur Souza — Desenvolvedor front-end',
    en: 'Arthur Souza — Front-end developer',
  };
  const readLang = () => { try { return localStorage.getItem('lang'); } catch (e) { return null; } };
  const saveLang = (l) => { try { localStorage.setItem('lang', l); } catch (e) { /* storage blocked */ } };

  function applyLang(l) {
    lang = l === 'en' ? 'en' : 'pt';
    root.lang = lang === 'pt' ? 'pt-BR' : 'en';
    document.title = TITLES[lang];
    scrambleStops.forEach((stop) => stop());
    $$('[data-pt]').forEach((el) => {
      if (el.hasAttribute('data-fill')) return;
      const v = el.getAttribute('data-' + lang);
      if (v != null) el.textContent = v;
    });
    $$('[data-pt-label]').forEach((el) => el.setAttribute('aria-label', el.getAttribute('data-' + lang + '-label')));
    $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    buildStatement();
  }

  $$('.lang button').forEach((b) => b.addEventListener('click', () => {
    applyLang(b.dataset.lang);
    saveLang(lang);
    layoutWork();
  }));

  /* ---------- header, progress bar and every scroll-linked effect ---------- */
  const header = $('.site-header');
  const bar = $('.progress span');
  const contact = $('.contact');
  let lastY = scrollY;
  let dir = 1;
  let scrollQueued = false;

  function updateContact() {
    if (!contact || reduced) return;
    const r = contact.getBoundingClientRect();
    const p = clamp((innerHeight - r.top) / (innerHeight * 0.75), 0, 1);
    const e = 1 - Math.pow(1 - p, 3);
    contact.style.setProperty('--cs', (0.9 + 0.1 * e).toFixed(4));
    contact.style.setProperty('--cr', ((1 - e) * 36).toFixed(1) + 'px');
  }

  /* ---------- projects: pinned horizontal scroll on large screens ---------- */
  const work = $('.work');
  const workTrack = $('.work-track');
  const workBar = $('.work-bar span');
  const panels = $$('.panel');
  const wideMq = matchMedia('(min-width: 901px) and (min-height: 560px)');
  let travel = 0;

  const pin = $('.work-pin');
  const viewH = () => pin.offsetHeight;
  let lastPanel = null;

  function panelTop(panel) {
    const x = clamp(panel.offsetLeft - (root.clientWidth - panel.offsetWidth) / 2, 0, travel);
    return work.getBoundingClientRect().top + scrollY + (x / travel) * (work.offsetHeight - viewH());
  }
  function goToPanel(panel, behavior) {
    pin.scrollLeft = 0;
    scrollTo({ top: panelTop(panel), behavior });
  }

  function layoutWork() {
    if (!work) return;
    const on = wideMq.matches && !reduced;
    const keep = on !== work.classList.contains('is-horizontal') ? lastPanel : null;
    work.classList.toggle('is-horizontal', on);
    if (!on) {
      travel = 0;
      work.style.removeProperty('--work-h');
      workTrack.style.transform = '';
      panels.forEach((p) => p.style.removeProperty('--lx'));
      if (keep) keep.scrollIntoView({ behavior: 'auto' });
      return;
    }
    travel = Math.max(0, workTrack.scrollWidth - root.clientWidth);
    work.style.setProperty('--work-h', travel + viewH() + 'px');
    if (keep) goToPanel(keep, 'auto');
    updateWork();
  }
  function updateWork() {
    const r = work.getBoundingClientRect();
    const inView = r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5;
    if (travel) {
      const p = clamp(-r.top / Math.max(1, r.height - viewH()), 0, 1);
      workTrack.style.transform = `translate3d(${(-p * travel).toFixed(1)}px,0,0)`;
      if (workBar) workBar.style.transform = `scaleX(${p.toFixed(4)})`;
    }
    if (!inView) { lastPanel = null; return; }
    let best = Infinity;
    panels.forEach((panel) => {
      const b = panel.getBoundingClientRect();
      const d = Math.hypot(b.left + b.width / 2 - innerWidth / 2, b.top + b.height / 2 - innerHeight / 2);
      if (d < best) { best = d; lastPanel = panel; }
      if (travel && b.right > 0 && b.left < innerWidth) {
        panel.style.setProperty('--lx', ((b.left + b.width / 2 - innerWidth / 2) * 0.18).toFixed(1) + 'px');
      }
    });
  }

  // Anchors point at vertical positions; inside the pinned section they must become horizontal progress.
  function goToHash() {
    const target = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    if (!target) return;
    if (travel && target.classList.contains('panel')) goToPanel(target, 'auto');
    else target.scrollIntoView({ behavior: 'auto' });
  }

  function onScrollFrame() {
    scrollQueued = false;
    const y = scrollY;
    const dy = y - lastY;
    lastY = y;
    const max = root.scrollHeight - innerHeight;
    if (bar) bar.style.transform = `scaleX(${max > 0 ? (y / max).toFixed(4) : 0})`;
    if (header) {
      header.classList.toggle('is-scrolled', y > 16);
      if (!menuOpen && !header.contains(document.activeElement)) {
        if (dy > 4 && y > innerHeight * 0.5) header.classList.add('is-hidden');
        else if (dy < -4 || y <= innerHeight * 0.5) header.classList.remove('is-hidden');
      }
    }
    if (dy !== 0) { dir = dy > 0 ? 1 : -1; marqueeKick(dy); }
    updateFill();
    updateContact();
    updateWork();
  }
  const onScroll = () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScrollFrame); } };

  if (header) header.addEventListener('focusin', () => header.classList.remove('is-hidden'));

  /* ---------- marquee: speeds up with scroll velocity and follows its direction ---------- */
  const track = $('.marquee-track');
  let mAnim = null;
  let mRate = 1;
  let mBoost = 0;
  if (track && !reduced && track.getAnimations) {
    mAnim = track.getAnimations()[0] || null;
    // Start deep into the timeline so a negative playbackRate never hits the start and stops.
    if (mAnim) mAnim.currentTime = 80000 * 500;
  }
  function marqueeKick(dy) {
    if (!mAnim) return;
    mBoost = clamp(mBoost + Math.abs(dy) * 0.03, 0, 6);
    wake();
  }
  if (mAnim) {
    tickers.add(() => {
      mBoost = lerp(mBoost, 0, 0.05);
      mRate = lerp(mRate, dir * (1 + mBoost), 0.12);
      mAnim.playbackRate = mRate;
      return mBoost > 0.01 || Math.abs(mRate - dir) > 0.01;
    });
  }

  /* ---------- hero: depth parallax, live measurements, clock, coordinates ---------- */
  const hero = $('.hero');
  if (hero && finePointer && !reduced) {
    let mx = 0; let my = 0; let tx = 0; let ty = 0;
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      wake();
    });
    hero.addEventListener('pointerleave', () => { tx = 0; ty = 0; wake(); });
    tickers.add(() => {
      mx = lerp(mx, tx, 0.07);
      my = lerp(my, ty, 0.07);
      hero.style.setProperty('--mx', mx.toFixed(4));
      hero.style.setProperty('--my', my.toFixed(4));
      return Math.abs(mx - tx) > 0.0005 || Math.abs(my - ty) > 0.0005;
    });
  }

  const cx = $('#cx');
  const cy = $('#cy');
  if (cx && cy && finePointer) {
    addEventListener('pointermove', (e) => {
      cx.textContent = String(Math.max(0, Math.round(e.clientX))).padStart(4, '0');
      cy.textContent = String(Math.max(0, Math.round(e.clientY))).padStart(4, '0');
    }, { passive: true });
  }

  const title = $('.hero-title');
  const dimValue = $('.dim-value');
  const specSize = $('.spec-size');
  let counting = false;
  function measure(countUp) {
    if (!title) return;
    const w = Math.round(title.getBoundingClientRect().width);
    if (specSize) specSize.textContent = Math.round(parseFloat(getComputedStyle(title).fontSize)) + 'px';
    if (!dimValue) return;
    if (!countUp || reduced) { if (!counting) dimValue.textContent = w; return; }
    counting = true;
    const start = performance.now() + 700;
    const dur = 1100;
    const step = (now) => {
      const t = clamp((now - start) / dur, 0, 1);
      dimValue.textContent = Math.round(w * (1 - Math.pow(1 - t, 4)));
      if (t < 1) requestAnimationFrame(step);
      else { counting = false; measure(false); }
    };
    requestAnimationFrame(step);
  }
  if (title) {
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fontsReady.then(() => {
      measure(true);
      if ('ResizeObserver' in window) new ResizeObserver(() => measure(false)).observe(title);
    });
  }

  const clock = $('#clock');
  if (clock) {
    let fmt = null;
    try {
      fmt = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
      });
    } catch (e) { /* time zone data unavailable */ }
    const tickClock = () => { if (fmt) clock.textContent = fmt.format(new Date()); };
    tickClock();
    setInterval(tickClock, 1000);
  }

  /* ---------- reveal on scroll + nav scrollspy ---------- */
  const revealTargets = $$('[data-reveal], [data-inview]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealTargets.forEach((el) => io.observe(el));

    const navLinks = $$('.site-nav a');
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        navLinks.forEach((a) => {
          const on = a.getAttribute('href') === '#' + en.target.id;
          a.classList.toggle('is-active', on);
          if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section[id]').forEach((s) => spy.observe(s));
  } else {
    revealTargets.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- project covers: strokes draw themselves when a panel is seen ---------- */
  $$('.cover svg').forEach((svg) => {
    let i = 0;
    $$('[data-draw]', svg).forEach((el) => {
      if (typeof el.getTotalLength !== 'function') return;
      el.style.setProperty('--len', Math.ceil(el.getTotalLength()) + 1 + 'px');
      el.style.setProperty('--i', i++);
    });
    svg.classList.add('draw-ready');
  });
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-seen'); seen.unobserve(en.target); }
      });
    }, { threshold: 0.35 });
    panels.forEach((p) => seen.observe(p));
  } else {
    panels.forEach((p) => p.classList.add('is-seen'));
  }

  // Keyboard focus on or inside a panel scrolls the page to that panel.
  panels.forEach((panel) => panel.addEventListener('focusin', (e) => {
    if (travel && e.target.matches(':focus-visible')) goToPanel(panel, 'auto');
  }));

  $$('[data-open]').forEach((a) => a.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const panel = $(`.panel[data-id="${a.dataset.open}"]`);
    if (!panel) return;
    if (travel) { e.preventDefault(); goToPanel(panel, 'smooth'); }
    // Keyboard activation (detail 0) moves focus along, so Tab continues from the panel.
    if (e.detail === 0) setTimeout(() => panel.focus({ preventScroll: !!travel }), 0);
  }));
  addEventListener('hashchange', goToHash);

  /* ---------- infinite animations rest when off screen, or on request ---------- */
  if ('IntersectionObserver' in window) {
    const rest = new IntersectionObserver((entries) => {
      entries.forEach((en) => en.target.classList.toggle('is-offscreen', !en.isIntersecting));
    });
    $$('.hero, .marquee, .panel').forEach((el) => rest.observe(el));
  }
  const motionBtn = $('.motion-toggle');
  if (motionBtn) {
    motionBtn.addEventListener('click', () => {
      const paused = root.classList.toggle('motion-paused');
      motionBtn.setAttribute('aria-pressed', String(paused));
    });
  }

  /* ---------- magnetic buttons ---------- */
  if (finePointer && !reduced) {
    $$('.magnetic').forEach((el) => {
      let x = 0; let y = 0; let tx = 0; let ty = 0;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        tx = (e.clientX - (r.left + r.width / 2)) * 0.35;
        ty = (e.clientY - (r.top + r.height / 2)) * 0.35;
        wake();
      });
      el.addEventListener('pointerleave', () => { tx = 0; ty = 0; wake(); });
      tickers.add(() => {
        x = lerp(x, tx, 0.18);
        y = lerp(y, ty, 0.18);
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
        return Math.abs(x - tx) > 0.05 || Math.abs(y - ty) > 0.05;
      });
    });
  }

  /* ---------- skills: text decodes on hover ---------- */
  if (finePointer && !reduced) {
    const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/{}#';
    $$('[data-scramble]').forEach((el) => {
      el.dataset.text = el.textContent;
      let raf = 0;
      const stop = () => {
        cancelAnimationFrame(raf);
        el.classList.remove('is-scrambling');
        scrambleStops.delete(stop);
      };
      el.addEventListener('pointerenter', () => {
        stop();
        const text = el.getAttribute('data-' + lang) || el.dataset.text;
        el.classList.add('is-scrambling');
        scrambleStops.add(stop);
        let f = 0;
        const total = text.length * 2 + 8;
        const run = () => {
          f++;
          let out = '';
          for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            out += ch === ' ' || f > i * 2 + 6 ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
          }
          el.textContent = out;
          if (f < total) raf = requestAnimationFrame(run); else { el.textContent = text; stop(); }
        };
        run();
      });
    });
  }

  /* ---------- optional custom cursor (off by default) ---------- */
  const cursorToggle = $('.cursor-toggle');
  const dot = $('.cursor-dot');
  const ring = $('.cursor-ring');
  if (cursorToggle && dot && ring && finePointer && !reduced) {
    let on = false; let mx = 0; let my = 0; let rx = 0; let ry = 0;
    const setCursor = (value) => {
      on = value;
      cursorToggle.setAttribute('aria-pressed', String(on));
      document.body.classList.toggle('cursor-on', on);
      rx = mx; ry = my;
      wake();
    };
    cursorToggle.addEventListener('click', () => setCursor(!on));
    // The toggle disappears on narrow windows, so the cursor must not stay on.
    matchMedia('(max-width: 900px)').addEventListener('change', (e) => { if (e.matches && on) setCursor(false); });
    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      if (!on) return;
      const t = e.target;
      ring.classList.toggle('is-active', !!(t.closest && t.closest('a, button, [data-scramble]')));
      wake();
    }, { passive: true });
    tickers.add(() => {
      if (!on) return false;
      rx = lerp(rx, mx, 0.2);
      ry = lerp(ry, my, 0.2);
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
      return Math.abs(rx - mx) > 0.1 || Math.abs(ry - my) > 0.1;
    });
  } else if (cursorToggle) {
    cursorToggle.hidden = true;
  }

  /* ---------- contact: copy email ---------- */
  const copyBtn = $('#copy-email');
  const emailLink = $('#email-link');
  const email = copyBtn ? copyBtn.dataset.email : '';
  if (copyBtn && email) {
    copyBtn.hidden = false;
    if (emailLink) { emailLink.textContent = email; emailLink.href = 'mailto:' + email; }
    const label = $('.roll > span', copyBtn);
    const status = $('#copy-status');
    copyBtn.addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(email); ok = true; } catch (e) {
        if (emailLink) {
          const range = document.createRange();
          range.selectNodeContents(emailLink);
          const sel = getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }
      }
      const msg = ok
        ? (lang === 'pt' ? 'E-mail copiado' : 'Email copied')
        : (lang === 'pt' ? 'Selecionado — use Ctrl+C' : 'Selected — press Ctrl+C');
      label.textContent = msg;
      if (status) status.textContent = msg;
      clearTimeout(copyBtn._reset);
      copyBtn._reset = setTimeout(() => { label.textContent = label.getAttribute('data-' + lang); }, 2200);
    });
  }

  /* ---------- mobile menu ---------- */
  const menuBtn = $('.menu-toggle');
  const menu = $('#mobile-menu');
  function setMenu(open) {
    menuOpen = open;
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('menu-open', open);
    $$('main, .site-footer, .skip').forEach((el) => { el.inert = open; });
    if (open) {
      menu.hidden = false;
      if (header) header.classList.remove('is-hidden');
      requestAnimationFrame(() => menu.classList.add('is-open'));
      const first = $('a', menu);
      if (first) first.focus({ preventScroll: true });
    } else {
      menu.classList.remove('is-open');
      setTimeout(() => { if (!menuOpen) menu.hidden = true; }, reduced ? 0 : 380);
    }
  }
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', () => setMenu(!menuOpen));
    $('.brand').addEventListener('click', () => { if (menuOpen) setMenu(false); });
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menuOpen) { setMenu(false); menuBtn.focus(); }
    });
    matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches && menuOpen) setMenu(false); });
  }

  /* ---------- spotlight follows the pointer ---------- */
  const spot = $('.spotlight');
  if (spot && finePointer && !reduced) {
    let x = innerWidth * 0.28; let y = innerHeight * 0.32; let tx = x; let ty = y;
    addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; wake(); }, { passive: true });
    tickers.add(() => {
      if (root.getAttribute('data-palette') !== 'noite') return false;
      x = lerp(x, tx, 0.1);
      y = lerp(y, ty, 0.1);
      spot.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      return Math.abs(x - tx) > 0.3 || Math.abs(y - ty) > 0.3;
    });
  }

  /* ---------- colour palettes ---------- */
  const paletteBtn = $('.palette-toggle');
  const paletteMenu = $('#palette-menu');
  const paletteOptions = $$('[data-set-palette]');
  const themeMeta = $('meta[name="theme-color"]');

  function applyPalette(name) {
    if (!paletteOptions.some((o) => o.dataset.setPalette === name)) name = 'noite';
    root.setAttribute('data-palette', name);
    paletteOptions.forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.setPalette === name)));
    if (themeMeta) themeMeta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
  }
  function setPaletteMenu(open) {
    paletteMenu.hidden = !open;
    paletteBtn.setAttribute('aria-expanded', String(open));
  }
  if (paletteBtn && paletteMenu) {
    paletteBtn.addEventListener('click', () => setPaletteMenu(paletteMenu.hidden));
    paletteOptions.forEach((o) => o.addEventListener('click', () => {
      const name = o.dataset.setPalette;
      const r = paletteBtn.getBoundingClientRect();
      root.style.setProperty('--vx', r.left + r.width / 2 + 'px');
      root.style.setProperty('--vy', r.top + r.height / 2 + 'px');
      setPaletteMenu(false);
      paletteBtn.focus({ preventScroll: true });
      if (document.startViewTransition && !reduced) document.startViewTransition(() => applyPalette(name));
      else applyPalette(name);
      try { localStorage.setItem('palette2', name); } catch (e) { /* storage blocked */ }
    }));
    document.addEventListener('pointerdown', (e) => {
      if (!paletteMenu.hidden && !e.target.closest('.palette')) setPaletteMenu(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !paletteMenu.hidden) { setPaletteMenu(false); paletteBtn.focus(); }
    });
    addEventListener('scroll', () => { if (!paletteMenu.hidden) setPaletteMenu(false); }, { passive: true });
    $('.palette').addEventListener('focusout', (e) => {
      if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setPaletteMenu(false);
    });
    applyPalette(root.getAttribute('data-palette') || 'noite');
  }

  /* ---------- init ---------- */
  const saved = readLang();
  applyLang(saved || 'pt');
  layoutWork();
  onScrollFrame();
  wideMq.addEventListener('change', layoutWork);
  addEventListener('resize', layoutWork, { passive: true });
  let lockedWidth = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === lockedWidth) return;
    lockedWidth = innerWidth;
    lockLangSizes();
    layoutWork();
  }, { passive: true });
  // Re-apply an incoming anchor once fonts and images have settled the layout.
  const fontsDone = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const loaded = new Promise((done) => {
    if (document.readyState === 'complete') done(); else addEventListener('load', done, { once: true });
  });
  Promise.all([fontsDone, loaded]).then(() => { lockLangSizes(); layoutWork(); requestAnimationFrame(goToHash); });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
})();
