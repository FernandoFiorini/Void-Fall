# TODO

Ideias aprovadas para versões futuras, ainda não implementadas.

## Plataforma
- [ ] **Proteger o save (principalmente no celular):** o progresso fica só no navegador, e no celular limpar dados, aba anônima ou a limpeza automática do iPhone (sites não abertos há alguns dias) podem apagar tudo. Lembrar o jogador de exportar de tempos em tempos, pedir ao navegador armazenamento persistente e, a longo prazo, save na nuvem (junto com o Firebase do ranking).
- [ ] **Saber onde os jogadores param:** um registro anônimo (sem nome nem e-mail) de marcos como "chegou à onda X", "evacuou", "parou de jogar", para ver onde as pessoas desistem e se o helicóptero resolveu a falta de extração. Pode usar o Firebase do ranking.
- [ ] **Notificações do navegador:** avisar quando a horda chega com a aba em segundo plano (com permissão do jogador).
- [ ] **Estudo: versão executável e Steam:** avaliar empacotar o jogo como programa de computador (Electron, Tauri ou NW.js, que rodam o mesmo HTML/JS) e publicar na Steam (e talvez itch.io). O estudo deve responder:
  - **Desempenho:** o executável roda num Chromium próprio, igual em todo PC; comparar com o navegador e medir memória e tamanho do instalador (Electron é pesado; Tauri é leve, mas usa o navegador do sistema).
  - **Save:** passaria a ser um arquivo no computador, sem o risco de o navegador apagar.
  - **O que a Steam abre:** conquistas e Steam Cloud (save na nuvem) ligados às conquistas e ao save que já existem, página na loja e lista de desejos, cartas e Workshop.
  - **O que precisa mudar:** sem a data falsificável e sem o Hall da Fama por e-mail, os eventos e o ranking poderiam usar a Steam; o jogo não poderia depender de internet.
  - **Custos e regras:** taxa da Steam (US$ 100 por jogo), parte da Steam nas vendas, classificação indicativa, versão grátis ou paga, e se a versão web continua de graça.

## Conteúdo e interface
- [ ] **Compartilhar a partida:** ao evacuar ou vencer, gerar uma imagem com o resumo (cidade, ondas, abates, heróis, quem sobreviveu) para mandar no WhatsApp, Discord e redes. Divulgação de graça, combinando com o Hall da Fama.
- [ ] **Acessibilidade:** além do modo daltônico, tamanho de texto ajustável (bom para o celular), legendas para os avisos sonoros importantes (chefe surgindo, muro caindo) e um modo de alto contraste.
- [ ] **Fim de jogo com mais variedade:** depois da Cura, um modo infinito com modificadores semanais (como os desafios da semana, mas mais pesados), para quem já venceu ter motivo para voltar.
- [x] **Refinar o visual da interface:** migração para pixel art concluída em 01/12/2026 (fases 0 a 4 e os 225 ícones de pixel, até a 2.06.039). Decisões e fases em `INTERFACE.md`. Os ajustes que vieram depois estão na seção abaixo.
- [ ] **Versão em inglês:** separar todos os textos em um arquivo por idioma e adicionar o seletor de idioma nas Configurações.

