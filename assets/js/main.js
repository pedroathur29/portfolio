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
  let previewApi = null;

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
  }));

  /* ---------- header, progress bar and every scroll-linked effect ---------- */
  const header = $('.site-header');
  const bar = $('.progress span');
  const contact = $('.contact');
  const letters = $$('.p-letter');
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

  function updateLetters() {
    if (reduced) return;
    const vh = innerHeight;
    letters.forEach((l) => {
      const r = l.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      l.style.setProperty('--ly', ((r.top + r.height / 2 - vh / 2) * -0.12).toFixed(1) + 'px');
    });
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
    updateLetters();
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
    if (mAnim) mAnim.currentTime = 40000 * 500;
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

  /* ---------- project covers: measure strokes so they can draw themselves in ---------- */
  $$('.cover svg').forEach((svg) => {
    let i = 0;
    $$('[data-draw]', svg).forEach((el) => {
      if (typeof el.getTotalLength !== 'function') return;
      el.style.setProperty('--len', Math.ceil(el.getTotalLength()) + 1 + 'px');
      el.style.setProperty('--i', i++);
    });
    svg.classList.add('draw-ready');
  });

  /* ---------- project accordion ---------- */
  const projects = $$('.project');
  function setProject(p, open) {
    const btn = $('.project-row', p);
    const panel = $('.project-panel', p);
    p.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    if ('inert' in panel) panel.inert = !open;
    if (open && previewApi) previewApi.hide();
  }
  projects.forEach((p) => {
    const btn = $('.project-row', p);
    const panel = $('.project-panel', p);
    if ('inert' in panel) panel.inert = true;
    btn.addEventListener('click', () => setProject(p, !p.classList.contains('is-open')));
    // The colour flood grows from whichever edge the pointer came in through.
    const setOrigin = (e) => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--origin', e.clientY < r.top + r.height / 2 ? '0%' : '100%');
    };
    btn.addEventListener('pointerenter', setOrigin);
    btn.addEventListener('pointerleave', setOrigin);
  });
  $$('[data-open]').forEach((a) => a.addEventListener('click', () => {
    const p = $(`.project[data-id="${a.dataset.open}"]`);
    if (p && !p.classList.contains('is-open')) setTimeout(() => setProject(p, true), reduced ? 0 : 650);
  }));

  /* ---------- cursor-following project preview ---------- */
  const preview = $('.preview');
  const list = $('.projects');
  if (preview && list && finePointer && !reduced) {
    const items = projects.map((p) => {
      const item = document.createElement('div');
      item.className = 'preview-item';
      item.style.setProperty('--tone', p.style.getPropertyValue('--tone'));
      const cover = $('.cover', p).cloneNode(true);
      const svg = $('svg', cover);
      if (svg) { svg.removeAttribute('role'); svg.setAttribute('aria-hidden', 'true'); }
      item.appendChild(cover);
      preview.appendChild(item);
      return item;
    });
    let x = 0; let y = 0; let tx = 0; let ty = 0; let ox = 28;
    let visible = false;
    const hide = () => { visible = false; preview.classList.remove('is-visible'); };
    const show = (idx) => {
      if (projects[idx].classList.contains('is-open')) { hide(); return; }
      items.forEach((it, j) => {
        it.classList.toggle('is-active', j === idx);
        it.classList.toggle('is-above', j < idx);
      });
      if (!visible) { visible = true; x = tx; y = ty; preview.classList.add('is-visible'); }
      wake();
    };
    previewApi = { hide };
    projects.forEach((p, idx) => {
      const row = $('.project-row', p);
      row.addEventListener('pointerenter', () => show(idx));
      row.addEventListener('pointerleave', (e) => {
        const next = e.relatedTarget;
        if (!next || !next.closest || !next.closest('.project-row')) hide();
      });
    });
    addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; if (visible) wake(); }, { passive: true });
    addEventListener('scroll', () => { if (visible) hide(); }, { passive: true });
    tickers.add(() => {
      if (!visible) return false;
      const w = preview.offsetWidth;
      const h = preview.offsetHeight;
      const prevX = x;
      x = lerp(x, tx, 0.16);
      y = lerp(y, ty, 0.16);
      ox = lerp(ox, tx > innerWidth - w - 80 ? -(w + 28) : 28, 0.12);
      const rot = clamp((x - prevX) * 0.45, -8, 8);
      preview.style.transform = `translate3d(${(x + ox).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      return Math.abs(x - tx) > 0.1 || Math.abs(y - ty) > 0.1;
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
      el.addEventListener('pointerenter', () => {
        const text = el.getAttribute('data-' + lang) || el.dataset.text;
        cancelAnimationFrame(raf);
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
          if (f < total) raf = requestAnimationFrame(run); else el.textContent = text;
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
    cursorToggle.addEventListener('click', () => {
      on = !on;
      cursorToggle.setAttribute('aria-pressed', String(on));
      document.body.classList.toggle('cursor-on', on);
      rx = mx; ry = my;
      wake();
    });
    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      if (!on) return;
      const t = e.target;
      const light = !!(t.closest && t.closest('.contact, .marquee'));
      ring.classList.toggle('is-active', !!(t.closest && t.closest('a, button, [data-scramble]')));
      ring.classList.toggle('on-light', light);
      dot.classList.toggle('on-light', light);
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
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menuOpen) { setMenu(false); menuBtn.focus(); }
    });
    matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches && menuOpen) setMenu(false); });
  }

  /* ---------- colour palettes ---------- */
  const paletteBtn = $('.palette-toggle');
  const paletteMenu = $('#palette-menu');
  const paletteOptions = $$('[data-set-palette]');
  const themeMeta = $('meta[name="theme-color"]');

  function applyPalette(name) {
    if (!paletteOptions.some((o) => o.dataset.setPalette === name)) name = 'amarelo';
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
      try { localStorage.setItem('palette', name); } catch (e) { /* storage blocked */ }
    }));
    document.addEventListener('pointerdown', (e) => {
      if (!paletteMenu.hidden && !e.target.closest('.palette')) setPaletteMenu(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !paletteMenu.hidden) { setPaletteMenu(false); paletteBtn.focus(); }
    });
    addEventListener('scroll', () => { if (!paletteMenu.hidden) setPaletteMenu(false); }, { passive: true });
    applyPalette(root.getAttribute('data-palette') || 'amarelo');
  }

  /* ---------- init ---------- */
  const saved = readLang();
  const browserPt = (navigator.language || 'pt').toLowerCase().startsWith('pt');
  applyLang(saved || (browserPt ? 'pt' : 'en'));
  onScrollFrame();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
})();
