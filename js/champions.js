'use strict';

// Heróis de campo: um por vez fica no telhado, ao lado do líder, e luta de verdade.
// Ganham XP (abates, ondas, chefes) e nível; cada nível dá 1 ponto para a árvore de 4 habilidades:
// 2 passivas, 1 ativa (tecla A, com recarga) e a suprema (tecla S), com recarga longa que os abates encurtam.
// Ficam no metajogo (não se perdem ao evacuar). Os 12 heróis antigos continuam como equipe de apoio.
const CHAMP_MAX_LVL = 20;
const CHAMP_SUP_LVL = [10, 15, 20];      // nível mínimo para o grau 1, 2 e 3 da suprema
const CHAMP_RANK_COST = [1, 2, 3];       // pontos para comprar o grau 1, 2 e 3 de cada habilidade (tudo no máximo: 24 > 20 pontos)
// Suprema: recarga por tempo de horda (por grau) e cada abate do abrigo desconta um pouco dela.
// SUP_KILL: segundos descontados por uma onda inteira de abates (cada abate vale SUP_KILL / tamanho da onda;
// abates do próprio herói valem 3x) · SUP_BOSS: segundos descontados por chefe abatido
const CHAMP_SUP_CD = [150, 130, 110], CHAMP_SUP_KILL = 30, CHAMP_SUP_BOSS = 8;
const CHAMP_LVL_DMG = 0.12;              // +dano do ataque básico por nível
// a caixa garantida vem com a evacuação (não mais na onda 10): a 1ª traz um herói completo, as seguintes são ★★
const AURORA_BOX_WAVE = 5;              // primeira cidade: a caixa da Aurora chega pelo rádio depois desta onda (uma vez por save)
const CHAMP_POS = { x: 38, y: 99 };      // no telhado, à esquerda do líder
const CHAMP_NEAR_WALL = 70;              // "perto do muro": até essa distância dele
// Caixas de heróis (só de chefes derrotados ao vivo). Ao abrir, a caixa começa em ★ e pode subir:
// up2: chance de ★ → ★★ · up3: chance de ★★ → ★★★ (só se faltar algum herói) · frags: fragmentos para invocar
// pity: no máximo isso de caixas seguidas sem fragmento de herói que você ainda não tem · caps: 🏷️ por fragmento repetido
// caps: Tampinhas por fragmento repetido · capsBy: Tampinhas fixas de cada caixa, por estrela (★ pouco, ★★ e ★★★ médio)
// Herói repetido na ★★★ (todos já liberados) vira frags × caps Tampinhas.
// (Tampinhas ~65% maiores desde a 2.03.000, para o catálogo de skins maior: eram caps 5 e capsBy [0, 3, 10, 10])
const BOX = { up2: 0.20, up3: 0.10, frags: 6, pity: 10, caps: 8, capsBy: [0, 5, 17, 17] };
// Limite de caixas guardadas: com BOX_MAX na fila, as caixas comuns que chegarem viram 🏷️ Tampinhas na hora
// (BOX_OVER, por tipo). As caixas garantidas (Aurora, evacuação) e as resgatadas no Diário (extra.keep) sempre entram.
const BOX_MAX = 20, BOX_OVER = { chefe: 8, airdrop: 17, diario: 17, abobora: 17, natal: 17 };
// caixas de evento: tipo → evento (a de Halloween e o Presente de Natal)
const EVENT_BOX = { abobora: 'halloween', natal: 'natal' };
// Loja: fragmento escolhido (conteúdo garantido, sem sorte) e pacote de Tampinhas
// (os preços em cash ficam no SHOP, em config.js)
const FRAG_COST = SHOP.fragmento.cost, FRAG_DAY = 1, CAPS_PACK = 15;

const champPct = v => `${Math.round(v * 100)}%`;

// atk: ataque básico (cd em segundos, dano por tiro, fx: efeito visual)
// skills: p1/p2 passivas (id: o que elas alteram no jogo) · act: ativa (cd por grau) · sup: suprema
// v: valor em cada grau · fx: texto do efeito com o valor do grau
const CHAMPS = {
  profeta: {
    nome: 'Profeta da Tempestade', icon: '⚡', color: '170,210,255',
    desc: 'Pregador de rua que jura que o céu o escuta. Dano em área com raios em cadeia.',
    look: { skin: [200, 160, 130], hair: [220, 220, 225], longHair: true, beard: [225, 225, 230], shirt: [44, 44, 66], pants: [30, 30, 40], scarf: [240, 220, 90] },
    atk: { cd: 1.6, dmg: 1.2, fx: 'bolt' },
    skills: {
      p1: { id: 'spark', nome: 'Para-raios', icon: '🌩️', v: [0.05, 0.10, 0.15], fx: v => `tiros das torres têm ${champPct(v)} de chance de soltar uma faísca que salta para 2 zumbis` },
      p2: { id: 'chain', nome: 'Pregação', icon: '📖', v: [1, 2, 3], fx: v => `o raio básico salta para mais ${v} zumbi(s)` },
      act: { nome: 'Relâmpago', icon: '⚡', cd: [30, 26, 22], v: [3, 5, 7], fx: v => `acerta o zumbi mais resistente (dano ×4) e salta para ${v} outros` },
      sup: { nome: 'Fúria dos Céus', icon: '🌪️', v: [0.15, 0.20, 0.25], fx: v => `raios matam todos os zumbis comuns da tela; chefes perdem ${champPct(v)} da vida` },
    },
  },
  x9: {
    nome: 'Protótipo X-9', icon: '🤖', color: '255,90,90',
    desc: 'Robô militar achado num laboratório abandonado. Lasers e bombardeio em linha.',
    look: { skin: [150, 160, 175], hair: [70, 75, 85], bald: true, goggles: true, shirt: [96, 106, 122], pants: [62, 68, 80], helmet: true },
    atk: { cd: 1.2, dmg: 1.0, fx: 'laser' },
    skills: {
      p1: { id: 'wall', nome: 'Blindagem', icon: '🛡️', v: [0.05, 0.10, 0.15], fx: v => `muro +${champPct(v)} de resistência máxima` },
      p2: { id: 'acc', nome: 'Mira computadorizada', icon: '🎯', v: [0.03, 0.06, 0.09], fx: v => `guardas +${champPct(v)} de precisão` },
      act: { nome: 'Feixe', icon: '🔴', cd: [28, 24, 20], v: [3, 4, 5], fx: v => `um laser atravessa a faixa inteira do zumbi mais próximo (dano ×${v} em cada um)` },
      sup: { nome: 'Bombardeio orbital', icon: '🛰️', v: [5, 7, 9], fx: v => `${v} explosões varrem o campo: zumbis comuns no raio morrem, chefes perdem 8% da vida em cada uma` },
    },
  },
  bilu: {
    nome: 'Seu Bilú, o domador', icon: '🎪', color: '255,200,80',
    desc: 'Domador de circo que chegou com um urso. Atordoa, segura e controla a horda.',
    look: { skin: [224, 176, 140], hair: [40, 30, 20], mustache: [40, 30, 20], shirt: [190, 40, 40], pants: [240, 240, 235], cap: [30, 30, 30], scarf: [240, 200, 60] },
    atk: { cd: 0.9, dmg: 0.6, fx: 'knife' },
    skills: {
      p1: { id: 'slow', nome: 'Picadeiro', icon: '🎠', v: [0.05, 0.10, 0.15], fx: v => `zumbis perto do muro andam ${champPct(v)} mais devagar` },
      p2: { id: 'bear', nome: 'Urso amigo', icon: '🐻', v: [0.5, 1.0, 1.5], fx: v => `o urso bate em quem ataca o muro (${pts(v)} de dano por segundo, cresce com o nível)` },
      act: { nome: 'Chicotada', icon: '🪢', cd: [24, 20, 16], v: [2, 3, 4], fx: v => `atordoa por ${v}s o grupo mais perto do muro` },
      sup: { nome: 'Grande espetáculo', icon: '🎩', v: [8, 10, 12], fx: v => `a horda inteira fica hipnotizada, parada, por ${v}s (chefes, metade do tempo)` },
    },
  },
  imune: {
    nome: 'A Imune', icon: '🧬', color: '170,120,230',
    desc: 'Foi mordida e não virou. Ouve a horda, e a horda às vezes a escuta.',
    look: { skin: [176, 190, 162], hair: [30, 28, 26], longHair: true, bandage: true, shirt: [92, 92, 80], pants: [60, 58, 52] },
    atk: { cd: 1.4, dmg: 0.8, fx: 'rock' },
    skills: {
      p1: { id: 'cure', nome: 'Sangue resistente', icon: '🩸', v: [0.10, 0.20, 0.30], fx: v => `mordidos liberados têm +${champPct(v)} de chance de resistir à infecção` },
      p2: { id: 'heal', nome: 'Cheiro da colmeia', icon: '🧪', v: [0.2, 0.4, 0.6], fx: v => `feridos se recuperam ${champPct(v)} mais rápido` },
      act: { nome: 'Sussurro', icon: '👂', cd: [30, 26, 22], v: [5, 7, 9], fx: v => `um grupo de zumbis comuns se ataca por ${v}s` },
      sup: { nome: 'Chamado da colmeia', icon: '🐝', v: [10, 13, 16], fx: v => `todos os zumbis comuns da tela lutam entre si por ${v}s` },
    },
  },
  waldir: {
    nome: 'Seu Waldir, o abduzido', icon: '🛸', color: '120,255,140',
    desc: 'Sumiu em 1987 e voltou ontem, com um controle remoto estranho. Ninguém acredita, mas funciona.',
    look: { skin: [210, 165, 125], hair: [150, 150, 150], bald: true, glasses: true, mustache: [150, 150, 150], shirt: [80, 160, 200], pants: [200, 188, 158] },
    atk: { cd: 1.5, dmg: 1.2, fx: 'ray' },
    skills: {
      p1: { id: 'ammo', nome: 'Tecnologia de outro mundo', icon: '🔧', v: [0.05, 0.10, 0.15], fx: v => `+${champPct(v)} de munição produzida pelos armeiros` },
      p2: { id: 'head', nome: 'Visão de raio X', icon: '👁️', v: [0.10, 0.20, 0.30], fx: v => `guardas e torres acertam a cabeça dos blindados ${champPct(v)} mais vezes` },
      act: { nome: 'Raio trator', icon: '🔦', cd: [26, 22, 18], v: [0.10, 0.15, 0.20], fx: v => `ergue e derruba o zumbi comum mais resistente (num chefe: ${champPct(v)} da vida)` },
      sup: { nome: 'Eles voltaram', icon: '🛸', v: [20, 30, 40], fx: v => `o disco voador abduz até ${v} zumbis comuns; chefes perdem 25% da vida` },
    },
  },
  ze: {
    nome: 'Zé Distorção', icon: '🎸', color: '255,140,60',
    desc: 'Roqueiro que nunca largou a guitarra. Quando ele toca, o abrigo inteiro luta melhor.',
    look: { skin: [224, 176, 140], hair: [20, 20, 20], longHair: true, beard: [30, 26, 22], shirt: [28, 28, 32], pants: [44, 54, 92], bandana: [170, 30, 30] },
    atk: { cd: 0.8, dmg: 0.5, fx: 'pick' },
    skills: {
      p1: { id: 'gfire', nome: 'Ritmo', icon: '🥁', v: [0.05, 0.10, 0.15], fx: v => `guardas atiram ${champPct(v)} mais rápido` },
      p2: { id: 'rest', nome: 'Show de domingo', icon: '🎶', v: [0.2, 0.4, 0.6], fx: v => `o cansaço dos guardas se recupera ${champPct(v)} mais rápido` },
      act: { nome: 'Acorde pesado', icon: '🔊', cd: [24, 20, 16], v: [2, 3, 4], fx: v => `atordoa por ${v}s todos os zumbis perto do muro` },
      sup: { nome: 'Solo final', icon: '🤘', v: [15, 20, 25], fx: v => `mata os zumbis comuns perto do muro e todos atiram 2x mais rápido por ${v}s` },
    },
  },
  // ---------- heróis do evento de Halloween (season): mesma força dos outros, mas os fragmentos só saem da 🎃 Caixa de Abóbora ----------
  zica: {
    nome: 'Dona Zica, a benzedeira', icon: '🌿', color: '120,220,140', season: 'halloween',
    desc: 'Benzedeira do bairro que conhece todas as rezas contra mau-olhado. Diz que zumbi é só um caso mais teimoso.',
    look: { skin: [200, 150, 110], hair: [214, 214, 218], bun: true, shirt: [240, 236, 226], pants: [96, 62, 116], scarf: [60, 120, 70],
      front: (R, dy) => { R([60, 120, 50], 3, -12 + dy, 1, 4); R([90, 170, 70], 4, -13 + dy, 2, 2); R([90, 170, 70], 2, -14 + dy, 2, 1); } },   // ramo de arruda
    atk: { cd: 0.9, dmg: 0.6, fx: 'rock' },
    skills: {
      p1: { id: 'mourn', nome: 'Benzedura', icon: '🙏', v: [0.25, 0.5, 0.75], fx: v => `o luto passa ${champPct(v)} mais rápido` },
      p2: { id: 'scav', nome: 'Simpatia do achado', icon: '🍀', v: [0.15, 0.3, 0.45], fx: v => `vasculhar rende ${champPct(v)} a mais` },
      act: { nome: 'Reza forte', icon: '📿', cd: [24, 20, 16], v: [2, 3, 4], fx: v => `atordoa por ${v}s o grupo de zumbis mais perto do muro` },
      sup: { nome: 'Fecha o corpo', icon: '🛡️', v: [6, 8, 10], fx: v => `por ${v}s o muro não recebe dano nenhum` },
    },
  },
  sebastiao: {
    nome: 'Sebastião, o coveiro', icon: '⚰️', color: '200,170,110', season: 'halloween',
    desc: 'Cuidou do cemitério municipal por 30 anos. Quando os mortos começaram a levantar, foi o único que não se surpreendeu.',
    look: { skin: [150, 100, 70], hair: [40, 34, 30], beard: [96, 92, 86], cap: [40, 36, 32], shirt: [70, 64, 56], pants: [50, 46, 40],
      front: (R, dy) => { R([110, 80, 50], 4, -16 + dy, 1, 14); R([150, 154, 160], 3, -3 + dy, 3, 3); R([255, 210, 100], -5, -8 + dy, 2, 3); R([255, 240, 170], -5, -7 + dy, 1, 1); } },   // pá e lampião
    atk: { cd: 1.5, dmg: 1.2, fx: 'pick' },
    skills: {
      p1: { id: 'repair', nome: 'Mãos calejadas', icon: '🧱', v: [0.1, 0.2, 0.3], fx: v => `o reparo do muro rende ${champPct(v)} a mais` },
      p2: { id: 'grave', nome: 'Cova funda', icon: '🪦', v: [0.1, 0.2, 0.3], fx: v => `zumbis abatidos perto do muro rendem ${champPct(v)} a mais de sucata` },
      act: { nome: 'Cova rasa', icon: '⚰️', cd: [26, 22, 18], v: [0.10, 0.15, 0.20], fx: v => `o zumbi comum mais resistente afunda no chão e some (num chefe: ${champPct(v)} da vida)` },
      sup: { nome: 'Descanse em paz', icon: '🪦', v: [4, 6, 8], fx: v => `enterra os zumbis comuns perto do muro (chefes perdem 25% da vida) e lápides seguram os próximos por ${v}s` },
    },
  },
  // ---------- heróis do evento de Natal (season): os fragmentos só saem do 🎁 Presente de Natal ----------
  noel: {
    nome: 'Seu Noel, o do shopping', icon: '🎅', color: '235,70,70', season: 'natal',
    desc: 'Foi Papai Noel de shopping por 20 anos. A barba é de verdade e o saco de presentes agora vem cheio de coisa útil.',
    look: { skin: [232, 186, 152], hair: [240, 240, 240], beard: [246, 246, 246], mustache: [250, 250, 250], shirt: [200, 30, 36], pants: [200, 30, 36], belt: [20, 20, 20], boots: [20, 20, 20],
      head: (R, dy, o, hx) => { const V = [200, 30, 36], W = [246, 246, 246]; R(V, hx, -19 + dy, 5, 2); R(V, hx + 2, -20 + dy, 3, 1); R(V, hx + 4, -21 + dy, 2, 1); R(W, hx - 1, -17 + dy, 7, 1); R(W, hx + 5, -22 + dy, 2, 2); },
      front: (R, dy) => { R([150, 112, 64], -7, -14 + dy, 4, 7); R([120, 88, 48], -7, -14 + dy, 4, 1); R([200, 40, 40], -6, -15 + dy, 2, 1); } },   // saco de presentes nas costas
    atk: { cd: 1.2, dmg: 0.9, fx: 'gift' },
    skills: {
      p1: { id: 'noelLoot', nome: 'Lista dos bons meninos', icon: '📜', v: [0.05, 0.10, 0.15], fx: v => `zumbis abatidos rendem ${champPct(v)} a mais de sucata` },
      p2: { id: 'noelScrap', nome: 'Oficina dos duendes', icon: '🔨', v: [0.05, 0.10, 0.15], fx: v => `coletores produzem ${champPct(v)} a mais de sucata` },
      act: { nome: 'Saco de Presentes', icon: '🎁', cd: [30, 26, 22], v: [20, 30, 40], fx: v => `presentes caem no abrigo: ${v} de munição e ${v * 2} de sucata (cresce com a onda)` },
      sup: { nome: 'Noite Feliz', icon: '💤', v: [7, 9, 11], fx: v => `uma canção de ninar adormece a horda inteira por ${v}s (chefes, metade do tempo)` },
    },
  },
  rosa: {
    nome: 'Dona Rosa do Panetone', icon: '🍞', color: '240,180,90', season: 'natal',
    desc: 'A vizinha que faz panetone para a rua inteira. Diz que ninguém luta de barriga vazia, nem os vivos nem os mortos.',
    look: { skin: [214, 164, 126], hair: [196, 196, 202], bun: true, glasses: true, shirt: [176, 60, 80], pants: [140, 50, 66], apron: true,
      front: (R, dy) => { R([214, 176, 120], 2, -9 + dy, 6, 1); R([150, 110, 64], 1, -9 + dy, 1, 1); R([150, 110, 64], 8, -9 + dy, 1, 1); } },   // rolo de massa
    atk: { cd: 1.1, dmg: 0.8, fx: 'cup' },
    skills: {
      p1: { id: 'ceia', nome: 'Receita de família', icon: '🥖', v: [0.05, 0.10, 0.15], fx: v => `forrageiros produzem ${champPct(v)} a mais de comida` },
      p2: { id: 'heal', nome: 'Canja da vovó', icon: '🍲', v: [0.2, 0.4, 0.6], fx: v => `feridos se recuperam ${champPct(v)} mais rápido` },
      act: { nome: 'Ceia Farta', icon: '🍽️', cd: [30, 26, 22], v: [0.08, 0.12, 0.16], fx: v => `repara ${champPct(v)} do muro e cura na hora até ${Math.round(v * 25)} ferido(s)` },
      sup: { nome: 'Panetone Gigante', icon: '🍞', v: [0.20, 0.25, 0.30], fx: v => `um panetone gigante rola pela faixa mais cheia da pista e esmaga os zumbis comuns dela; chefes perdem ${champPct(v)} da vida` },
    },
  },
};
const SKILL_SLOTS = ['p1', 'p2', 'act', 'sup'];
const SKILL_KIND = { p1: 'passiva', p2: 'passiva', act: 'ativa (A)', sup: 'suprema (S)' };

