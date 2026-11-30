# Portfólio — Arthur Souza

Site pessoal de página única, bilíngue (PT/EN), com HTML, CSS e JavaScript — sem framework e sem dependências.

**Ao vivo:** https://pedroathur29.github.io/portfolio/

## Estrutura

```
index.html            página única: Início, Sobre, Projetos, Habilidades, Contato
assets/css/main.css   tokens de design, layout e animações
assets/js/main.js     interações (scroll, cursor, idioma, projetos)
assets/fonts/         Bricolage Grotesque e JetBrains Mono (SIL Open Font License)
```

## Onde editar

- **Textos:** cada texto traduzível tem os atributos `data-pt` e `data-en` no `index.html`.
- **E-mail de contato:** preencha `data-email` no botão `#copy-email` — o link e o botão de copiar aparecem sozinhos.
- **Paletas:** blocos `html[data-palette]` no CSS e botões `data-set-palette` no `index.html`.
- **Cores:** variáveis no topo de `assets/css/main.css` (`--accent` é a cor de marca; cada projeto tem sua `--tone`).

## Acessibilidade e desempenho

- Respeita `prefers-reduced-motion` (animações viram estados finais instantâneos).
- Animações só em `transform`, `opacity` e `clip-path`; um único loop `requestAnimationFrame` que dorme quando nada se move.
- Navegação por teclado, foco visível, link "pular para o conteúdo".
