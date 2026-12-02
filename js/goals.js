'use strict';

// Objetivos da cidade: ao chegar numa cidade, 3 metas opcionais são sorteadas. Cada uma cumprida vale
// +HOPE_GOAL de Esperança ao evacuar (ver hopeParts, em state.js). Valem para a cidade inteira: se o abrigo cair,
// as cumpridas continuam cumpridas e as que falharam podem ser tentadas de novo com o grupo novo.
// Contadores do abrigo atual ficam em S.gc (zeram quando o abrigo cai, junto com o resto do estado).
const Goals = (() => {
  const gc = () => S.gc || (S.gc = {});
  const c = k => gc()[k] || 0;
  // n: meta · txt: descrição · val: progresso atual · fail: falhou (até o abrigo cair) · evac: só conta na hora de evacuar
  const DEFS = {
    semPerdas: { icon: '🛡️', n: 15, txt: n => `Chegue à onda ${n} sem perder ninguém`, val: () => S.best, fail: () => c('lost') > 0 },
    chefes: { icon: '👹', n: 2, txt: n => `Derrote ${n} chefes`, val: () => S.bossKills || 0 },
    semDano: { icon: '🧱', n: 8, txt: n => `Termine ${n} ondas sem dano no muro`, val: () => c('flaw') },
    grupo: { icon: '👥', n: 20, txt: n => `Tenha ${n} sobreviventes no grupo`, val: () => c('peak') },
    lider: { icon: '🎯', n: 250, txt: n => `Abata ${n} zumbis com as armas do líder`, val: () => c('lkills') },
    exped: { icon: '🎒', n: 4, txt: n => `Volte de ${n} expedições`, val: () => c('exps') },
    airdrop: { icon: '📦', n: 2, txt: n => `Recupere ${n} airdrops`, val: () => c('drops') },
    noites: { icon: '🌙', n: 3, txt: n => `Sobreviva a ${n} noites especiais`, val: () => c('nights') },
    onda: { icon: '🌊', n: 25, txt: n => `Chegue à onda ${n}`, val: () => S.best },
    embarque: { icon: '🚁', n: 18, txt: n => `Evacue com ${n} sobreviventes ou mais`, val: () => S.survivors, evac: true },
    // só na primeira cidade (metas de ensino, fixas e curtas)
    obras: { icon: '🔨', n: 15, txt: n => `Construa ou melhore ${n} vezes`, val: () => c('builds') },
    chefe1: { icon: '👹', n: 1, txt: () => 'Derrote o chefe da onda 10', val: () => S.bossKills || 0 },
  };
  // a primeira cidade tem sempre as mesmas 3 metas, curtas e que ensinam o jogo; da cidade 2 em diante, sorteadas
  // (a meta de obras saiu: vasculhando sem parar, 15 obras saem no primeiro dia; fica só para saves que já a tinham)
  const FIRST = [{ k: 'grupo', n: 15 }, { k: 'exped', n: 2 }, { k: 'chefe1', n: 1 }];
  const POOL = Object.keys(DEFS).filter(k => k !== 'obras' && k !== 'chefe1');

  // sorteia as metas de uma cidade nova (ou de um save de antes dos objetivos)
  function roll() {
    if (S && S.meta && S.meta.city === 1) return FIRST.map(g => ({ ...g, done: false, failed: false }));
    const keys = POOL.slice().sort(() => Math.random() - 0.5).slice(0, GOAL_COUNT);
    return keys.map(k => ({ k, n: DEFS[k].n, done: false, failed: false }));
  }
  function list() {
    if (!S.goals) {
      S.goals = roll();
      if (!simulating) addLog(`🎯 Objetivos desta cidade: ${S.goals.map(g => `${DEFS[g.k].icon} ${DEFS[g.k].txt(g.n)}`).join(' · ')}. Cada um cumprido vale +${Math.round(HOPE_GOAL * 100)}% de ✨ Esperança ao evacuar.`);
    }
    return S.goals.filter(g => DEFS[g.k]);
  }
  const count = (k, n = 1) => { gc()[k] = c(k) + n; };

  // confere as metas (fim de onda, depois de abates, ao desenhar a aba). Avisa quem acabou de ser cumprida.
  function check() {
    if (!S || !S.meta) return;
    gc().peak = Math.max(c('peak'), S.survivors || 0);
    for (const g of list()) {
      const D = DEFS[g.k];
      if (g.done || D.evac) continue;
      if (D.fail && D.fail() && !g.failed) { g.failed = true; addLog(`🎯 Objetivo perdido neste abrigo: ${D.icon} ${D.txt(g.n)}.`, 'warn'); }
      if (!g.failed && D.val() >= g.n) {
        g.done = true;
        addLog(`🎯 Objetivo cumprido: ${D.icon} ${D.txt(g.n)}! +${Math.round(HOPE_GOAL * 100)}% de ✨ Esperança ao evacuar.`, 'good');
        emit('goalDone', { icon: D.icon, txt: D.txt(g.n) });
      }
    }
  }
  // quantos valem na Esperança agora (os de evacuação contam se a condição vale neste momento)
  const done = () => list().filter(g => g.done || (DEFS[g.k].evac && DEFS[g.k].val() >= g.n)).length;

  // o abrigo caiu: as metas da cidade continuam; quem falhou pode tentar de novo com o grupo novo
  function carry(goals) { return goals ? goals.map(g => ({ ...g, failed: false })) : null; }

  function html() {
    const rows = list().map(g => {
      const D = DEFS[g.k], v = Math.max(0, Math.min(g.n, D.val())), ok = g.done || (D.evac && v >= g.n);
      const st = ok ? '<b class="good-text">✔ cumprido</b>' : g.failed ? '<span class="bad-text">✖ falhou neste abrigo</span>' : `${fmt(v)}/${fmt(g.n)}`;
      return `<div class="goal${ok ? ' done' : g.failed ? ' failed' : ''}"><div class="stat"><span>${D.icon} ${D.txt(g.n)}</span><span>${st}</span></div>
        ${ok || g.failed ? '' : `<div class="bar"><div style="width:${(v / g.n) * 100}%"></div></div>`}${D.evac && !ok ? '<small class="hint">conta na hora de evacuar</small>' : ''}</div>`;
    }).join('');
    return `<h3>Objetivos desta cidade</h3><div class="goals card">${rows}
      <p class="hint">Cada objetivo cumprido vale <b>+${Math.round(HOPE_GOAL * 100)}% de ✨ Esperança</b> ao evacuar. Valem até a próxima evacuação, mesmo se o abrigo cair.</p></div>`;
  }

  // cartão compacto na coluna da esquerda (só na primeira cidade, antes da aba Evacuar): as metas com barra
  function mini() {
    const rows = list().map(g => {
      const D = DEFS[g.k], v = Math.max(0, Math.min(g.n, D.val())), ok = g.done || (!g.failed && !D.evac && v >= g.n);
      return `<div class="mg${ok ? ' done' : ''}"><span>${ok ? '✔' : D.icon} ${D.txt(g.n)}</span><span>${ok ? '' : `${fmt(v)}/${fmt(g.n)}`}</span>
        ${ok ? '' : `<div class="bar thin"><div style="width:${(v / g.n) * 100}%"></div></div>`}</div>`;
    }).join('');
    // o bônus fica na dica do mouse, para o título caber numa linha
    return `<div class="mg-head" title="Cada objetivo cumprido vale +${Math.round(HOPE_GOAL * 100)}% de ✨ Esperança ao evacuar">Objetivos da cidade</div>${rows}`;
  }

  return { DEFS, roll, list, check, count, done, carry, html, mini };
})();
