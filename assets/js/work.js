/* Projects are a plain stacked list. main.js uses read() to grow the section's background as it scrolls past,
   and goToHash() so a link such as #proj-dgl still lands on its project after the page has sized itself. */

export default function initWork({ $ }) {
  const work = $('.work');

  function goToHash() {
    const target = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: 'auto' });
  }

  return {
    layout() {},
    read: () => (work ? { r: work.getBoundingClientRect() } : null),
    write() {},
    current: () => null,
    goToHash,
  };
}
