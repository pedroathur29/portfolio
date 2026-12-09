/* Projects table: each project shows its site on a computer screen with the phone over it,
   side by side. Pointing at one brings it forward and dims the others, and its computer screen
   goes down the site (on touch screens, the project in view does it by itself); the mouse moves the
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

  // how each pile is tilted: [turn of the desktop screen, turn of the phone] in degrees
  const tilts = [[-2, 3], [1.5, -3], [-1.5, 3], [2, -3]];

  const kindOf = (panel) => { const top = $('.panel-top', panel); return top ? Array.from(top.children).map((c) => c.textContent.trim()).join(' · ') : ''; };

  const piles = panels.map((panel, pi) => {
    // data-shots: "w:desktop-screen p:phone-screen"
    const src = Object.fromEntries(panel.dataset.shots.trim().split(/\s+/).map((v) => { const i = v.indexOf(':'); return [v.slice(0, i), v.slice(i + 1)]; }));
    const [turnW, turnP] = tilts[pi % tilts.length];
    const shot = (cls, url, turn, depth) => `<img class="mesa-shot ${cls}" src="${url}" alt="" loading="lazy" decoding="async" draggable="false" data-d="${depth}" data-r="${turn}" style="transform:rotate(${turn}deg)">`;
    const tone = panel.style.getPropertyValue('--tone').trim();

    // data-reel: the screens further down the same site, in order
    const reel = (panel.dataset.reel || '').trim().split(/\s+/).filter(Boolean);
    const wide = `<span class="mesa-shot wide" data-d="0.5" data-r="${turnW}" style="transform:rotate(${turnW}deg)">`
      + `<span class="mesa-reel"><img src="${src.w}" alt="" loading="lazy" decoding="async" draggable="false"></span>`
      + `<span class="mesa-bar" aria-hidden="true"><i style="height:${100 / (reel.length + 1)}%"></i></span></span>`;

    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mesa-pile';
    b.style.setProperty('--tone', tone);
    b.dataset.id = panel.dataset.id;
    b.innerHTML = '<span class="mesa-art"><span class="mesa-glow" aria-hidden="true"></span>'
      + wide + shot('ph', src.p, turnP, 1.1)
      + '</span><span class="mesa-label"><span class="mesa-kind"></span><span class="mesa-name"></span></span>';
    $('.mesa-name', b).textContent = $('.panel-name', panel).textContent;
    $('.mesa-kind', b).textContent = kindOf(panel);
    desk.appendChild(b);
    return { panel, tone, el: b, ...player(b, reel) };
  });

  /* ---- the computer screen goes down the site; the other screens load only when first needed ---- */
  function player(el, urls) {
    const reel = $('.mesa-reel', el);
    const thumb = $('.mesa-bar i', el);
    let at = 0, timer = 0, loaded = false;
    const go = (n) => { at = n; reel.style.transform = `translateY(${-100 * n}%)`; thumb.style.transform = `translateY(${100 * n}%)`; };
    const tick = () => { go((at + 1) % (urls.length + 1)); timer = setTimeout(tick, 1900); };
    return {
      play() {
        if (timer || !urls.length || still()) return;
        if (!loaded) {
          loaded = true;
          urls.forEach((url) => { const img = new Image(); img.alt = ''; img.draggable = false; img.src = url; reel.appendChild(img); });
        }
        el.classList.add('is-playing');
        timer = setTimeout(tick, 450);
      },
      stop() { clearTimeout(timer); timer = 0; el.classList.remove('is-playing'); go(0); },
    };
  }

  work.classList.add('has-mesa');
  mesa.hidden = false;

  // the kind line follows the language buttons
  $$('.lang button').forEach((btn) => btn.addEventListener('click', () => setTimeout(() => piles.forEach((p) => { $('.mesa-kind', p.el).textContent = kindOf(p.panel); }), 60)));

  /* ---- pointing at a pile brings it forward ---- */
  const canPoint = matchMedia('(hover: hover)').matches;
  const focusPile = (el) => {
    desk.classList.toggle('has-focus', !!el);
    piles.forEach((p) => {
      p.el.classList.toggle('is-focus', p.el === el);
      if (!canPoint) return;
      if (p.el === el) p.play(); else p.stop();
    });
  };
  piles.forEach((p, pi) => {
    p.el.addEventListener('mouseenter', () => focusPile(p.el));
    p.el.addEventListener('focus', () => focusPile(p.el));
    p.el.addEventListener('blur', () => focusPile(null));
    p.el.addEventListener('click', () => open(pi, p.el));
  });
  desk.addEventListener('mouseleave', () => { focusPile(null); resetShots(); });

  /* ---- without a mouse, the project in view plays by itself ---- */
  const inView = new Set();
  const playInView = () => { if (!canPoint) inView.forEach((p) => p.play()); };
  if (!canPoint && 'IntersectionObserver' in window) {
    const watch = new IntersectionObserver((entries) => entries.forEach((entry) => {
      const p = piles.find((x) => x.el === entry.target);
      if (entry.intersectionRatio >= 0.7) { inView.add(p); if (!dialog.open) p.play(); } else { inView.delete(p); p.stop(); }
    }), { threshold: [0, 0.7] });
    piles.forEach((p) => watch.observe(p.el));
  }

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
  new MutationObserver(() => { if (still()) { resetShots(); piles.forEach((p) => p.stop()); } else playInView(); }).observe(root, { attributes: true, attributeFilter: ['class'] });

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
    piles.forEach((p) => p.stop());
    show(pi);
    if (!dialog.open) dialog.showModal();
    const id = piles[pi].panel.id;
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  }
  function close() { if (dialog.open) dialog.close(); }
  dialog.addEventListener('close', () => {
    putBack();
    playInView();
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
