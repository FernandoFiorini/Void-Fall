# Evento de Natal: plano de implementação

Briefing aprovado em 28/11/2026 (artefato: https://claude.ai/artifact/9ofgH9iUEdXVnKbEjwKhPH).
Mesma estrutura do Halloween (`SEASONS.halloween` em `js/config.js`). As recompensas são só visuais; os heróis e os chefes têm a mesma força dos atuais. O evento volta todo ano.

Marque `[x]` quando um item estiver pronto e testado.

## Decisões
- **Datas:** 01/12 a 06/01, pelo relógio do aparelho. Como o evento começa em 3 dias, as fases 1 e 2 são a prioridade; o resto entra aos poucos durante o evento.
- **Cenário:** Natal de neve, com neve caindo, telhados e carros brancos, luzes coloridas nos prédios e uma árvore enorme no fundo.
- **Moeda:** 🍪 Biscoitos. O que sobrar no fim vira 🏷️ Tampinhas, 3 Biscoitos por 1, como no Halloween.
- **Reprovados:** as datas 10/12 e 20/12, o Natal tropical, a moeda 🔔 Sininhos e a moeda ⭐ Estrelas.

## Fase 1: Base (antes de 01/12) ✔ pronta em 28/11
- [x] **N1 Datas:** 01/12 a 06/01, em `SEASONS.natal`.
- [x] **N3 Zumbi Natalino:** cerca de 5% da horda vem de gorro, suéter feio ou chifre de rena. Tem a mesma força de um zumbi comum e solta 🍪.
- [x] **N4 Moeda 🍪 Biscoitos:** contagem no topo e conversão em Tampinhas no fim do evento.
- [x] **N5 Noite Feliz:**
  - no máximo uma por cidade, a partir da onda 8;
  - a horda vem cheia de zumbis natalinos;
  - os 🍪 valem em dobro;
  - toca uma música de caixinha, de uma canção de domínio público.

## Fase 2: Cenário e menu ✔ pronta em 28/11
- [x] **N2 Natal de neve:** decoração da cidade, do abrigo e do menu.
- [x] **N6 Fogos da Virada:**
  - de 31/12 a 01/01, os chefes derrotados soltam fogos;
  - a primeira horda de 01/01 termina com uma queima de fogos;
  - só visual e som.

## Fase 3: Oficina do Noel e skins ✔ pronta em 28/11
- [x] **N7 Oficina do Noel:** sub-aba da Loja, só durante o evento. Preços em 🍪: 30, 60, 100 e 180, conforme a raridade. O que for comprado fica para sempre.
- **Skins de arma** (cada uma com visual, tiro e som):
  - [x] **A1 Pistola · Bengala Doce:** listrada de vermelho e branco, com tiros que soltam confeitos.
  - [x] **A2 Espingarda · Rena de Madeira:** coronha de rena entalhada, com sininhos a cada tiro.
  - [x] **A3 Rifle de caça · Quebra-Nozes:** pintado de soldadinho, com um "crac" de noz no estampido.
  - [x] **A4 Submetralhadora · Pisca-Pisca:** coberta de luzinhas, com traçantes de cores alternadas.
  - [x] **A5 Lança-granadas · Guerra de Bola de Neve:** granadas de bola de neve que explodem em flocos.
  - [x] **A6 Lança-chamas · Lareira:** tanque de tijolinho, com estalos de lenha.
  - [x] **A7 Bazuca · Fogos da Virada:** o foguete explode em estrelas coloridas.
  - [x] **A8 Revólver · Estrela de Belém:** dourado, com rastro de estrelinhas.
  - [x] **A9 Besta · Visco:** verde e vermelha, e o virote solta folhas e bolinhas.
- **Roupas do líder:**
  - [x] **P1 Papai Noel**
  - [x] **P2 Elfo da Oficina**
  - [x] **P3 Boneco de Neve**
  - [x] **P4 Rena:** com nariz que pisca.
  - [x] **P5 Suéter Feio**
  - [x] **P6 Soldadinho de Chumbo**
  - [x] **P7 Anjo do Presépio**
  - [x] **P8 Krampus**
- [x] **P9 Uniforme do grupo · Ceia de Natal:** todo o grupo de suéter natalino e gorrinho.

## Fase 4: Metas e recompensas ✔ pronta em 28/11
- [x] **N8 5 metas:**
  - abater zumbis natalinos;
  - sobreviver a Noites Felizes;
  - derrotar chefes;
  - cumprir objetivos de cidade;
  - chegar a uma onda alta.

  Cada meta dá 🍪. As 5 juntas liberam uma skin lendária de Natal, à escolha do jogador.
- **Recompensas** (ficam em Configurações › Visual):
  - [x] **R1 Filtro Cartão de Natal:** bordas de papel, cores quentes e granulado.
  - [x] **R2 Filtro Noite de Neve:** azulado, com flocos caindo por cima da cena.
  - [x] **R3 Pet Renazinha:** fica no telhado. Sem bônus e sem ocupar vaga.
  - [x] **R4 Pet Pinguim:** de gorrinho. Sem bônus e sem ocupar vaga.
  - [x] **R5 Guirlanda e pisca-pisca no abrigo:** guirlanda na porta, pisca-pisca no muro e uma árvore no telhado.
  - [x] **R6 Efeito de abate Explosão de neve:** pode ser escolhido depois de completar o evento.
  - [x] **R7 Título "Sobrevivente do Natal 2026" e moldura de azevinho**
  - [x] **R8 Músicas Sinos do Abrigo e Caixinha de Natal:** tocam no menu e no dia, e a versão de caixinha toca na Noite Feliz. Revisão de 28/11: o evento não troca mais a música do menu nem a do dia, que segue sempre as Configurações. A Caixinha de Natal saiu; os Sinos ficaram como o estilo prêmio Sinos de Natal.

## Fase 5: Caixa e heróis ✔ pronta em 28/11
- [x] **H1 Caixa Presente de Natal:**
  - papel vermelho e verde, com laço dourado, no estilo das caixas novas (`js/boxart.js`);
  - os chefes do evento soltam a caixa;
  - traz fragmentos dos heróis do evento e 🍪, e às vezes uma skin.
- [x] **H2 Seu Noel, o do shopping:**
  - ataque: arremessa presentes;
  - ativa "Saco de Presentes": munição e sucata para o abrigo;
  - suprema "Noite Feliz": adormece a horda por alguns segundos.
- [x] **H3 Dona Rosa do Panetone:**
  - ataque: arremessa forminhas quentes;
  - ativa "Ceia Farta": cura os feridos e repara um pouco o muro;
  - suprema "Panetone Gigante": esmaga os zumbis de uma faixa da pista.

## Fase 6: Chefes com visual novo ✔ pronta em 28/11
Têm a mesma vida, a mesma luta e o mesmo saque do chefe original. Trocam 50% das vezes durante o evento.
- [x] **C1 Boneco de Neve Gigante, no lugar do Colosso:** perde uma bola de neve a cada fase, até sobrar a cabeça.
- [x] **C2 Rena Desgovernada, no lugar do Rolador:** o nariz vermelho pisca antes da carga.
- [x] **C3 Krampus, no lugar do Saltador:** chifres, correntes e um saco nas costas.
- [x] **C4 Noel Corrompido, no lugar do Chefe Saqueador:** escudo de trenó e presentes-bomba.

## Fase 7: Chefes com mecânica nova ✔ pronta em 28/11
Entram um por vez, e cada um é testado antes do próximo.
- [x] **C5 Trenó Fantasma:**
  - voa fora do alcance das armas curtas e solta presentes-bomba no muro;
  - cai no chão e fica vulnerável depois de levar dano suficiente ou de ser preso pelo arpão.
- [x] **C6 Rainha do Gelo:**
  - enquanto está viva, uma aura de frio deixa os guardas e as torres mais lentos;
  - o fogo derrete a aura e dá dano extra.
- [x] **C7 Pinheiro Vivo:**
  - se enraíza longe do muro e arremessa enfeites-bomba em arco;
  - as luzes dão choque em quem ataca de perto.
- [x] **C8 Saco do Krampus:**
  - agarra um guarda e foge para fora da tela;
  - se for derrubado antes de sair, o guarda volta;
  - se escapar, o guarda vai para os feridos.

## Fase 8: Conquistas e Diário ✔ pronta em 28/11
- [x] **H4 Diário com tema de Natal:** os dias 3 e 5 dão 🍪 e o dia 7 dá o Presente de Natal.
- [x] **N9 Conquistas de Natal:** só podem ser feitas durante o evento. Quem completar todas ganha o título "Guardião do Natal" e uma skin exclusiva.

## Notas da implementação
- Fase 1: `SEASONS.natal` e o zumbi `natalino` no config.js, e a noite `feliz` no endgame.js.
- A Noite Feliz tem neve e um brilho quente (`drawWeather` no scene.js) e uma caixinha de música com "Noite Feliz" (`xmNightStep` no audio.js).
- A sub-aba da Loja mostra "🎄 Oficina", com o aviso de que as skins chegam em breve.
- Debug: "🎄 Forçar Natal" e "Próxima noite especial", que servem para qualquer evento.
- Teste: `natal-teste.js`, na pasta inicio do scratchpad (12 checagens).
- Fase 2: o céu de inverno e a neve estão em `drawSky`, `snowCap`, `snowField` e `snowTops`. A árvore gigante é `drawBigTree`, perto do x 268.
- O pisca-pisca dos prédios é `roofLights`. No abrigo, `drawXmasDeco` desenha a neve, a guirlanda, e o varal de luzes até o muro. A arvorezinha do telhado foi removida porque ficava atrás do líder.
- A neve fina caindo é `drawSeasonSnow`. O menu tem noite azul, neve, pisca-pisca e uma árvore ao lado do abrigo.
- Fogos da Virada: `viradaOnEvent` no scene.js e o som `SFX.firework` no audio.js. A queima do Ano Novo sai uma vez por evento (`S.meta.season.ny`).
- Debug da virada: "Ver a queima de fogos do Ano Novo" e "Ligar a Virada agora".
- R5 (guirlanda e pisca-pisca no abrigo) já aparece durante o evento. Na fase 4 falta só a opção de manter depois do evento, como prêmio.
- Fase 3: as skins de arma estão no wskins.js e as roupas no oskins.js, todas com ids `xm_` e `season: 'natal'`.
- Raridades das armas: Bengala comum; Rena de Madeira, Pisca-Pisca e Visco raras; Quebra-Nozes, Bola de Neve e Lareira épicas; Fogos e Estrela lendárias.
- Raridades das roupas: Suéter comum; Elfo, Soldadinho e Ceia (grupo) raras; Boneco e Rena épicas; Noel, Anjo e Krampus lendárias.
- Durante o Natal, as decorações e os pets de prêmio do Halloween (abóboras, teias, luzes, morcego e corvo) ficam guardados (`hwPrize` no scene.js). Voltam quando o evento acaba.
- Tudo custa 1.820 🍪. O prêmio final escolhe entre 5 lendárias: Fogos, Estrela, Noel, Anjo e Krampus.
- Fase 4: as metas estão em `SEASONS.natal.goals` (200 natalinos, 2 Noites Felizes, 3 chefes, 3 objetivos e onda 25). O título e as opções vêm de `titulo` e `prefs` no config.js.
- Configurações: xmGarland, xmReindeer, xmPenguin, xmTitle e xmFrame. O efeito de abate `neve` e o estilo de música `natal` só aparecem para quem completou o evento.
- Filtros: `xm_cartao` (borda de papel) e `xm_neve` (matriz `vf-neve` e flocos por cima), no vfilter.js.
- Músicas no audio.js: Sinos do Abrigo (`bellsStep`) é o estilo prêmio Sinos de Natal, no menu e de dia, e com bumbo à noite. A música segue sempre as Configurações; só as noites especiais (Noite das Bruxas e Noite Feliz) têm música própria.
- Pets do prêmio: `drawReindeerPet` (telhado, x 27) e `drawPenguinPet` (pátio).
- Fase 5: a caixa de cada evento está em `SEASONS[k].box` e `EVENT_BOX` (champions.js). O Presente de Natal (`natal` no boxart.js) é papel vermelho com bolinhas e fita dourada.
- O Diário já dá o Presente no dia 7 e 🍪 nos dias 3 e 5. Na fase 8 fica só o visual de Natal do Diário.
- Seu Noel (`noel`):
  - passivas: Lista dos bons meninos (+sucata nos abates) e Oficina dos duendes (+sucata dos coletores);
  - ativa: Saco de Presentes (munição e sucata, crescendo com a onda);
  - suprema: Noite Feliz (a horda dorme 7, 9 ou 11s, os chefes metade).
- Dona Rosa (`rosa`):
  - passivas: Receita de família (+comida) e Canja da vovó (feridos se recuperam mais rápido);
  - ativa: Ceia Farta (repara 8 a 16% do muro e cura até 2 a 4 feridos);
  - suprema: Panetone Gigante (`S.horde.panettone` rola pela faixa mais cheia, esmaga os comuns e tira 20 a 30% dos chefes).
- Teste: `heroes-natal.js`, na pasta inicio do scratchpad (12 checagens).
- Fase 6: os chefes estão em `SEASON_BOSSES` (boneco, rena, krampus e noelmau) e trocam 50% das vezes pelo `SEASONS.natal.bosses`.
- O Noel Corrompido entra na Noite dos Saqueadores. Para isso, o `modifyQueue` agora troca o chefe também nas noites de humanos, sem zumbi do evento.
- Desenhos no scene.js:
  - Boneco e Rena têm corpo próprio (`drawBoneco` e `drawRena`, que leem `o.zref`).
  - Krampus e Noel Corrompido usam `BOSSX`.
- O Noel Corrompido joga presentes-bomba (`proj: 'gift'` e `'giftbig'`, com o mesmo dano do molotov e da granada).
- Sons de surgir e morrer no audio.js; vibrações no mobile.js; Bestiário no codex.js.
- Fase 7: os chefes estão em `ZTYPES` (config.js), com as IAs em bosses.js: `sleigh`, `tree`, `frost` (via `Bosses.frost()` no `fireMult`) e `snatch`.
  - Trenó Fantasma: onda 20, voa e ronda entre +55 e +150 do muro. Guardas e armas com alcance abaixo de 150 não o acertam. Cai com 22% da vida em dano ou com o arpão, e fica 5s no chão com dano ×1,5.
  - Pinheiro Vivo: onda 20, enraíza a +70 e lança enfeites. Armas com alcance abaixo de 120 dão choque (`S.shockT`, 0,8s sem atirar).
  - Rainha do Gelo: onda 30, guardas, torres e heróis até 40% mais lentos. Fogo e explosões derretem a aura e dão dano ×1,6.
  - Saco do Krampus: onda 40, agarra um guarda (`S.horde.carried`, conta como fora do abrigo) e foge em cerca de 8s. Morto, o guarda volta; se escapar, o guarda vai para os feridos e o Saco volta.
- Teste: `bosses-natal.js`, na pasta inicio do scratchpad (25 checagens).
- Fase 8: o Diário usa a classe `ev-natal` (cores e `.cal-lights`).
- As 7 conquistas de Natal são `ACH` com `season: 'natal'`, no fim do season.js. Elas leem `S.meta.season.prog`, só contam durante o evento e só aparecem na lista durante ele ou depois de feitas.
- Contadores das conquistas: `xmBoss`, `xmTreno`, `xmRescue` e `xmGift`.
- Todas as conquistas feitas (`guardianCheck`) dão o título "🎄 Guardião do Natal" (no perfil, em `guardians`) e a roupa `xm_guardiao`.
- A roupa `xm_guardiao` tem `reward: true`: não fica à venda, não sai em caixa nem no prêmio final.

## Liberar para os jogadores ✔ liberado na 2.05.000 (28/11)
- O `off: true` saiu de `SEASONS.natal`: o evento liga sozinho de 01/12 a 06/01, pela data do aparelho.
- Para um evento novo em construção, use `off: true` de novo (ele só liga pelo debug).

## Depois de cada fase
- Testar pelo debug (🎃 Evento › forçar evento) e rodar a checagem de sintaxe de todos os js.
- Registrar no `CHANGELOG.md` e subir a versão um passo.
