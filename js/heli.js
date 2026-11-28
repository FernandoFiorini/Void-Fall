'use strict';

// Resgate de helicóptero: a meta de cada cidade.
// Ao sobreviver à onda EVAC_WAVE, o helicóptero chega e fica sobre o telhado esperando HELI_STAY ondas. Se ninguém embarca,
// ele parte e volta HELI_BACK ondas depois. Só dá para evacuar com ele esperando.
// S.heli: null (ainda não veio) · { state: 'here', until: onda em que parte } · { state: 'away', back: onda em que volta }
// A lógica roda no fim de cada onda (waveEnd), também no progresso offline; a cena e os avisos ouvem o evento 'heli'.
const Heli = (() => {
  const here = () => !!(S.heli && S.heli.state === 'here');
  const away = () => !!(S.heli && S.heli.state === 'away');
  const arrive = (n, first) => {
    S.heli = { state: 'here', until: n + HELI_STAY };
    addLog(first ? `🚁 O helicóptero chegou! Ele espera em cima do abrigo até o fim da onda ${n + HELI_STAY}: evacue para levar a ✨ Esperança.`
      : `🚁 O helicóptero voltou! Ele espera até o fim da onda ${n + HELI_STAY}.`, 'good');
    emit('heli', { k: 'arrive', first, n, until: n + HELI_STAY });
  };

  // saves de antes do helicóptero (já passaram da onda 10): ele está esperando
  function sync() {
    if (!S.heli && S.best >= EVAC_WAVE && hopeGain() > 0) S.heli = { state: 'here', until: Math.max(S.best, S.wave - 1) + HELI_STAY };
  }

  // Marcos do resgate (só na primeira cidade, uma vez por save): no fim das ondas 3 e 7 o rádio da Aurora responde,
  // com um prêmio pequeno, para a pessoa ver que está avançando até o helicóptero
  const MARKS = [{ n: 3, res: { sucata: 30, municao: 20 }, caps: 8 }, { n: 7, res: { sucata: 60, municao: 40 }, caps: 13 }];
  const marksOn = () => S.meta.city === 1;
  const marksDone = () => (S.meta.marks || []).length;
  function mark(n) {
    if (!marksOn()) return;
    const i = MARKS.findIndex(m => m.n === n), M = MARKS[i];
    if (!M || (S.meta.marks || []).includes(n)) return;
    (S.meta.marks = S.meta.marks || []).push(n);
    for (const [r, v] of Object.entries(M.res)) S.res[r] += v;
    if (S.meta.champ) S.meta.champ.caps = (S.meta.champ.caps || 0) + M.caps;
    const txt = `${Object.entries(M.res).map(([r, v]) => `+${v} ${RES[r].icon}`).join(' ')} +${M.caps} 🏷️`;
    addLog(`📡 Marco do resgate ${i + 1}/${MARKS.length}: o rádio da Aurora respondeu! ${txt}. O helicóptero vem na onda ${EVAC_WAVE}.`, 'good');
    emit('heliMark', { i: i + 1, of: MARKS.length });
    if (!simulating && typeof toast === 'function') toast({ icon: '📡', label: `Marco do resgate ${i + 1}/${MARKS.length}`, name: 'O rádio da Aurora respondeu!', desc: `${txt} · o helicóptero vem na onda ${EVAC_WAVE}`, time: 6000 });
  }

  // fim da onda n
  function waveEnd(n) {
    mark(n);
    if (n < EVAC_WAVE || !hopeGain()) return;
    const h = S.heli;
    if (!h) { arrive(n, true); return; }
    if (h.state === 'here') {
      if (n >= h.until) {
        S.heli = { state: 'away', back: n + HELI_BACK };
        addLog(`🚁 Ninguém embarcou e o helicóptero partiu. Ele volta depois da onda ${n + HELI_BACK}.`, 'warn');
        emit('heli', { k: 'leave', n, back: n + HELI_BACK });
      } else if (n === h.until - 1) emit('heli', { k: 'last', n, until: h.until });
      return;
    }
    if (h.state === 'away' && n >= h.back) arrive(n, false);
  }

  // ---------- textos ----------
  const ondas = k => `${k} onda${k === 1 ? '' : 's'}`;
  // o que acontece com o helicóptero agora, numa frase curta
  // short: versão curta para o selo do topo (sem o "faltam N ondas")
  function status(short) {
    const h = S.heli, done = S.horde.active ? S.horde.n - 1 : S.wave - 1;
    if (here()) {
      const left = h.until - done;
      return left <= 1 ? `parte no fim ${S.horde.active ? 'desta' : 'da próxima'} onda!` : `parte depois da onda ${h.until}${short ? '' : ` (faltam ${ondas(left)})`}`;
    }
    if (away()) return `volta depois da onda ${h.back}`;
    return `onda ${EVAC_WAVE}${short ? '' : ` (faltam ${ondas(Math.max(1, EVAC_WAVE - Math.max(S.best, done)))})`}`;
  }
  // selo fixo no topo: a meta da cidade e a situação do resgate
  function pill() {
    if (!S || !S.meta) return { html: '', cls: '' };
    const city = S.meta.city || 1;
    if (here()) return { cls: 'here', html: `🚁 <span class="hp-name">Helicóptero ·</span> <span class="hp-st">${status(true)}</span> <b class="hp-go"><span class="hp-gl">Embarcar </span>+${hopeGain()} ✨</b>`,
      tip: `O helicóptero está em cima do abrigo e ${status()}. Clique para evacuar e levar a Esperança para a próxima cidade.` };
    if (away()) return { cls: 'away', html: `🚁 <span class="hp-name">Helicóptero</span> <span class="hp-st">${status(true)}</span><span class="hp-short">onda ${S.heli.back}</span>`,
      tip: 'Ninguém embarcou e o helicóptero foi embora. Ele volta para buscar vocês.' };
    // primeira cidade: os marcos do caminho (📡 1/2) ao lado
    const mk = marksOn() ? ` <span class="hp-mk" title="Marcos do resgate">📡 ${marksDone()}/${MARKS.length}</span>` : '';
    return { cls: 'wait', html: `🚁 <span class="hp-name">Cidade ${city} · resgate na</span> <span class="hp-st">${status(true)}</span><span class="hp-short">onda ${EVAC_WAVE}</span>${mk}`,
      tip: `A meta de cada cidade: sobreviver até o helicóptero chegar (${status()}) e evacuar levando ✨ Esperança.` +
        (marksOn() ? ` No caminho, o rádio da Aurora responde nas ondas ${MARKS.map(m => m.n).join(' e ')} com um prêmio (${marksDone()}/${MARKS.length} marcos).` : '') };
  }

  // o herói prometido pela caixa da Aurora (ícone e nome), se ainda faltar: a caixa da 1ª evacuação o completa
  const promisedHero = () => { const c = S.meta.champ, k = c && c.promised; return k && CHAMPS[k] && !c.owned[k] ? `${CHAMPS[k].icon} ${CHAMPS[k].nome}` : ''; };

  // o que você leva / o que fica (janelas de evacuação)
  function carryHtml(g) {
    const now = hopePct(), after = hopePct(S.meta.hopeTotal + g);
    return `<div class="carry">
      <div class="carry-col keep"><b>✔ Você leva</b>
        <span>✨ <b>+${g}</b> de Esperança (produção +${now}% → <b>+${after}%</b> para sempre)</span>
        <span>${!(S.meta.champ && S.meta.champ.gift) ? (promisedHero() ? `🎁 <b>${promisedHero()} completo</b>, na caixa do herói` : '🎁 <b>uma caixa com um herói de campo garantido</b>') : '🚁 <b>a Caixa do resgate ★★</b>, aberta na chegada'}</span>
        <span>🔬 pesquisas e 🧬 amostras</span>
        <span>🔫 armas do líder, 🦸 heróis e 💵 cash</span>
        <span>🏆 conquistas, recordes e skins</span>
      </div>
      <div class="carry-col lose"><b>Recomeça na cidade nova</b>
        <span>grupo, recursos e construções</span>
      </div>
    </div>`;
  }

  // primeira chegada na cidade: a janela grande
  function prompt() {
    if (S.heliShown || !hopeGain()) return;
    S.heliShown = true;
    const g = hopeGain(), cureNext = Endgame.CURE[Math.min(S.meta.cureStage || 0, Endgame.CURE.length - 1)];
    openDialog({
      title: `🚁 Cidade ${S.meta.city} concluída: o resgate chegou!`,
      body: `<p class="event-text">Vocês resistiram até a onda ${EVAC_WAVE}. O helicóptero da equipe Aurora está em cima do abrigo e pode levar o grupo para a <b>cidade ${S.meta.city + 1}</b>.</p>
        ${carryHtml(g)}
        <p class="hint">⏳ Ele espera até o fim da onda <b>${S.heli ? S.heli.until : EVAC_WAVE + HELI_STAY}</b>. Esperar rende mais Esperança a cada onda (e cada sobrevivente vivo e chefe derrotado aumenta o ganho), mas a cidade vai sendo tomada: cada onda deixa os zumbis ${Math.round(SIEGE_HP * 100)}% mais resistentes. Se ninguém embarcar, ele parte e só volta ${HELI_BACK} ondas depois.</p>
        ${!S.meta.cured ? `<p class="hint">🧬 A Cura só avança em cidades novas: a próxima etapa (${cureNext.nome}) exige a cidade ${cureNext.city}.</p>` : ''}`,
      buttons: [{ label: '🚁 Embarcar agora', cls: 'primary', onClick: () => evacuate() }],
      cancel: 'Esperar mais um pouco',
    });
  }

  // tela depois da evacuação: o resumo da cidade que ficou para trás e o que vem pela frente
  // sum: { city, best, kills, surv, bosses, goals, g, pct0, pct1 } · then: o que abrir depois (história, desafios)
  function cityDone(sum, then) {
    const row = (k, v) => `<div class="stat"><span>${k}</span><span>${v}</span></div>`;
    const cure = S.meta.cured ? null : Endgame.CURE[Math.min(S.meta.cureStage || 0, Endgame.CURE.length - 1)];
    openDialog({
      title: `🏁 Cidade ${sum.city} concluída!`,
      body: `<p class="event-text">O helicóptero decola e o abrigo fica para trás. Vocês sobreviveram a <b>${sum.best} ondas</b>.</p>
        <div class="card city-done">
          ${row('🌊 Melhor onda', sum.best)}
          ${row('🧟 Zumbis abatidos', fmt(sum.kills))}
          ${row('👥 Sobreviventes que embarcaram', sum.surv)}
          ${row('👹 Chefes derrotados', sum.bosses)}
          ${row('🎯 Objetivos da cidade', `${sum.goals}/${GOAL_COUNT}`)}
          ${row('✨ Esperança ganha', `<b>+${sum.g}</b>`)}
          ${row('📈 Produção permanente', `+${sum.pct0}% → <b>+${sum.pct1}%</b>`)}
        </div>
        ${sum.box ? `<div class="evac-box">${typeof BoxArt !== 'undefined' ? BoxArt.img(sum.box, sum.box === 'presente' ? 3 : 2, 'ba-ico evac-box-art') : '📦'}
          <div><b>${sum.box === 'presente' ? '🎁 Caixa misteriosa: um herói de campo garantido!' : '🚁 Caixa do resgate ★★'}</b>
          <small>${sum.box === 'presente' ? (sum.hero ? `Os fragmentos de ${sum.hero} se completaram: abra para recebê-lo.` : 'A equipe Aurora mandou o seu primeiro herói. Abra para conhecê-lo.') : 'Fragmentos de heróis, Tampinhas, recursos e amostras, pela cidade concluída.'}</small></div></div>` : ''}
        <h3>🗺️ Cidade ${S.meta.city}</h3>
        <p class="hint">Um abrigo novo, do zero, mas com a produção mais alta. A ameaça da cidade é um pouco maior, com objetivos novos e desafios opcionais que aumentam a Esperança. A meta é a mesma: resistir até o helicóptero voltar (onda ${EVAC_WAVE}).
        ${cure ? `<br>🧬 Cura: a próxima etapa (${cure.nome}) ${S.meta.city >= cure.city ? '<b>já pode ser pesquisada nesta cidade!</b>' : `exige a cidade ${cure.city}.`}` : ''}
        ${S.meta.hope > 0 ? `<br>✨ Você tem ${S.meta.hope} de Esperança para gastar em melhorias permanentes na aba Evacuar.` : ''}</p>`,
      // com a caixa: o botão abre a caixa e, quando ela fecha, segue para a cidade nova
      ...(sum.box ? {
        buttons: [{ label: '📦 Abrir a caixa', cls: 'primary', onClick: () => setTimeout(() => Champions.openBox(false, then), 0) }],
      } : { cancel: 'Seguir para a cidade nova', onClose: then }),
    });
  }

  // clique no helicóptero (cena ou selo do topo)
  function board() {
    if (here()) evacuate();
    else openTab('evacuacao');
  }

  // debug
  const dbgBest = () => { if (S.best < EVAC_WAVE) S.best = EVAC_WAVE; };
  function dbgArrive() { dbgBest(); S.heliShown = false; arrive(Math.max(S.best, EVAC_WAVE), true); }
  function dbgLast() { dbgBest(); if (!here()) arrive(Math.max(S.best, EVAC_WAVE), false); S.heli.until = Math.max(S.best, S.wave - 1) + 1; emit('heli', { k: 'last', n: S.heli.until - 1, until: S.heli.until }); }
  function dbgLeave() { dbgBest(); if (!here()) arrive(Math.max(S.best, EVAC_WAVE), false); waveEnd(S.heli.until); }

  return { here, away, sync, waveEnd, status, pill, prompt, carryHtml, cityDone, board, dbgArrive, dbgLast, dbgLeave };
})();
