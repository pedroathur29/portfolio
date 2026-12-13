/* Entry point. Everything the first screen needs lives here; the rest is loaded when it is about to be seen:
     work.js   projects (loaded with this file)
     demos.js  the three small demos in "Diferenciais"
     skills.js project/technology links in "Habilidades"
     i18n/en.js  English text
   Sections below: helpers · language · statement · scroll frame · opening · intro · marquee · reveal ·
   pause · contact · menu · spotlight · lazy parts · start. */

import initWork from './work.js';

window.__mainReady = true; // tells the page's safety timer that scripts arrived

const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());

/* ---------- smoothing loop: one requestAnimationFrame loop for every eased effect; it sleeps when nothing moves ---------- */
const tickers = new Set();
let ticking = false;
const wake = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
function frame() {
  let busy = false;
  tickers.forEach((fn) => { if (fn()) busy = true; });
  if (busy) requestAnimationFrame(frame); else ticking = false;
}

/* ---------- language ----------
   Portuguese is the text in index.html. English comes from i18n/en.js, keyed by the Portuguese text.
     data-t               the element's text is translatable (value = optional key when the text alone is ambiguous)
     data-t-attrs="a b"   these attributes are translatable (alt, aria-label, content)
     data-fill="..."      the scroll-lit statement (its *emphasis* markers are part of the key) */
const state = { lang: 'pt' };
let dict = null;
const langListeners = [];
const onLang = (fn) => langListeners.push(fn);
const tr = (pt) => (state.lang === 'en' && dict && dict[pt] != null ? dict[pt] : pt);

const texts = $$('[data-t]').map((el) => ({ el, pt: el.textContent.trim(), key: el.getAttribute('data-t') || el.textContent.trim() }));
const attrs = $$('[data-t-attrs]').map((el) => ({ el, list: el.dataset.tAttrs.split(' ').map((name) => [name, el.getAttribute(name)]) }));

const readLang = () => { try { return localStorage.getItem('lang'); } catch (e) { return null; } };
const saveLang = (l) => { try { localStorage.setItem('lang', l); } catch (e) { /* storage blocked */ } };

let dictRequest = null;
function loadDict() {
  if (!dictRequest) dictRequest = import('./i18n/en.js').then((m) => { dict = m.default; }).catch(() => { dict = null; });
  return dictRequest;
}

function applyLang(l) {
  state.lang = l === 'en' && dict ? 'en' : 'pt';
  root.lang = state.lang === 'pt' ? 'pt-BR' : 'en';
  texts.forEach(({ el, key }) => { el.textContent = tr(key); });
  attrs.forEach(({ el, list }) => list.forEach(([name, pt]) => el.setAttribute(name, tr(pt))));
  $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
  buildStatement();
  langListeners.forEach((fn) => fn());
}

// Both languages reserve the same space, so switching never moves anything.
function lockLangSizes() {
  if (!dict) return;
  const boxes = texts
    .filter(({ el }) => !el.closest('.marquee, .mobile-menu, head, .contact-title, .section-title, .skill-list, .hero-offer, .site-nav, .faq, .demo-chat, .svc-list')) // headings and list rows would keep an empty line
    .map(({ el, key, pt }) => ({ el, key, pt, box: el.parentElement.classList.contains('roll') ? el.parentElement : el, w: 0, h: 0 }));
  boxes.forEach((b) => {
    b.box.style.minWidth = '';
    b.box.style.minHeight = '';
    if (getComputedStyle(b.box).display === 'inline') b.box.style.display = 'inline-block'; // min sizes need a box
  });
  [false, true].forEach((en) => {
    boxes.forEach((b) => { b.el.textContent = en && dict[b.key] != null ? dict[b.key] : b.pt; });
    boxes.forEach((b) => { b.w = Math.max(b.w, b.box.offsetWidth); b.h = Math.max(b.h, b.box.offsetHeight); });
  });
  boxes.forEach((b) => {
    b.el.textContent = tr(b.key);
    if (b.w) b.box.style.minWidth = b.w + 'px';
    if (b.h) b.box.style.minHeight = b.h + 'px';
  });
  buildStatement();
}

$$('.lang button').forEach((b) => b.addEventListener('click', async () => {
  if (b.dataset.lang === 'en') await loadDict();
  applyLang(b.dataset.lang);
  saveLang(state.lang);

}));

/* ---------- statement: words light up as the section scrolls ---------- */
const statement = $('[data-fill]');
let words = [];
let lit = -1;

