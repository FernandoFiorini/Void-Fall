# TODO

Ideias aprovadas para versões futuras, ainda não implementadas.

## Plataforma
- [ ] **Versão mobile:** layout pensado para celular (abas na parte de baixo, botões maiores, cenário em tela cheia na horizontal), e não só a versão de desktop adaptada.
- [ ] **Vibrações específicas no celular:** um padrão de vibração próprio para cada arma do líder (pistola, espingarda, fuzil, granada, bazuca, lança-chamas…) e para cada chefe (o salto do Saltador, a rolagem do Rolador, o uivo do Rei Uivador, os chefes de evento…). Hoje a vibração é genérica: golpe forte no muro, chefe surgindo, impacto de chefe e queda do abrigo.
- [ ] **PWA:** `manifest.json` e service worker para instalar o jogo no celular e jogar sem internet.
- [ ] **Notificações do navegador:** avisar quando a horda chega com a aba em segundo plano (com permissão do jogador).

## Conteúdo e interface
- [ ] **Versão em inglês:** separar todos os textos em um arquivo por idioma e adicionar o seletor de idioma nas Configurações.

## Eventos (depois do lançamento: precisam de jogadores voltando para valer a pena)
Sem servidor, a data vem do relógio do aparelho (dá para adiantar): as recompensas de eventos devem ser só cosméticas (skins, filtros, selos).
- [ ] **Outros eventos sazonais:** Natal, Festa Junina, Carnaval e outras festividades, na mesma estrutura do Halloween (data no `SEASONS` do config.js, cenário e menu temáticos, zumbi temático, moeda própria, noite especial, Barraca com skins, metas com prêmio final, caixa e heróis do evento, chefes temáticos e música). Cada um precisa de briefing próprio antes de implementar.
- [ ] **Conquistas sazonais (deixar por último no Halloween):** conquistas próprias de cada evento, que só podem ser feitas enquanto ele está ativo. Quem completar todas ganha um título e uma skin (skin ainda a definir).
- [ ] **Noite dos Monstros:** em datas fixas (Sexta-feira 13, Halloween), a horda vem com monstros no lugar dos zumbis: lobisomem, vampiro, múmia... cada um com visual, sons e uma fraqueza própria (entram no Bestiário e no Glossário). Recompensas: skins temáticas.
- [ ] **Calendário de eventos:** organiza quando cada evento acontece (Natal, Ano Novo, Carnaval, Halloween...), mostra o próximo no menu e as recompensas de cada um.
- [ ] **Login diário:** recompensa por dia jogado, em sequência (ex.: 7 dias, com uma skin no último). Pensar no que acontece ao perder um dia.

## Hall da Fama
- [ ] **Ranking automático (depois):** Firebase para o vencedor entrar no ranking sem aprovação manual, com alguma verificação contra certificado forjado.

## Heróis de campo
- [ ] **Ataque básico próprio de cada herói:** hoje todos usam o tiro genérico (exceto o raio do Profeta). Cada herói de campo deve ter uma animação única de ataque básico, combinando com o tema dele (as ativas e supremas da Dona Zica, Sebastião, Bilú e Imune já têm efeitos próprios).
- [ ] **Sons dos heróis de campo:** sons especiais para cada herói (ataque básico, ativa e suprema). Hoje usam o som de tiro comum.
- [ ] **Limite de caixas guardadas:** (o nível e o sorteio fixo já foram feitos na 1.07.000) se um dia as caixas forem vendidas, limitar o acúmulo (ex.: 20) e converter o excesso em 🏷️ Tampinhas.

## Desenvolvimento
- [ ] **Atenção (não bloqueia):** testar no Firefox e no Safari (filtros visuais e áudio); Chrome e Edge já testados. Jogar uma partida completa até a Cura.
