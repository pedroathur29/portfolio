/* Skills: which projects use each technology, in both directions.
   The project buttons are built from the project panels, so a project is named once, in index.html.
   Loaded when the section is about to be seen. */

export default function initSkills({ $, $$, finePointer, tr, onLang, relock }) {
  const stack = $('#habilidades');
  const chipList = $('.stack-chips');
  const readout = $('.stack-readout');
  const status = $('#stack-status');
  const skillItems = $$('.skill-list li[data-used]');
  if (!stack || !chipList || !readout) return;

  /* ---- project buttons, from the panels (plus "this site") ---- */
  const projects = $$('.panel[data-id]:not(.panel-soon)').map((panel) => ({
    id: panel.dataset.id,
    name: $('.panel-name', panel).textContent.trim(),
    tone: panel.style.getPropertyValue('--tone'),
  }));
  projects.push({ id: 'site', name: null, tone: 'var(--accent)' });

  const chips = projects.map((p) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stack-chip';
    btn.dataset.project = p.id;
    btn.setAttribute('aria-pressed', 'false');
    btn.style.setProperty('--tone', p.tone);
    btn.appendChild(document.createElement('span'));
    li.appendChild(btn);
    chipList.appendChild(li);
    return btn;
  });
  // this page is the one entry without a name: capitalised on its button, lower case inside a sentence
  const chipName = (chip) => projects[chips.indexOf(chip)].name || tr('este site');
  const sentence = (names) => names.join(', ').replace(/\.?$/, '.'); // one full stop, even after "Co."
  const setChipNames = () => chips.forEach((chip, i) => { $('span', chip).textContent = projects[i].name || tr('Este site'); });

  /* ---- marks on each skill: a shape per project, plus the same information as words ---- */
  skillItems.forEach((li) => {
    const marks = document.createElement('span');
    marks.className = 'marks';
    marks.setAttribute('aria-hidden', 'true');
    li.dataset.used.split(' ').forEach((id) => {
      const chip = chips.find((x) => x.dataset.project === id);
      if (!chip) return;
      const mark = document.createElement('i');
      mark.dataset.project = id;
      mark.style.background = chip.style.getPropertyValue('--tone');
      marks.appendChild(mark);
    });
    const said = document.createElement('span');
    said.className = 'sr-only';
    li._said = said;
    $('button', li).append(marks, said);
  });
  function updateSaid() {
    skillItems.forEach((li) => {
      const names = li.dataset.used.split(' ').map((id) => chips.find((x) => x.dataset.project === id)).filter(Boolean).map(chipName);
      li._said.textContent = ' ' + tr('Usado em:') + ' ' + sentence(names);
    });
  }

  /* ---- highlight and readout ---- */
  let pinnedPick = null; // chosen by click or tap
  let hoverPick = null; // shown while the pointer or keyboard focus is on a button

  function render() {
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
    let text = tr('Escolha um projeto ou uma tecnologia para ver a ligação.');
    if (isChip) {
      text = projects[chips.indexOf(pick)].name
        ? `${tr('Em destaque: o que foi usado em')} ${sentence([chipName(pick)])}`
        : tr('Em destaque: o que foi usado neste site.');
    } else if (pick) {
      const names = chips.filter((x) => ids.includes(x.dataset.project)).map(chipName);
      text = `${$('span', pick).textContent}: ${sentence(names)}`;
    }
    readout.textContent = text;
  }

  chips.concat(skillItems.map((li) => $('button', li))).forEach((el) => {
    el.addEventListener('click', () => {
      pinnedPick = pinnedPick === el ? null : el;
      hoverPick = null;
      render();
      if (status) status.textContent = readout.textContent; // spoken on click only, not on every hover
    });
    if (finePointer) {
      el.addEventListener('pointerenter', () => { hoverPick = el; render(); });
      el.addEventListener('pointerleave', () => { hoverPick = null; render(); });
    }
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) { hoverPick = el; render(); } });
    el.addEventListener('blur', () => { if (hoverPick === el) { hoverPick = null; render(); } });
  });

  const refresh = () => { setChipNames(); updateSaid(); render(); };
  onLang(refresh);
  refresh();
  relock(); // the marks take room, so the reserved text widths are measured again
}
