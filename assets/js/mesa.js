/* Projects table: each project is a small pile of its own screenshots (the site, a detail and the phone),
   side by side. Pointing at one brings it forward and dims the others; the mouse moves the
   screenshots a little, by depth. A click or tap opens the full project, which is the same <article> as
   without JavaScript, moved into a <dialog> while it is open and put back when it closes.
   On narrow screens the piles become a row you swipe through. */

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

const work = $('.work');
const mesa = $('.mesa');
const desk = $('.mesa-desk');
const dialog = $('.proj-dialog');
const panels = $$('.work-panels > .panel[data-shots]');

if (work && mesa && desk && dialog && panels.length && typeof dialog.showModal === 'function') start();

function start() {
  const root = document.documentElement;
  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reducedMq.matches || root.classList.contains('motion-paused');

  // where each screenshot sits inside its pile: [kind, left %, top %, turn in degrees, depth for the mouse]
  const layouts = [
    [['wide', 0, 10, -3, 0.5], ['det', 46, -2, 5, 0.9], ['ph', 68, 40, 4, 1.2]],
    [['wide', 4, 18, 2, 0.5], ['det', -4, 0, -6, 0.8], ['ph', 64, 38, -3, 1.2]],
    [['wide', 2, 12, -2, 0.5], ['det', 44, 52, 6, 0.9], ['ph', 66, 30, 3, 1.2]],
    [['wide', 6, 20, 3, 0.5], ['det', -2, 54, -5, 0.9], ['ph', 66, 4, -4, 1.2]],
  ];

  const kindOf = (panel) => { const top = $('.panel-top', panel); return top ? Array.from(top.children).map((c) => c.textContent.trim()).join(' · ') : ''; };

  const piles = panels.map((panel, pi) => {
    const shots = panel.dataset.shots.trim().split(/\s+/).map((s) => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; });
    const wides = shots.filter(([k]) => k === 'w').map(([, src]) => src);
    const phone = (shots.find(([k]) => k === 'p') || [])[1];
    const src = { wide: wides[0], det: wides[1] || wides[0], ph: phone };
    const tone = panel.style.getPropertyValue('--tone').trim();

    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mesa-pile';
    b.style.setProperty('--tone', tone);
    b.innerHTML = '<span class="mesa-glow" aria-hidden="true"></span>'
      + layouts[pi % layouts.length].filter(([k]) => src[k]).map(([k, x, y, r, d]) =>
        `<img class="mesa-shot ${k}" src="${src[k]}" alt="" loading="lazy" decoding="async" draggable="false" data-d="${d}" data-r="${r}" style="left:${x}%;top:${y}%;transform:rotate(${r}deg)">`).join('')
      + `<span class="mesa-label"><span class="mesa-kind"></span><span class="mesa-name"></span></span>`;
    $('.mesa-name', b).textContent = $('.panel-name', panel).textContent;
    $('.mesa-kind', b).textContent = kindOf(panel);
    desk.appendChild(b);
    return { panel, tone, el: b };
  });

  work.classList.add('has-mesa');
  mesa.hidden = false;

  // the kind line follows the language buttons
  $$('.lang button').forEach((btn) => btn.addEventListener('click', () => setTimeout(() => piles.forEach((p) => { $('.mesa-kind', p.el).textContent = kindOf(p.panel); }), 60)));

  /* ---- pointing at a pile brings it forward ---- */
  const focusPile = (el) => {
    desk.classList.toggle('has-focus', !!el);
    piles.forEach((p) => p.el.classList.toggle('is-focus', p.el === el));
  };
  piles.forEach((p, pi) => {
    p.el.addEventListener('mouseenter', () => focusPile(p.el));
    p.el.addEventListener('focus', () => focusPile(p.el));
    p.el.addEventListener('blur', () => focusPile(null));
    p.el.addEventListener('click', () => open(pi, p.el));
  });
  desk.addEventListener('mouseleave', () => { focusPile(null); resetShots(); });

  /* ---- the mouse moves the screenshots a little, the nearer ones more ---- */
  const shots = $$('.mesa-shot', desk);
  let frameReq = 0, mx = 0, my = 0;
  function resetShots() { shots.forEach((s) => { s.style.transform = `rotate(${s.dataset.r}deg)`; }); }
  desk.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || still()) return;
    const r = desk.getBoundingClientRect();
    mx = (e.clientX - r.left) / r.width - 0.5;
    my = (e.clientY - r.top) / r.height - 0.5;
    if (!frameReq) frameReq = requestAnimationFrame(() => {
      frameReq = 0;
      shots.forEach((s) => { const d = +s.dataset.d; s.style.transform = `translate(${(-mx * d * 36).toFixed(1)}px,${(-my * d * 28).toFixed(1)}px) rotate(${s.dataset.r}deg)`; });
    });
  });
  new MutationObserver(() => { if (still()) resetShots(); }).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* ---- dialog: the project's own article is shown inside it ---- */
  const slot = $('.proj-slot', dialog);
  const count = $('.proj-count', dialog);
  let current = -1;
  let opener = null;
  const homes = piles.map((p) => ({ parent: p.panel.parentNode, next: p.panel.nextSibling }));

  function putBack() {
    if (current < 0) return;
    const { panel } = piles[current];
    const h = homes[current];
    h.parent.insertBefore(panel, h.next);
    current = -1;
  }
  function show(pi) {
    putBack();
    current = pi;
    const { panel, tone } = piles[pi];
    slot.appendChild(panel);
    dialog.style.setProperty('--tone', tone);
    count.textContent = `${String(pi + 1).padStart(2, '0')} / ${String(piles.length).padStart(2, '0')}`;
    dialog.scrollTop = 0;
  }
  function open(pi, from) {
    opener = from || piles[pi].el;
    show(pi);
    if (!dialog.open) dialog.showModal();
    const id = piles[pi].panel.id;
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  }
  function close() { if (dialog.open) dialog.close(); }
  dialog.addEventListener('close', () => {
    putBack();
    if (/^#proj-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#projetos');
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) { close(); return; }
    const step = e.target.closest('[data-step]');
    if (step) { const n = (current + Number(step.dataset.step) + piles.length) % piles.length; show(n); history.replaceState(null, '', '#' + piles[n].panel.id); return; }
    if (e.target.closest('.proj-close')) close();
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.target.closest('summary, input, textarea')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); $('[data-step="1"]', dialog).click(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); $('[data-step="-1"]', dialog).click(); }
  });

  /* ---- links such as #proj-dgl open their project ---- */
  const fromHash = () => {
    const pi = piles.findIndex((p) => '#' + p.panel.id === location.hash);
    if (pi < 0) return;
    work.scrollIntoView({ behavior: 'auto' });
    open(pi, null);
  };
  addEventListener('hashchange', fromHash);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#proj-"]');
    if (!a) return;
    const pi = piles.findIndex((p) => a.getAttribute('href') === '#' + p.panel.id);
    if (pi < 0) return;
    e.preventDefault(); work.scrollIntoView({ behavior: 'auto' }); open(pi, a);
  });
  if (location.hash) requestAnimationFrame(fromHash);
}
