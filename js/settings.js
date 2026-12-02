'use strict';

// Preferências do aparelho (áudio, visual, acessibilidade). Ficam fora do save:
// valem para este navegador e não viajam no código de exportação.
const Settings = (() => {
  const KEY = 'ultimoAbrigo.settings', OLD_AUDIO = 'ultimoAbrigo.audio';
  const DEF = {
    music: true, sfx: true, vol: 0.7, musicVol: 1, sfxVol: 1,
    musicStyle: 'synth',   // classic | synth | terror
    sceneStyle: 'auto',    // auto (segue a música) | classic | synth | terror
    speed2x: false,
    tips: true,            // dicas do tutorial
    guide: true,           // tutorial guiado das ondas 1 e 2 (só aparece uma vez)
    reduceFx: false, noShake: false, colorblind: false,
    vibrate: true,         // celular: vibrar em golpes fortes no muro, em cada chefe (assinatura própria) e na queda do abrigo
    vibrateGun: true,      // celular: cada arma do líder com a sua vibração ao atirar
    blood: true,           // sangue e mutilação (corpos se despedaçando)
    vfilter: 'none',       // filtro visual (js/vfilter.js): crt | sepia | noturna | sangue | camera
    // prêmios do evento de Halloween (valem para quem completou as metas do evento; Season.completed)
    hwPumpkins: true, hwLights: true, hwWebs: true,   // decoração do abrigo
    hwBat: true, hwCrow: true, hwPetCostume: true,    // pets enfeite e fantasias dos pets
    killFx: 'none',                                   // efeito de abate: none | morcegos | fantasma
    hwTitle: true, hwFrame: true,                     // título e moldura no menu e no Hall da Fama
    // prêmios do evento de Natal (Season.completed('natal'))
    xmGarland: true,                                  // guirlanda na porta e pisca-pisca do telhado ao muro
    xmReindeer: true, xmPenguin: true,                // pets enfeite: renazinha no telhado e pinguim no pátio
    xmTitle: true, xmFrame: true,                     // título e moldura de azevinho
  };
  const v = { ...DEF };
  // preferências de áudio da 1.01 e anteriores
  try { Object.assign(v, JSON.parse(localStorage.getItem(OLD_AUDIO) || '{}')); } catch (e) { /* sem armazenamento */ }
  try { Object.assign(v, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* sem armazenamento */ }
  const subs = [];
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };
  return {
    get: k => v[k],
    set(k, val) {
      if (v[k] === val) return;
      v[k] = val;
      persist();
      for (const f of subs) f(k, val);
    },
    on: f => subs.push(f),
  };
})();

const MUSIC_STYLES = {
  classic: { nome: 'Clássica', desc: 'Violões e pads suaves de dia, cordas tensas à noite' },
  synth:   { nome: 'Synthwave', desc: 'Sintetizadores dos anos 80: calmo de dia, darksynth à noite' },
  terror:  { nome: 'Terror', desc: 'Caixinha de música e drones de dia, batidas industriais e coração acelerado à noite' },
  // prêmio do evento de Halloween: só aparece para quem completou as metas do evento (Season.completed)
  bruxas:  { nome: '🎃 Caixinha Assombrada', desc: 'Caixinha Assombrada no menu e de dia, e o Órgão do Conde à noite (prêmio de quem completou o evento de Halloween; toca o ano todo)', season: 'halloween' },
  // prêmio do evento de Natal
  natal:   { nome: '🎄 Sinos de Natal', desc: 'Sinos do Abrigo no menu e de dia, e a versão com bumbo à noite (prêmio de quem completou o evento de Natal; toca o ano todo)', season: 'natal' },
};
// efeito de abate (prêmio do evento de Halloween): o que sai do zumbi comum quando ele morre
const KILL_FX = {
  none:     { nome: 'Nenhum', desc: 'O abate de sempre' },
  morcegos: { nome: '🦇 Revoada de morcegos', desc: 'O zumbi se desfaz numa revoada de morcegos que sobe e some', season: 'halloween' },
  fantasma: { nome: '👻 Fantasminha', desc: 'Um fantasminha de lençol sai do zumbi e sobe flutuando', season: 'halloween' },
  neve:     { nome: '❄️ Explosão de neve', desc: 'O zumbi se desfaz num punhado de flocos de neve que caem devagar', season: 'natal' },
};
const SCENE_STYLES = {
  auto:    { nome: 'Automático', desc: 'Combina com o estilo da música' },
  classic: { nome: 'Clássico', desc: 'Pôr do sol alaranjado' },
  synth:   { nome: 'Synthwave', desc: 'Céu roxo, sol listrado e neon' },
  terror:  { nome: 'Terror', desc: 'Céu cinzento, neblina constante' },
};
// estilo visual efetivo
const sceneStyle = () => {
  const s = Settings.get('sceneStyle');
  return s === 'auto' || !SCENE_STYLES[s] ? (MUSIC_STYLES[Settings.get('musicStyle')] ? Settings.get('musicStyle') : 'synth') : s;
};
// velocidade 2x só vale de dia
const fastOn = () => Settings.get('speed2x') && typeof S !== 'undefined' && S && !S.horde.active;

