/* Case pages: language, pause, header and the step that picks the picture. Everything else is plain HTML and CSS. */
const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

/* language: Portuguese is the page text, English comes from i18n/en.js keyed by it (same rules as the home page) */
let dict = null;
const texts = $$('[data-t]').map((el) => ({ el, key: el.getAttribute('data-t') || el.textContent.trim() }));
const attrs = $$('[data-t-attrs]').map((el) => ({ el, list: el.dataset.tAttrs.split(' ').map((n) => [n, el.getAttribute(n)]) }));
const tr = (pt, en) => (en && dict && dict[pt] != null ? dict[pt] : pt);
function apply(lang) {
  const en = lang === 'en' && !!dict;
  root.lang = en ? 'en' : 'pt-BR';
  texts.forEach(({ el, key }) => { el.textContent = tr(key, en); });
  attrs.forEach(({ el, list }) => list.forEach(([n, pt]) => el.setAttribute(n, tr(pt, en))));
  $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === (en ? 'en' : 'pt'))));
}
const load = () => import('./i18n/en.js').then((m) => { dict = m.default; }).catch(() => { dict = null; });
// the title is read before any change so both languages are found by its Portuguese text
const ptTitle = document.title;
const applyTitle = (en) => { document.title = en && dict && dict[ptTitle] != null ? dict[ptTitle] : ptTitle; };
$$('.lang button').forEach((b) => b.addEventListener('click', async () => {
  if (b.dataset.lang === 'en') await load();
  apply(b.dataset.lang);
  applyTitle(b.dataset.lang === 'en');
  try { localStorage.setItem('lang', b.dataset.lang === 'en' && dict ? 'en' : 'pt'); } catch (e) { /* storage blocked */ }
}));
let saved = null;
try { saved = localStorage.getItem('lang'); } catch (e) { /* storage blocked */ }
if (saved === 'en') load().then(() => { apply('en'); applyTitle(true); root.classList.remove('lang-pending'); });
else root.classList.remove('lang-pending');

/* pause button */
const pause = $('.motion-toggle');
if (pause) {
  pause.setAttribute('aria-pressed', String(root.classList.contains('motion-paused')));
  pause.addEventListener('click', () => {
    const on = root.classList.toggle('motion-paused');
    pause.setAttribute('aria-pressed', String(on));
    try { localStorage.setItem('motion', on ? 'paused' : 'on'); } catch (e) { /* storage blocked */ }
  });
}

/* header turns into the pill, and the thin bar shows how far the page is read */
const header = $('.site-header');
const bar = $('.progress span');
let queued = false;
const onScroll = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const max = root.scrollHeight - innerHeight;
    if (header) header.classList.toggle('is-scrolled', scrollY > 16);
    if (bar && max > 0) bar.style.transform = `scaleX(${Math.min(1, scrollY / max)})`;
  });
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* story: the step crossing the middle of the screen decides the picture */
const steps = $$('.story-step');
const frames = $$('.story-frames img');
const now = $('.story-now');
if (steps.length && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const i = Number(en.target.dataset.step);
      steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
      frames.forEach((f, k) => f.classList.toggle('is-on', k === i));
      if (now) now.textContent = '0' + (i + 1);
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach((s) => io.observe(s));
} else {
  steps.forEach((s) => s.classList.add('is-on'));
}
