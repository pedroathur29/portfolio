/* Contact: the short form builds a WhatsApp message and opens it. Nothing is sent to a server or stored.
   Loaded when the contact section is about to be seen; the plain "Chamar no WhatsApp" button works without it. */

export default function initContactForm({ $, tr, waLink, intro }) {
  const form = $('.quick-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const picked = $('input[name="servico"]:checked', form);
    const fields = [
      [tr('Serviço'), picked ? $('span', picked.parentElement).textContent.trim() : ''],
      [tr('Nome'), form.elements.nome.value.trim()],
      [tr('Empresa'), form.elements.empresa.value.trim()],
      [tr('Cidade'), form.elements.cidade.value.trim()],
    ].filter(([, value]) => value);

    const lines = fields.map(([label, value]) => `${label}: ${value}`);
    const text = lines.length ? `${intro()}\n\n${lines.join('\n')}` : intro();

    // a real link, clicked on the visitor's tap, opens in a new tab without being treated as a pop-up
    const link = document.createElement('a');
    link.href = waLink(text);
    link.target = '_blank';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
  });
}