function applyBodyPrefs() {
  document.body.classList.toggle('cb', !!Settings.get('colorblind'));
  // calm: animações da interface na hora (pedido pelo sistema ou pela opção "Reduzir efeitos visuais")
  const sysCalm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.classList.toggle('calm', !!Settings.get('reduceFx') || sysCalm);
}

// ---------- janela de configurações ----------
function openSettings() {
  const inGame = typeof S !== 'undefined' && S && Slots.ready;   // também abre pelo menu principal, sem jogo carregado
  // opções de evento (season) só aparecem para quem completou aquele evento (ou se já estiverem escolhidas)
  // debug (🎃 Evento › Liberar músicas dos eventos): os estilos de música de prêmio aparecem sem completar o evento
  const dbgMusic = () => { try { return localStorage.getItem('ultimoAbrigo.dbgMusic') === '1'; } catch (e) { return false; } };
  const seg = (key, opts) => `<div class="segs">${Object.entries(opts).filter(([k, o]) => !o.season || Settings.get(key) === k || (typeof Season !== 'undefined' && Season.completed(o.season)) || (key === 'musicStyle' && dbgMusic())).map(([k, o]) => `
    <label class="seg" title="${o.desc}"><input type="radio" name="${key}" value="${k}" data-set="${key}" ${Settings.get(key) === k ? 'checked' : ''}><span>${o.nome}</span></label>`).join('')}</div>`;
  const check = (key, label, hint) => `
    <label class="opt"><input type="checkbox" data-set="${key}" ${Settings.get(key) ? 'checked' : ''}>
      <span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span></label>`;
  const range = (key, label) => `
    <label class="opt range"><span><b>${label}</b></span>
      <input type="range" min="0" max="100" data-set="${key}" value="${Math.round(Settings.get(key) * 100)}"><output>${Math.round(Settings.get(key) * 100)}%</output></label>`;

  const TABS = { game: '⏩ Jogo', visual: '🎨 Visual', audio: '🔊 Áudio', acess: '♿ Acessibilidade', data: '💾 Dados' };
  const cur = TABS[openSettings.tab] ? openSettings.tab : 'game';
  // durante o jogo, abrir as Configurações pausa (e despausa ao fechar, se foi ela que pausou)
  // e, ao fechar, retoma só se foi ela que pausou
  const ownPause = inGame && !paused && (togglePause(true, true), paused);
  const pane = (id, html) => `<div class="set-pane" data-pane="${id}"${id === cur ? '' : ' hidden'}>${html}</div>`;

  openDialog({
    title: '⚙️ Configurações',
    staticBody: true,
    wide: true,   // as 5 abas numa linha só
    plain: true,
    body: `
      <div class="tabs set-tabs cfg-tabs" role="tablist">${Object.entries(TABS).map(([id, nome]) => `
        <button class="tab${id === cur ? ' active' : ''}" role="tab" aria-selected="${id === cur}" data-tab="${id}">${nome}</button>`).join('')}
      </div>

      ${pane('game', `
      ${check('speed2x', 'Velocidade 2x durante o dia', 'Acelera produção e o tempo até a horda. Volta ao normal sozinho quando a horda chega.')}
      ${check('guide', 'Tutorial guiado', 'Nas duas primeiras ondas, pausa o jogo e mostra onde clicar, passo a passo. Aparece só na primeira vez.')}
      ${check('tips', 'Mostrar dicas', 'Os balões de dica do tutorial (canto da tela). Desligado, nenhuma dica aparece, em nenhum save.')}
      <div class="actions">
        <button data-cmd="guide">Rever tutorial guiado</button>
        ${inGame ? '<button data-cmd="tips">Rever dicas do tutorial</button>' : ''}
        <button data-cmd="keys">Atalhos</button>
      </div>`)}

      ${pane('visual', `
      ${inGame ? '<div class="actions"><button data-cmd="skins">Visual: skins e personagem</button></div>' : ''}
      <div class="opt-label">Estilo do cenário</div>
      ${seg('sceneStyle', SCENE_STYLES)}
      <div class="opt-label">Filtro visual</div>
      <div class="segs vf-segs">${Object.entries(VFILTERS).filter(([k, f]) => !f.season || VFilter.unlocked(k) || (typeof Season !== 'undefined' && Season.current() === f.season)).map(([k, f]) => { const ok = VFilter.unlocked(k); return `
        <label class="seg${ok ? '' : ' locked'}" title="${ok ? f.desc : '🔒 ' + VFilter.how(k)}"><input type="radio" name="vfilter" value="${k}" data-set="vfilter" ${VFilter.current() === k ? 'checked' : ''} ${ok ? '' : 'disabled'}><span>${ok ? f.icon : '🔒'} ${f.nome}</span></label>`; }).join('')}</div>
      <p class="hint"><span id="vf-desc">${VFILTERS[VFilter.current()].desc}.</span> Novos filtros são liberados ao encontrar a Cura: cada dificuldade vencida libera um.</p>
      ${check('blood', 'Sangue e mutilação', 'Sangue no cenário e zumbis se despedaçando ao morrer. Desligado, os zumbis só caem e os impactos levantam poeira.')}
      ${typeof Season !== 'undefined' && Season.completed('halloween') ? `
      <div class="opt-label">🎃 Prêmios do Halloween</div>
      <p class="hint">Você completou o evento Noite das Bruxas: estes enfeites são seus para sempre. Ligue e desligue cada um.</p>
      ${check('hwPumpkins', 'Abóboras no muro', 'Abóboras com vela em cima do muro, nos cantos do telhado e na porta')}
      ${check('hwLights', 'Varal de luzes', 'Lâmpadas laranja e roxas do telhado até o muro, piscando')}
      ${check('hwWebs', 'Teias e morcegos de papel', 'Teias nos cantos do abrigo e morcegos de papel pendurados no telhado')}
      ${check('hwBat', 'Morcego de estimação', 'Voa em volta do telhado, perto do líder (só enfeite)')}
      ${check('hwCrow', 'Corvo da lápide', 'Um corvo numa lápide no pátio, que dá pulinhos (só enfeite)')}
      ${check('hwPetCostume', 'Fantasias dos pets', 'Chapéu de bruxa no gato e capa de vampiro no pastor alemão, se você tiver')}
      ${check('hwTitle', 'Título do evento', 'Mostra "Sobrevivente da Noite das Bruxas" com o ano no menu e no Hall da Fama')}
      ${check('hwFrame', 'Moldura de abóboras', 'Moldura laranja com abóboras e morcegos em volta do seu nome no menu')}
` : ''}
      ${typeof Season !== 'undefined' && Season.completed('natal') ? `
      <div class="opt-label">🎄 Prêmios do Natal</div>
      <p class="hint">Você completou o evento de Natal: estes enfeites são seus para sempre. Ligue e desligue cada um.</p>
      ${check('xmGarland', 'Guirlanda e pisca-pisca', 'Guirlanda na porta do abrigo e um varal de luzes coloridas do telhado até o muro')}
      ${check('xmReindeer', 'Renazinha', 'Uma rena pequena no telhado, com o nariz piscando (só enfeite)')}
      ${check('xmPenguin', 'Pinguim', 'Um pinguim de gorrinho andando pelo pátio (só enfeite)')}
      ${check('xmTitle', 'Título do evento', 'Mostra "Sobrevivente do Natal" com o ano no menu e no Hall da Fama')}
      ${check('xmFrame', 'Moldura de azevinho', 'Moldura verde e vermelha em volta do seu nome no menu (no lugar da de abóboras)')}` : ''}
      ${typeof Season !== 'undefined' && (Season.completed('halloween') || Season.completed('natal')) ? `
      <div class="opt-label">Efeito de abate</div>
      ${seg('killFx', KILL_FX)}` : ''}
`)}

      ${pane('acess', `
      ${check('reduceFx', 'Reduzir efeitos visuais', 'Menos partículas, fumaça e clarões, e as janelas e números da interface sem animação')}
      ${check('noShake', 'Desligar tremor de tela')}
      ${typeof Mobile !== 'undefined' && Mobile.on() ? check('vibrate', 'Vibrar com o muro e os chefes (cada chefe do seu jeito)') + check('vibrateGun', 'Vibrar ao atirar (cada arma do seu jeito)') : ''}
      ${check('colorblind', 'Cores para daltonismo', 'Troca verde e vermelho por azul e laranja nos avisos')}`)}

      ${pane('audio', `
      ${check('music', 'Música')}
      ${check('sfx', 'Efeitos sonoros')}
      ${range('vol', 'Volume geral')}
      ${range('musicVol', 'Volume da música')}
      ${range('sfxVol', 'Volume dos efeitos')}
      <div class="opt-label">Estilo musical</div>
      ${seg('musicStyle', MUSIC_STYLES)}
      <p class="hint" id="style-desc">${MUSIC_STYLES[Settings.get('musicStyle')].desc}</p>`)}

      ${pane('data', !inGame ? `<p class="hint">O progresso é salvo automaticamente neste navegador. Abra um jogo para exportar ou importar um código de progresso.</p>
      <div class="actions"><button data-cmd="bug">Reportar bug</button></div>` : `
      <p class="hint">O progresso é salvo automaticamente neste navegador, no <b>espaço ${Slots.cur}</b> (${escHtml(S.meta.player)}). Exporte um código para guardar uma cópia ou levar o jogo para outro aparelho.</p>
      <div class="actions">
        <button data-cmd="save">Salvar agora</button>
        <button data-cmd="export">Exportar progresso</button>
        <button data-cmd="import">Importar progresso</button>
        <button data-cmd="menu">☰ Menu principal</button>
        <button data-cmd="bug">Reportar bug</button>
      </div>`)}`,
    cancel: 'Fechar',
    onEnd: () => { if (ownPause && paused) togglePause(false, true); },
    onMount: () => {
      const body = $('dialog-body');
      body.querySelector('.set-tabs').addEventListener('click', e => {
        const t = e.target.closest('[data-tab]');
        if (!t) return;
        openSettings.tab = t.dataset.tab;
        for (const b of body.querySelectorAll('[data-tab]')) {
          const on = b === t;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on);
        }
        for (const p of body.querySelectorAll('[data-pane]')) p.hidden = p.dataset.pane !== t.dataset.tab;
      });
      body.addEventListener('input', e => {
        const el = e.target, k = el.dataset.set;
        if (!k) return;
        if (el.type === 'range') { Settings.set(k, el.value / 100); el.nextElementSibling.textContent = el.value + '%'; }
      });
      body.addEventListener('change', e => {
        const el = e.target, k = el.dataset.set;
        if (!k) return;
        if (el.type === 'checkbox') Settings.set(k, el.checked);
        else if (el.type === 'radio') Settings.set(k, el.value);
        if (k === 'musicStyle') $('style-desc').textContent = MUSIC_STYLES[el.value].desc;
        if (k === 'vfilter') $('vf-desc').textContent = VFILTERS[el.value].desc + '.';
        if (inGame) render();
      });
      body.addEventListener('click', e => {
        const b = e.target.closest('[data-cmd]');
        if (!b) return;
        const cmd = b.dataset.cmd;
        if (cmd === 'save') {
          const ok = save();
          toast(ok
            ? { icon: '💾', label: 'Progresso', name: 'Jogo salvo', desc: `Espaço ${Slots.cur} · ${new Date().toLocaleTimeString('pt-BR')}`, time: 2500 }
            : { icon: '⚠️', label: 'Progresso', name: 'Não foi possível salvar', desc: 'O armazenamento do navegador está cheio ou bloqueado.', time: 4000 });
        }
        else if (cmd === 'export') showExport();
        else if (cmd === 'import') showImport();
        else if (cmd === 'keys') showShortcuts();
        else if (cmd === 'skins') showSkins();
        else if (cmd === 'menu') Slots.toMenu();
        else if (cmd === 'bug') BugReport.open();
        else if (cmd === 'guide') {
          Guide.reset();
          b.textContent = '✓ O guia volta no próximo jogo novo';
          b.disabled = true;
          const cb = body.querySelector('[data-set="guide"]');
          if (cb) cb.checked = true;
          if (inGame) addLog('🎓 O tutorial guiado vai aparecer de novo nas primeiras ondas de um jogo novo.');
        }
        else if (cmd === 'tips') { Settings.set('tips', true); Tutorial.reset(); addLog('💡 As dicas do tutorial vão aparecer de novo.'); dialogEsc(); }
      });
    },
  });
}
