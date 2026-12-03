/* Projects: on wide screens the panels sit in a row and the page's vertical scroll moves them sideways.
   main.js calls read() then write() once per scroll frame, and layout() when the window changes. */

export default function initWork({ $, $$, clamp, root, reduced }) {
  const work = $('.work');
  if (!work) return { layout() {}, read: () => null, write() {}, current: () => null, goToHash() {} };

  const track = $('.work-track');
  const bar = $('.work-bar span');
  const pin = $('.work-pin');
  const panels = $$('.panel').map((el) => ({ el, letter: $('.p-letter', el) }));
  const wideMq = matchMedia('(min-width: 901px) and (min-height: 600px)');
  let travel = 0; // how far the row can slide; 0 when the panels are stacked
  let lastPanel = null; // the panel closest to the middle of the screen while the section is on screen

  const viewH = () => pin.offsetHeight;

  // the scroll position at which a panel is centred in the sliding row
  function panelTop(panel) {
    const x = clamp(panel.offsetLeft - (root.clientWidth - panel.offsetWidth) / 2, 0, travel);
    return work.getBoundingClientRect().top + scrollY + (x / travel) * (work.offsetHeight - viewH());
  }
  function goToPanel(panel, behavior) {
    pin.scrollLeft = 0;
    scrollTo({ top: panelTop(panel), behavior });
  }

  /* Decides between the sliding row and the stacked list, and sizes the section for it.
     `anchor` is the panel that was on screen before a resize; it stays on screen afterwards. */
  function layout(anchor) {
    const on = false; // prototype: projects are stacked at every size
    const was = work.classList.contains('is-horizontal');
    const keep = anchor || (on !== was ? lastPanel : null);
    work.classList.toggle('is-horizontal', on);
    if (!on) {
      travel = 0;
      work.style.removeProperty('--work-h');
      track.style.transform = '';
      panels.forEach((p) => { if (p.letter) p.letter.style.transform = ''; p.el.classList.remove('is-tight'); });
      if (keep && was) keep.scrollIntoView({ behavior: 'auto' });
      return;
    }
    travel = Math.max(0, track.scrollWidth - root.clientWidth);
    work.style.setProperty('--work-h', travel + viewH() + 'px');
    fitSummaries();
    if (keep) goToPanel(keep, 'auto');
    write(read());
  }

  // A card whose summary would run into the details below it drops the summary (challenge and solution stay).
  // Measured, not guessed, so it holds for any window height, any width and either language.
  function fitSummaries() {
    panels.forEach(({ el }) => el.classList.remove('is-tight'));
    const tight = panels.map(({ el }) => {
      const desc = $('.panel-desc', el);
      const meta = $('.panel-meta', el);
      return !!desc && !!meta && desc.getBoundingClientRect().bottom > meta.getBoundingClientRect().top - 8;
    });
    panels.forEach(({ el }, i) => el.classList.toggle('is-tight', tight[i]));
  }

  // reads for one frame (no writes in here)
  function read() {
    const r = work.getBoundingClientRect();
    const inView = r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5;
    return { r, inView, rects: inView ? panels.map((p) => p.el.getBoundingClientRect()) : null };
  }

  // writes for one frame
  function write({ r, inView, rects }) {
    if (travel) {
      const p = clamp(-r.top / Math.max(1, r.height - viewH()), 0, 1);
      track.style.transform = `translate3d(${(-p * travel).toFixed(1)}px,0,0)`;
      if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`;
    }
    if (!inView) { lastPanel = null; return; }
    let best = Infinity;
    rects.forEach((b, i) => {
      const d = Math.hypot(b.left + b.width / 2 - innerWidth / 2, b.top + b.height / 2 - innerHeight / 2);
      if (d < best) { best = d; lastPanel = panels[i].el; }
      // the big letter behind each panel drifts a little slower than the panel
      if (travel && panels[i].letter && b.right > 0 && b.left < innerWidth) {
        const lx = (b.left + b.width / 2 - innerWidth / 2) * 0.18;
        panels[i].letter.style.transform = `translate3d(${lx.toFixed(1)}px,0,0) rotate(-8deg)`;
      }
    });
  }

  // links point at vertical positions; inside the sliding row they have to become sideways progress
  function goToHash() {
    const target = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    if (!target) return;
    if (travel && target.classList.contains('panel')) goToPanel(target, 'auto');
    else target.scrollIntoView({ behavior: 'auto' });
  }

  // keyboard focus on or inside a panel brings that panel into view
  panels.forEach(({ el }) => el.addEventListener('focusin', (e) => {
    if (travel && e.target.matches(':focus-visible')) goToPanel(el, 'auto');
  }));

  return { layout, read, write, current: () => lastPanel, goToHash };
}