## Ajustes da interface depois da migração (anotados em 01/12/2026)
Feitos um por vez, nesta ordem. "Rolagem" quer dizer na versão de PC.
- [x] **Passo 1: barra de cima numa linha só** (2.06.043): ela quebrava em duas linhas em qualquer PC. Botões do topo só com ícone, selo do helicóptero curto, taxas sem "/s". O selo do evento ficou só com o ícone (clicável, abre a aba Evento) e as fichas do evento foram para o botão da Loja. A sub-aba "Oficina"/"Barraca" virou "Evento".
- [x] **Passo 2: abas mais limpas** (2.06.044): nenhuma tecla de atalho aparece mais na tela (abas, botões, armas, habilidades, janelas, dicas), só na lista de Atalhos; a dica dos atalhos vem uma vez logo no começo do jogo (depois da dica de construir), só no PC.
- [x] **Passo 3: objetivos da cidade sem rolagem** (2.06.045): objetivos compactos (título numa linha, barra fina) e o cartão só com os avisos; sobreviventes, ociosos, feridos, expedição e distribuição automática foram para a aba Equipe.
- [x] **Passo 4: cursor de pixel sempre** (2.06.046): a luva vale em toda a tela do PC; só na horda, sobre o cenário e sem pausa, troca para a mira do jogo.
- [x] **Passo 5: Visual → Loja** (2.06.047): a skin clicada no Visual abre em primeiro na lista da Loja, piscando; "Como conseguir Tampinhas" (e a moeda do evento) abre ao clicar, e os textos da Loja ficaram curtos.
- [x] **Passo 6: pausa** (2.06.049): sem limite de tempo em nenhuma dificuldade, e em todas a pausa congela tudo (só continuar, Configurações, som e o rodapé respondem). Decidido em conversa: o limite do Pesadelo/Apocalipse era burlado abrindo qualquer janela, e a pausa tática dava para construir mas não mudar funções.
- [x] **Passo 7: melhorar os botões** (2.06.050): escolhidas no artefato de possibilidades (https://claude.ai/artifact/LMewTQas3hMGumB4yjE8xh): desativado listrado (1C), verde no que dá para pagar e "Faltam X" (2A), − número + numa peça só (3B), rodapé numa linha com Salvar/Exportar/Importar em Configurações › Dados (4A), selos em pixel (5A) e moldura amarela no foco do teclado (6A).
- [x] **Passo 8: Bestiário com mini animação** (2.06.051). Briefing de 01/12/2026: https://claude.ai/artifact/RZ4KXmGCYjgtuiXy9hmHLH. Votos: B1 A (só a ficha anda, a grade fica parada), B2 B (anda e ataca, em loop), B3 A (comuns: anda com 10 abates, som com 50, ataque com 100; chefes: 1, 3 e 10), B4 A (botão "▶ Ouvir", nunca toca sozinho), B5 A, depois trocado para B (comuns com o som padrão), B6 (não descobertos: silhueta parada) e B7 (celular igual) aprovados como propostos.
  - [x] Fase 1 (2.06.051): ficha animada, níveis de liberação, "▶ Ouvir" (chefes e eventos com o som próprio; comuns ainda com o gemido da horda).
  - Fase 2 cancelada em 01/12/2026: os comuns ficam com o som padrão (o gemido da horda); B5 passou para a opção B.
- [ ] **Depois: Fase 5 (acabamento do visual):** a moldura piscando no botão indicado (regra 2 da Fase 0, que ficou pendente) e as peças menores que ainda estão no visual antigo (chips do grupo, contadores das abas, notificações, dicas do mouse, cartões de skin e de herói, botões em grupo das Configurações, certificado e créditos com fonte de máquina de escrever). No fim, conferir as abas Cidade, Armas, Pesquisa e Evacuar e a horda com chefes.
- [x] **Mudar icones das armas** (2.06.053 a 2.06.056, as 15 com ícone próprio): Mudar os icones das armas, para terem os icones delas mesmas, como foi feito com revolver, escopeta de tambor etc. Briefing de 01/12/2026, junto com o novo ícone do jogo: https://claude.ai/artifact/AgnhRtkapkHnP7hbJPVQN9 (votado: 6 aprovadas e no jogo na 2.06.053; Arpão, Lança-granadas, Lança-chamas, Fuzil, Rifle .50 e Bazuca refeitos para a 2ª rodada; 2ª rodada: Arpão e Rifle .50 aprovados e no jogo na 2.06.054; Lança-granadas, Lança-chamas, Fuzil (miniatura da M4A1) e Bazuca (sem o verde) na 3ª rodada; 3ª rodada: Lança-granadas e Fuzil aprovados e no jogo na 2.06.055; Lança-chamas e Bazuca (em cinza) na 4ª rodada, aprovados e no jogo na 2.06.056).
- [x] **Redesenhar o ícone do jogo** (2.06.053, conceito C, a mão saindo da terra na frente da lua): o atual (símbolo de risco biológico) é genérico. Quatro conceitos em pixel no mesmo briefing das armas: A o abrigo, B o zumbi, C a mão, D o resgate.
- [ ] **Reorganizar a Loja e o Visual:** a Loja › Skins não escala (85 skins de arma e 42 roupas em cartões grandes, numa coluna de 420px) e repete o Visual. Briefing de 01/12/2026: https://claude.ai/artifact/AhrZM8ScGEm2ns8JToa6yj. Escolhida a Opção A (Loja enxuta no canto, skins com foco próprio na janela do Visual), seguindo o protótipo: quadradinhos com ficha ao lado, lista de armas agrupada, filtros Todas / Não tenho / Dá para comprar / Tenho; roupas no mesmo layout e celular em três passos.
  - [x] Fase 1 (2.06.057): Loja só com Cash e Evento (sai a sub-aba Skins); tudo que levava à Loja › Skins passa a abrir o Visual.
  - [x] Fase 2 (2.06.057): Visual largo, aba Armas em lista e ficha (lista agrupada, grade, filtros, ficha com Testar, Comprar e Equipar).
  - [x] Fase 3 (2.06.057, junto, porque a compra das roupas também estava na Loja › Skins): roupas do líder, uniformes do grupo e trajes dos heróis no mesmo layout.
  - [ ] Fase 4: celular em três passos (arma, grade, ficha por cima com Voltar). Hoje, em tela estreita, a lista vira uma fileira rolável e a ficha vai para baixo da grade.
  - [ ] Limpeza: o código da antiga Loja › Skins (WSkins.renderShop, renderOutfits, spotlight e o texto das Tampinhas em champions.js) não é mais usado e pode sair.

## Eventos (depois do lançamento: precisam de jogadores voltando para valer a pena)
Sem servidor, a data vem do relógio do aparelho (dá para adiantar): as recompensas de eventos devem ser só cosméticas (skins, filtros, selos).
- [ ] **Outros eventos sazonais:** Festa Junina, Carnaval e outras festividades, na mesma estrutura do Halloween (data no `SEASONS` do config.js, cenário e menu temáticos, zumbi temático, moeda própria, noite especial, Barraca com skins, metas com prêmio final, caixa e heróis do evento, chefes temáticos e música). Cada um precisa de briefing próprio antes de implementar.
- [ ] **Conquistas sazonais do Halloween (as do Natal já existem, na 2.05.000):** conquistas próprias de cada evento, que só podem ser feitas enquanto ele está ativo. Quem completar todas ganha um título e uma skin (skin ainda a definir).
- [ ] **Noite dos Monstros:** em datas fixas (Sexta-feira 13, Halloween), a horda vem com monstros no lugar dos zumbis: lobisomem, vampiro, múmia... cada um com visual, sons e uma fraqueza própria (entram no Bestiário e no Glossário). Recompensas: skins temáticas.
- [ ] **Calendário de eventos:** organiza quando cada evento acontece (Natal, Ano Novo, Carnaval, Halloween...), mostra o próximo no menu e as recompensas de cada um.

## Hall da Fama
- [ ] **Ranking automático (depois):** Firebase para o vencedor entrar no ranking sem aprovação manual, com alguma verificação contra certificado forjado.

## Desenvolvimento
- [ ] **Testes automáticos antes de cada commit:** juntar o bot e os scripts de teste (chefes, helicóptero, Diário, eventos) num comando só e rodar antes de cada commit. Teria pego o erro da `atCap` que foi junto na 2.01.000.
- [ ] **Organizar os arquivos grandes:** o `scene.js` tem ~3.700 linhas; separar chefes, efeitos, cenário e heróis em arquivos próprios para as próximas mudanças ficarem mais seguras (e o mesmo para os outros arquivos muito grandes).
- [ ] **Atenção (não bloqueia):** testar no Firefox e no Safari (filtros visuais e áudio); Chrome e Edge já testados. Jogar uma partida completa até a Cura.

