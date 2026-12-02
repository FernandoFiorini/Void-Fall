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
  - Jersey 10: 18,67 ou 37,33px (números). Corrigido em 01/12: a grade da Jersey é 75/1400 do tamanho, então 20 e 40px borravam.

  O texto fica maior que hoje, então os layouts precisam de mais espaço. Isso é importante no celular e no painel lateral.
- **Cursor no PC:** só o C3, a mão de luva tática em pixel, em toda a tela (desde a 2.06.046; antes só sobre o que era clicável, com a seta do sistema no resto). Na horda, sobre o cenário, continua a mira desenhada pelo jogo. No celular nada muda.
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
- [x] Carregar Silkscreen, Pixelify Sans e Jersey 10. Ficam no projeto (`assets/fonts`, com as licenças em `LICENCAS.txt`) e entram no cache offline pelo `<link rel="preload">` do index.html.
- [x] Criar as variáveis de cor e fonte do estilo em `:root`, no style.css (`--font-*`, `--fs-*`, `--px-*`).
- [x] Ajustar os tamanhos de texto do jogo inteiro aos tamanhos nítidos e conferir o espaço no PC e no celular (`body.m`), em capturas (2.06.010).
- **Decisões tomadas na Fase 1 (01/12/2026):**
  - A Pixelify Sans não tem grade exata e não fica 100% nítida em nenhum tamanho (o "C" às vezes fecha, o "5" lembra "S", o "Z" lembra "2"). Foram testadas cerca de 20 alternativas no jogo, e uma versão ajustada da Pixelify; o usuário escolheu a **Pixelify Sans original**.
  - Ligaduras desligadas (`font-variant-ligatures: none`): o "fi" parecia "A".
  - Negrito de pixel: peso 400 com `text-shadow: var(--px-bold)` (a letra repetida 1px à direita). O negrito da fonte fechava o "C".
  - Todo texto usa `var(--fs-text)` (16px), em vez de "16px" escrito em cada regra.
  - Ficam para depois: o menu principal, com a fonte de máquina de escrever (X3, Fase 4), e os emojis (X1).

### Fase 2: janelas e cartões
- [x] Molduras das janelas (`.modal-box`), dos painéis (`.card`), do painel lateral e dos cartões da Loja, do Exército, do Bestiário e do Diário (2.06.015).
  - Tudo num bloco no fim do style.css, com `--px-clip` (cantos em degrau) e `--px-bevel` (luz e sombra). Os estados (conquista pronta, skin escolhida...) continuam pintando a borda.
  - As janelas perderam a sombra de fora, porque o recorte dos cantos corta tudo o que passa da caixa. O fundo escurecido atrás delas já faz esse papel.
  - O menu principal e a tela de Novo jogo ficam para o X3 (Fase 4).

### Fase 3: botões, abas e barras
- [x] Botões (normal, principal e apertado), abas e sub-abas, barras de progresso e o topo de recursos (2.06.018).
  - Botão: variáveis `--bg`, `--bl` (luz) e `--bs` (sombra); as variações (principal, cash, perigo, mercador, 2x ligado) só trocam as três. Apertado inverte a luz e a sombra.
  - Botões com visual próprio ficam fora da regra geral (a lista está no `:not(:is(...))` do bloco da Fase 3): abas, bolinhas de cor, cartões de skin, retratos, menu principal...
  - Escolhido (espaço de salvamento, opções do personagem): luz verde na moldura.
  - Barras: os gomos são uma máscara sobre a cor de cada barra (muro verde, horda amarela, vermelho quando baixa).
  - O aviso vermelho dos botões do topo foi para dentro do canto, porque fora dele o recorte cortava.

