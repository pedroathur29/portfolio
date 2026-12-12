# Motyon — Independent Digital Studio

Site pessoal de página única, bilíngue (PT/EN), em HTML, CSS e JavaScript — sem framework, sem etapa de compilação e sem dependências.

**Ao vivo:** https://pedroathur29.github.io/portfolio/

## Estrutura

```
index.html              página única: Início, Diferenciais, Projetos, Como funciona, Habilidades, Contato
assets/css/main.css     um só arquivo, com sumário no topo
assets/js/main.js       ponto de entrada: idioma, rolagem, abertura, intro (pular e posição do nome), menu, contato
assets/js/work.js       os projetos (carregado junto com o main.js)
assets/js/demos.js      as três demonstrações de "Diferenciais" (carregado perto da tela)
assets/js/skills.js     ligação habilidade ↔ projeto (carregado perto da tela)
assets/js/contact-form.js  formulário curto que monta a mensagem do WhatsApp (carregado perto do Contato)
assets/js/i18n/en.js    todo o texto em inglês (carregado depois da página)
assets/fonts/           Bricolage Grotesque (SIL Open Font License)
assets/img/             mural da abertura, capas dos projetos (640, 960 e 1280 px) e o celular de cada projeto (`*-celular.webp`) e imagem de compartilhamento
tools/check.mjs         conferência de conteúdo (não faz parte do site)
```

## Ver no computador

Os scripts são módulos, então abrir o arquivo direto no navegador não funciona. Use um servidor local:

```
python -m http.server 5173
```

e abra http://localhost:5173. Depois de alterar um arquivo, recarregue sem cache (Ctrl+F5).

## Onde editar

- **Textos em português:** direto no `index.html`.
- **Inglês:** em `assets/js/i18n/en.js`. A chave é o texto em português, exatamente como está na página. Ao mudar um texto em português, renomeie a chave. Elementos traduzíveis levam `data-t`; atributos como `alt`, `aria-label` e `content` levam `data-t-attrs="alt"`. Se o mesmo texto precisar de duas traduções, use `data-t="chave única"` e a mesma chave no dicionário.
- **Projeto novo:** copie um `<article class="panel">` em "Projetos", troque `id`, `data-id`, `--tone`, textos e links. Os botões de projeto em "Habilidades" são montados a partir dos painéis; cada habilidade diz quais projetos a usam em `data-used="estadio dgl"`.
- **Mural da abertura:** imagens de 512×320 em `assets/img/mural/`. O bloco aparece duas vezes (`.mural-dim` e `.mural-color`) e os dois precisam ter as mesmas imagens, na mesma ordem.
- **Capas:** três tamanhos por projeto (`-640`, `-960` e o original de 1280 px), todos em WebP.
- **WhatsApp:** o número está só nos links `wa.me` do `index.html` (todos com `data-wa`) e escrito em `.contact-phone`; o `main.js` lê o número do primeiro link e troca a mensagem conforme o idioma. O número não entra nos dados estruturados (JSON-LD).
- **Rótulos dos projetos:** `.badge` (`badge--real` para empresa/loja real).
- **Como funciona:** serviços, passos e perguntas em `#como-funciona`; preço, pagamento e prazo são textos do `index.html` e do `en.js`.
- **E-mail de contato:** `data-email` no botão `#copy-email`; o link e o botão de copiar aparecem sozinhos.
- **Cores e tamanhos:** variáveis em `:root`, no topo do CSS (`--accent` é a cor da marca; cada projeto tem sua `--tone`).

## Conferir antes de publicar

```
node tools/check.mjs
```

Aponta texto sem inglês, número de WhatsApp diferente entre os links, entradas de inglês sem uso, âncoras e `id` com problema e arquivos que faltam. Não altera nada.

## Como o site foi pensado

- **Desempenho:** a primeira tela usa um arquivo de CSS e dois de JavaScript; demonstrações, habilidades e inglês só chegam quando fazem falta. A luz do mouse e a profundidade do título escrevem direto no elemento que se move, sem variáveis em elementos pais. Um único laço de animação, que dorme quando nada se move.
- **Acessibilidade:** foco visível, link "pular para o conteúdo", ordem de Tab lógica, botão de pausar animações no cabeçalho (vale para tudo que se move sozinho e fica salvo), `prefers-reduced-motion` respeitado e o site inteiro utilizável sem JavaScript (em português).
- **Um só tema:** noite com acento em menta. Não há menu de cores nem cursor personalizado.
- **Menu do celular:** é um painel de navegação, não uma janela modal (o cabeçalho continua ativo), por isso não usa `role="dialog"`.
