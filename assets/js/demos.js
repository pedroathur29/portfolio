/* Differentials: three small demos that play once when they come into view, and again on request.
   Loaded when the section is about to be seen. main.js has already hidden the ones that wait for the first play. */

export default function initDemos({ $, $$, reduced }) {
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
        // the "adapt" demo shows itself on a phone, unless the visitor already chose
        else setTimeout(() => { if (!demo.dataset.touched) setDevice(demo, 'phone'); }, 1400);
      });
    }, { threshold: 0.6 });
    demos.forEach((demo) => seen.observe(demo));
  }
}
