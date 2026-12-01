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
- [ ] **Refinar o visual da interface:** janelas, painéis, botões e cartões mais condizentes com o estilo artístico do jogo (pixel art pós-apocalíptico), com bordas e cantos próprios em vez do visual genérico de site, molduras com textura (metal, madeira, fita), títulos e ícones no mesmo tema. Briefing aprovado em 29/11/2026: estilo pixel em tudo, fontes de pixel nítidas, cursor de mão de luva e os 4 extras. Decisões e fases em `INTERFACE.md`.
- [ ] **Versão em inglês:** separar todos os textos em um arquivo por idioma e adicionar o seletor de idioma nas Configurações.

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

tudo q eu falar de scroll, seria em relação a versao de pc
- objetivos da cidade, teriamos q fazer de alguma forma q nao gere scroll (juntamente com os ociosos, ate teria q ver, precisa dessa linha? ja temos essa info la na equipe)
- as abas, ficaram estranhas, ficou tudo muito junto, pode ate remover os botoes de todas as abas, que mostram atalhos, e so frizar ao começar o jogo q existe a possibilidade de ver os atalhos
- quando tem evento a barra superior quebra em 2 linhas, nao quero isso, teriamos q ver uma forma de ajustar
- estava pensando em remover a restrição de pause (e apenas restringir tudo do jogo, em dificuldades maiores, digamos, vai ser so um pause de fato, nao é possivel alterar nada), temos q analisar se isso seria interessante
- em vez de oficina em loja, para itens de evento, poderiamos por apenas evento, que fica subjetivo com o icone relativo como esta hoje (inclusive mostrar os tokens de evento la no botao da loja, em concordancia do item acima q diz sobre alinhar a parte superior
- o cursor parece aparecer so em alguns momentos, a qualquer hora, deve aparecer, apenas na noite troca para mira, nunca o padrao do navegador
- bestiario poderia ter uma mini animação (ao lado onde mostra o bixo, de como ele anda e qual som faz, bvem simples, so como uma forma de verificar, isso tambem poderia ser liberado conforme vai matando)
quando clico em visual > e clico em uma skin para ver ela na loja para comprar, esta indo embaixo dos itens (ate talvez encurtar os textos hoje tem muita coisa de explicação, poderia ter um como obter fragmentos (tampinhas), e dai abrir a explicação