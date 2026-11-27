# TODO

Ideias aprovadas para versões futuras, ainda não implementadas.

## Plataforma
- [ ] **Proteger o save (principalmente no celular):** o progresso fica só no navegador, e no celular limpar dados, aba anônima ou a limpeza automática do iPhone (sites não abertos há alguns dias) podem apagar tudo. Lembrar o jogador de exportar de tempos em tempos, pedir ao navegador armazenamento persistente e, a longo prazo, save na nuvem (junto com o Firebase do ranking).
- [ ] **Saber onde os jogadores param:** um registro anônimo (sem nome nem e-mail) de marcos como "chegou à onda X", "evacuou", "parou de jogar", para ver onde as pessoas desistem e se o helicóptero resolveu a falta de extração. Pode usar o Firebase do ranking.
- [ ] **Notificações do navegador:** avisar quando a horda chega com a aba em segundo plano (com permissão do jogador).

## Conteúdo e interface
- [ ] **Animações mais suaves:** revisar as transições da interface para ficarem mais fluidas: abrir e fechar menus, janelas e o ☰, troca de painéis, coleta de itens (recursos, caixas, airdrops, Doces), números subindo, toasts e avisos. Usar curvas de movimento consistentes e respeitar a opção de reduzir movimento.
- [ ] **Os primeiros 10 minutos:** revisar o começo com olhar de quem nunca jogou: uma meta clara a cada poucas ondas e uma pequena vitória cedo (primeira caixa, primeiro herói), para a pessoa não largar antes de entender o jogo.
- [ ] **Compartilhar a partida:** ao evacuar ou vencer, gerar uma imagem com o resumo (cidade, ondas, abates, heróis, quem sobreviveu) para mandar no WhatsApp, Discord e redes. Divulgação de graça, combinando com o Hall da Fama.
- [ ] **Acessibilidade:** além do modo daltônico, tamanho de texto ajustável (bom para o celular), legendas para os avisos sonoros importantes (chefe surgindo, muro caindo) e um modo de alto contraste.
- [ ] **Fim de jogo com mais variedade:** depois da Cura, um modo infinito com modificadores semanais (como os desafios da semana, mas mais pesados), para quem já venceu ter motivo para voltar.
- [ ] **Versão em inglês:** separar todos os textos em um arquivo por idioma e adicionar o seletor de idioma nas Configurações.

## Extração
- [ ] **Caixa garantida na extração, não na onda 10:** tirar a caixa de herói garantida da onda 10 e dar uma caixa ao evacuar (na tela de "Cidade concluída"), para a extração virar mais um motivo de comemorar e incentivar ainda mais a pessoa a evacuar.

## Eventos (depois do lançamento: precisam de jogadores voltando para valer a pena)
Sem servidor, a data vem do relógio do aparelho (dá para adiantar): as recompensas de eventos devem ser só cosméticas (skins, filtros, selos).
- [ ] **Outros eventos sazonais:** Natal, Festa Junina, Carnaval e outras festividades, na mesma estrutura do Halloween (data no `SEASONS` do config.js, cenário e menu temáticos, zumbi temático, moeda própria, noite especial, Barraca com skins, metas com prêmio final, caixa e heróis do evento, chefes temáticos e música). Cada um precisa de briefing próprio antes de implementar.
- [ ] **Conquistas sazonais (deixar por último no Halloween):** conquistas próprias de cada evento, que só podem ser feitas enquanto ele está ativo. Quem completar todas ganha um título e uma skin (skin ainda a definir).
- [ ] **Noite dos Monstros:** em datas fixas (Sexta-feira 13, Halloween), a horda vem com monstros no lugar dos zumbis: lobisomem, vampiro, múmia... cada um com visual, sons e uma fraqueza própria (entram no Bestiário e no Glossário). Recompensas: skins temáticas.
- [ ] **Calendário de eventos:** organiza quando cada evento acontece (Natal, Ano Novo, Carnaval, Halloween...), mostra o próximo no menu e as recompensas de cada um.

## Hall da Fama
- [ ] **Ranking automático (depois):** Firebase para o vencedor entrar no ranking sem aprovação manual, com alguma verificação contra certificado forjado.

## Heróis de campo
- [ ] **Ataque básico próprio de cada herói:** hoje todos usam o tiro genérico (exceto o raio do Profeta). Cada herói de campo deve ter uma animação única de ataque básico, combinando com o tema dele (as ativas e supremas da Dona Zica, Sebastião, Bilú e Imune já têm efeitos próprios).
- [ ] **Sons dos heróis de campo:** sons especiais para cada herói (ataque básico, ativa e suprema). Hoje usam o som de tiro comum.
- [ ] **Abertura de caixas mais empolgante:** refazer a animação de abrir caixa (de herói, de chefe, de airdrop e a Caixa de Abóbora) para ser mais emocionante: mais suspense ao sacudir, explosão de luz e partículas ao abrir, cartas virando uma a uma com destaque crescente pela raridade (herói novo e ★★★ com um momento especial) e sons acompanhando cada etapa. Trocar também o visual da caixa em si (hoje é o emoji 📦, muito padrão): uma caixa desenhada no estilo do jogo, com cara própria para cada tipo (herói, chefe, airdrop, presente, Caixa de Abóbora) e que muda de aparência conforme sobe de estrela.
- [ ] **Limite de caixas guardadas:** (o nível e o sorteio fixo já foram feitos na 1.07.000) se um dia as caixas forem vendidas, limitar o acúmulo (ex.: 20) e converter o excesso em 🏷️ Tampinhas.

## Desenvolvimento
- [ ] **Testes automáticos antes de cada commit:** juntar o bot e os scripts de teste (chefes, helicóptero, Diário, eventos) num comando só e rodar antes de cada commit. Teria pego o erro da `atCap` que foi junto na 2.01.000.
- [ ] **Organizar os arquivos grandes:** o `scene.js` tem ~3.700 linhas; separar chefes, efeitos, cenário e heróis em arquivos próprios para as próximas mudanças ficarem mais seguras (e o mesmo para os outros arquivos muito grandes).
- [ ] **Atenção (não bloqueia):** testar no Firefox e no Safari (filtros visuais e áudio); Chrome e Edge já testados. Jogar uma partida completa até a Cura.
