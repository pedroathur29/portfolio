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

  function layoutWork() {
    if (!work) return;
    const on = wideMq.matches && !reduced;
    work.classList.toggle('is-horizontal', on);
    if (!on) {
      travel = 0;
      work.style.removeProperty('--work-h');
      workTrack.style.transform = '';
      return;
    }
    travel = Math.max(0, workTrack.scrollWidth - root.clientWidth);
    work.style.setProperty('--work-h', travel + innerHeight + 'px');
    updateWork();
  }
  function updateWork() {
    if (!travel) return;
    const r = work.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
    workTrack.style.transform = `translate3d(${(-p * travel).toFixed(1)}px,0,0)`;
    if (workBar) workBar.style.transform = `scaleX(${p.toFixed(4)})`;
    panels.forEach((panel) => {
      const b = panel.getBoundingClientRect();
      if (b.right < 0 || b.left > innerWidth) return;
      panel.style.setProperty('--lx', ((b.left + b.width / 2 - innerWidth / 2) * 0.18).toFixed(1) + 'px');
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

  $$('[data-open]').forEach((a) => a.addEventListener('click', (e) => {
    const panel = $(`.panel[data-id="${a.dataset.open}"]`);
    if (!panel || !travel) return;
    e.preventDefault();
    const x = clamp(panel.offsetLeft - (root.clientWidth - panel.offsetWidth) / 2, 0, travel);
    const top = work.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (x / travel) * (work.offsetHeight - innerHeight), behavior: 'smooth' });
  }));

  /* ---------- hero playground: tiny physics for blocks and title letters ---------- */
  const yard = $('.playground');
  const demolishBtn = $('.demolish');
  if (hero && yard && !reduced) {
    const heroBar = $('.hero-bar');
    const bodies = [];
    let held = null;
    let loose = false;
    const floorY = () => hero.clientHeight - (heroBar ? heroBar.offsetHeight : 0);
    const local = (e) => { const r = hero.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

    function paint(b) {
      b.el.style.transform = `translate3d(${(b.x - b.ox).toFixed(1)}px, ${(b.y - b.oy).toFixed(1)}px, 0) rotate(${b.a.toFixed(2)}deg)`;
    }

    function addPieces() {
      const small = innerWidth < 640;
      const set = small
        ? [['HTML', ''], ['CSS', 'piece-alt'], ['JS', 'piece-line'], ['', 'piece-ball']]
        : [['HTML', ''], ['CSS', 'piece-alt'], ['JavaScript', 'piece-line'], ['React', ''], ['3D', 'piece-alt'],
          ['Motion', 'piece-line'], ['', 'piece-ball'], ['</>', ''], ['', 'piece-ball piece-alt']];
      set.forEach(([label, cls], i) => {
        const el = document.createElement('div');
        el.className = 'piece ' + cls;
        el.textContent = label;
        yard.appendChild(el);
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const slot = (hero.clientWidth - w) / set.length;
        const b = { el, w, h, ox: 0, oy: 0, x: slot * i + Math.random() * slot, y: -h - i * 90, vx: (Math.random() - 0.5) * 3, vy: 0, a: 0, mode: 'free', char: false };
        bodies.push(b);
        paint(b);
        grab(b);
      });
      wake();
    }

    function grab(b) {
      b.el.addEventListener('pointerdown', (e) => {
        if (b.char && e.pointerType !== 'mouse') return;
        e.preventDefault();
        if (b.char) loosen(b);
        const p = local(e);
        held = { b, dx: p.x - b.x, dy: p.y - b.y, id: e.pointerId };
        b.mode = 'drag';
        b.vx = 0; b.vy = 0;
        b.el.classList.add('is-held');
        b.el.setPointerCapture(e.pointerId);
        wake();
      });
      b.el.addEventListener('pointermove', (e) => {
        if (!held || held.b !== b || held.id !== e.pointerId) return;
        const p = local(e);
        const x = clamp(p.x - held.dx, 0, hero.clientWidth - b.w);
        const y = Math.min(p.y - held.dy, floorY() - b.h);
        b.vx = clamp((x - b.x) * 0.8, -30, 30);
        b.vy = clamp((y - b.y) * 0.8, -30, 30);
        b.x = x; b.y = y;
        wake();
      });
      const drop = () => {
        if (!held || held.b !== b) return;
        held = null;
        b.mode = 'free';
        b.el.classList.remove('is-held');
        wake();
      };
      b.el.addEventListener('pointerup', drop);
      b.el.addEventListener('pointercancel', drop);
    }

    // Title letters only become bodies once touched, measured from their resting place.
    const chars = $$('.hero-title .char').map((el) => ({ el, w: 0, h: 0, ox: 0, oy: 0, x: 0, y: 0, vx: 0, vy: 0, a: 0, mode: 'home', char: true }));
    chars.forEach(grab);

    function loosen(b) {
      if (b.mode !== 'home') return;
      b.el.style.animation = 'none';
      b.el.style.transform = '';
      hero.classList.add('is-loose');
      const r = b.el.getBoundingClientRect();
      const h = hero.getBoundingClientRect();
      // The line box is taller than the glyph; trim it so letters rest on the floor.
      const trim = r.height * 0.14;
      b.w = r.width; b.h = r.height - trim * 2;
      b.ox = b.x = r.left - h.left;
      b.oy = b.y = r.top - h.top + trim;
      b.mode = 'free';
      if (!bodies.includes(b)) bodies.push(b);
      setLoose(true);
    }

    function setLoose(v) {
      loose = v;
      if (!demolishBtn) return;
      demolishBtn.setAttribute('aria-pressed', String(v));
      demolishBtn.setAttribute('data-pt', v ? 'Reconstruir' : 'Derrubar tudo');
      demolishBtn.setAttribute('data-en', v ? 'Rebuild' : 'Knock it down');
      demolishBtn.textContent = demolishBtn.getAttribute('data-' + lang);
    }

    if (demolishBtn) {
      demolishBtn.addEventListener('click', () => {
        if (!loose) {
          // Measure every letter before moving any of them.
          chars.forEach(loosen);
          chars.forEach((b) => { b.vx = (Math.random() - 0.5) * 14; b.vy = -Math.random() * 12; });
          bodies.filter((b) => !b.char).forEach((b) => { b.vx = (Math.random() - 0.5) * 18; b.vy = -8 - Math.random() * 12; b.mode = 'free'; });
        } else {
          chars.forEach((b) => { if (b.mode !== 'home') b.mode = 'return'; });
          setLoose(false);
        }
        wake();
      });
    }

    function collide(a, b) {
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox <= 0 || oy <= 0) return;
      const wa = a.mode === 'drag' ? 0 : b.mode === 'drag' ? 1 : 0.5;
      const wb = 1 - wa;
      if (ox < oy) {
        const s = a.x < b.x ? -1 : 1;
        a.x += s * ox * wa; b.x -= s * ox * wb;
        const v = (a.vx + b.vx) / 2;
        const d = (a.vx - b.vx) * 0.3;
        a.vx = v - d; b.vx = v + d;
      } else {
        const s = a.y < b.y ? -1 : 1;
        a.y += s * oy * wa; b.y -= s * oy * wb;
        const v = (a.vy + b.vy) / 2;
        a.vy = v * 0.5; b.vy = v * 0.5;
        a.vx *= 0.96; b.vx *= 0.96;
      }
    }

    let calm = 0;
    tickers.add(() => {
      if (scrollY > hero.offsetHeight || !bodies.length) return false;
      const floor = floorY();
      const width = hero.clientWidth;
      const before = bodies.map((b) => [b.x, b.y]);
      bodies.forEach((b) => {
        if (b.mode === 'free') {
          b.vy += 0.75; b.vx *= 0.995;
          b.x += b.vx; b.y += b.vy;
          b.a = lerp(b.a, clamp(b.vx * 2.2, -24, 24), 0.12);
        } else if (b.mode === 'return') {
          b.x = lerp(b.x, b.ox, 0.14); b.y = lerp(b.y, b.oy, 0.14); b.a = lerp(b.a, 0, 0.18);
          if (Math.abs(b.x - b.ox) < 0.5 && Math.abs(b.y - b.oy) < 0.5) { b.x = b.ox; b.y = b.oy; b.a = 0; b.mode = 'home'; }
        }
      });
      for (let pass = 0; pass < 4; pass++) {
        const solid = bodies.filter((b) => b.mode === 'free' || b.mode === 'drag');
        for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) collide(solid[i], solid[j]);
        solid.forEach((b) => {
          if (b.mode !== 'free') return;
          if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx) * 0.55; }
          if (b.x > width - b.w) { b.x = width - b.w; b.vx = -Math.abs(b.vx) * 0.55; }
          if (b.y > floor - b.h) { b.y = floor - b.h; b.vy = b.vy > 2 ? -b.vy * 0.32 : 0; b.vx *= 0.9; }
        });
      }
      let moved = 0;
      bodies.forEach((b, i) => {
        moved = Math.max(moved, Math.abs(b.x - before[i][0]), Math.abs(b.y - before[i][1]));
        paint(b);
      });
      // Once every letter is home again, hand the title back to CSS.
      if (hero.classList.contains('is-loose') && chars.every((b) => b.mode === 'home')) {
        chars.forEach((b) => { b.el.style.transform = ''; const k = bodies.indexOf(b); if (k > -1) bodies.splice(k, 1); });
        hero.classList.remove('is-loose');
        setLoose(false);
      }
      calm = moved < 0.2 && !held ? calm + 1 : 0;
      return calm < 30;
    });

    let width = innerWidth;
    addEventListener('resize', () => {
      if (innerWidth === width) return;
      width = innerWidth;
      held = null;
      bodies.length = 0;
      yard.textContent = '';
      chars.forEach((b) => { b.mode = 'home'; b.a = 0; b.el.style.transform = ''; });
      hero.classList.remove('is-loose');
      setLoose(false);
      addPieces();
    });
    addEventListener('scroll', () => { if (scrollY < hero.offsetHeight) wake(); }, { passive: true });
    setTimeout(addPieces, 1500);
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
      const light = !!(t.closest && t.closest('.contact, .marquee, .panel'));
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
    if (!paletteOptions.some((o) => o.dataset.setPalette === name)) name = 'cobalto';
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
    applyPalette(root.getAttribute('data-palette') || 'cobalto');
  }

  /* ---------- init ---------- */
  const saved = readLang();
  const browserPt = (navigator.language || 'pt').toLowerCase().startsWith('pt');
  applyLang(saved || (browserPt ? 'pt' : 'en'));
  layoutWork();
  onScrollFrame();
  wideMq.addEventListener('change', layoutWork);
  addEventListener('resize', layoutWork, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutWork);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
})();