### Fase 4: cursor e extras
- [x] C3: cursor de mão de luva em pixel sobre o que é clicável (2.06.020). Imagem em `assets/cursors/luva.png`, gerada do desenho aprovado; todo `cursor: pointer` virou `var(--cur-hand)`.
- [x] X4: barra de rolagem de pixel (2.06.020): trilho afundado e polegar verde com luz e sombra; no menu principal, âmbar.
- [x] X3: menu principal no mesmo estilo (2.06.020). As opções viraram botões de pixel (Silkscreen), o texto do rádio e os selos ficaram em fonte de pixel, e as janelas do menu, os cartões de dificuldade e os campos de texto ganharam moldura. O clima de rádio (texto digitando, cor âmbar) foi mantido.
- [x] X2: sons de interface em onda quadrada, 8 bits (2.06.020): `uiClick`, `uiTab`, `uiOpen` e `uiClose`, no audio.js. O clique não toca nos botões de ação, que já têm som próprio (`data-act`, Vasculhar, Recrutar, Reparar). Abrir e fechar janela tocam pelo `showModal`/`hideModal` (ui.js).
- [x] X1: ícones de pixel no lugar dos emojis. Concluído em 01/12/2026 (2.06.039): 225 ícones, todos aprovados; todos os ícones de item e títulos de janela são de pixel.
  - **Como funciona:** uma fonte colorida (COLR) só com os ícones, `assets/fonts/abrigo-icons.woff2`, na frente das três fontes do jogo. Onde o texto tiver o emoji, aparece o ícone, sem mexer no código que escreve os textos. Emoji sem ícone continua com o do sistema. O cenário (canvas) não muda.
  - **Desenhos:** 8x8 pixels, em `tools/build-icons.py` (uma letra por pixel, cores em `PAL`). Para ajustar ou acrescentar: editar o desenho e rodar `python tools/build-icons.py`.
  - **Leva 1 (40):** recursos, botões do topo, abas, funções, ações rápidas e construções.
  - **Leva 2 (25):** os mais frequentes no resto do jogo (cadeado, zumbi, chefe, caveiras, fogo, presente, coroa...).
  - **Revisão 1:** https://claude.ai/artifact/VPyfXTEtaC6cEfFuTQBALm (26 aprovados, 38 para refazer).
  - **Revisão 2 (2.06.023):** https://claude.ai/artifact/PXzhxvWzcLc1n9g573sQFp. Os 38 foram refeitos em 16x16, porque o 8x8 deixava vários "quadrados demais"; os 26 aprovados ficaram em 8x8. O salvar ficou roxo, e o frasco do laboratório tem 3 opções de cor para escolher.
  - **Revisão 3 (2.06.024):** https://claude.ai/artifact/P3D8rhyqhBESC4NYbtVCHi. 29 aprovados na rodada 2. Foram refeitos cash (com $), helicóptero (maior), Equipe, Recrutar, herói e as torres curta e longa, agora no estilo da torre média. A música ficou roxa. A cor do frasco ainda não foi escolhida.
  - **Revisão 4 (2.06.025):** https://claude.ai/artifact/GJQ2tprJSWuskzGKGCnYvJ. Escolhidas a opção A das torres (torre de madeira com selo), a medalha de honra para o herói (refinada) e o frasco verde.
  - **Torres:** a curta usa 🏯 e a longa 🛕 (`BUILD.torreC/torreL.icon`), códigos que só existem para elas. Assim o 💥 (espingarda, explosões) e o 🎯 (rifle, objetivos, precisão) continuam com explosão e alvo. No cenário (canvas), que não tem os ícones de pixel, as torres usam o `cvIcon` (💥 e 🎯).
  - **Leva 3 (2.06.026):** os 30 mais frequentes que faltavam (Natal, Halloween, mascotes, airdrop, logo ☣, atalhos, tutorial...), todos em 16x16. Revisão: https://claude.ai/artifact/MYpsKHWHgJKB2e73Z7eRE3. Total: 97 ícones; faltam cerca de 193 emojis, os menos frequentes.
  - **Leva 3 refeita (2.06.027):** 17 aprovados e 13 refeitos. Revisão: https://claude.ai/artifact/1n79FFi1MWx3yQFiQmHfSd
  - **Ajustes (2.06.028):** 9 aprovados e 4 refeitos (mordida com dentes e sangue, cifrão com a barra, atalhos como tecla K, correr). Revisão: https://claude.ai/artifact/74wPvK8P5H6pomt65gZLzf
  - **Ajustes 2 (2.06.029):** os mesmos 4 voltaram e foram refeitos: dente de verdade com sangue, cifrão centralizado (6 colunas, com a barra dupla, para cair no centro do saco), teclado com fileiras de teclas e barra de espaço, e a pessoa correndo de perfil. Revisão: https://claude.ai/artifact/6LRQAne8DuFUZtF3Sffyzg
  - **Leva 4 (2.06.030):** mais 30 (lápide, caixão, medalhas, sirene, neve, fábrica, foguete...). Os redondos (prato, lua nova, medalhas, celular sem sinal) são gerados por código no script da leva, para o círculo sair certo. Total: 127 ícones; faltam cerca de 163. Revisão: https://claude.ai/artifact/D3sPFDQuyPUkMcqf4FkVis
  - **Onde usar ícones (2.06.031):** briefing aceito em 01/12/2026 (https://claude.ai/artifact/4FZqVRUasn6EjbiZ9TccEE).
    - **Regra:** o ícone fica onde identifica ou substitui uma palavra (recurso, custo, aba, botão, item); sai onde só repete a palavra ao lado ou enfeita a frase.
    - **Em textos montados na hora** (registro, dicas, guia, notificações, cenário), quem aplica é `plainIcons(texto, keepFirst)` (state.js). Fica o emoji colado num número; no registro, também o do começo, como marcador. Os símbolos de texto (★ ✔ ✕ ☰...) nunca saem.
    - **Textos fixos** (títulos de seção, botões de janela, painel da horda, telas do menu, formulário de bug) foram editados no código.
    - **Ao escrever texto novo:** não pôr emoji ao lado da palavra que ele representa.
  - **Leva 4 refeita (2.06.032):** 22 aprovados e 8 refeitos (corda, filme como claquete, celular sem sinal com X, celular com seta, lua nova, fogos, pão em fatia, arco com a curva do lado certo); lápide e sirene centralizadas. Revisão: https://claude.ai/artifact/7CDoAAoeJq4eP5nuZBC79q
  - **Lua nova (2.06.033):** virou uma lua em eclipse, porque é a conquista Inquebrável (onda 20) e o filtro Lua de Sangue.
  - **Leva 5 (2.06.034):** depois da redução, a prioridade são os emojis que ainda aparecem como ícone de item (`icon:` de pesquisa, talento, conquista, chefe, herói, filtro, evento) ou em título de janela. Eram 97; entraram os 32 mais relevantes. Total: 159 ícones; faltam cerca de 65 desses ícones de item, quase todos usados uma vez (habilidades de heróis, armas e inimigos de evento). Revisão: https://claude.ai/artifact/J4FzV1Bb8KZQejWK9kMAcG
  - **Leva 5 refeita (2.06.035):** 26 aprovados e 6 refeitos (luneta, canguru, aranha, Papai Noel, bússola, mão). Revisão: https://claude.ai/artifact/ULB6WME4dgtayh1DTCG5fi
  - **Aranha e Papai Noel (2.06.036):** aranha roxa e Papai Noel redesenhado (gorro caído com pompom, nariz vermelho, barba grande). Aprovados; leva 5 fechada com 159 ícones.
  - **Leva 6 (2.06.037):** os 66 emojis de item que faltavam, de uma vez. Agora nenhum `icon:` nem título de janela usa emoji sem ícone de pixel (fora o debug). Total: 225 ícones. O evento da família usava 👨‍👩‍👧 (vários emojis combinados), que a fonte não consegue trocar; virou 👪. **Cuidado:** não usar emojis combinados (com ZWJ) em ícones novos. Revisão: https://claude.ai/artifact/V4E9BQYffkTFnmn3Rd1mkm
  - **Leva 6 refeita (2.06.038):** 48 aprovados e 18 refeitos, mais a família alinhada. Preferência do usuário: o ícone mostra a coisa de verdade (a arma, a caixa do airdrop, o efeito do desafio), não um símbolo genérico (círculo, chapéu, rojão). Revisão: https://claude.ai/artifact/LYshUpfohFjWLFCnZuptyb
  - **Últimos três (2.06.039):** neblina (zumbi entre faixas de névoa), briga por comida (comida + sinal de raiva) e gato (sentado de perfil). Aprovados; X1 concluído.
  - **Fica para depois:** o cenário (canvas) continua com o emoji do sistema nos poucos textos que ainda têm ícone (números com valor, aviso de construção). Dá para desenhar os ícones de pixel no canvas, usando os mesmos desenhos do `tools/build-icons.py`.
  - **Cuidado:** o contorno preto (`k`) some no fundo escuro. Um ícone feito só de traço precisa de traço cinza ou colorido.

## Depois de cada fase
- Conferir em capturas de tela, no PC e no celular deitado.
- Registrar no `CHANGELOG.md` e subir a versão um passo.