function buildStatement() {
  if (!statement) return;
  const text = tr(statement.dataset.fill);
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
  lit = -1;
  if (reduced) words.forEach((w) => w.classList.add('is-lit'));
  else fillStatement(statement.getBoundingClientRect());
}

function fillStatement(r) {
  if (!words.length || reduced) return;
  const start = innerHeight * 0.85;
  const end = innerHeight * 0.35;
  const next = Math.round(clamp((start - r.top) / (r.height + start - end), 0, 1) * words.length);
  if (next === lit) return;
  const [from, to] = lit < 0 ? [0, words.length] : [Math.min(lit, next), Math.max(lit, next)];
  for (let i = from; i < to; i++) words[i].classList.toggle('is-lit', i < next);
  lit = next;
}

/* ---------- scroll frame: every scroll-linked effect, reads first and writes after ---------- */
const header = $('.site-header');
const bar = $('.progress span');
const contact = $('.contact');
const contactBg = $('.contact-bg');
const workSurface = $('.work-bg');
let lastY = scrollY;
let dir = 1;
let scrollQueued = false;
let menuOpen = false;

const easeOut = (p) => 1 - Math.pow(1 - p, 3);
// how far a block has opened as it comes up from the bottom of the screen
const entering = (r) => clamp((innerHeight - r.top) / (innerHeight * 0.75), 0, 1);

const work = initWork({ $, $$, clamp, root, reduced });

function onScrollFrame() {
  scrollQueued = false;
  // reads
  const y = scrollY;
  const max = root.scrollHeight - innerHeight;
  const statementRect = statement ? statement.getBoundingClientRect() : null;
  const contactRect = contact && !reduced ? contact.getBoundingClientRect() : null;
  const snap = work.read();
  const headerHasFocus = !!header && header.contains(document.activeElement);
  // writes
  const dy = y - lastY;
  lastY = y;
  if (bar) bar.style.transform = `scaleX(${max > 0 ? (y / max).toFixed(4) : 0})`;
  if (header) {
    header.classList.toggle('is-scrolled', y > 16);
    if (!menuOpen && !headerHasFocus) {
      if (dy > 4 && y > innerHeight * 0.5) header.classList.add('is-hidden');
      else if (dy < -4 || y <= innerHeight * 0.5) header.classList.remove('is-hidden');
    }
  }
  if (dy !== 0) { dir = dy > 0 ? 1 : -1; marqueeKick(dy); }
  if (statementRect) fillStatement(statementRect);
  if (contactRect && contactBg) {
    // the contact block opens up as it arrives
    const e = easeOut(entering(contactRect));
    contactBg.style.transform = `scale(${(0.9 + 0.1 * e).toFixed(4)})`;
    contactBg.style.borderRadius = ((1 - e) * 36).toFixed(1) + 'px';
  }
  if (snap && workSurface && !reduced) {
    // the projects surface opens to full width on the way in and folds back on the way out
    const leaving = clamp((snap.r.bottom - innerHeight * 0.25) / (innerHeight * 0.75), 0, 1);
    const e = easeOut(Math.min(entering(snap.r), leaving));
    workSurface.style.transform = `scaleX(${(0.88 + 0.12 * e).toFixed(4)})`;
    workSurface.style.borderRadius = ((1 - e) * 44).toFixed(1) + 'px';
  }
}
const onScroll = () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScrollFrame); } };

if (header) header.addEventListener('focusin', () => header.classList.remove('is-hidden'));

/* ---------- opening: the light that follows the pointer ----------
   Written straight onto the element it moves. Setting a custom property on a parent made the browser
   re-check every element below it on each frame. */