const Champions = (() => {
  const rand = (a, b) => a + Math.random() * (b - a);
  // saves antigos podem não ter o campo: cria na hora
  const C = () => S.meta.champ || (S.meta.champ = blank());
  // boxes: caixas para abrir ({ k: 'chefe' | 'presente' | 'airdrop', w: onda em que caiu (o nível), s: semente do sorteio }) · frags: fragmentos de heróis ainda não liberados · caps: 🏷️ Tampinhas
  const blank = () => ({ cur: null, owned: {}, charge: 0, actT: 0, gift: false, frags: {}, caps: 0, boxes: [], pity: 0 });
  const cur = () => { const c = C(); return c && c.cur && c.owned[c.cur] ? c.cur : null; };
  const me = () => { const k = cur(); return k ? C().owned[k] : null; };
  const rank = (slot, k = cur()) => (k && C().owned[k] && C().owned[k].r[slot]) || 0;
  const xpNeed = l => Math.round(50 * 1.28 ** (l - 1));
  const spent = h => SKILL_SLOTS.reduce((a, s) => a + CHAMP_RANK_COST.slice(0, h.r[s]).reduce((x, y) => x + y, 0), 0);
  const points = h => h.lvl - spent(h);
  const dmgLvl = () => 1 + CHAMP_LVL_DMG * ((me() && me().lvl) || 1) - CHAMP_LVL_DMG;
  // dano base de um golpe do herói (ataque básico ×mult)
  const heroDmg = (mult = 1) => CHAMPS[cur()].atk.dmg * dmgLvl() * Endgame.mult('dmg') * mult;
  const isBoss = z => !!ZTYPES[z.type].boss;
  const alive = () => S.horde.zs.filter(z => !z.dead && !z.under);
  const nearWall = z => z.x <= WORLD.WALL_X + CHAMP_NEAR_WALL;

  // Valor de uma passiva do herói em campo (0 se não tiver)
  function val(id) {
    const k = cur();
    if (!k) return 0;
    for (const s of ['p1', 'p2']) {
      const sk = CHAMPS[k].skills[s];
      if (sk.id === id && rank(s, k)) return sk.v[rank(s, k) - 1];
    }
    return 0;
  }
  // Picadeiro (Seu Bilú): zumbis perto do muro mais lentos
  const slow = z => (nearWall(z) ? 1 - val('slow') : 1);
  // Solo final (Zé): todos atiram 2x mais rápido enquanto dura
  const fury = () => (S.horde.active && (S.horde.solo || 0) > 0 ? 2 : 1);

  // ---------- XP e níveis
  function gainXp(n) {
    const h = me();
    if (!h || h.lvl >= CHAMP_MAX_LVL) return;
    h.xp += n;
    while (h.lvl < CHAMP_MAX_LVL && h.xp >= xpNeed(h.lvl)) {
      h.xp -= xpNeed(h.lvl);
      h.lvl++;
      const T = CHAMPS[cur()];
      addLog(`⭐ ${T.icon} ${T.nome} subiu para o nível ${h.lvl}! +1 ponto de habilidade (aba Exército).`, 'good');
      emit('champLevel', { k: cur(), lvl: h.lvl });
    }
    if (h.lvl >= CHAMP_MAX_LVL) h.xp = 0;
  }

  function grant(k, how) {
    const c = C();
    if (c.owned[k]) return false;
    c.owned[k] = { lvl: 1, xp: 0, r: { p1: 0, p2: 0, act: 0, sup: 0 } };
    if (!c.cur) c.cur = k;
    const T = CHAMPS[k];
    addLog(`🌟 Novo herói de campo${how ? ` (${how})` : ''}: ${T.icon} ${T.nome}! ${T.desc} Luta no telhado, ao lado do líder; distribua os pontos de habilidade na aba Exército.`, 'good');
    emit('champNew', { k });
    return true;
  }

  // ---------- combate (ao vivo)
  let atkT = 0, bearT = 0;
  function strongest(list) { let b = null; for (const z of list) if (!b || z.hp > b.hp) b = z; return b; }
  function nearestTo(z, list, n, r = 45) {
    return list.filter(o => o !== z && Math.abs(o.x - z.x) < r && Math.abs(o.y - z.y) < 20)
      .sort((a, b) => Math.abs(a.x - z.x) - Math.abs(b.x - z.x)).slice(0, n);
  }
  const hurt = (z, dmg, o) => { if (!z.dead) Endgame.hit(z, dmg, 'hero', o); };
  // de qual habilidade vem o dano do herói neste momento (para o campo de treino do debug)
  let tag = null;
  const tagged = (t, f) => (...a) => { const p = tag; tag = t; try { return f(...a); } finally { tag = p; } };
  // derruba um zumbi comum de uma vez, ou tira uma fração da vida de um chefe
  function smite(z, bossFrac) {
    if (z.dead) return;
    if (isBoss(z)) damageZombie(z, (z.maxHp || z.hp) * bossFrac, 'hero', { blast: true });
    else killZombie(z, 'hero');
  }
  // Sebastião: abre uma cova sob o zumbi comum, que para e afunda; morre quando some no chão (hordeTick)
  const SINK_TIME = 0.9;
  function bury(z, delay = 0) {
    if (z.dead || z.sink != null) return;
    z.sink = -delay; z.stun = Math.max(z.stun || 0, SINK_TIME + delay + 0.5);
    emit('grave', { x: z.x, y: z.y, delay });
  }
  const bolt = (from, list) => emit('hbolt', { pts: [from, ...list.map(z => ({ x: z.x, y: zy(z) }))], c: CHAMPS.profeta.color });

  const basicAttack = tagged('basic', basicAttack0);
  function basicAttack0() {
    const k = cur(), T = CHAMPS[k], z = pickTarget();
    if (!z) return false;
    const from = { x: CHAMP_POS.x + 8, y: CHAMP_POS.y - 11 };
    if (T.atk.fx === 'bolt') {
      const chain = [z, ...nearestTo(z, alive(), val('chain'))];
      bolt(from, chain);
      chain.forEach((o, i) => hurt(o, heroDmg(i ? 0.7 : 1), { head: true }));
    } else {
      emit('hshot', { k, x: z.x, y: zy(z) });   // cada herói com o seu ataque (desenho e som próprios)
      hurt(z, heroDmg());
    }
    return true;
  }

  // Tecla A
  const useActive = tagged('act', useActive0);
  function useActive0() {
    const k = cur();
    if (!k || !S.horde.active || rank('act') < 1 || C().actT > 0) return false;
    const T = CHAMPS[k], r = rank('act'), v = T.skills.act.v[r - 1], zs = alive();
    if (!zs.length) return false;
    const from = { x: CHAMP_POS.x + 8, y: CHAMP_POS.y - 11 };
    if (k === 'profeta') {
      const z = strongest(zs), chain = [z, ...nearestTo(z, zs, v, 70)];
      bolt(from, chain);
      chain.forEach((o, i) => hurt(o, heroDmg(i ? 2.5 : 4), { head: true }));
    } else if (k === 'x9') {
      const z = zs.reduce((a, b) => (b.x < a.x ? b : a));
      emit('laser', { y: zy(z), x1: from.x, x2: WORLD.RANGE_X + 40, c: T.color });
      for (const o of zs) if (Math.abs(o.y - z.y) < 9) hurt(o, heroDmg(v), { head: true });
    } else if (k === 'bilu') {
      const z = zs.reduce((a, b) => (b.x < a.x ? b : a));
      for (const o of [z, ...nearestTo(z, zs, 12, 35)]) o.stun = Math.max(o.stun || 0, v * (isBoss(o) ? 0.5 : 1));
      emit('whip', { x: z.x, y: zy(z) });   // o chicote sai da mão do Bilú e estala no grupo
    } else if (k === 'imune') {
      const commons = zs.filter(o => !isBoss(o));
      if (!commons.length) return false;
      const z = commons.reduce((a, b) => (b.x < a.x ? b : a));
      for (const o of [z, ...nearestTo(z, commons, 10, 40)]) o.conf = Math.max(o.conf || 0, v);
      emit('whisper', { x: z.x, y: zy(z) });   // ondas de sussurro até o grupo
    } else if (k === 'waldir') {
      const commons = zs.filter(o => !isBoss(o)), z = commons.length ? strongest(commons) : strongest(zs);
      emit('abduct', { x: z.x, y: zy(z) });
      smite(z, v);
    } else if (k === 'ze') {
      const near = zs.filter(nearWall);
      for (const o of near) o.stun = Math.max(o.stun || 0, v * (isBoss(o) ? 0.5 : 1));
      emit('riff', { x: WORLD.WALL_X + 30 });
    } else if (k === 'zica') {   // Reza forte: atordoa o grupo mais perto do muro (luz do céu, terço e folhas de arruda na cena)
      const z = zs.reduce((a, b) => (b.x < a.x ? b : a)), group = [z, ...nearestTo(z, zs, 12, 35)];
      for (const o of group) o.stun = Math.max(o.stun || 0, v * (isBoss(o) ? 0.5 : 1));
      emit('prayer', { x: group.reduce((a, o) => a + o.x, 0) / group.length, y: z.y, ids: group.map(o => o.id), dur: v });
    } else if (k === 'noel') {   // Saco de Presentes: munição e sucata para o abrigo (cresce com a onda)
      const g = 1 + S.horde.n / 10, am = Math.round(v * g), sc = Math.round(v * 2 * g);
      S.res.municao += am; S.res.sucata += sc;
      emit('xmGifts', { am, sc });
    } else if (k === 'rosa') {   // Ceia Farta: repara parte do muro e cura feridos na hora
      const before = S.wallHp; S.wallHp = Math.min(maxWall(), S.wallHp + maxWall() * v);
      const n = Math.min(S.injured.length, Math.round(v * 25));
      for (let i = 0; i < n; i++) S.injured[i].t = 0;
      emit('xmFeast', { wall: Math.round(S.wallHp - before), heal: n });
    } else if (k === 'sebastiao') {   // Cova rasa: abre uma cova e o comum mais resistente afunda nela (num chefe, tira uma parte da vida)
      const commons = zs.filter(o => !isBoss(o)), z = commons.length ? strongest(commons) : strongest(zs);
      if (isBoss(z)) { emit('grave', { x: z.x, y: z.y, boss: true }); smite(z, v); }
      else bury(z);
    }
    C().actT = T.skills.act.cd[r - 1];
    addLog(`${T.skills.act.icon} ${T.nome}: ${T.skills.act.nome}!`);
    return true;
  }

  // Tecla S
  const useSupreme = tagged('sup', useSupreme0);
  function useSupreme0() {
    const k = cur(), c = C();
    if (!k || !S.horde.active || rank('sup') < 1 || c.charge < 1) return false;
    const T = CHAMPS[k], v = T.skills.sup.v[rank('sup') - 1], zs = alive();
    if (!zs.length) return false;
    c.charge = 0;
    emit('champSup', { k, nome: T.skills.sup.nome, icon: T.skills.sup.icon, c: T.color });
    if (k === 'profeta') {
      for (const z of zs) emit('hbolt', { pts: [{ x: z.x + rand(-20, 20), y: 0 }, { x: z.x, y: zy(z) }], c: T.color, sky: true });
      for (const z of zs) smite(z, v);
    } else if (k === 'x9') {
      const x0 = WORLD.WALL_X + 25, span = (WORLD.RANGE_X + 60 - x0) / v;
      for (let i = 0; i < v; i++) {
        const x = x0 + span * (i + 0.5);
        emit('explode', { x, y: 175, air: true });
        for (const z of alive()) if (Math.abs(z.x - x) < span * 0.75) smite(z, 0.08);
      }
    } else if (k === 'bilu') {
      for (const z of zs) z.stun = Math.max(z.stun || 0, v * (isBoss(z) ? 0.5 : 1));
      emit('circus', { dur: v });   // holofotes de circo, confete e espirais sobre a horda
    } else if (k === 'imune') {
      for (const z of zs) if (!isBoss(z)) z.conf = Math.max(z.conf || 0, v);
      emit('hive', {});   // a onda do chamado atravessa o campo
    } else if (k === 'waldir') {
      const commons = zs.filter(z => !isBoss(z)).sort((a, b) => a.x - b.x).slice(0, v);
      for (const z of commons) { emit('abduct', { x: z.x, y: zy(z) }); killZombie(z, 'hero'); }
      for (const z of zs) if (isBoss(z)) { emit('abduct', { x: z.x, y: zy(z) }); smite(z, 0.25); }
    } else if (k === 'ze') {
      for (const z of zs) if (nearWall(z) && !isBoss(z)) killZombie(z, 'hero');
      S.horde.solo = v;
      emit('riff', { x: WORLD.WALL_X + 30, big: true });
    } else if (k === 'zica') {   // Fecha o corpo: o muro não recebe dano por v segundos (wallDamage, em combat.js)
      S.horde.shield = v; S.horde.shieldMax = v;
      emit('shieldUp', { dur: v });
    } else if (k === 'noel') {   // Noite Feliz: a horda inteira dorme (chefes, metade do tempo)
      for (const z of zs) { const d = v * (isBoss(z) ? 0.5 : 1); z.stun = Math.max(z.stun || 0, d); z.sleep = Math.max(z.sleep || 0, d); }
      emit('xmSleep', { dur: v });
    } else if (k === 'rosa') {   // Panetone Gigante: rola pela faixa mais cheia da pista, do muro até o fim do campo
      let best = 176, most = -1;
      for (let y = WORLD.LANE_MIN + 6; y <= WORLD.LANE_MAX - 6; y += 4) { const n = zs.filter(z => Math.abs(z.y - y) <= 6).length; if (n > most) { most = n; best = y; } }
      S.horde.panettone = { x: WORLD.WALL_X + 6, y: best, v, hit: [] };
      emit('xmPanettone', {});
    } else if (k === 'sebastiao') {   // Descanse em paz: enterra os comuns perto do muro; lápides seguram os próximos
      for (const z of zs) if (nearWall(z) && !isBoss(z)) bury(z, Math.random() * 0.35);
      for (const z of zs) if (isBoss(z)) smite(z, 0.25);
      S.horde.graves = v;
      emit('hypno', { x: WORLD.WALL_X + 40, y: 172, r: 70, c: T.color, t: '🪦' });
    }
    addLog(`${T.skills.sup.icon} ${T.nome}: ${T.skills.sup.nome.toUpperCase()}!`, 'good');
    return true;
  }

  // Chamado a cada passo da horda ao vivo (depois de guardas e torres)
  function hordeTick(dt) {
    const H = S.horde, c = C();
    // zumbis confusos (A Imune) ficam parados se mordendo: perdem vida com o tempo
    for (const z of H.zs) {
      if (z.dead || !(z.conf > 0)) continue;
      z.conf -= dt;
      z.stun = Math.max(z.stun || 0, 0.05);
      tagged('conf', damageZombie)(z, ZTYPES[z.type].hp * hpMult(H.n) * 0.15 * dt, 'hero');
    }
    if (H.solo > 0) H.solo = Math.max(0, H.solo - dt);
    if (H.shield > 0) H.shield = Math.max(0, H.shield - dt);   // Fecha o corpo (Dona Zica)
    for (const z of H.zs) if (z.sleep > 0) z.sleep = Math.max(0, z.sleep - dt);   // Noite Feliz (Seu Noel)
    // Panetone Gigante (Dona Rosa): rola pela faixa e esmaga os comuns dela; chefes perdem uma parte da vida (uma vez cada)
    if (H.panettone) {
      const P = H.panettone;
      P.x += 260 * dt;
      for (const z of H.zs) {
        if (z.dead || Math.abs(z.y - P.y) > 6 || z.x > P.x + 6 || P.hit.includes(z.id)) continue;
        P.hit.push(z.id);
        tagged('sup', smite)(z, P.v);
      }
      if (P.x > WORLD.W + 30) H.panettone = null;
    }
    // zumbis afundando numa cova (Sebastião): quando somem no chão, morrem sem se despedaçar
    for (const z of H.zs) if (!z.dead && z.sink != null) { z.sink += dt; if (z.sink >= SINK_TIME) { z.buried = true; tagged('act', killZombie)(z, 'hero'); } }
    // lápides (Sebastião): quem chega perto do muro fica preso enquanto elas durarem (chefes não)
    if (H.graves > 0) { H.graves = Math.max(0, H.graves - dt); for (const z of H.zs) if (!z.dead && !isBoss(z) && nearWall(z)) z.stun = Math.max(z.stun || 0, 0.15); }
    const k = cur();
    if (!k) return;
    if (c.actT > 0) {
      c.actT = Math.max(0, c.actT - dt);
      if (c.actT === 0 && rank('act')) emit('champActReady', { k });
    }
    supCharge(dt);
    atkT -= dt;
    if (atkT <= 0) atkT = basicAttack() ? CHAMPS[k].atk.cd / fireMult() * (0.9 + Math.random() * 0.2) : 0.3;
    // Urso amigo (Seu Bilú): bate em quem está atacando o muro
    if (val('bear')) {
      bearT -= dt;
      if (bearT <= 0) {
        bearT = 1;
        const at = H.zs.filter(z => !z.dead && z.state === 'attack');
        if (at.length) { const z = at[Math.floor(Math.random() * at.length)]; emit('bear', { x: z.x, y: z.y }); tagged('bear', hurt)(z, val('bear') * dmgLvl() * Endgame.mult('dmg')); }
      }
    }
  }

  // Para-raios (Profeta): tiro de torre que acerta pode soltar uma faísca
  function onTowerHit(z) {
    if (!val('spark') || Math.random() >= val('spark')) return;
    const near = nearestTo(z, alive(), 2);
    if (!near.length) return;
    bolt({ x: z.x, y: zy(z) }, near);
    for (const o of near) tagged('spark', hurt)(o, heroDmg(0.6), { head: true });
  }

  function onKill(z, src) {
    const k = cur(), c = C(), Z = ZTYPES[z.type];
    // cada chefe derrotado ao vivo deixa uma caixa de herói
    // durante um evento com heróis próprios, o chefe deixa a caixa do evento (🎃 Caixa de Abóbora) no lugar da comum
    const evK = typeof Season !== 'undefined' ? Season.current() : null;
    if (Z.boss && S.horde.active) {
      if (evK && eventHeroes(evK).length) { const B = SEASONS[evK].box; addBox(B.kind, `${Bosses.the(z.type)} deixou ${B.kind === 'natal' ? 'um' : 'uma'} ${B.nome}`, { x: z.x, y: zy(z) }, { season: evK }); }
      else addBox('chefe', `${Bosses.the(z.type)} deixou uma caixa de herói`, { x: z.x, y: zy(z) });
    }
    if (!k || !S.horde.active) return;
    if (src === 'hero') gainXp(Z.loot || 1);
    if (Z.boss) gainXp(30);
    supCharge((src === 'hero' ? 3 : 1) * CHAMP_SUP_KILL / Math.max(1, waveSize(S.horde.n)) + (Z.boss ? CHAMP_SUP_BOSS : 0));
  }

  // adianta a recarga da suprema em `sec` segundos (charge vai de 0 a 1)
  function supCharge(sec) {
    const k = cur(), c = C(), r = rank('sup');
    if (!k || r < 1 || c.charge >= 1) return;
    c.charge = Math.min(1, c.charge + sec / CHAMP_SUP_CD[r - 1]);
    if (c.charge >= 1) { addLog(`${CHAMPS[k].skills.sup.icon} Suprema pronta: ${CHAMPS[k].skills.sup.nome} (S)!`, 'good'); emit('champReady', { k }); }
  }

  function onWaveEnd(H) {
    const c = C();
    if (cur()) gainXp(6 * H.n);
    // primeira caixa do jogo: na primeira cidade, depois da onda 5, a equipe Aurora manda uma caixa ★★ pelo rádio
    // (uma vez por save). Ela sorteia UM herói fixo (nunca de evento, mesmo com evento ativo) e traz só fragmentos dele;
    // a caixa misteriosa da primeira evacuação completa esse mesmo herói (c.promised). Ao vivo, ela abre na hora
    if (!c.radio && S.meta.city === 1 && H.n >= AURORA_BOX_WAVE) {
      c.radio = true;
      const pool = missing().filter(k => !isReady(k)), hero = pool.length ? pickOf(pool) : null;
      if (hero) c.promised = hero;
      addBox('aurora', 'A equipe Aurora mandou uma caixa pelo rádio', null, hero ? { hero } : null); toFront();
      if (!simulating && typeof document !== 'undefined' && !document.hidden) setTimeout(() => { if (!modalOpen) openBox(); }, 1400);
      return;
    }
    // caixas guardadas: no fim da horda, a caixa do cenário chama para abrir
    if (!simulating && typeof document !== 'undefined' && c.boxes.length) setTimeout(() => { if (!S.horde.active) nudge(); }, 1800);
  }

  // Caixa da evacuação: vem no helicóptero, junto com a tela "Cidade concluída" (chamar antes de trocar de cidade, para o
  // nível ser a onda alcançada). A primeira de cada save é a caixa misteriosa com um herói completo garantido
  // (se ainda faltar algum); as outras são a Caixa do resgate, sempre ★★. Devolve o tipo da caixa.
  function evacBox() {
    const c = C();
    // ela vai para a frente da fila: é a que abre na tela "Cidade concluída" (as caixas guardadas continuam depois)
    if (!c.gift && regular().some(k => !c.owned[k])) { c.gift = true; addBox('presente', 'O helicóptero trouxe uma caixa misteriosa'); toFront(); return 'presente'; }
    c.gift = true;
    addBox('resgate', 'O helicóptero trouxe a caixa do resgate'); toFront();
    return 'resgate';
  }

  // a última caixa que entrou vai para a frente da fila (é a próxima a abrir)
  const toFront = () => { const b = boxes(); b.unshift(b.pop()); };

  // ---------- caixas e fragmentos
  // at: onde a caixa caiu no cenário (chefe derrotado), para a animação
  // A caixa guarda a onda em que caiu (o nível dela: os recursos seguem essa onda, não a da hora de abrir)
  // e uma semente: o sorteio sai sempre igual, então exportar/importar o save não dá outra chance.
  const dropWave = () => Math.max(1, (S.horde.active && S.horde.n) || S.wave || 1);
  const newSeed = () => (Math.random() * 2 ** 32) >>> 0;
  // saves antigos guardavam só o tipo ('chefe'): vira caixa do nível atual
  const normBox = b => (typeof b === 'string' ? { k: b, w: dropWave(), s: newSeed() } : b);
  function boxes() { const c = C(); if (c.boxes.some(b => typeof b === 'string')) c.boxes = c.boxes.map(normBox); return c.boxes; }
  // gerador com semente (mulberry32)
  const seededRng = seed => () => {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  function addBox(kind, why, at, extra) {
    const w = dropWave();
    // fila cheia: a caixa comum vira Tampinhas (as garantidas entram mesmo assim)
    if (BOX_OVER[kind] && boxes().length >= BOX_MAX && !(extra && extra.keep)) {
      const v = BOX_OVER[kind], c = C();
      c.caps += v;
      addLog(`📦 ${why}, mas você já tem ${BOX_MAX} caixas guardadas: ela virou +${v} 🏷️ Tampinhas. Abra as caixas para não perder mais!`, 'warn');
      emit('capsConvert', {});
      return false;
    }
    boxes().push({ k: kind, w, s: newSeed(), ...(extra || {}) });
    addLog(`${EVENT_BOX[kind] ? SEASONS[EVENT_BOX[kind]].box.icon : '📦'} ${why} (Nv. ${w})! Clique na caixa em cima do abrigo para abrir.`, 'good');
    emit('box', { kind, ...(at || {}) });
    return true;
  }
  // heróis comuns (caixas dos chefes, presente, fragmento da Loja) e heróis de evento (só na caixa do evento)
  const regular = () => Object.keys(CHAMPS).filter(k => !CHAMPS[k].season);
  const eventHeroes = s => Object.keys(CHAMPS).filter(k => CHAMPS[k].season === s);
  // herói de evento aparece no Exército se você já tem, tem fragmentos ou o evento dele está ativo
  const shown = k => !CHAMPS[k].season || C().owned[k] || (C().frags[k] || 0) > 0 || (typeof Season !== 'undefined' && Season.current() === CHAMPS[k].season);
  const missing = () => regular().filter(k => !C().owned[k]);
  // herói com os fragmentos completos, esperando o jogador invocar (aba Exército)
  const isReady = k => !C().owned[k] && (C().frags[k] || 0) >= BOX.frags;
  const readyList = () => Object.keys(CHAMPS).filter(isReady);
  const pickOf = (a, rng = Math.random) => a[Math.floor(rng() * a.length)];

  // Sorteia o conteúdo de uma caixa: estrelas, fragmentos, herói completo e recursos (sem aplicar nada ainda)
  // box: { k, w, s } · o sorteio usa a semente da caixa e os recursos, o nível (w) dela
  function rollBox(box) {
    box = normBox(box);
    const kind = box.k, rng = seededRng(box.s), pickR = a => pickOf(a, rng);
    if (EVENT_BOX[kind]) return rollEventBox(box, rng, pickR);
    const c = C(), all = missing(), miss = all.filter(k => !isReady(k));   // miss: quem ainda precisa de fragmentos
    let stars = 1;
    if (kind === 'presente' && all.length) stars = 3;
    else if (kind === 'airdrop' || kind === 'diario' || kind === 'resgate' || kind === 'aurora') stars = 2;   // a carga rara do airdrop, o 7º dia do Diário e a caixa da evacuação
    // a ★★★ sai mesmo com todos os heróis liberados: aí o herói vem repetido e vira Tampinhas
    else if (rng() < BOX.up2) { stars = 2; if (rng() < BOX.up3) stars = 3; }
    // garantia: depois de BOX.pity - 1 caixas seguidas sem fragmento de herói novo, a próxima sai ★★
    else if (miss.length && c.pity + 1 >= BOX.pity) stars = 2;
    const r = { kind, w: box.w, stars, frags: {}, hero: null, res: {}, samples: {}, caps: BOX.capsBy[stars] || 0 };
    // ★★★: prefere quem ainda precisa de fragmentos, depois quem falta; com todos liberados, qualquer um (repetido).
    // A caixa misteriosa da 1ª evacuação completa o herói prometido pela caixa da Aurora (se ele ainda faltar)
    if (stars === 3) {
      const promised = kind === 'presente' && c.promised && !c.owned[c.promised] ? c.promised : null;
      r.hero = promised || pickR(miss.length ? miss : all.length ? all : regular());
      return r;
    }
    // caixa da Aurora: 3 ou 4 fragmentos, todos do herói sorteado (sem completar: ele chega inteiro na evacuação)
    const focus = kind === 'aurora' && box.hero && !c.owned[box.hero] ? box.hero : null;
    if (focus) r.frags[focus] = Math.max(1, Math.min(3 + (rng() < 0.5 ? 1 : 0), BOX.frags - 1 - (c.frags[focus] || 0)));
    // fragmentos só na ★★ (3 ou 4, ao menos um de quem ainda falta); a ★ traz só recursos
    else if (stars === 2) {
      const add = k => { r.frags[k] = (r.frags[k] || 0) + 1; };
      const n = 3 + (rng() < 0.5 ? 1 : 0), every = regular();
      for (let i = 0; i < n; i++) add(pickR(every));
      if (miss.length && !Object.keys(r.frags).some(k => miss.includes(k))) add(pickR(miss));
    }
    const w = Math.max(1, box.w || 1);
    r.res.sucata = Math.round((stars === 1 ? 25 : 60) * w);
    r.res.municao = Math.round((stars === 1 ? 5 : 12) * w);
    if (stars === 2) for (let i = 0; i < 2; i++) { const s = pickR(['acido', 'gas', 'tecido']); r.samples[s] = (r.samples[s] || 0) + 1; }
    return r;
  }

  // 🎃 Caixa de Abóbora (evento de Halloween): sai dos chefes durante o evento (e no 7º dia do login no evento).
  // Sempre ★★: 2 ou 3 fragmentos dos heróis do evento (a única fonte deles), moeda do evento e, às vezes, uma skin do evento.
  // Com sorte (BOX.up3), ★★★: um herói do evento completo.
  function rollEventBox(box, rng, pickR) {
    const s = box.season || EVENT_BOX[box.k] || 'halloween', heroes = eventHeroes(s), c = C();
    const need = heroes.filter(k => !c.owned[k] && !isReady(k)), w = Math.max(1, box.w || 1);
    const r = { kind: box.k, season: s, w: box.w, stars: 2, frags: {}, hero: null, res: {}, samples: {}, caps: BOX.capsBy[2] || 0, coin: 15 + Math.floor(rng() * 16), skin: null };
    if (need.length && rng() < BOX.up3) { r.stars = 3; r.hero = pickR(need); return r; }
    const n = 2 + (rng() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) { const k = pickR(need.length ? need : heroes); r.frags[k] = (r.frags[k] || 0) + 1; }
    if (rng() < 0.12) {   // às vezes, uma skin do evento que você ainda não tem
      const skins = [...WSkins.DEFS.filter(d => d.season === s && !WSkins.owned(d.id)).map(d => d.id), ...Object.values(OSkins.CATS).flat().filter(d => d.season === s && !d.reward && !OSkins.owned(d.id)).map(d => d.id)];
      if (skins.length) r.skin = pickR(skins);
    }
    r.res.sucata = Math.round(40 * w);
    return r;
  }

  // Aplica o conteúdo: fragmentos de quem falta acumulam até 6 (aí o herói fica pronto para invocar, na aba Exército);
  // de quem já está liberado (ou já está pronto), viram 🏷️ Tampinhas
  function applyBox(r) {
    const c = C(), out = { items: [], unlocked: [], ready: [], caps: 0, dupHero: 0 };
    // Tampinhas fixas da caixa (todas as estrelas)
    if (r.caps) { c.caps += r.caps; out.caps += r.caps; }
    if (r.hero) {
      c.pity = 0;
      // herói que você já tem: vira Tampinhas (o valor dos 6 fragmentos)
      if (c.owned[r.hero]) { out.dupHero = BOX.frags * BOX.caps; c.caps += out.dupHero; out.caps += out.dupHero; return out; }
      grant(r.hero, 'caixa ★★★'); out.unlocked.push(r.hero);
      // fragmentos que já estavam guardados para ele não servem mais: viram Tampinhas
      const left = c.frags[r.hero] || 0;
      if (left) { c.frags[r.hero] = 0; const v = left * BOX.caps; c.caps += v; out.caps += v; }
      return out;
    }
    // caixa do evento: moeda do evento (fora do evento, vira Tampinhas) e a skin sorteada; não mexe na garantia das caixas comuns
    if (EVENT_BOX[r.kind]) {
      if (r.kind === 'natal' && typeof Season !== 'undefined') Season.count('xmGift');   // conquista: presentes abertos
      if (r.coin) {
        if (typeof Season !== 'undefined' && Season.current() === r.season) { S.meta.season.coin = (S.meta.season.coin || 0) + r.coin; out.coin = r.coin; }
        else { const v = Math.max(1, Math.floor(r.coin / SEASON_CAPS)); c.caps += v; out.caps += v; }
      }
      if (r.skin) {
        if (WSkins.byId[r.skin]) { if (!WSkins.owned(r.skin)) S.meta.wsk.own.push(r.skin); }
        else if (!OSkins.owned(r.skin)) S.meta.osk.own.push(r.skin);
        out.skin = r.skin;
      }
    }
    const miss = missing().filter(k => !isReady(k));
    if (!EVENT_BOX[r.kind]) c.pity = Object.keys(r.frags).some(k => miss.includes(k)) ? 0 : c.pity + 1;
    const toCaps = (k, n) => { const caps = n * BOX.caps; c.caps += caps; out.caps += caps; out.items.push({ k, n, caps }); };
    for (const [k, n] of Object.entries(r.frags)) {
      const before = c.frags[k] || 0;
      if (c.owned[k] || before >= BOX.frags) { toCaps(k, n); continue; }
      const add = Math.min(n, BOX.frags - before);
      c.frags[k] = before + add;
      out.items.push({ k, n: add, have: c.frags[k] });
      if (c.frags[k] >= BOX.frags) { out.ready.push(k); addLog(`✨ ${CHAMPS[k].icon} ${CHAMPS[k].nome}: ${BOX.frags} fragmentos reunidos! Invoque no cenário ou na aba Exército.`, 'good'); }
      if (n > add) toCaps(k, n - add);
    }
    for (const [res, v] of Object.entries(r.res)) S.res[res] += v;
    for (const [s, v] of Object.entries(r.samples)) S.meta.samples[s] = (S.meta.samples[s] || 0) + v;
    return out;
  }

  // Abre a próxima caixa. silent: sem animação (bot e testes) · after: chamado quando a janela da caixa (ou a invocação
  // que sair dela) fecha
  function openBox(silent, after) {
    const c = C();
    if (!boxes().length) return null;
    const box = c.boxes.shift(), r = rollBox(box), out = applyBox(r);
    const parts = out.items.map(i => `${CHAMPS[i.k].icon} +${i.n}${i.caps ? ` (+${i.caps} 🏷️)` : ` (${i.have}/${BOX.frags})`}`);
    for (const [res, v] of Object.entries(r.res)) if (v) parts.push(`+${fmt(v)} ${RES[res].icon}`);
    if (r.caps) parts.push(`+${r.caps} 🏷️`);
    if (out.coin) parts.push(`+${out.coin} ${SEASONS[r.season].coin.icon}`);
    if (out.skin) parts.push(`skin ${(WSkins.byId[out.skin] || OSkins.byId[out.skin]).nome}!`);
    const heroTxt = r.hero && (out.dupHero
      ? `${CHAMPS[r.hero].icon} ${CHAMPS[r.hero].nome} repetido, virou +${out.dupHero} 🏷️, e +${r.caps} 🏷️`
      : `herói completo, ${CHAMPS[r.hero].icon} ${CHAMPS[r.hero].nome}!${r.caps ? ` E +${r.caps} 🏷️` : ''}`);
    // o registro só aparece quando a caixa abre (para não estragar a surpresa)
    const log = () => addLog(`${EVENT_BOX[r.kind] ? BOX_NAME[r.kind] : '📦 Caixa'} ${'★'.repeat(r.stars)} (Nv. ${r.w}): ${r.hero ? heroTxt : parts.join(', ')}`, r.stars > 1 ? 'good' : '');
    if (silent) { log(); readyList().forEach(k => summon(k, true)); if (after) after(); }   // bot e testes: invoca direto
    else showBox(r, out, log, after);
    return r;
  }

  // ---------- fragmento comprado com cash: conteúdo garantido (você escolhe o herói), 1 por dia
  // (o "dia" é o intervalo antes de cada horda, como o limite de recrutas)
  const fragToday = () => (C().fragDay === S.wave ? 1 : 0);
  function fragBlock(k) {
    if (k && CHAMPS[k] && CHAMPS[k].season) return 'Herói exclusivo do evento: os fragmentos só saem da caixa do evento';
    if (k && (C().owned[k] || isReady(k))) return 'Este herói não precisa de fragmentos';
    if (!missing().some(x => !isReady(x))) return 'Nenhum herói precisando de fragmentos';
    if (fragToday() >= FRAG_DAY) return 'Já comprou o fragmento de hoje: volta depois da próxima horda';
    if (S.meta.cash < FRAG_COST) return `Cash insuficiente (precisa de 💵 ${FRAG_COST})`;
    return '';
  }
  function buyFrag(k) {
    if (!CHAMPS[k] || fragBlock(k)) return false;
    const c = C();
    S.meta.cash -= FRAG_COST;
    c.fragDay = S.wave;
    c.frags[k] = (c.frags[k] || 0) + 1;
    S.meta.stats.fragsBought = (S.meta.stats.fragsBought || 0) + 1;
    addLog(`🧩 Fragmento de ${CHAMPS[k].icon} ${CHAMPS[k].nome} comprado (${c.frags[k]}/${BOX.frags}).`, 'good');
    if (isReady(k)) addLog(`✨ ${CHAMPS[k].icon} ${CHAMPS[k].nome}: ${BOX.frags} fragmentos reunidos! Invoque no cenário ou na aba Exército.`, 'good');
    emit('summonShard', { i: Math.min(5, c.frags[k] - 1) });
    sig = ''; fsig = '';
    return true;
  }
  // Loja: escolher de qual herói comprar o fragmento
  function fragPicker() {
    const list = () => missing().filter(k => !isReady(k));
    openDialog({
      title: '🧩 Comprar fragmento de herói',
      plain: true,
      body: () => `<p class="event-text">Escolha um herói de campo que você ainda não tem. Cada fragmento custa <b>💵 ${FRAG_COST}</b>, e dá para comprar <b>${FRAG_DAY} por dia</b> (volta a cada horda vencida). ${BOX.frags} fragmentos liberam o herói.</p>
        ${fragBlock() ? `<p class="hint warn-text">${fragBlock()}</p>` : ''}
        <div class="frag-pick">${list().map(k => {
          const T = CHAMPS[k], f = C().frags[k] || 0;
          return `<button class="frag-opt" data-opt="${k}" ${fragBlock(k) ? 'disabled' : ''}>
            <span class="frag-face">${shards(k, 52, f)}</span><b>${T.icon} ${T.nome}</b><small>${f}/${BOX.frags} fragmentos</small></button>`;
        }).join('')}</div>`,
      onMount: () => paintFaces($('dialog-body')),
      onOpt: (k, d) => { if (buyFrag(k)) d.close(); },
      cancel: 'Fechar',
    });
  }

  // ---------- invocar: os 6 fragmentos se juntam e o herói aparece (silent: sem animação)
  function summon(k, silent, after) {
    if (!isReady(k)) return false;
    const c = C();
    let granted = false;
    const finish = () => { if (granted) return; granted = true; c.frags[k] -= BOX.frags; grant(k, `${BOX.frags} fragmentos reunidos`); };
    if (silent || typeof document === 'undefined') { finish(); if (after) after(); return true; }
    const T = CHAMPS[k], col = `rgb(${T.color})`;
    // fragmentos espalhados em volta, cada um com a sua fatia do retrato
    const pieces = HEX.map((p, i) => {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2 + rand(-0.3, 0.3), dist = rand(110, 150);
      return `<div class="sm-shard" style="--dx:${Math.cos(a) * dist}px;--dy:${Math.sin(a) * dist}px;--rot:${rand(-160, 160)}deg;--i:${i};clip-path:polygon(50% 50%, ${p[0]}% ${p[1]}%, ${HEX[(i + 1) % 6][0]}% ${HEX[(i + 1) % 6][1]}%)">${face(k, 120)}</div>`;
    }).join('');
    const steps = [];
    const d = openDialog({
      title: '✨ Invocação',
      plain: true, staticBody: true, cancel: 'Continuar', onClose: () => { steps.forEach(clearTimeout); finish(); if (after) after(); },
      body: `<div class="summon" id="summon" style="--hc:${col}">
        <div class="sm-stage"><div class="sm-rays"></div><div class="sm-ring"></div>${pieces}
          <div class="sm-hero">${face(k, 120)}</div><div class="sm-flash"></div><div class="box-fx" id="sm-fx"></div></div>
        <div class="sm-name">${T.icon} ${T.nome}</div>
        <div class="sm-desc">${T.desc}</div>
        <div class="sm-msg" id="sm-msg">Os fragmentos estão se juntando...</div>
        <p class="hint" id="sm-skip"><a href="#" id="sm-skip-btn">pular</a></p>
      </div>`,
    });
    const el = document.getElementById('summon');
    paintFaces(el);
    const later = (ms, f) => steps.push(setTimeout(() => { if (d.open) f(); }, ms));
    const reveal = () => {
      steps.forEach(clearTimeout);
      finish();
      el.classList.add('in', 'charge', 'reveal');
      const m = document.getElementById('sm-msg'); if (m) m.textContent = 'Um novo herói se juntou ao abrigo!';
      const sk = document.getElementById('sm-skip'); if (sk) sk.remove();
      const fx = document.getElementById('sm-fx');
      for (let i = 0; fx && i < 36; i++) {
        const a = Math.random() * Math.PI * 2, dist = 70 + Math.random() * 110, p = document.createElement('i');
        p.className = 'box-p';
        p.style.cssText = `--dx:${Math.cos(a) * dist}px;--dy:${Math.sin(a) * dist}px;--c:${Math.random() < 0.35 ? '#fff' : col};animation-delay:${Math.random() * 0.1}s`;
        fx.appendChild(p); setTimeout(() => p.remove(), 1100);
      }
      const db = document.getElementById('dialog-body');
      if (db) { db.classList.remove('quake3'); void db.offsetWidth; db.classList.add('quake3'); setTimeout(() => db.classList.remove('quake3'), 600); }
      emit('summonBoom', {});
      emit('champCry', { k });
    };
    later(60, () => el.classList.add('float'));
    HEX.forEach((_, i) => later(450 + i * 200, () => { el.querySelectorAll('.sm-shard')[i].classList.add('in'); emit('summonShard', { i }); }));
    later(450 + 6 * 200 + 150, () => { el.classList.add('charge'); emit('summonCharge', {}); });
    later(450 + 6 * 200 + 1250, reveal);
    document.getElementById('sm-skip-btn').onclick = e => { e.preventDefault(); reveal(); };
    return true;
  }

  // ---------- abrir a caixa clicando
  // O conteúdo já foi sorteado (rollBox) e aplicado; os cliques só revelam. A caixa começa em ★ e o jogador
  // tem BOX_TRIES cliques: cada um sacode a caixa e é uma tentativa de subir uma estrela. Depois ela abre.
  const BOX_TRIES = 2;
  const BOX_COLOR = ['', '#e8e8e8', '#8fc8ff', '#ffd84a'];
  const BOX_NAME = { chefe: '📦 Caixa de herói', airdrop: '🪂 Caixa do airdrop', presente: '🎁 Caixa misteriosa', diario: '📅 Caixa do Diário', abobora: '🎃 Caixa de Abóbora', natal: '🎁 Presente de Natal', resgate: '🚁 Caixa do resgate', aurora: '📻 Caixa da Aurora' };
  const BOX_INTRO = { chefe: 'O chefe deixou isto para trás...', airdrop: 'A carga rara do airdrop...', presente: 'A equipe Aurora mandou isto no helicóptero...', diario: 'O prêmio do 7º dia...', abobora: 'Uma abóbora entalhada, quente por dentro...', natal: 'Embrulhado com capricho, com um bilhete: "Para o abrigo, com carinho"...', resgate: 'Suprimentos da equipe Aurora, pela cidade concluída...', aurora: 'O rádio chiou: "…aguentem firme… mandamos uma ajuda…"' };
  // em qual clique cada estrela sobe: ★ nunca sobe, ★★★ sobe nos dois, ★★ sobe no 1º ou no 2º
  function boxPath(stars) {
    if (stars >= 3) return [true, true];
    if (stars === 2) return Math.random() < 0.5 ? [true, false] : [false, true];
    return [false, false];
  }

  function showBox(r, out, log, after) {
    // prêmios como cartas do mesmo tamanho: raridade (cor), ícone, quantidade, nome e rodapé (barra ou nota)
    // r: 'hero' (herói completo) · 'new' (fragmento de quem falta) · 'caps' (repetido, vira Tampinhas) · 'res' · 'sample'
    const items = [];
    const card = (rar, tag, icon, amount, name, foot = '', badge = '') => items.push({ rar, html:
      `<div class="bx-tag">${tag}</div><div class="bx-icon">${icon}${badge ? `<span class="bx-badge">${badge}</span>` : ''}</div>
       <div class="bx-amt">${amount}</div><div class="bx-name">${name}</div><div class="bx-foot">${foot}</div>` });
    if (r.hero && out.dupHero) {
      // herói repetido: a carta mostra o herói e, logo depois, ele se desfaz em Tampinhas (classe .convert)
      const T = CHAMPS[r.hero];
      items.push({ rar: 'hero', dup: true, cry: r.hero, html: `<div class="bx-view bx-hero-view"><div class="bx-tag">JÁ LIBERADO</div><div class="bx-icon">${face(r.hero, 72)}</div>
          <div class="bx-amt">${T.nome}</div><div class="bx-name">Você já tem este herói...</div></div>
        <div class="bx-view bx-caps-view"><div class="bx-tag">VIROU TAMPINHAS</div><div class="bx-icon">🏷️</div>
          <div class="bx-amt">+${out.dupHero} 🏷️</div><div class="bx-name">${T.nome} já estava liberado: os ${BOX.frags} fragmentos viraram Tampinhas</div></div>` });
    } else if (r.hero) {
      const T = CHAMPS[r.hero];
      items.push({ rar: 'hero', cry: r.hero, html: `<div class="bx-tag">NOVO HERÓI</div><div class="bx-icon">${face(r.hero, 72)}</div>
        <div class="bx-amt">${T.nome}</div><div class="bx-name">${T.desc}</div>` });
    }
    // Tampinhas fixas da caixa
    if (r.caps) card('caps', 'Tampinhas', '🏷️', `+${r.caps} 🏷️`, 'Tampinhas', '<small>para skins na Loja</small>');
    // caixa do evento: moeda do evento e, às vezes, uma skin do evento
    if (out.coin) card('new', 'Evento', SEASONS[r.season].coin.icon, `+${out.coin}`, SEASONS[r.season].coin.nome, `<small>para a ${SEASONS[r.season].shop.icon} ${SEASONS[r.season].shop.nome}</small>`);
    if (out.skin) { const sd = WSkins.byId[out.skin] || OSkins.byId[out.skin]; card('hero', 'Skin do evento!', '🎁', sd.nome, WSkins.byId[out.skin] ? LWEAPONS[sd.w].nome : 'Roupa', '<small>já está nas suas skins</small>'); }
    const frags = [...out.items].sort((a, b) => (a.caps ? 1 : 0) - (b.caps ? 1 : 0));
    for (const i of frags) {
      const T = CHAMPS[i.k], fr = `fragmento${i.n > 1 ? 's' : ''}`;
      if (i.caps) { card('caps', 'Repetido', shards(i.k, 48, 1, 0), `+${i.caps} 🏷️`, `${i.n} ${fr} de ${T.nome}`, 'virou Tampinhas', '🏷️'); continue; }
      // o retrato em 6 fragmentos: os que você tem acesos, os novos brilham ao encaixar
      const full = out.ready.includes(i.k), left = BOX.frags - i.have;
      card(full ? 'hero' : 'new', full ? 'Completo!' : 'Fragmento de herói', shards(i.k, 52, i.have, i.n), `+${i.n} ${fr}`, T.nome,
        full ? `<b class="bx-ready">✨ Pronto para invocar!</b>` : r.kind === 'aurora' && i.k === C().promised ? `<small>${i.have}/${BOX.frags} · <b>chega completo ao evacuar</b></small>` : `<small>${i.have}/${BOX.frags} · faltam <b>${left}</b> para liberar</small>`);
    }
    if (r.res.sucata) card('res', 'Recurso', '🔩', `+${fmt(r.res.sucata)}`, 'sucata');
    if (r.res.municao) card('res', 'Recurso', '🔫', `+${fmt(r.res.municao)}`, 'munição');
    for (const [s, v] of Object.entries(r.samples)) card('sample', 'Amostra', Endgame.SAMPLES[s].icon, `+${v}`, Endgame.SAMPLES[s].nome);
    const RARE = { hero: 3, new: 2, sample: 1, caps: 1, res: 0 };
    const kind = BOX_NAME[r.kind] ? r.kind : 'chefe';

    const path = boxPath(r.stars);
    let cur = 1, tries = 0, busy = true, done = false, logged = false, cards = [], art = null;
    const doLog = () => { if (!logged) { logged = true; log(); } };
    const d = openDialog({
      title: `${BOX_NAME[kind]} · Nv. ${r.w}`,
      plain: true, staticBody: true, cancel: 'Continuar', onClose: () => { if (art) art.stop(); doLog(); if (after) after(); },
      // completou os fragmentos de alguém: dá para invocar direto daqui
      buttons: out.ready.map(k => ({ label: `✨ Invocar ${CHAMPS[k].nome}`, cls: 'primary', hidden: () => !done,
        onClick: () => { doLog(); summon(k, false, after); } })),
      body: `<div class="box-anim lv1 k-${kind}" id="box-anim">
        <div class="box-confetti" id="box-confetti"></div>
        <div class="box-top">
          <div class="box-stars" id="box-stars"></div>
          <div class="box-stage" id="box-stage" title="Toque para sacudir">
            <div class="box-spot"></div><div class="box-rays"></div><div class="box-beam"></div>
            <div class="box-flash" id="box-flash"></div><div class="box-ring" id="box-ring"></div>
            <div class="box-art drop" id="box-art"></div><div class="box-fx" id="box-fx"></div>
          </div>
          <div class="box-tries" id="box-tries"></div>
          <div class="box-msg" id="box-msg">${BOX_INTRO[kind]}</div>
        </div>
        <div class="box-items" id="box-items"></div>
        <p class="hint box-lv">Nv. ${r.w}: caiu na onda ${r.w}, e a sucata e a munição seguem esse nível${r.w < S.wave ? ' (guardar não aumenta o prêmio)' : ''}<span id="box-skip"> · <a href="#" id="box-skip-btn">abrir direto ⏭</a></span></p>
      </div>`,
    });
    const $b = id => document.getElementById(id);
    const steps = [];
    const later = (ms, f) => steps.push(setTimeout(() => { if (d.open) f(); }, ms));
    const anim = $b('box-anim'), dbox = $b('dialog-body'), artEl = $b('box-art');
    art = typeof BoxArt !== 'undefined' ? BoxArt.mount(artEl, kind, 1) : null;
    // recomeça uma animação CSS (remove a classe, força o reflow e põe de novo)
    const replay = (el, cls) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
    // as 3 estrelas sempre à vista: as acesas na cor do nível, as que faltam apagadas
    const star = (n, pop) => {
      $b('box-stars').innerHTML = [1, 2, 3].map(i => i <= n
        ? `<span class="on${pop && i === n ? ' pop' : ''}" style="color:${BOX_COLOR[n]}">★</span>` : '<span class="off">★</span>').join('');
    };
    const pips = () => {
      $b('box-tries').innerHTML = done ? '' : Array.from({ length: BOX_TRIES }, (_, i) =>
        `<span class="${i < tries ? (path[i] ? 'up' : 'miss') : ''}">${i < tries ? (path[i] ? '▲' : '✕') : '◆'}</span>`).join('');
    };
    const level = n => { anim.classList.remove('lv1', 'lv2', 'lv3'); anim.classList.add('lv' + n); };
    const pose = cls => { artEl.className = 'box-art ' + cls; };
    const msg = s => { $b('box-msg').textContent = s; };
    // partículas saindo do centro da caixa (dust: poeira baixa, no chão)
    const burst = (n, count, dust) => {
      const fx = $b('box-fx');
      if (!fx) return;
      for (let i = 0; i < count; i++) {
        const a = dust ? (Math.random() < 0.5 ? Math.PI : 0) + (Math.random() - 0.5) * 0.7 : Math.random() * Math.PI * 2;
        const dist = dust ? 40 + Math.random() * 50 : 50 + Math.random() * (40 + n * 30);
        const p = document.createElement('i');
        p.className = 'box-p' + (dust ? ' dust' : '');
        p.style.cssText = `--dx:${Math.cos(a) * dist}px;--dy:${dust ? -6 - Math.random() * 14 : Math.sin(a) * dist}px;--c:${dust ? '#8a8172' : Math.random() < 0.3 ? '#fff' : BOX_COLOR[n]};animation-delay:${Math.random() * 0.08}s`;
        fx.appendChild(p);
        setTimeout(() => p.remove(), 1100);
      }
    };
    const confetti = () => {
      const box = $b('box-confetti');
      if (!box) return;
      const cols = ['#ffd84a', '#ff6b6b', '#6fe39a', '#8fc8ff', '#ff9ff3', '#ffffff'];
      for (let i = 0; i < 70; i++) {
        const p = document.createElement('i');
        p.className = 'box-cf';
        p.style.cssText = `left:${Math.random() * 100}%;background:${pickOf(cols)};--rot:${Math.random() * 720 - 360}deg;--sx:${Math.random() * 80 - 40}px;` +
          `animation-duration:${1.6 + Math.random() * 1.4}s;animation-delay:${Math.random() * 0.5}s`;
        box.appendChild(p);
        setTimeout(() => p.remove(), 3600);
      }
    };
    const quake = n => { if (dbox) replay(dbox, 'quake' + n); setTimeout(() => dbox && dbox.classList.remove('quake' + n), 600); };
    const flash = () => replay($b('box-flash'), 'on');
    const ring = cls => { const e = $b('box-ring'); if (e) { e.className = 'box-ring'; void e.offsetWidth; if (cls) e.classList.add(cls); } };

    // a caixa cai no palco, quica e levanta poeira; aí dá para sacudir
    star(1); pips();
    later(430, () => { burst(1, 10, true); quake(1); emit('boxLand', { kind }); });
    later(650, () => { pose('idle'); busy = false; msg(`${BOX_INTRO[kind]} toque para sacudir!`); });
    emit('boxStar', { n: 1 });

    // vira uma carta (a frente aparece no meio do giro); no herói e nos prêmios dourados, um momento só dele
    const fill = c => c.querySelectorAll('[data-to]').forEach(b => { b.style.width = b.dataset.to; });
    const convert = (c, wait) => later(wait, () => { c.classList.add('convert'); emit('capsConvert', {}); });
    const flipCard = i => {
      const c = cards[i];
      if (!c || c.classList.contains('up')) return;
      c.classList.remove('tell');
      c.classList.add('flip');
      setTimeout(() => {
        c.classList.add('up'); c.classList.remove('flip'); emit('boxItem', { rare: RARE[items[i].rar] });
        if (items[i].cry) setTimeout(() => emit('champCry', { k: items[i].cry }), 250);   // o herói "se apresenta"
        if (RARE[items[i].rar] >= 3 && !items[i].dup) {
          anim.classList.add('spot'); c.classList.add('star');
          setTimeout(() => { anim.classList.remove('spot'); c.classList.remove('star'); }, 1500);
          if (r.stars < 3) confetti();
        }
      }, 180);
      setTimeout(() => fill(c), 450);
      if (items[i].dup) convert(c, 1900);
    };
    // tocar nas cartas durante a revelação: mostra tudo de uma vez
    const revealAll = () => {
      steps.forEach(clearTimeout); steps.length = 0;
      cards.forEach((c, i) => { if (!c.classList.contains('up')) { c.classList.remove('tell', 'flip'); c.classList.add('up'); fill(c); if (items[i].dup) convert(c, 900); } });
    };

    // as cartas voam de dentro da caixa para o lugar delas, viradas, e giram em ordem de raridade (a melhor por último).
    // Antes de uma carta rara, o verso brilha e treme um pouco (mais tempo no herói)
    const deal = instant => {
      const box = $b('box-items');
      anim.classList.add('opened');
      box.innerHTML = items.map((it, i) => `<div class="bx-card r-${it.rar}${it.rar === 'hero' && r.hero && i === 0 ? ' feature' : ''}${instant ? ' up' : ''}" style="--i:${i}">
        <div class="bx-in"><div class="bx-back"><span>?</span></div><div class="bx-front">${it.html}</div></div></div>`).join('');
      paintFaces(box);
      cards = [...box.querySelectorAll('.bx-card')];
      if (instant) {
        cards.forEach(fill);
        if (r.hero) emit('champCry', { k: r.hero });
        cards.forEach((c, i) => { if (items[i].dup) convert(c, 1200); });
        return;
      }
      const ar = artEl.getBoundingClientRect();
      cards.forEach(c => {
        const cr = c.getBoundingClientRect();
        c.style.setProperty('--fx', `${Math.round(ar.left + ar.width / 2 - (cr.left + cr.width / 2))}px`);
        c.style.setProperty('--fy', `${Math.round(ar.top + ar.height / 2 - (cr.top + cr.height / 2))}px`);
      });
      box.onclick = revealAll;
      const order = items.map((_, i) => i).sort((x, y) => RARE[items[x].rar] - RARE[items[y].rar] || x - y);
      let at = 650 + cards.length * 80;
      for (const i of order) {
        const rare = RARE[items[i].rar], tell = rare >= 3 ? 1100 : rare >= 2 ? 520 : 0;
        if (tell) later(at, () => { cards[i].classList.add('tell'); emit('boxTell', { rare }); });
        at += tell;
        later(at, () => flipCard(i));
        at += rare >= 3 ? 900 : 380;
      }
    };

    // abre a caixa: encolhe (força), a tampa voa, sobe o facho de luz e as cartas saem (instant: tudo de uma vez, ao pular)
    const openIt = instant => {
      if (done) return;
      done = true; busy = true;
      steps.forEach(clearTimeout); steps.length = 0;
      const n = r.stars;
      cur = n; if (art) art.set(n); star(n, !instant); level(n); pips();
      const skip = $b('box-skip'); if (skip) skip.remove();
      const pop = () => {
        if (art) { art.open(); art.lid.classList.add('fly'); }
        pose('open');
        anim.classList.add('beam');
        flash(); ring('boom'); burst(n, 16 + n * 12); quake(n);
        if (n >= 3 && !out.dupHero) confetti();   // herói repetido: sem a festa toda
        emit('boxOpen', { n, hero: !!r.hero });
        msg(r.hero ? (out.dupHero ? 'Um herói saiu da caixa... mas você já tem!' : 'Um herói saiu da caixa!') : n >= 2 ? `Caixa ${'★'.repeat(n)}! Prêmios:` : 'Prêmios:');
        if (instant) deal(true); else later(420, () => deal(false));
        doLog();
        if (out.ready.length) d.refresh(false);   // mostra o botão de invocar
      };
      if (instant) pop();
      else { pose('anticip'); later(260, pop); }
    };

    // cada toque: a caixa sacode (as frestas acendem) e, no fim, sobe uma estrela ou não
    const attempt = () => {
      if (busy || done || tries >= BOX_TRIES) return;
      busy = true; tries++;
      pose('shake s' + cur);
      if (art) art.heat(1);
      ring('charge');
      msg('');   // depois do primeiro toque, a caixa e as estrelas contam a história sozinhas (sem textos de "subiu")
      emit('boxShake', { n: cur, i: tries });
      later(700, () => {
        const up = path[tries - 1];
        if (art) art.heat(0);
        ring('');
        if (up) {
          cur++;
          if (art) art.set(cur);
          star(cur, true); level(cur); pose('up');
          flash(); ring('boom'); burst(cur, 10 + cur * 8); quake(cur);
          emit('boxStar', { n: cur });
        } else {
          pose('fail');
          burst(cur, 8, true);
          emit('boxFail', { n: cur });
        }
        pips();
        if (tries >= BOX_TRIES) later(up ? 1000 : 750, () => openIt(false));
        else later(up ? 450 : 350, () => { busy = false; pose('idle'); });
      });
    };
    $b('box-stage').onclick = attempt;
    $b('box-skip-btn').onclick = e => { e.preventDefault(); e.stopPropagation(); openIt(true); };
  }

  // ---------- árvore de habilidades
  function canRaise(k, slot) {
    const h = C().owned[k];
    if (!h) return false;
    const r = h.r[slot];
    if (r >= 3) return false;
    if (slot === 'sup' && h.lvl < CHAMP_SUP_LVL[r]) return false;
    return points(h) >= CHAMP_RANK_COST[r];
  }
  function raise(arg) {
    const [k, slot] = String(arg).split(':');
    if (!canRaise(k, slot)) return;
    C().owned[k].r[slot]++;
    if (slot === 'sup' && C().owned[k].r.sup === 1) C().charge = C().charge || 0;
  }
  // redistribuir os pontos: só de dia
  function reset(k) {
    const h = C().owned[k];
    if (!h || S.horde.active) return;
    h.r = { p1: 0, p2: 0, act: 0, sup: 0 };
    if (cur() === k) C().charge = 0;
    addLog(`↩️ Pontos de ${CHAMPS[k].nome} devolvidos.`);
  }
  function pick(k) {
    const c = C();
    if (!c.owned[k] || S.horde.active || c.cur === k) return;
    c.cur = k; c.charge = 0; c.actT = 0;
    addLog(`${CHAMPS[k].icon} ${CHAMPS[k].nome} assumiu o posto no telhado.`);
    emit('champPick', { k });
  }

  // ---------- interface
  const pips = r => [0, 1, 2].map(i => (i < r ? '◆' : '◇')).join('');
  // retrato do herói: canvas com data-face, desenhado pela cena com o visual dele (paintFaces depois de pôr no DOM)
  const face = (k, size = 48, cls = '') => `<canvas class="champ-face ${cls}" data-face="${k}" width="${size}" height="${size}" aria-label="${CHAMPS[k].nome}"></canvas>`;
  // fragmentos: o retrato num hexágono partido em 6 fatias (uma por fragmento). have: quantas estão acesas;
  // fresh: as últimas `fresh` acabaram de chegar e brilham ao encaixar
  const HEX = [[50, 0], [93.3, 25], [93.3, 75], [50, 100], [6.7, 75], [6.7, 25]];
  const shards = (k, size, have, fresh = 0) => {
    const tris = HEX.map((p, i) => {
      const q = HEX[(i + 1) % 6], cls = i < have - fresh ? 'on' : i < have ? 'on new' : 'off';
      return `<polygon class="${cls}" style="--j:${i - (have - fresh)}" points="50,50 ${p} ${q}"/>`;
    }).join('');
    return `<div class="shard${have >= BOX.frags ? ' full' : ''}" style="--s:${size}px">${face(k, size)}<svg viewBox="0 0 100 100" aria-hidden="true">${tris}</svg></div>`;
  };
  // visual do herói com o traje alternativo equipado (skins de herói), se houver
  const heroLook = k => (typeof OSkins !== 'undefined' ? OSkins.heroLook(k, CHAMPS[k].look) : CHAMPS[k].look);
  function paintFaces(root) {
    if (!root || typeof Scene === 'undefined') return;
    root.querySelectorAll('canvas[data-face]').forEach(c => Scene.portrait(c, heroLook(c.dataset.face), true));
  }
  // prévia animada (js/demos.js) ao passar o mouse
  const demoAttr = (k, slot) => (typeof Demos !== 'undefined' ? Demos.attr(`ch:${k}:${slot}`) : '');
  const demoChips = k => {
    const T = CHAMPS[k];
    return `<div class="champ-demos"><span class="lvl">▶ Prévias:</span>${[['basic', '⚔️ Ataque básico'], ['act', `${T.skills.act.icon} ${T.skills.act.nome}`], ['sup', `${T.skills.sup.icon} ${T.skills.sup.nome}`]]
      .map(([s, l]) => `<span class="chip"${demoAttr(k, s)}>${l}</span>`).join('')}</div>`;
  };
  // ---------- árvore de habilidades (janela própria)
  // Estado de um nó: max (completo) · can (dá para aprender agora) · lvl (travado por nível) · poor (faltam pontos) · locked (herói bloqueado)
  function nodeState(k, s) {
    const h = C().owned[k];
    if (!h) return { st: 'locked', r: 0 };
    const r = h.r[s];
    if (r >= 3) return { st: 'max', r };
    const need = s === 'sup' ? CHAMP_SUP_LVL[r] : 0, cost = CHAMP_RANK_COST[r];
    if (need && h.lvl < need) return { st: 'lvl', r, need, cost };
    return { st: points(h) >= cost ? 'can' : 'poor', r, cost, missing: cost - points(h) };
  }
  const tile = (k, s, size = '') => {
    const sk = CHAMPS[k].skills[s], n = nodeState(k, s);
    const corner = n.st === 'lvl' ? `<span class="sk-badge lock">🔒 ${n.need}</span>`
      : n.st === 'can' || n.st === 'poor' ? `<span class="sk-badge ${n.st}">+${n.cost}</span>` : '';
    return `<span class="sk-tile ${n.st}${n.r ? ' learned' : ''} ${size}"><span class="sk-ico">${sk.icon}</span>${corner}</span>
      <span class="sk-pips">${[0, 1, 2].map(i => `<i class="${i < n.r ? 'on' : ''}"></i>`).join('')}</span>`;
  };
  // faixa compacta nos detalhes do herói: as 4 habilidades; clicar abre a árvore naquela habilidade
  function skillStrip(k) {
    const h = C().owned[k], free = h ? points(h) : 0, any = h && canSpend(k);
    return `<div class="sk-strip">
      ${['p1', 'p2', 'act', 'sup'].map(s => `<button class="sk-mini" data-act="champTree" data-k="${k}:${s}" title="${CHAMPS[k].skills[s].nome}">${tile(k, s, 'small')}</button>`).join('')}
      <button class="${any ? 'primary' : ''} sk-open" data-act="champTree" data-k="${k}">🌳 Árvore de habilidades${h && free ? ` <span class="sk-free">${free}</span>` : ''}</button>
    </div>`;
  }

  const TREE_POS = { sup: [50, 17], act: [50, 51], p1: [26, 82], p2: [74, 82] };   // % da área da árvore
  const TREE_LINKS = [['p1', 'act'], ['p2', 'act'], ['act', 'sup']];
  function openTree(k, slot) {
    const T = CHAMPS[k];
    let selS = slot && T.skills[slot] ? slot : 'p1';
    const val = v => (v == null ? '' : v);
    const grades = s => {
      const sk = T.skills[s], h = C().owned[k], r = h ? h.r[s] : 0;
      return [0, 1, 2].map(g => {
        const st = g < r ? 'done' : g === r ? 'next' : 'later';
        const need = s === 'sup' ? CHAMP_SUP_LVL[g] : 0;
        return `<li class="${st}"><span class="g-n">${g < r ? '✔' : g + 1}</span><span class="g-fx">${sk.fx(sk.v[g])}${s === 'act' ? ` · recarga ${sk.cd[g]}s` : s === 'sup' ? ` · recarga ${CHAMP_SUP_CD[g]}s (abates encurtam)` : ''}.</span>
          <span class="g-cost">${CHAMP_RANK_COST[g]} pt${need ? ` · nv. ${need}` : ''}</span></li>`;
      }).join('');
    };
    const body = () => {
      const h = C().owned[k], on = C().cur === k, free = h ? points(h) : 0;
      const sk = T.skills[selS], n = nodeState(k, selS);
      const lines = TREE_LINKS.map(([a, b]) => {
        const lit = h && h.r[a] > 0 && h.r[b] > 0 ? 'lit' : h && h.r[a] > 0 ? 'half' : '';
        return `<line class="${lit}" x1="${TREE_POS[a][0]}" y1="${TREE_POS[a][1]}" x2="${TREE_POS[b][0]}" y2="${TREE_POS[b][1]}"/>`;
      }).join('');
      const nodes = SKILL_SLOTS.map(s => `<button class="sk-node${s === selS ? ' sel' : ''}${s === 'sup' ? ' big' : ''}" data-opt="s:${s}" style="left:${TREE_POS[s][0]}%;top:${TREE_POS[s][1]}%">
          ${tile(k, s, s === 'sup' ? 'big' : '')}<span class="sk-name">${T.skills[s].nome}</span></button>`).join('');
      const why = !h ? '🔒 Invoque o herói para aprender'
        : n.st === 'max' ? '✔ Grau máximo'
        : n.st === 'lvl' ? `🔒 Precisa do nível ${n.need} (agora: ${h.lvl})`
        : n.st === 'poor' ? `Falta${n.missing > 1 ? 'm' : ''} ${n.missing} ponto${n.missing > 1 ? 's' : ''} (ganhe níveis)` : '';
      return `<div class="tree-wrap" style="--hc:rgb(${T.color})">
        <div class="tree-head">
          <div class="tree-portrait">${face(k, 84)}</div>
          <div class="tree-id">
            <div class="tree-name">${T.icon} ${T.nome}</div>
            ${h ? `<div class="lvl">nível ${h.lvl}${h.lvl >= CHAMP_MAX_LVL ? ' (máx.)' : ''}${on ? ' · ⭐ no telhado' : ''}</div>
              ${h.lvl < CHAMP_MAX_LVL ? `<div class="bar mini"><div style="width:${h.xp / xpNeed(h.lvl) * 100}%"></div></div><div class="lvl">XP ${fmt(h.xp)} / ${fmt(xpNeed(h.lvl))}</div>` : ''}`
              : `<div class="lvl">🔒 bloqueado · ${Math.min(BOX.frags, C().frags[k] || 0)}/${BOX.frags} fragmentos</div>`}
          </div>
          <div class="tree-points${free ? ' has' : ''}"><b>${free}</b><span>ponto${free === 1 ? '' : 's'} livre${free === 1 ? '' : 's'}</span></div>
        </div>
        <div class="tree-main">
          <div class="tree-area">
            <svg class="tree-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
            <span class="tree-tier t-sup">Suprema (S)</span><span class="tree-tier t-act">Ativa (A)</span><span class="tree-tier t-pas">Passivas</span>
            ${nodes}
          </div>
          <div class="tree-info">
            <div class="ti-head"><span class="ti-ico">${sk.icon}</span><div><b>${sk.nome}</b><div class="lvl">${SKILL_KIND[selS]} · grau ${n.r}/3</div></div></div>
            <ol class="ti-grades">${grades(selS)}</ol>
            ${n.st === 'can' ? `<button class="primary ti-buy" data-opt="up">Aprender grau ${n.r + 1} · ${n.cost} ponto${n.cost > 1 ? 's' : ''}</button>`
              : `<div class="ti-why ${n.st}">${why}</div>`}
            ${selS === 'act' || selS === 'sup' ? `<span class="chip ti-demo"${demoAttr(k, selS)}>▶ Ver prévia</span>` : ''}
          </div>
        </div>
        ${h ? `<div class="tree-foot">
          <button data-opt="pick" class="deploy${on ? ' on' : ''}" ${on || S.horde.active ? 'disabled' : ''} title="${on ? 'Este herói já está lutando no telhado' : S.horde.active ? 'Só dá para trocar de herói de dia' : 'Coloca este herói no telhado, ao lado do líder'}">${on ? '⭐ No telhado' : '⬆ Levar ao telhado'}</button>
          <button data-opt="reset" ${S.horde.active || !spent(h) ? 'disabled' : ''} title="Devolve todos os pontos (só de dia)">↩️ Redistribuir pontos</button>
          <span class="hint">Cada nível dá 1 ponto. Graus custam 1, 2 e 3 pontos; não dá para completar tudo (${CHAMP_MAX_LVL} pontos para ${SKILL_SLOTS.length * CHAMP_RANK_COST.reduce((a, b) => a + b, 0)}), então escolha.</span>
        </div>` : ''}
      </div>`;
    };
    const paint = () => queueMicrotask(() => paintFaces($('dialog-body')));
    openDialog({
      title: '🌳 Árvore de habilidades', plain: true, wide: true, cancel: 'Fechar', body,
      onMount: paint,
      onOpt: o => {
        if (o.startsWith('s:')) selS = o.slice(2);
        else if (o === 'up') { if (canRaise(k, selS)) { raise(`${k}:${selS}`); emit('skillUp', { r: C().owned[k].r[selS] }); } }
        else if (o === 'reset') reset(k);
        else if (o === 'pick') pick(k);
        paint();
      },
    });
  }

  function card(k) {
    const T = CHAMPS[k], h = C().owned[k];
    if (!h) {
      const f = Math.min(BOX.frags, C().frags[k] || 0), ready = f >= BOX.frags;
      return `<div class="row ${ready ? 'ready' : 'locked'} champ-row"><div class="main">
        <div class="champ-head"><div class="champ-portrait shardy"${demoAttr(k, 'basic')}>${shards(k, 60, f)}</div><div class="champ-id">
          <div class="title">${T.icon} ${T.nome} <span class="lvl">${f}/${BOX.frags} fragmentos${ready ? '' : ` · faltam ${BOX.frags - f}`}</span></div>
          <div class="desc">${T.desc}</div>
          ${ready ? `<button class="primary summon-btn" data-act="champSummon" data-k="${k}">✨ Invocar herói</button>`
            : T.season ? `<span class="lvl">🎃 Herói exclusivo do evento ${SEASONS[T.season].nome}</span>` : `<button class="cashbtn frag-btn" data-act="champFrag" data-k="${k}" ${fragBlock(k) ? 'disabled' : ''} title="${fragBlock(k) || `Compra 1 fragmento de ${T.nome}`}">🧩 Comprar fragmento · 💵 ${FRAG_COST}</button>`}
        </div></div>
        <div class="desc">${ready ? 'Fragmentos completos!' : T.season ? `Junte ${BOX.frags} fragmentos para invocar. Eles só saem das 🎃 Caixas de Abóbora, que os chefes deixam durante o evento.` : `Junte ${BOX.frags} fragmentos (caixas dos chefes, ou 1 por dia na Loja por 💵 ${FRAG_COST}) para invocar.`}</div>
        ${demoChips(k)}
        ${skillStrip(k)}
      </div></div>`;
    }
    const on = C().cur === k, free = points(h);
    const skills = skillStrip(k);
    return `<div class="row hero champ-row ${on ? 'active' : ''}"><div class="main">
        <div class="champ-head"><div class="champ-portrait"${demoAttr(k, 'basic')}>${face(k, 60)}</div><div class="champ-id">
          <div class="title">${T.icon} ${T.nome} <span class="lvl">nv. ${h.lvl}${h.lvl >= CHAMP_MAX_LVL ? ' (máx.)' : ''} · ${free} ponto(s) livre(s)</span></div>
          <div class="desc">${T.desc}</div>
          ${h.lvl < CHAMP_MAX_LVL ? `<div class="bar mini"><div style="width:${h.xp / xpNeed(h.lvl) * 100}%"></div></div>` : ''}
        </div></div>
        <div class="champ-btns">
          <button data-act="champPick" data-k="${k}" class="deploy${on ? ' on' : ''}" ${on || S.horde.active ? 'disabled' : ''} title="${on ? 'Este herói já está lutando no telhado' : S.horde.active ? 'Só dá para trocar de herói de dia' : 'Coloca este herói no telhado, ao lado do líder'}">${on ? '⭐ No telhado' : '⬆ Levar ao telhado'}</button>
          <button class="small" data-act="champReset" data-k="${k}" ${S.horde.active || !spent(h) ? 'disabled' : ''} title="Devolve todos os pontos (só de dia)">↩️ Redistribuir</button>
        </div>
        ${demoChips(k)}
        ${skills}
      </div></div>`;
  }

  // há algo para gastar os pontos deste herói?
  const canSpend = k => SKILL_SLOTS.some(s => canRaise(k, s));
  // herói escolhido na grade (só interface; começa no que está no telhado)
  let sel = null;
  const selected = () => {
    const c = C();
    if (sel && CHAMPS[sel]) return sel;
    return cur() || readyList()[0] || Object.keys(CHAMPS).find(k => c.owned[k]) || Object.keys(CHAMPS)[0];
  };

  let sig = '';
  function render() {
    const el = $('champ');
    renderFloat();
    renderHud();
    if (!el) return;
    const c = C(), nReady = readyList().length, pts = Object.keys(c.owned).some(canSpend);
    const tb = $('tb-herois');
    // aviso na aba: herói pronto para invocar (✨) ou pontos de habilidade para gastar (+); as caixas abrem pelo cenário
    if (tb && (nReady || pts)) { tb.textContent = nReady ? '✨' : '+'; tb.classList.add('gold'); }
    else if (tb) tb.classList.remove('gold');
    const sb = $('sb-campo');
    if (sb) { sb.textContent = nReady ? '✨' : pts ? '+' : ''; sb.classList.toggle('gold', !!(nReady || pts)); }
    renderSkins();
    const key = JSON.stringify([c.owned, c.cur, S.horde.active, c.frags, sel]);
    if (key === sig) return;
    sig = key;
    const keys = Object.keys(CHAMPS).filter(shown), owned = keys.filter(k => c.owned[k]), s = selected();
    // grade: liberados primeiro, depois os prontos para invocar, depois por fragmentos
    const order = [...owned, ...keys.filter(k => !c.owned[k]).sort((a, b) => (c.frags[b] || 0) - (c.frags[a] || 0))];
    const grid = order.map(k => {
      const T = CHAMPS[k], h = c.owned[k], f = Math.min(BOX.frags, c.frags[k] || 0), on = c.cur === k;
      const sub = h ? `nv. ${h.lvl}${canSpend(k) ? ' · <b class="cg-pts">+pontos</b>' : ''}` : f >= BOX.frags ? '<b class="cg-ready">✨ Invocar</b>' : `${f}/${BOX.frags} · faltam ${BOX.frags - f}`;
      return `<button class="cg-card${k === s ? ' sel' : ''}${h ? '' : f >= BOX.frags ? ' ready' : ' locked'}${on ? ' on' : ''}" data-act="champSel" data-k="${k}" title="${T.nome}">
        ${h ? face(k, 56) : shards(k, 56, f)}${on ? '<span class="cg-roof" title="No telhado">⭐</span>' : ''}
        <span class="cg-name">${T.icon} ${T.nome.split(',')[0]}</span><span class="cg-sub">${sub}</span></button>`;
    }).join('');
    el.innerHTML = `
      ${owned.length ? '' : `<p class="hint">⭐ O primeiro herói de campo vem na caixa da primeira evacuação: resista até o helicóptero chegar (onda ${EVAC_WAVE}) e embarque.</p>`}
      <div class="champ-grid">${grid}</div>
      <div class="champ-detail">${card(s)}</div>`;
    paintFaces(el);
  }

  // ---------- loja de skins (🏷️ Tampinhas): o texto das Tampinhas; as skins (armas e roupas) vêm de WSkins/OSkins
  let ksig = '';
  function renderSkins() {
    const el = $('skins-shop');
    if (!el) return;
    const caps = C().caps, key = String(caps);
    if (key !== ksig || !el.querySelector('.wsk-slot')) {
      ksig = key;
      el.innerHTML = `<p class="hint">As Tampinhas vêm das <b>caixas de herói</b>: toda caixa traz algumas (★ ${BOX.capsBy[1]}, ★★ ${BOX.capsBy[2]}, ★★★ ${BOX.capsBy[3]}).
          Cada <b>fragmento repetido</b> (de um herói que você já tem ou que já está pronto para invocar) vira <b>${BOX.caps} 🏷️</b>, e um
          <b>herói repetido</b> na ★★★ vira <b>${BOX.frags * BOX.caps} 🏷️</b>. Elas nunca se perdem, nem ao evacuar.</p>
        <h3>🔫 Armas do líder</h3>
        <p class="hint">Só visual: cores, detalhes, efeito do tiro e som. Dano, alcance e recarga não mudam. Uma skin equipada por arma; clique em ✔ Equipada para voltar à padrão.</p>
        <div class="wsk-slot"></div>`;
    }
    if (typeof WSkins !== 'undefined') WSkins.renderShop(el);
  }

  // ---------- caixa pulsando no cenário (e herói pronto para invocar): abre sem precisar ir à aba
  let fsig = '', nudgeT = 0;
  // fica em cima do abrigo, acima da cabeça do líder e do herói (coordenadas do cenário → posição na tela)
  const FLOAT_AT = { x: 45, y: 74 };
  let psig = '';
  function placeFloat(el) {
    const cv = $('scene');
    if (!cv || !cv.offsetWidth || typeof WORLD === 'undefined') return;
    const f = Scene.frac(FLOAT_AT.x, FLOAT_AT.y), x = cv.offsetLeft + f.fx * cv.offsetWidth, y = cv.offsetTop + f.fy * cv.offsetHeight;
    const key = `${x | 0},${y | 0}`;
    if (key === psig) return;
    psig = key;
    el.style.left = `${x}px`; el.style.top = `${y}px`;
  }
  function renderFloat() {
    const el = typeof document !== 'undefined' && $('box-float');
    if (!el) return;
    placeFloat(el);
    const bx = boxes(), n = bx.length, ready = readyList(), horde = S.horde.active;
    const lvs = bx.map(b => b.w), lv = n ? lvs[0] : 0;
    const key = JSON.stringify([n, ready, horde, lv, bx[0] && bx[0].k]);
    if (key === fsig) return;
    const grew = n > (+el.dataset.n || 0);
    fsig = key; el.dataset.n = n;
    el.classList.toggle('hidden', !n && !ready.length);
    const lvTip = `Nível = onda em que a caixa caiu (os prêmios seguem esse nível). ${n > 1 ? `Próximas: Nv. ${lvs.slice(1, 8).join(', ')}${n > 8 ? '...' : ''}` : ''}` +
      (n >= BOX_MAX ? ` · Limite de ${BOX_MAX} caixas guardadas: as próximas viram Tampinhas.` : n >= BOX_MAX - 5 ? ` · ${n}/${BOX_MAX} caixas guardadas (acima disso, viram Tampinhas).` : '');
    el.innerHTML = (n ? `<button class="bf-box${horde ? ' wait' : ''}" data-act="champFloat" title="${horde ? 'A caixa abre no fim da horda' : 'Clique para abrir'} · ${lvTip}">
        <span class="bf-ico">${typeof BoxArt !== 'undefined' ? BoxArt.img(bx[0] ? bx[0].k : 'chefe') : (bx[0] && bx[0].k === 'abobora' ? '🎃' : '📦')}</span>${n > 1 ? `<span class="bf-n${n >= BOX_MAX ? ' full' : ''}">${n >= BOX_MAX ? `${n}/${BOX_MAX}` : `×${n}`}</span>` : ''}<span class="bf-lv">Nv. ${lv}</span>
        <span class="bf-lbl">${horde ? 'depois da horda' : 'Abrir!'}</span></button>` : '') +
      ready.map(k => `<button class="bf-ready" data-act="champSummonFloat" data-k="${k}" title="Fragmentos completos!">
        <span class="bf-ico">${CHAMPS[k].icon}</span><span class="bf-lbl">${horde ? 'depois da horda' : '✨ Invocar'}</span></button>`).join('');
    if (grew) { const b = el.querySelector('.bf-box'); if (b) { b.classList.add('drop'); setTimeout(() => b.classList.remove('drop'), 900); } }
  }
  // ---------- HUD das habilidades no cenário: ativa (A) e suprema (S) com recarga circular, e lembrete de pontos
  let hsig = '', hprev = null;
  function placeHud(el) {
    const cv = $('scene');
    if (!cv || !cv.offsetWidth) return;
    el.style.left = `${cv.offsetLeft + 8}px`;
    el.style.top = `${cv.offsetTop + cv.offsetHeight - 8}px`;
  }
  const flash = (b, cls, ms) => { if (!b) return; b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls); setTimeout(() => b.classList.remove(cls), ms); };
  function renderHud() {
    const el = typeof document !== 'undefined' && $('skill-hud');
    if (!el) return;
    const k = cur();
    el.classList.toggle('hidden', !k);
    if (!k) { hsig = ''; hprev = null; return; }
    placeHud(el);
    const T = CHAMPS[k], h = me(), c = C(), horde = S.horde.active, ra = rank('act'), rs = rank('sup');
    const A = T.skills.act, Su = T.skills.sup, cd = ra ? A.cd[ra - 1] : 1;
    const actOk = !!ra && c.actT <= 0, supOk = !!rs && c.charge >= 1;
    const free = canSpend(k) ? points(h) : 0;
    const key = JSON.stringify([k, ra, rs, horde, free]);
    if (key !== hsig) {
      hsig = key; hprev = null;
      const day = horde ? '' : ' · só durante a horda';
      const tA = ra ? `${A.nome} (A) · ${A.fx(A.v[ra - 1])} · recarga ${cd}s${day}` : `Ativa: ${A.nome}, ainda não aprendida. Clique para abrir a árvore de habilidades.`;
      const tS = rs ? `${Su.nome} (S) · ${Su.fx(Su.v[rs - 1])} · recarga ${CHAMP_SUP_CD[rs - 1]}s, cada abate encurta${day}`
        : `Suprema: ${Su.nome}, ainda não aprendida (a partir do nível ${CHAMP_SUP_LVL[0]}). Clique para abrir a árvore de habilidades.`;
      el.style.setProperty('--hc', `rgb(${T.color})`);
      const q = t => t.replace(/"/g, '&quot;');
      el.innerHTML = `${free ? `<button class="sh-pts" data-act="champTree" data-k="${k}" title="${T.nome} tem pontos de habilidade para gastar">⭐ +${free} ponto${free > 1 ? 's' : ''}</button>` : ''}
        <div class="sh-row">
          <button class="sh-btn sh-act${ra ? '' : ' lock'}" data-act="${ra ? 'champActive' : 'champTree'}" data-k="${k}:act" title="${q(tA)}">
            <span class="sh-ico">${A.icon}</span><span class="sh-val"></span><b class="sh-key">A</b></button>
          <button class="sh-btn sh-sup${rs ? '' : ' lock'}" data-act="${rs ? 'champSupreme' : 'champTree'}" data-k="${k}:sup" title="${q(tS)}">
            <span class="sh-ico">${Su.icon}</span><span class="sh-val"></span><b class="sh-key">S</b></button>
        </div>`;
    }
    const a = el.querySelector('.sh-act'), s = el.querySelector('.sh-sup');
    const set = (b, p, txt, ok) => {
      b.style.setProperty('--p', p);
      b.querySelector('.sh-val').textContent = txt;
      b.classList.toggle('ready', ok && horde);
      b.classList.toggle('full', ok);
    };
    set(a, ra ? 1 - c.actT / cd : 0, !ra ? '🔒' : c.actT > 0 ? `${Math.ceil(c.actT)}` : '', actOk);
    set(s, rs ? Math.min(1, c.charge) : 0, !rs ? '🔒' : supOk ? '' : `${Math.ceil((1 - c.charge) * CHAMP_SUP_CD[rs - 1])}`, supOk);
    // voltou a ficar disponível durante a horda: o botão "pula"
    if (hprev && horde) {
      if (actOk && !hprev.act) flash(a, 'back', 800);
      if (supOk && !hprev.sup) flash(s, 'back', 800);
    }
    hprev = { act: actOk, sup: supOk };
  }
  // tentou usar e não deu (recarga, fora da horda...): o botão balança
  function hudNope(slot) {
    const b = typeof document !== 'undefined' && $('skill-hud') && $('skill-hud').querySelector(slot === 'sup' ? '.sh-sup' : '.sh-act');
    if (b) flash(b, 'nope', 400);
    return false;
  }

  // fim da horda com caixas guardadas: um balão chamando para abrir
  function nudge() {
    const el = typeof document !== 'undefined' && $('box-float');
    const n = boxes().length;
    if (!el || !n) return;
    fsig = ''; renderFloat();
    const b = el.querySelector('.bf-box');
    if (!b) return;
    clearTimeout(nudgeT);
    b.classList.add('nudge');
    const tip = document.createElement('span');
    tip.className = 'bf-tip';
    tip.textContent = n > 1 ? `Você tem ${n} caixas de herói! Clique para abrir` : 'Você ganhou uma caixa de herói! Clique para abrir';
    b.appendChild(tip);
    nudgeT = setTimeout(() => { b.classList.remove('nudge'); tip.remove(); }, 7000);
  }
  function floatClick() {
    if (S.horde.active) {   // durante a horda ela só pulsa: um "não" de leve
      const b = $('box-float') && $('box-float').querySelector('.bf-box');
      if (b) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); }
      return;
    }
    if (!modalOpen) openBox();
  }


  function buildUI() {
    Object.assign(actions, {
      champRaise: raise, champReset: reset, champPick: pick,
      champActive: () => useActive() || hudNope('act'), champSupreme: () => useSupreme() || hudNope('sup'), champOpen: () => openBox(),
      champSummon: k => summon(k),
      champFrag: k => buyFrag(k),
      champSel: k => { sel = k; },
      wskBuy: id => WSkins.buy(id),
      wskEquip: id => WSkins.equip(id),
      wskTest: id => WSkins.test(id),
      wskTab: w => WSkins.setTab(w),
      wskRar: r => WSkins.setRar(r),
      wskCat: c => WSkins.setCat(c),
      oskBuy: id => OSkins.buy(id),
      oskEquip: id => OSkins.equip(id),
      seasonPrize: () => Season.openPrize(),
      champTree: arg => { const [k, s] = String(arg).split(':'); openTree(k, s); },
      champFloat: () => floatClick(),
      champSummonFloat: k => { if (!S.horde.active && !modalOpen) summon(k); },
    });
  }

  return {
    blank, cur, tag: () => tag, val, slow, fury, grant, gainXp, useActive, useSupreme, hordeTick, onTowerHit, onKill, onWaveEnd,
    render, buildUI, hudNope, buyFrag, fragBlock, fragPicker, look: k => heroLook(k), rank, xpNeed, addBox, openBox, evacBox, rollBox, summon, isReady,
    canRaise, raise,
  };
})();
