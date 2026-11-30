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
    const boxes = items.map((el) => {
      const box = el.parentElement.classList.contains('roll') ? el.parentElement : el;
      return { el, box, w: 0, h: 0 };
    });
    // min-width/height are ignored by plain inline boxes.
    boxes.forEach((b) => {
      b.box.style.minWidth = '';
      b.box.style.minHeight = '';
      if (getComputedStyle(b.box).display === 'inline') b.box.style.display = 'inline-block';
    });
    ['pt', 'en'].forEach((l) => {
      boxes.forEach((b) => { const v = b.el.getAttribute('data-' + l); if (v != null) b.el.textContent = v.replace(/\*/g, ''); });
      boxes.forEach((b) => { b.w = Math.max(b.w, b.box.offsetWidth); b.h = Math.max(b.h, b.box.offsetHeight); });
    });
    boxes.forEach((b) => {
      const v = b.el.getAttribute('data-' + lang);
      if (v != null && !b.el.hasAttribute('data-fill')) b.el.textContent = v;
      if (b.w) b.box.style.minWidth = b.w + 'px';
      if (b.h) b.box.style.minHeight = b.h + 'px';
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
    $$('[data-pt]').forEach((el) => {
      if (el.hasAttribute('data-fill')) return;
      const v = el.getAttribute('data-' + lang);
      if (v != null) el.textContent = v;
    });
    $$('[data-pt-label]').forEach((el) => el.setAttribute('aria-label', el.getAttribute('data-' + lang + '-label')));
    $$('[data-pt-alt]').forEach((el) => { el.alt = el.getAttribute('data-' + lang + '-alt'); });
    $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    buildStatement();
  }

  $$('.lang button').forEach((b) => b.addEventListener('click', () => {
    applyLang(b.dataset.lang);
    saveLang(lang);
    renderStack();
    layoutWork();
  }));

  /* ---------- header, progress bar and every scroll-linked effect ---------- */
  const header = $('.site-header');
  const bar = $('.progress span');
  const contact = $('.contact');
  let lastY = scrollY;
  let dir = 1;
  let scrollQueued = false;

  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  // how far a block has opened as it comes up from the bottom of the screen
  const entering = (r) => clamp((innerHeight - r.top) / (innerHeight * 0.75), 0, 1);

  function updateContact() {
    if (!contact || reduced) return;
    const e = easeOut(entering(contact.getBoundingClientRect()));
    contact.style.setProperty('--cs', (0.9 + 0.1 * e).toFixed(4));
    contact.style.setProperty('--cr', ((1 - e) * 36).toFixed(1) + 'px');
  }

  // The projects surface opens to full width on the way in and folds back on the way out.
  const workSurface = $('.work-bg');
  function updateSurface() {
    if (!workSurface || reduced) return;
    const r = workSurface.parentElement.getBoundingClientRect();
    const leaving = clamp((r.bottom - innerHeight * 0.25) / (innerHeight * 0.75), 0, 1);
    const e = easeOut(Math.min(entering(r), leaving));
    workSurface.style.transform = `scaleX(${(0.88 + 0.12 * e).toFixed(4)})`;
    workSurface.style.borderRadius = ((1 - e) * 44).toFixed(1) + 'px';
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

  /* ---------- opening: a living wall of screens, in colour under the pointer ---------- */
  const pinEl = $('.hero-pin');
  if (pinEl && finePointer && !reduced) {
    let x = innerWidth * 0.72; let y = innerHeight * 0.42; let tx = x; let ty = y;
    pinEl.addEventListener('pointermove', (e) => {
      const r = pinEl.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top;
      wake();
    });
    tickers.add(() => {
      x = lerp(x, tx, 0.14);
      y = lerp(y, ty, 0.14);
      pinEl.style.setProperty('--px', x.toFixed(1) + 'px');
      pinEl.style.setProperty('--py', y.toFixed(1) + 'px');
      return Math.abs(x - tx) > 0.3 || Math.abs(y - ty) > 0.3;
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
    updateSurface();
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

  // Keyboard focus on or inside a panel scrolls the page to that panel.
  panels.forEach((panel) => panel.addEventListener('focusin', (e) => {
    if (travel && e.target.matches(':focus-visible')) goToPanel(panel, 'auto');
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
      ring.classList.toggle('is-active', !!(t.closest && t.closest('a, button')));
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
      if (document.startViewTransition && !reduced) {
        // Picking again mid-transition rejects the previous one; that is expected.
        const t = document.startViewTransition(() => applyPalette(name));
        [t.ready, t.finished].forEach((p) => p.catch(() => {}));
      } else applyPalette(name);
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

  /* ---------- differentials: small demos that play once in view, and again on request ---------- */
  const demos = $$('.demo');
  const play = (demo) => {
    demo.classList.remove('is-waiting', 'is-playing');
    void demo.offsetWidth; // restart the CSS animations
    demo.classList.add('is-playing');
  };
  const setDevice = (demo, device) => {
    demo.classList.toggle('is-phone', device === 'phone');
    $$('[data-device]', demo).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.device === device)));
  };
  demos.forEach((demo) => {
    const replay = $('[data-replay]', demo);
    if (replay) replay.addEventListener('click', () => play(demo));
    $$('[data-device]', demo).forEach((b) => b.addEventListener('click', () => {
      demo.dataset.touched = '1';
      setDevice(demo, b.dataset.device);
    }));
  });
  if ('IntersectionObserver' in window && !reduced) {
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const demo = en.target;
        seen.unobserve(demo);
        if (demo.dataset.demo !== 'adapt') play(demo);
        else setTimeout(() => { if (!demo.dataset.touched) setDevice(demo, 'phone'); }, 1400);
      });
    }, { threshold: 0.6 });
    demos.forEach((demo) => {
      if (demo.dataset.demo !== 'adapt') demo.classList.add('is-waiting');
      seen.observe(demo);
    });
  }

  /* ---------- skills: which projects use each one, in both directions ---------- */
  const stack = $('#habilidades');
  const chips = $$('.stack-chip');
  const skillItems = $$('.skill-list li[data-used]');
  const readout = $('.stack-readout');
  let pinnedPick = null;
  let hoverPick = null;

  skillItems.forEach((li) => {
    const marks = document.createElement('span');
    marks.className = 'marks';
    marks.setAttribute('aria-hidden', 'true');
    li.dataset.used.split(' ').forEach((id) => {
      const chip = chips.find((x) => x.dataset.project === id);
      if (!chip) return;
      const mark = document.createElement('i');
      mark.style.background = chip.style.getPropertyValue('--tone');
      marks.appendChild(mark);
    });
    $('button', li).appendChild(marks);
  });

  function renderStack() {
    if (!stack || !readout) return;
    const pick = hoverPick || pinnedPick;
    const isChip = !!pick && pick.classList.contains('stack-chip');
    stack.classList.toggle('is-picking', !!pick);
    skillItems.forEach((li) => {
      const on = !!pick && (isChip ? li.dataset.used.split(' ').includes(pick.dataset.project) : li.contains(pick));
      li.classList.toggle('is-on', on);
      $('button', li).setAttribute('aria-pressed', String(!!pinnedPick && li.contains(pinnedPick)));
    });
    const ids = pick && !isChip ? pick.parentElement.dataset.used.split(' ') : [];
    chips.forEach((chip) => {
      chip.classList.toggle('is-on', !!pick && (chip === pick || ids.includes(chip.dataset.project)));
      chip.setAttribute('aria-pressed', String(chip === pinnedPick));
    });
    let text = lang === 'pt'
      ? 'Escolha um projeto ou uma tecnologia para ver a ligação.'
      : 'Pick a project or a technology to see how they connect.';
    if (isChip) {
      const name = pick.textContent.trim();
      text = lang === 'pt' ? `Em destaque: o que foi usado em ${name}.` : `Highlighted: what went into ${name}.`;
    } else if (pick) {
      const names = chips.filter((x) => ids.includes(x.dataset.project)).map((x) => x.textContent.trim());
      const skill = $('span', pick).textContent;
      text = `${skill}: ${names.join(', ')}.`;
    }
    readout.textContent = text;
  }

  chips.concat(skillItems.map((li) => $('button', li))).forEach((el) => {
    el.addEventListener('click', () => {
      pinnedPick = pinnedPick === el ? null : el;
      hoverPick = null;
      renderStack();
    });
    if (finePointer) {
      el.addEventListener('pointerenter', () => { hoverPick = el; renderStack(); });
      el.addEventListener('pointerleave', () => { hoverPick = null; renderStack(); });
    }
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) { hoverPick = el; renderStack(); } });
    el.addEventListener('blur', () => { if (hoverPick === el) { hoverPick = null; renderStack(); } });
  });

  /* ---------- init ---------- */
  const saved = readLang();
  applyLang(saved || 'pt');
  renderStack();
  layoutWork();
  onScrollFrame();
  wideMq.addEventListener('change', layoutWork);
  addEventListener('resize', layoutWork, { passive: true });
  let lockedWidth = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === lockedWidth) return;
    lockedWidth = innerWidth;
    lockLangSizes();
    renderStack();
    layoutWork();
  }, { passive: true });
  // Re-apply an incoming anchor once fonts and images have settled the layout.
  const fontsDone = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const loaded = new Promise((done) => {
    if (document.readyState === 'complete') done(); else addEventListener('load', done, { once: true });
  });
  Promise.all([fontsDone, loaded]).then(() => { lockLangSizes(); renderStack(); layoutWork(); requestAnimationFrame(goToHash); });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
})();
