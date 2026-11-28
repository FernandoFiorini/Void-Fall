'use strict';

// Eventos sazonais (lista SEASONS, em config.js). Valem pela data do computador do jogador, voltam todo ano e
// funcionam sem servidor. Durante o evento: zumbi temático na horda, moeda própria (só ganha jogando ao vivo),
// uma noite especial por cidade. Quando o evento acaba, a moeda que sobrou vira 🏷️ Tampinhas.
// Estado no save: S.meta.season = { id ('halloween-2026'), coin (moeda do evento), night (cidade que já teve a noite) }.
const Season = (() => {
  const FORCE_KEY = 'ultimoAbrigo.season';   // debug: 'halloween' força o evento, 'off' desliga, vazio segue a data
  let force = null;
  try { force = localStorage.getItem(FORCE_KEY) || null; } catch (e) { /* sem armazenamento */ }

  const md = d => (d.getMonth() + 1) * 100 + d.getDate();
  const inRange = (k, d) => { const s = SEASONS[k], a = s.de[0] * 100 + s.de[1], b = s.ate[0] * 100 + s.ate[1], x = md(d); return a <= b ? x >= a && x <= b : x >= a || x <= b; };
  // evento ativo agora (chave em SEASONS) ou null
  function current() {
    if (force === 'off') return null;
    if (force && SEASONS[force]) return force;
    const now = new Date();
    return Object.keys(SEASONS).find(k => !SEASONS[k].off && inRange(k, now)) || null;   // off: evento ainda em construção
  }
  // id do evento deste ano (um evento que cruza o ano novo conta pelo ano em que começou)
  // (só o pedaço depois da virada volta um ano: Natal em 03/01/2027 é natal-2026; forçado pelo debug em novembro, natal-2026 também)
  function idOf(k) { const d = new Date(), s = SEASONS[k], m = d.getMonth() + 1; const y = s.de[0] > s.ate[0] && m <= s.ate[0] ? d.getFullYear() - 1 : d.getFullYear(); return `${k}-${y}`; }
  const two = n => String(n).padStart(2, '0');
  const until = k => `${two(SEASONS[k].ate[1])}/${two(SEASONS[k].ate[0])}`;
  const fresh = id => ({ id, coin: 0, night: null, prog: {}, done: [], prize: null });
  const M = () => { const m = S.meta.season || (S.meta.season = fresh(null)); if (!m.prog) Object.assign(m, { prog: {}, done: [], prize: null }); return m; };
  // só o jogo ao vivo, com a tela aberta, rende a moeda (nunca o progresso offline nem a aba escondida)
  const live = () => !simulating && !(typeof document !== 'undefined' && document.hidden);

  // confere se o evento mudou: ao acabar, converte a moeda que sobrou em Tampinhas
  let lastK;
  function sync() {
    if (!S || !S.meta) return;
    const k = current(), id = k ? idOf(k) : null, m = M();
    if (m.id && m.id !== id) {
      const old = m.id.split('-')[0], S0 = SEASONS[old], coin = Math.floor(m.coin || 0), caps = Math.floor(coin / SEASON_CAPS);
      if (caps > 0 && S.meta.champ) S.meta.champ.caps = (S.meta.champ.caps || 0) + caps;
      if (coin > 0 && S0) {
        addLog(`${S0.icon} O evento ${S0.nome} acabou: ${coin} ${S0.coin.icon} ${S0.coin.nome} viraram ${caps} 🏷️ Tampinhas.`, 'good');
        if (typeof toast === 'function' && !simulating) toast({ icon: S0.icon, label: 'Fim do evento', name: `${S0.nome} acabou`, desc: `Seus ${coin} ${S0.coin.icon} ${S0.coin.nome} viraram ${caps} 🏷️ Tampinhas.` });
      }
      Object.assign(m, fresh(null));
    }
    if (id && m.id !== id) Object.assign(m, fresh(id));
    if (k !== lastK) {
      if (k && lastK !== undefined && !simulating) addLog(`${SEASONS[k].icon} Começou o evento ${SEASONS[k].nome}! Vai até ${until(k)}.`, 'good');
      lastK = k;
    }
  }

  // gasta a moeda do evento (Barraca); false se não tiver o suficiente
  function spend(n) {
    if (!current() || (M().coin || 0) < n) return false;
    M().coin -= n;
    return true;
  }
  function gain(n, x, y) {
    if (n <= 0) return;
    M().coin = (M().coin || 0) + n;
    const st = S.meta.stats; st.seasonCoin = (st.seasonCoin || 0) + n;
    emit('sample', { n, icon: SEASONS[current()].coin.icon, x, y });
  }
  // abate ao vivo: zumbi temático e chefes soltam a moeda (em dobro na noite especial)
  function onKill(z) {
    const k = current();
    if (!k || !live() || !S.horde.active) return;
    const s = SEASONS[k], Z = ZTYPES[z.type];
    let n = z.type === s.costume ? s.drop.costume : Z.boss ? s.drop.boss : 0;
    if (S.horde.event === s.night) n *= 2;
    if (n) gain(n, z.x, z.y - 22);
    if (z.type === s.costume) count('fantasiado');
    if (Z.boss) count('chefes');
  }

  // ---------- metas do evento ----------
  function count(key, n = 1) {
    const k = current();
    if (!k || !SEASONS[k].goals) return;
    const p = M().prog; p[key] = (p[key] || 0) + n;
    checkGoals();
  }
  function checkGoals() {
    const k = current(), s = k && SEASONS[k];
    if (!s || !s.goals) return;
    const m = M();
    m.prog.onda = Math.max(m.prog.onda || 0, S.best || 0);
    s.goals.forEach((g, i) => {
      if (m.done.includes(i) || (m.prog[g.k] || 0) < g.n) return;
      m.done.push(i);
      m.coin = (m.coin || 0) + g.coin;
      addLog(`${s.icon} Meta do evento cumprida: ${g.icon} ${g.txt(g.n)}! +${g.coin} ${s.coin.icon} ${s.coin.nome}.`, 'good');
      emit('seasonGoal', { icon: g.icon, txt: g.txt(g.n), coin: g.coin, all: m.done.length === s.goals.length });
    });
    // completou o evento: fica registrado no perfil (vale para todos os saves deste navegador) e libera o estilo de música do evento
    if (m.done.length === s.goals.length && typeof Profile !== 'undefined') {
      const p = Profile.get(); p.seasonWins = p.seasonWins || [];
      if (!p.seasonWins.includes(m.id)) { p.seasonWins.push(m.id); Profile.save(); }
    }
  }
  // títulos dos eventos completados (um por ano), como "🎃 Sobrevivente da Noite das Bruxas 2026"
  function titles() {
    if (typeof Profile === 'undefined' || !Settings.get('hwTitle')) return [];
    return (Profile.get().seasonWins || []).map(id => { const [k, y] = id.split('-'); return SEASONS[k] ? `${SEASONS[k].icon} Sobrevivente da ${SEASONS[k].nome} ${y}` : null; }).filter(Boolean);
  }
  // selo no menu principal: seu nome com os títulos e, se ligada, a moldura de abóboras
  function badgeHtml(name) {
    if (!completed('halloween')) return '';
    const t = titles(), frame = Settings.get('hwFrame');
    if (!t.length && !frame) return '';
    return `<div class="mm-badge${frame ? ' hw-frame' : ''}">${frame ? '<span class="fc tl">🎃</span><span class="fc tr">🎃</span><span class="fc bl">🦇</span><span class="fc br">🦇</span>' : ''}
      ${name ? `<b>${escHtml(name)}</b>` : ''}${t.map(x => `<small>${escHtml(x)}</small>`).join('')}</div>`;
  }
  // já completou este evento em algum ano (perfil): libera as recompensas permanentes, como o estilo de música
  const completed = k => typeof Profile !== 'undefined' && (Profile.get().seasonWins || []).some(id => id.split('-')[0] === k);
  const goalsDone = () => { const k = current(); return k && SEASONS[k].goals ? M().done.length === SEASONS[k].goals.length : false; };
  // prêmio final: uma skin lendária do evento (arma ou roupa) que você ainda não tem
  function prizeOptions() {
    const k = current();
    if (!k) return [];
    const w = WSkins.DEFS.filter(d => d.season === k && d.rar === 'lendaria' && !WSkins.owned(d.id)).map(d => ({ id: d.id, kind: 'w', nome: d.nome, sub: `${LWEAPONS[d.w].icon} ${LWEAPONS[d.w].nome}` }));
    const o = Object.values(OSkins.CATS).flat().filter(d => d.season === k && d.rar === 'lendaria' && !OSkins.owned(d.id)).map(d => ({ id: d.id, kind: 'o', nome: d.nome, sub: '🧍 Roupa do líder' }));
    return [...w, ...o];
  }
  function claimPrize(id) {
    const k = current(), m = M();
    if (!k || !goalsDone() || m.prize) return false;
    const opt = prizeOptions().find(o => o.id === id);
    if (opt) {
      if (opt.kind === 'w') { S.meta.wsk.own.push(id); WSkins.setEquip(WSkins.byId[id].w, id); }
      else { S.meta.osk.own.push(id); OSkins.equip(id, true); }
      m.prize = id;
      addLog(`${SEASONS[k].icon} Prêmio do evento: ${opt.nome} (${opt.sub}) é seu para sempre!`, 'good');
    } else {   // já tinha todas as lendárias: vira moeda
      m.prize = 'moeda'; m.coin += 180;
      addLog(`${SEASONS[k].icon} Prêmio do evento: você já tinha todas as lendárias, então ganhou ${180} ${SEASONS[k].coin.icon}.`, 'good');
    }
    return true;
  }
  // as metas na Barraca: progresso de cada uma e o botão do prêmio final
  function goalsHtml() {
    const k = current(), s = k && SEASONS[k];
    if (!s || !s.goals) return '';
    const m = M(); checkGoals();
    const rows = s.goals.map((g, i) => {
      const v = Math.min(g.n, m.prog[g.k] || 0), ok = m.done.includes(i);
      return `<div class="sg-row${ok ? ' done' : ''}"><span>${g.icon} ${g.txt(g.n)}</span><span class="sg-v">${ok ? '✔' : `${fmt(v)}/${fmt(g.n)}`} · +${g.coin} ${s.coin.icon}</span>
        ${ok ? '' : `<div class="bar"><div style="width:${(v / g.n) * 100}%"></div></div>`}</div>`;
    }).join('');
    const all = m.done.length === s.goals.length;
    const prize = m.prize ? `<p class="sg-prize got">🎁 Prêmio final resgatado: <b>${(WSkins.byId[m.prize] || OSkins.byId[m.prize] || { nome: `${180} ${s.coin.icon}` }).nome}</b></p>`
      : all ? `<button class="primary" data-act="seasonPrize">🎁 Escolher o prêmio final</button>`
      : `<p class="sg-prize">🎁 Cumpra as ${s.goals.length} metas para escolher uma <b>skin lendária do evento</b> de graça e liberar para sempre as recompensas do evento (estilo de música, filtros, decorações e mais, nas Configurações).</p>`;
    return `<div class="season-goals"><h3>🎯 Metas do evento (${m.done.length}/${s.goals.length})</h3>${rows}${prize}</div>`;
  }
  // abre a escolha do prêmio final (chamado pelo botão da Barraca)
  function openPrize() {
    const k = current();
    if (!k || !goalsDone() || M().prize) return;
    const opts = prizeOptions();
    if (!opts.length) { claimPrize(null); return; }
    // cada opção com a prévia: arma animada (com ▶ Testar para ver e ouvir o tiro) ou o boneco vestido, e a descrição
    const card = o => {
      const W = o.kind === 'w' ? WSkins.byId[o.id] : null, O = o.kind === 'o' ? OSkins.byId[o.id] : null;
      const prev = W ? `<canvas width="${WSkins.SW}" height="${WSkins.SH}" data-prize-w="${o.id}" aria-label="${o.nome}"></canvas>` : OSkins.previewHtml(O, 64);
      const info = W ? `<ul class="wsk-fx"><li>🎨 ${W.fx[0]}</li><li>💥 ${W.fx[1]}</li><li>🔊 ${W.fx[2]}</li></ul>` : `<p class="osk-desc">${O.desc}</p>`;
      return `<div class="wsk-card prize-card r-lendaria">${prev}
        <div class="wsk-id"><b>${o.nome}</b> <span class="wsk-rar">Lendária</span><small>${o.sub}</small></div>${info}
        <div class="wsk-btns">${W ? `<button class="small" data-act="wskTest" data-k="${o.id}">▶ Testar</button>` : ''}<button class="small primary" data-opt="${o.id}">🎁 Escolher esta</button></div></div>`;
    };
    openDialog({
      title: `🎁 Prêmio do evento ${SEASONS[k].nome}`, plain: true, wide: true, staticBody: true, cancel: 'Depois',
      body: `<p class="event-text">Você cumpriu todas as metas! Escolha <b>uma</b> skin lendária do evento. Ela é sua para sempre, mesmo depois do evento.</p>
        <div class="wsk-list prize-list">${opts.map(card).join('')}</div>`,
      onMount: () => {
        const box = document.getElementById('dialog-body');
        if (!box) return;
        box.querySelectorAll('canvas[data-prize-w]').forEach(c => WSkins.track(c, c.dataset.prizeW));
        OSkins.paintPreviews(box);
      },
      onOpt: (id, d) => { if (claimPrize(id)) { d.close(); if (typeof render === 'function') render(); } },
    });
  }
  // fim de onda ao vivo: a noite especial do evento sobrevivida conta para a meta
  if (typeof listeners !== 'undefined') listeners.push((t) => {
    const k = current();
    if (!k || !S || !S.meta) return;
    if (t === 'waveEnd' && S.horde.event === SEASONS[k].night) count('noite');
    if (t === 'waveEnd') checkGoals();
    if (t === 'goalDone') count('objetivos');
  });
  // fila da horda: parte dos zumbis comuns vem fantasiada (bem mais na noite especial). Saqueadores não.
  function modifyQueue(q, ev) {
    const k = current();
    if (!k || (ev && Endgame.EVENTS[ev] && Endgame.EVENTS[ev].humans)) return q;
    const s = SEASONS[k], rate = ev === s.night ? s.nightRate : s.costumeRate;
    return q.map(t => {
      if (t === 'normal' && Math.random() < rate) return s.costume;
      if (s.bosses && s.bosses[t] && Math.random() < s.bossRate) return s.bosses[t];   // chefe temático no lugar do base
      return t;
    });
  }
  // sorteio da noite: a noite especial do evento sai no máximo uma vez por cidade
  const cityKey = () => `${S.meta.worlds || 1}-${S.meta.city || 1}`;
  function rollNight(n) {
    const k = current();
    if (!k || !SEASONS[k].night) return null;
    const s = SEASONS[k];
    if (M().night === cityKey() || n < s.nightWave || bossCount(n) || Math.random() >= s.nightChance) return null;
    return s.night;
  }
  function onWaveStart(ev) { const k = current(); if (k && ev && ev === SEASONS[k].night) M().night = cityKey(); }

  function setForce(v) { force = v || null; try { if (force) localStorage.setItem(FORCE_KEY, force); else localStorage.removeItem(FORCE_KEY); } catch (e) { /* sem armazenamento */ } sync(); }
  // debug: termina o evento agora (converte a moeda como no fim de verdade)
  function endNow() { setForce('off'); }

  // selo no topo: ícone do evento, até quando vai e quanto da moeda você tem
  function pill() {
    const k = current();
    if (!k) return '';
    const s = SEASONS[k];
    return `<span title="Evento ${s.nome} até ${until(k)}. ${s.coin.nome} saem dos ${(s.costumePl || 'zumbis do evento').toLowerCase()} e dos chefes, só jogando ao vivo; no fim do evento, cada ${SEASON_CAPS} viram 1 🏷️ Tampinha.">${s.icon} <span class="sp-name">${s.nome}</span> até ${until(k)} · ${s.coin.icon} <b>${Math.floor(M().coin || 0)}</b></span>`;
  }

  return { current, idOf, until, sync, gain, spend, onKill, count, checkGoals, completed, titles, badgeHtml, goalsHtml, openPrize, claimPrize, prizeOptions, goalsDone, modifyQueue, rollNight, onWaveStart, setForce, endNow, pill, coin: () => Math.floor(M().coin || 0), forced: () => force };
})();
