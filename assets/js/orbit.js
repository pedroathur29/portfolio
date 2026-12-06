/* Projects orbit: the screenshots of each project turn slowly around the name of the project in front.
   Drag (mouse or finger) turns it, the buttons below bring a project to the front and open it,
   and a tap on a screenshot opens that project. The full project is the same <article> as without
   JavaScript, moved into a <dialog> while it is open and put back when it closes. */

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

const work = $('.work');
const orbit = $('.orbit');
const stage = $('.orbit-stage');
const dialog = $('.proj-dialog');
const panels = $$('.work-panels > .panel[data-shots]');

if (work && orbit && stage && dialog && panels.length && typeof dialog.showModal === 'function') start();

function start() {
  const root = document.documentElement;
  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reducedMq.matches || root.classList.contains('motion-paused');
  const center = $('.orbit-center');
  const nameEl = $('.orbit-name');
  const kindEl = $('.orbit-kind');
  const listBtns = $$('.orbit-list button');
  const TAU = Math.PI * 2;

  /* ---- tiles: every screenshot gets an even slot on the ring, each project's side by side,
     so there are no empty stretches between projects; they alternate above and below the name ---- */
  const tiles = [];
  const shotsOf = panels.map((panel) => panel.dataset.shots.trim().split(/\s+/).map((s) => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; }));
  const total = shotsOf.reduce((n, s) => n + s.length, 0);
  const step = TAU / total;
  const groups = panels.map((panel, pi) => {
    const first = tiles.length;
    shotsOf[pi].forEach(([kind, src]) => {
      const el = document.createElement('div');
      el.className = `orbit-tile ${kind}`;
      el.innerHTML = `<img src="${src}" alt="" loading="lazy" decoding="async" draggable="false">`;
      stage.insertBefore(el, center);
      const k = tiles.length;
      tiles.push({
        el, pi,
        base: k * step,
        y: (k % 2 ? 1 : -1) * [0.31, 0.35, 0.29, 0.37, 0.33][k % 5], // none crosses the name band in the middle
        tilt: [-5, 4, -2, 6, -4, 3][k % 6],
        phase: k * 1.7,
      });
    });
    // the project is in front when the middle of its screenshots is
    return { panel, angle: ((first + tiles.length - 1) / 2) * step, tone: panel.style.getPropertyValue('--tone').trim() };
  });

  work.classList.add('has-orbit');
  orbit.hidden = false;

  /* ---- state ---- */
  let rot = -groups[0].angle; // ring angle; starts with the first project in front
  let vel = 0;            // angular velocity after a drag
  let target = null;      // angle to ease to (buttons, snapping)
  let idleUntil = 0;      // no automatic turn until this time (after the visitor acts)
  let front = -1;
  let hoverPi = -1;
  let visible = false;
  let running = false;
  let drag = null;
  let lastTap = 0;

  const nearestTo = (angle) => { let t = angle; while (t - rot > Math.PI) t -= TAU; while (t - rot < -Math.PI) t += TAU; return t; };
  const bringFront = (pi) => { target = nearestTo(-groups[pi].angle); idleUntil = performance.now() + 6000; wake(); };

  function setFront(pi) {
    if (pi === front) return;
    front = pi;
    const g = groups[pi];
    stage.style.setProperty('--tone', g.tone);
    orbit.style.setProperty('--tone', g.tone);
    nameEl.textContent = $('.panel-name', g.panel).textContent;
    const top = $('.panel-top', g.panel);
    kindEl.textContent = top ? Array.from(top.children).map((c) => c.textContent.trim()).join(' · ') : '';
    listBtns.forEach((b, k) => b.setAttribute('aria-current', String(k === pi)));
  }
  // the kind line follows the language buttons
  $$('.lang button').forEach((b) => b.addEventListener('click', () => setTimeout(() => { const f = front; front = -1; setFront(f); }, 60)));

  /* ---- drawing ---- */
  let t0 = performance.now();
  function frame(now) {
    const W = stage.clientWidth, H = stage.clientHeight;
    const small = W < 600;
    const R = small ? W * 0.62 : Math.min(W * 0.4, 600);
    const depth = R * (small ? 0.45 : 0.5);
    const D = small ? 900 : 1300;
    let moving = false;

    if (drag) moving = true;
    else if (target != null) {
      rot += (target - rot) * (still() ? 1 : 0.09);
      if (Math.abs(target - rot) < 0.001) { rot = target; target = null; } else moving = true;
    } else if (Math.abs(vel) > 0.0004) {
      rot += vel; vel *= 0.94; moving = true;
      if (Math.abs(vel) <= 0.0004) snapNearest();
    } else if (!still() && hoverPi < 0 && !dialog.open && now > idleUntil) {
      rot += 0.0011; moving = true;
    }

    const time = (now - t0) / 1000;
    const bobOn = !still();
    let best = -Infinity, bestPi = 0;
    tiles.forEach((tl) => {
      const a = tl.base + rot;
      const x = Math.sin(a) * R;
      const z = Math.cos(a) * depth;
      const s = D / (D - z);
      const bob = bobOn ? Math.sin(time * 0.6 + tl.phase) * 7 : 0;
      tl.el.style.transform = `translate(-50%,-50%) translate3d(${(x * s).toFixed(1)}px,${(tl.y * H * 0.84 * s + bob).toFixed(1)}px,0) scale(${(s * 0.84).toFixed(3)}) rotate(${(tl.tilt + Math.sin(a) * 5).toFixed(2)}deg)`;
      tl.el.style.zIndex = String(Math.round(1000 + z));
      tl.el.style.opacity = String(Math.max(0.5, Math.min(1, (z / depth) * 0.35 + 0.85)).toFixed(2));
    });
    groups.forEach((g, pi) => { const c = Math.cos(g.angle + rot); if (c > best) { best = c; bestPi = pi; } });
    setFront(bestPi);
    if (bobOn) moving = true;

    if (moving && visible && !document.hidden) requestAnimationFrame(frame);
    else running = false;
  }
  function wake() { if (!running && visible) { running = true; requestAnimationFrame(frame); } }

  function snapNearest() {
    let bestPi = 0, best = -Infinity;
    groups.forEach((g, pi) => { const c = Math.cos(g.angle + rot); if (c > best) { best = c; bestPi = pi; } });
    target = nearestTo(-groups[bestPi].angle);
  }

  // only runs while the orbit is on screen
  new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; if (visible) wake(); }, { rootMargin: '80px 0px' }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  reducedMq.addEventListener('change', wake);
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', wake);

  /* ---- pointer: drag turns, a tap opens ---- */
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, last: e.clientX, moved: false, id: e.pointerId, tile: e.target.closest('.orbit-tile') };
    target = null; vel = 0; idleUntil = performance.now() + 6000;
    wake();
  });
  stage.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.last;
      if (!drag.moved && Math.abs(e.clientX - drag.x) > 6 && Math.abs(e.clientX - drag.x) > Math.abs(e.clientY - drag.y)) {
        drag.moved = true; stage.classList.add('is-drag');
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
      }
      if (drag.moved) { const k = (stage.clientWidth < 600 ? 0.006 : 0.0032); rot += dx * k; vel = dx * k; }
      drag.last = e.clientX;
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const tile = e.target.closest('.orbit-tile');
    const pi = tile ? tiles.find((t) => t.el === tile).pi : -1;
    if (pi !== hoverPi) {
      hoverPi = pi;
      stage.classList.toggle('is-hover', pi >= 0);
      tiles.forEach((t) => t.el.classList.toggle('is-hot', t.pi === pi));
      wake();
    }
  });
  const endDrag = (e) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag; drag = null; stage.classList.remove('is-drag');
    if (!d.moved && d.tile && e && e.type === 'pointerup') {
      const now = performance.now();
      if (now - lastTap > 300) { lastTap = now; open(tiles.find((t) => t.el === d.tile).pi, null); }
    } else if (Math.abs(vel) <= 0.0004) snapNearest();
    wake();
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && hoverPi >= 0) { hoverPi = -1; stage.classList.remove('is-hover'); tiles.forEach((t) => t.el.classList.remove('is-hot')); wake(); }
  });

  /* ---- buttons below: hovering or focusing turns, pressing opens ---- */
  listBtns.forEach((b, pi) => {
    b.addEventListener('mouseenter', () => bringFront(pi));
    b.addEventListener('focus', () => bringFront(pi));
    b.addEventListener('click', () => { bringFront(pi); open(pi, b); });
  });

  /* ---- dialog: the project's own article is shown inside it ---- */
  const slot = $('.proj-slot', dialog);
  const count = $('.proj-count', dialog);
  let current = -1;
  let opener = null;
  const homes = groups.map((g) => ({ parent: g.panel.parentNode, next: g.panel.nextSibling }));

  function putBack() {
    if (current < 0) return;
    const { panel } = groups[current];
    const h = homes[current];
    h.parent.insertBefore(panel, h.next);
    current = -1;
  }
  function show(pi) {
    putBack();
    current = pi;
    const { panel, tone } = groups[pi];
    slot.appendChild(panel);
    dialog.style.setProperty('--tone', tone);
    count.textContent = `${String(pi + 1).padStart(2, '0')} / ${String(groups.length).padStart(2, '0')}`;
    dialog.scrollTop = 0;
  }
  function open(pi, from) {
    opener = from || listBtns[pi];
    show(pi);
    if (!dialog.open) dialog.showModal();
    bringFront(pi);
    const id = groups[pi].panel.id;
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  }
  function close() { if (dialog.open) dialog.close(); }
  dialog.addEventListener('close', () => {
    putBack();
    if (/^#proj-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#projetos');
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    wake();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) { close(); return; }
    const step = e.target.closest('[data-step]');
    if (step) { const n = (current + Number(step.dataset.step) + groups.length) % groups.length; show(n); bringFront(n); history.replaceState(null, '', '#' + groups[n].panel.id); return; }
    if (e.target.closest('.proj-close')) close();
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.target.closest('summary, input, textarea')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); $('[data-step="1"]', dialog).click(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); $('[data-step="-1"]', dialog).click(); }
  });

  /* ---- links such as #proj-dgl open their project ---- */
  const fromHash = () => {
    const pi = groups.findIndex((g) => '#' + g.panel.id === location.hash);
    if (pi < 0) return;
    work.scrollIntoView({ behavior: 'auto' });
    open(pi, null);
  };
  addEventListener('hashchange', fromHash);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#proj-"]');
    if (!a) return;
    const pi = groups.findIndex((g) => a.getAttribute('href') === '#' + g.panel.id);
    if (pi < 0) return;
    e.preventDefault(); work.scrollIntoView({ behavior: 'auto' }); open(pi, a);
  });
  if (location.hash) requestAnimationFrame(fromHash);

  setFront(0);
  wake();
}
