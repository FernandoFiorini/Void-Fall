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

## Fase 3: Oficina do Noel e skins
- [ ] **N7 Oficina do Noel:** sub-aba da Loja, só durante o evento. Preços em 🍪: 30, 60, 100 e 180, conforme a raridade. O que for comprado fica para sempre.
- **Skins de arma** (cada uma com visual, tiro e som):
  - [ ] **A1 Pistola · Bengala Doce:** listrada de vermelho e branco, com tiros que soltam confeitos.
  - [ ] **A2 Espingarda · Rena de Madeira:** coronha de rena entalhada, com sininhos a cada tiro.
  - [ ] **A3 Rifle de caça · Quebra-Nozes:** pintado de soldadinho, com um "crac" de noz no estampido.
  - [ ] **A4 Submetralhadora · Pisca-Pisca:** coberta de luzinhas, com traçantes de cores alternadas.
  - [ ] **A5 Lança-granadas · Guerra de Bola de Neve:** granadas de bola de neve que explodem em flocos.
  - [ ] **A6 Lança-chamas · Lareira:** tanque de tijolinho, com estalos de lenha.
  - [ ] **A7 Bazuca · Fogos da Virada:** o foguete explode em estrelas coloridas.
  - [ ] **A8 Revólver · Estrela de Belém:** dourado, com rastro de estrelinhas.
  - [ ] **A9 Besta · Visco:** verde e vermelha, e o virote solta folhas e bolinhas.
- **Roupas do líder:**
  - [ ] **P1 Papai Noel**
  - [ ] **P2 Elfo da Oficina**
  - [ ] **P3 Boneco de Neve**
  - [ ] **P4 Rena:** com nariz que pisca.
  - [ ] **P5 Suéter Feio**
  - [ ] **P6 Soldadinho de Chumbo**
  - [ ] **P7 Anjo do Presépio**
  - [ ] **P8 Krampus**
- [ ] **P9 Uniforme do grupo · Ceia de Natal:** todo o grupo de suéter natalino e gorrinho.

## Fase 4: Metas e recompensas
- [ ] **N8 5 metas:**
  - abater zumbis natalinos;
  - sobreviver a Noites Felizes;
  - derrotar chefes;
  - cumprir objetivos de cidade;
  - chegar a uma onda alta.

  Cada meta dá 🍪. As 5 juntas liberam uma skin lendária de Natal, à escolha do jogador.
- **Recompensas** (ficam em Configurações › Visual):
  - [ ] **R1 Filtro Cartão de Natal:** bordas de papel, cores quentes e granulado.
  - [ ] **R2 Filtro Noite de Neve:** azulado, com flocos caindo por cima da cena.
  - [ ] **R3 Pet Renazinha:** fica no telhado. Sem bônus e sem ocupar vaga.
  - [ ] **R4 Pet Pinguim:** de gorrinho. Sem bônus e sem ocupar vaga.
  - [ ] **R5 Guirlanda e pisca-pisca no abrigo:** guirlanda na porta, pisca-pisca no muro e uma árvore no telhado.
  - [ ] **R6 Efeito de abate Explosão de neve:** pode ser escolhido depois de completar o evento.
  - [ ] **R7 Título "Sobrevivente do Natal 2026" e moldura de azevinho**
  - [ ] **R8 Músicas Sinos do Abrigo e Caixinha de Natal:** tocam no menu e no dia, e a versão de caixinha toca na Noite Feliz.

## Fase 5: Caixa e heróis
- [ ] **H1 Caixa Presente de Natal:**
  - papel vermelho e verde, com laço dourado, no estilo das caixas novas (`js/boxart.js`);
  - os chefes do evento soltam a caixa;
  - traz fragmentos dos heróis do evento e 🍪, e às vezes uma skin.
- [ ] **H2 Seu Noel, o do shopping:**
  - ataque: arremessa presentes;
  - ativa "Saco de Presentes": munição e sucata para o abrigo;
  - suprema "Noite Feliz": adormece a horda por alguns segundos.
- [ ] **H3 Dona Rosa do Panetone:**
  - ataque: arremessa forminhas quentes;
  - ativa "Ceia Farta": cura os feridos e repara um pouco o muro;
  - suprema "Panetone Gigante": esmaga os zumbis de uma faixa da pista.