const pinEl = $('.hero-pin');
const lightEl = $('.mural-color');
if (pinEl && lightEl && finePointer && !reduced) {
  let x = innerWidth * 0.72; let y = innerHeight * 0.42; let tx = x; let ty = y;
  pinEl.addEventListener('pointermove', (e) => {
    const r = pinEl.getBoundingClientRect();
    tx = e.clientX - r.left; ty = e.clientY - r.top;
    wake();
  });
  tickers.add(() => {
    x = lerp(x, tx, 0.14);
    y = lerp(y, ty, 0.14);
    lightEl.style.clipPath = `circle(${clamp(innerWidth * 0.15, 130, 230)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
    return Math.abs(x - tx) > 0.3 || Math.abs(y - ty) > 0.3;
  });
}

/* ---------- intro: where the name lands, and how to skip ----------
   The sequence itself is CSS (section "intro" in main.css) and starts with the page. This part measures where the
   name ends up in the hero and handles Skip (the button, Esc, or a click). Only runs when the inline script in the
   page's <head> switched the intro on. */
const introBox = $('[data-intro]');
if (introBox && root.classList.contains('intro')) {
  const lockup = $('.intro-lockup', introBox);
  const title = $('.intro-title', introBox);
  const kicker = $('.hero-kicker');
  const nameEl = kicker && kicker.firstElementChild;
  // the revealed name is split into letters, so each one can light up at the moment the light passes it
  const lit = $('.intro-lit', introBox);
  if (lit) {
    const txt = lit.textContent;
    lit.textContent = '';
    for (const c of txt) {
      if (c === ' ') { lit.append(' '); continue; }
      const sp = document.createElement('span');
      sp.className = 'ch';
      sp.textContent = c;
      lit.append(sp);
    }
    lit.classList.add('is-split');
  }
  const letters = $$('.ch', introBox);
  const HOLD = 3040; // ms, the same as --intro-hold in the CSS
  // The flight is a Web Animation built from measured positions: the group shrinks until its name sits exactly on
  // the hero's name, and stays there. It is synced to the CSS timeline of the overlay, which started with the page.
  const FLY_AT = 2850; const FLY_MS = 750;
  let fly = null;
  // the group is sized from the length of the name so a short brand is as bold as a long one, and the light's
  // sweep ends exactly at the end of the name
  const fit = () => {
    const L = $('.intro-ghost', introBox).textContent.trim().length;
    const target = Math.min(innerWidth * 0.8, 1040);
    const fz = Math.max(30, Math.min(target / (0.6 * L + 1.55), 150, innerHeight * 0.2));
    lockup.style.fontSize = fz.toFixed(1) + 'px';
    const sw = lockup.offsetWidth / fz - 2.4;
    introBox.style.setProperty('--sw', sw.toFixed(2));
    // the symbol first shows at the centre of the screen, then slides left to its place beside the name
    introBox.style.setProperty('--mx', (lockup.offsetWidth / 2 - 0.6 * fz).toFixed(1) + 'px');
    // the light travels (linearly) from the symbol to the end of the name between 1.73 s and 2.33 s
    const x0 = 0.55; const x1 = sw + 2.5;
    letters.forEach((ch) => {
      const cx = (title.offsetLeft + ch.offsetLeft + ch.offsetWidth / 2) / fz;
      const p = Math.min(1, Math.max(0, (cx - x0) / (x1 - x0)));
      ch.style.setProperty('--d', (1.73 + p * 0.6 - 0.12).toFixed(3) + 's');
    });
  };
  // Where the hero's name is right now, as a transform for the group. It uses layout sizes only (not the group's
  // own, moving rectangle), so it gives the same answer at rest and in flight.
  const aim = () => {
    const left = introBox.clientWidth / 2 - lockup.offsetWidth / 2;
    const top = introBox.clientHeight / 2 - lockup.offsetHeight / 2;
    // the flying name's text, measured the same way as the hero's (the text itself, not the box around it), and
    // brought back to unscaled pixels so it reads the same at rest and in flight
    const ghost = $('.intro-ghost', introBox);
    const mine = document.createRange();
    mine.selectNodeContents(ghost);
    const m = mine.getBoundingClientRect(); const box = title.getBoundingClientRect();
    const k = box.width / title.offsetWidth || 1;
    const mx = (m.left - box.left) / k; const my = (m.top + m.height / 2 - box.top) / k; const mw = m.width / k;
    const range = document.createRange();
    range.selectNodeContents(nameEl);
    const t = range.getBoundingClientRect();
    const rise = new DOMMatrixReadOnly(getComputedStyle(kicker).transform).m42; // the hero's own entrance offset
    const s = t.width / mw;
    const dx = t.left - left - (title.offsetLeft + mx) * s;
    const dy = t.top - rise + t.height / 2 - top - (title.offsetTop + my) * s;
    return `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0) scale(${s.toFixed(5)})`;
  };
  const place = () => {
    if (!lockup || !title || !nameEl) return;
    fit();
    if (fly) fly.cancel();
    fly = lockup.animate(
      [{ transform: 'none' }, { transform: aim() }],
      { delay: FLY_AT, duration: FLY_MS, easing: 'cubic-bezier(.45,0,.15,1)', fill: 'forwards' }
    );
    const base = introBox.getAnimations()[0];
    if (base && base.startTime != null) fly.startTime = base.startTime;
  };
  // The hero can still shift while the intro plays (images and fonts settling, language sizes), so during the flight
  // the destination is re-read every frame and the animation keeps aiming at where the name really is.
  const track = () => {
    if (over) return;
    try { if (fly) fly.effect.setKeyframes([{ transform: 'none' }, { transform: aim() }]); } catch (e) { return; }
    if (performance.now() < FLY_AT + FLY_MS + 600) requestAnimationFrame(track);
  };
  setTimeout(() => requestAnimationFrame(track), Math.max(0, FLY_AT - 500 - performance.now()));
  place();
  // Just before the flight the letter-by-letter name hands over to the same name as plain text: split letters lose
  // the font's spacing between them, so only the plain text lands exactly on the hero's name.
  const base0 = introBox.getAnimations()[0];
  const elapsed = base0 && base0.startTime != null ? document.timeline.currentTime - base0.startTime : performance.now();
  setTimeout(() => introBox.classList.add('is-set'), Math.max(0, FLY_AT - 80 - elapsed));
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(place);
  addEventListener('resize', place);

  let over = false;
  const end = () => {
    over = true;
    root.classList.remove('intro-lock');
    removeEventListener('resize', place);
    introBox.remove();
  };
  const skip = () => {
    if (over) return;
    over = true;
    root.classList.add('intro-done');
    // before the hero text has started, skipping puts its entrance back to normal timing and replays it
    if (performance.now() < HOLD) {
      root.classList.add('intro-skipped');
      $$('.hero-kicker, .hero-offer, .flow, .hero-ctas, .demo-phone').forEach((el) => {
        el.style.animation = 'none';
        void el.offsetWidth;
        el.style.animation = '';
      });
    }
    root.classList.remove('intro-lock');
  };
  introBox.addEventListener('click', skip);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') skip(); });
  introBox.addEventListener('animationend', (e) => {
    if (e.target === introBox && (e.animationName === 'intro-end' || e.animationName === 'intro-quick')) end();
  });
}

/* ---------- marquee: speeds up with scroll velocity and follows its direction ---------- */
const track = $('.marquee-track');
let mAnim = null;
let mRate = 1;
let mBoost = 0;
if (track && !reduced && track.getAnimations) {
  mAnim = track.getAnimations()[0] || null;
  // start deep into the timeline so a negative playbackRate never reaches the start and stops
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

/* ---------- reveal on scroll + which nav link is current ---------- */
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

  // the soft pointer light steps aside while the project cards are on screen (see .over-work in the CSS)
  const workEl = $('.work');
  if (workEl) {
    new IntersectionObserver((entries) => root.classList.toggle('over-work', entries[0].isIntersecting), { rootMargin: '-15% 0px -15% 0px' }).observe(workEl);
  }

  // infinite animations rest while their block is off screen
  const rest = new IntersectionObserver((entries) => {
    entries.forEach((en) => en.target.classList.toggle('is-offscreen', !en.isIntersecting));
  });
  $$('.hero, .marquee, .panel').forEach((el) => rest.observe(el));
} else {
  revealTargets.forEach((el) => el.classList.add('is-in'));
}

addEventListener('hashchange', () => work.goToHash());

/* ---------- pause: stops everything that moves on its own (the rule is in the CSS) ---------- */
const motionBtn = $('.motion-toggle');
if (motionBtn) {
  motionBtn.setAttribute('aria-pressed', String(root.classList.contains('motion-paused')));
  motionBtn.addEventListener('click', () => {
    const paused = root.classList.toggle('motion-paused');
    motionBtn.setAttribute('aria-pressed', String(paused));
    try { localStorage.setItem('motion', paused ? 'paused' : 'on'); } catch (e) { /* storage blocked */ }
  });
}

/* ---------- WhatsApp: the number lives in the page's links, the message follows the language ---------- */
const waLinks = $$('[data-wa]');
const WA = ((waLinks[0] && waLinks[0].getAttribute('href').match(/wa\.me\/(\d+)/)) || [])[1];
const waLink = (text) => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;
const intro = () => tr('Olá! Vi o portfólio da Motyon e quero conversar sobre um projeto.');
const waText = (a) => (a.dataset.waService ? `${intro()}\n\n${tr('Serviço')}: ${tr(a.dataset.waService)}` : intro());
if (WA) onLang(() => waLinks.forEach((a) => { a.href = waLink(waText(a)); }));

const waFloat = $('.wa-float');
const contactSection = $('#contato');
// it also stays off the phone shown in the opening, so it never covers that picture
if (waFloat && contactSection && 'IntersectionObserver' in window) {
  const covered = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => covered[en.isIntersecting ? 'add' : 'delete'](en.target));
    waFloat.classList.toggle('is-away', covered.size > 0);
  }, { rootMargin: '0px 0px -20% 0px' });
  [contactSection, $('.demo-phone')].forEach((el) => el && io.observe(el));
}

/* ---------- contact: copy e-mail ---------- */
const copyBtn = $('#copy-email');
const emailLink = $('#email-link');
const email = copyBtn ? copyBtn.dataset.email : '';
if (copyBtn && email) {
  copyBtn.hidden = false;
  if (emailLink) { emailLink.textContent = email; emailLink.href = 'mailto:' + email; }
  const label = $('.roll > span', copyBtn);
  const status = $('#copy-status');
  const labelKey = texts.find((t) => t.el === label).key;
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
    const msg = ok ? tr('E-mail copiado') : tr('Selecionado — use Ctrl+C');
    label.textContent = msg;
    if (status) status.textContent = msg;
    clearTimeout(copyBtn._reset);
    copyBtn._reset = setTimeout(() => { label.textContent = tr(labelKey); }, 2200);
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

/* ---------- spotlight: a soft light follows the pointer across the page ---------- */
const spot = $('.spotlight');
if (spot && finePointer && !reduced) {
  let x = innerWidth * 0.28; let y = innerHeight * 0.32; let tx = x; let ty = y;
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; wake(); }, { passive: true });
  tickers.add(() => {
    x = lerp(x, tx, 0.1);
    y = lerp(y, ty, 0.1);
    spot.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    return Math.abs(x - tx) > 0.3 || Math.abs(y - ty) > 0.3;
  });
}

/* ---------- parts loaded when they are about to be seen ---------- */
// what the lazy parts may use; relock() re-measures language sizes after a part adds content that takes room
const ctx = {
  $, $$, clamp, lerp, root, reduced, finePointer, state, tr, onLang, waLink, intro,
  relock: () => { lockLangSizes(); onScrollFrame(); },
};

function whenNear(selector, margin, load) {
  const el = $(selector);
  if (!el) return;
  if (!('IntersectionObserver' in window)) { load(); return; }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((en) => en.isIntersecting)) { io.disconnect(); load(); }
  }, { rootMargin: margin + 'px 0px' });
  io.observe(el);
}

// the demos that wait for their first play are hidden until then
if ('IntersectionObserver' in window && !reduced) {
  $$('.demo').forEach((demo) => { if (demo.dataset.demo !== 'adapt') demo.classList.add('is-waiting'); });
}
whenNear('.about-grid', 400, () => {
  import('./demos.js').then((m) => m.default(ctx)).catch(() => $$('.demo').forEach((d) => d.classList.remove('is-waiting')));
});
whenNear('#contato', 700, () => {
  import('./contact-form.js').then((m) => m.default(ctx)).catch(() => { /* the button above still opens WhatsApp */ });
});
whenNear('#habilidades', 700, () => {
  import('./skills.js').then((m) => m.default(ctx)).catch(() => { /* the lists still read fine without the links */ });
});

/* ---------- start ---------- */
applyLang('pt');
if (readLang() === 'en') {
  loadDict().then(() => {
    applyLang('en');
    lockLangSizes();
    onScrollFrame();
  }).finally(() => root.classList.remove('lang-pending'));
}
onScrollFrame();

// one place handles every window change: language sizes only when the width changed
let resizeQueued = false;
let lockedWidth = innerWidth;
function onResize() {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    if (innerWidth !== lockedWidth) { lockedWidth = innerWidth; lockLangSizes(); }
    onScrollFrame();
  });
}
addEventListener('resize', onResize, { passive: true });
addEventListener('scroll', onScroll, { passive: true });

// once fonts and images have settled the layout: reserve language sizes (English loads now if it has not yet)
// and re-apply an incoming link such as #projetos
const fontsDone = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
const loaded = new Promise((done) => {
  if (document.readyState === 'complete') done(); else addEventListener('load', done, { once: true });
});
Promise.all([fontsDone, loaded]).then(() => loadDict()).then(() => {
  lockLangSizes();
  onScrollFrame();
  requestAnimationFrame(() => work.goToHash());
});
