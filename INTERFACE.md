# Novo visual da interface: decisões e plano

Briefing aprovado em 29/11/2026 (artefato: https://claude.ai/artifact/8Jdom4bFibTEfZtMx5QLBW).
A implementação fica para depois. Marque `[x]` quando um item estiver pronto e testado no PC e no celular.

## Decisões
- **Direção:** E1 Pixel em tudo (nítido).
  - Molduras com cantos em degrau, recortados em 4px.
  - Painéis e botões com luz em cima e à esquerda e sombra embaixo e à direita, como os desenhos da cena.
  - Botão apertado inverte a luz e a sombra.
  - Barras de progresso em gomos.
  - Aba ativa com a borda de luz verde.
- **Fontes:** F1, Silkscreen + Pixelify Sans, com pixel também no texto. Para números (recursos, contagem da horda, valores), usar Jersey 10, como no recorte aprovado.
- **Regra de nitidez:** fontes de pixel só nos tamanhos em que batem com a grade, senão borram:
  - Silkscreen: 8, 16 ou 24px (títulos e logo);
  - Pixelify Sans: 16px (texto, botões e abas), ou 32px;
  - Jersey 10: 20 ou 40px (números).

  O texto fica maior que hoje, então os layouts precisam de mais espaço. Isso é importante no celular e no painel lateral.
- **Cursor no PC:** só o C3, a mão de luva tática em pixel, sobre botões e itens clicáveis. A seta comum continua a do sistema, porque C1 e C2 não foram aprovados. Na horda continua a mira desenhada pelo jogo. No celular nada muda.
- **Extras aprovados:**
  - X1: ícones de pixel no lugar dos emojis;
  - X2: sons de interface;
  - X3: menu principal no mesmo estilo;
  - X4: barra de rolagem própria.
- **Não escolhidos:** E1b (pixel só nos títulos), E2 Chapa de metal, E3 Diário de campo, E4 Rádio da Aurora; as fontes F2, F3, F4, F5 e F6; os cursores C1, C2 e C4.

## Referência do estilo aprovado
O CSS do recorte aprovado está no artefato, na classe `.st-pixel`. Os valores principais:
- **Painel:** fundo `#232a22`; janela `#1f251e`; luz `inset 3px 3px 0 #3c4a38`; sombra `inset -3px -3px 0 #141812`; cantos com `clip-path` em degrau de 4px.
- **Botão:** fundo `#3a4436`, luz `#56644e`, sombra `#1c221a`.
- **Botão principal:** fundo `#4d7a2a`, luz `#8fd14f`, sombra `#2a4a18`.
- **Texto:** `#f2f6ea`; texto secundário `#b8c4ae`; títulos `#ffd45a`; logo `#9be35a` com sombra `2px 2px 0 #1a3a10`.
- **Barra:** fundo `#0c0f0b`, gomos `repeating-linear-gradient(90deg, #ffd45a 0 6px, #c8961e 6px 8px)`.

## Fases
### Fase 0: textos mais curtos
Briefing aprovado em 01/12/2026, com as 3 regras e os 8 exemplos (artefato: https://claude.ai/artifact/78hJgUiiQ7qYAvKecPfVa1). Vem antes da Fase 1, para os espaços serem medidos já com os textos finais.
- **Regras:**
  1. Uma ideia por mensagem, com no máximo 15 a 20 palavras.
  2. Quando a frase só diz onde clicar, o botão pisca com uma moldura de pixel, e a frase encurta.
  3. O detalhe não some: vai para a dica de passar o mouse (`title`, que vira a caixinha do `tooltip.js`, com toque longo no celular), o Guia ou o Bestiário.
- **Exemplos aprovados** (usar como modelo de tom e tamanho):
  - Guardas: "🛡️ Guardas atiram sozinhos. Cada tiro gasta 1 munição."
  - Airdrop: "🪂 Clique na caixa para buscar. Dê cobertura: os zumbis vão atrás de quem for."
  - Armas: "🔫 Compre armas que ficam para sempre. Leve até 3 por noite: (Q) (W) (E)."
  - Atalhos: "⌨️ Aperte (H) para ver todos os atalhos."
  - Chefe: "👹 Na próxima horda vem um chefe. Derrote-o e ganhe uma caixa de herói."
  - Resgate: "🚁 Clique no helicóptero para embarcar e ganhar um herói. Ele espera poucas ondas."
  - Topo da aba Armas: "As armas ficam para sempre. Leve até 3 por noite."
  - Topo da aba Evacuar: "Depois da onda 10, evacue: recomece do zero, mas leve ✨ Esperança, que dá bônus para sempre."
- [x] A frase "Mire e clique para atirar" na cena só aparece nas 2 primeiras ondas (2.06.001).
- [x] Dicas do tutorial (`js/tutorial.js`).
- [x] Passos do guia (`js/guide.js`).
- [x] Textos do topo das abas (`.hint` no `index.html`).
- [x] Mover os detalhes cortados para as dicas de passar o mouse (regra 3): nos textos do topo das abas e nos recursos (2.06.002).
- [ ] Moldura de pixel piscando no botão indicado (regra 2). Fica para a Fase 3, junto com os botões.
- Os cartões (descrições de construções e funções) ficam para o X1: com os ícones de pixel, viram "ícone + número".

### Fase 1: fontes e cores
- [ ] Carregar Silkscreen, Pixelify Sans e Jersey 10 (Google Fonts, com fonte de reserva). O jogo funciona offline (PWA), então as fontes precisam entrar no cache do `sw.js`, ou ficar no projeto.
- [ ] Criar as variáveis de cor e fonte do estilo em `:root`, no style.css.
- [ ] Ajustar os tamanhos de texto do jogo inteiro aos tamanhos nítidos e conferir o espaço no PC e no celular (`body.m`).

### Fase 2: janelas e cartões
- [ ] Molduras das janelas (`.modal-box`), dos painéis (`.card`), do painel lateral e dos cartões da Loja, do Exército, do Bestiário e do Diário.

### Fase 3: botões, abas e barras
- [ ] Botões (normal, principal e apertado), abas e sub-abas, barras de progresso e o topo de recursos.

### Fase 4: cursor e extras
- [ ] C3: cursor de mão de luva em pixel (`cursor: url(...)`) sobre o que é clicável, só com mouse.
- [ ] X4: barra de rolagem em degrau de pixel.
- [ ] X3: menu principal (botões e caixas) no mesmo estilo.
- [ ] X2: sons de interface (clique de botão, aba, janela abrindo e fechando), combinando com o pixel.
- [ ] X1: ícones de pixel no lugar dos emojis (recursos, abas, botões). É o item mais trabalhoso; pode virar um briefing próprio, com os ícones desenhados para aprovar.

## Depois de cada fase
- Conferir em capturas de tela, no PC e no celular deitado.
- Registrar no `CHANGELOG.md` e subir a versão um passo.