## Fase 6: Chefes com visual novo
Têm a mesma vida, a mesma luta e o mesmo saque do chefe original. Trocam 50% das vezes durante o evento.
- [ ] **C1 Boneco de Neve Gigante, no lugar do Colosso:** perde uma bola de neve a cada fase, até sobrar a cabeça.
- [ ] **C2 Rena Desgovernada, no lugar do Rolador:** o nariz vermelho pisca antes da carga.
- [ ] **C3 Krampus, no lugar do Saltador:** chifres, correntes e um saco nas costas.
- [ ] **C4 Noel Corrompido, no lugar do Chefe Saqueador:** escudo de trenó e presentes-bomba.

## Fase 7: Chefes com mecânica nova
Entram um por vez, e cada um é testado antes do próximo.
- [ ] **C5 Trenó Fantasma:**
  - voa fora do alcance das armas curtas e solta presentes-bomba no muro;
  - cai no chão e fica vulnerável depois de levar dano suficiente ou de ser preso pelo arpão.
- [ ] **C6 Rainha do Gelo:**
  - enquanto está viva, uma aura de frio deixa os guardas e as torres mais lentos;
  - o fogo derrete a aura e dá dano extra.
- [ ] **C7 Pinheiro Vivo:**
  - se enraíza longe do muro e arremessa enfeites-bomba em arco;
  - as luzes dão choque em quem ataca de perto.
- [ ] **C8 Saco do Krampus:**
  - agarra um guarda e foge para fora da tela;
  - se for derrubado antes de sair, o guarda volta;
  - se escapar, o guarda vai para os feridos.

## Fase 8: Conquistas e Diário
- [ ] **H4 Diário com tema de Natal:** os dias 3 e 5 dão 🍪 e o dia 7 dá o Presente de Natal.
- [ ] **N9 Conquistas de Natal:** só podem ser feitas durante o evento. Quem completar todas ganha o título "Guardião do Natal" e uma skin exclusiva.

## Notas da implementação
- Fase 1: `SEASONS.natal` e o zumbi `natalino` no config.js, e a noite `feliz` no endgame.js.
- A Noite Feliz tem neve e um brilho quente (`drawWeather` no scene.js) e uma caixinha de música com "Noite Feliz" (`xmNightStep` no audio.js).
- A sub-aba da Loja mostra "🎄 Oficina", com o aviso de que as skins chegam em breve.
- Debug: "🎄 Forçar Natal" e "Próxima noite especial", que servem para qualquer evento.
- Teste: `natal-teste.js`, na pasta inicio do scratchpad (12 checagens).
- Fase 2: o céu de inverno e a neve estão em `drawSky`, `snowCap`, `snowField` e `snowTops`. A árvore gigante é `drawBigTree`, perto do x 268.
- O pisca-pisca dos prédios é `roofLights`. No abrigo, `drawXmasDeco` desenha a neve, a guirlanda, o varal de luzes até o muro e a arvorezinha no telhado.
- A neve fina caindo é `drawSeasonSnow`. O menu tem noite azul, neve, pisca-pisca e uma árvore ao lado do abrigo.
- Fogos da Virada: `viradaOnEvent` no scene.js e o som `SFX.firework` no audio.js. A queima do Ano Novo sai uma vez por evento (`S.meta.season.ny`).
- Debug da virada: "Ver a queima de fogos do Ano Novo" e "Ligar a Virada agora".
- R5 (guirlanda e pisca-pisca no abrigo) já aparece durante o evento. Na fase 4 falta só a opção de manter depois do evento, como prêmio.

## Liberar para os jogadores
- Enquanto o evento estiver em construção, fica `off: true` em `SEASONS.natal` (config.js). Assim ele não liga sozinho em 01/12, só pelo debug.
- Quando o usuário mandar liberar, é preciso tirar o `off: true` e publicar.

## Depois de cada fase
- Testar pelo debug (🎃 Evento › forçar evento) e rodar a checagem de sintaxe de todos os js.
- Registrar no `CHANGELOG.md` e subir a versão um passo.
