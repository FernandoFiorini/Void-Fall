'use strict';

// Tutorial curto: dicas que aparecem uma vez, quando a situação pede.
const Tutorial = (() => {
  // when: quando a dica pode aparecer · tab: aba sugerida
  const TIPS = [
    { id: 'equipe', icon: '👥', title: 'Seu grupo', tab: 'equipe', when: () => true,
      text: 'Dê uma função a cada sobrevivente na aba <b>Equipe</b>: forrageiros 🌾 fazem comida, coletores 🔧 juntam sucata.' },
    { id: 'noite', icon: '🌙', title: 'A horda chegou', when: () => S.horde.active,
      text: () => 'Mire e clique nos zumbis para atirar. ' + (Unlocks.job('guarda')
        ? 'Os guardas atiram sozinhos enquanto houver munição.'
        : '<b>Nas primeiras noites, a defesa é você.</b>') },
    { id: 'dia', icon: '🌙', title: 'Só de dia', when: () => dayOnly() && S.horde.active,
      text: () => `No ${D().nome}, <b>recrutar e vasculhar só funcionam de dia</b>, com até ${D().recruitDay} recruta(s) por dia.` },
    // desbloqueios (um aviso por função ou aba nova)
    { id: 'u-guarda', icon: '🛡️', title: 'Guardas liberados', tab: 'equipe', when: () => !S.horde.active && Unlocks.job('guarda'),
      text: '🛡️ <b>Guardas</b> atiram sozinhos. Cada tiro gasta 1 munição.' },
    { id: 'u-armeiro', icon: '⚙️', title: 'Armeiros e médicos', tab: 'equipe', when: () => !S.horde.active && Unlocks.job('armeiro'),
      text: '<b>Armeiros</b> ⚙️ fazem munição com sucata. <b>Médicos</b> ⚕️ fazem remédios 💊, que salvam vidas.' },
    { id: 'u-pesquisa', icon: '🧪', title: 'Pesquisa', tab: 'pesquisa', when: () => !S.horde.active && Unlocks.tab('pesquisa'),
      text: 'Construa um 🧪 <b>Laboratório</b> e contrate <b>cientistas</b> para pesquisar melhorias permanentes.' },
    { id: 'u-torres', icon: '🗼', title: 'Torres de vigia', tab: 'construir', when: () => !S.horde.active && !buildLocked('torre'),
      text: 'As <b>torres</b> atiram sozinhas, sem gastar munição. Pagam só uma manutenção por horda.' },
    { id: 'u-distritos', icon: '🏴', title: 'Distritos', tab: 'cidade', when: () => !S.horde.active && Unlocks.tab('distritos') && !hasMod('semexp'),
      text: 'Em <b>Cidade › Distritos</b>, mande esquadrões libertar partes da cidade e ganhe bônus.' },
    { id: 'airdrop', icon: '🪂', title: 'Airdrop!', when: () => S.horde.active && S.horde.drop && S.horde.drop.st === 'ground' && !S.horde.drop.r,
      text: '🪂 <b>Clique na caixa</b> para buscar. Dê cobertura: os zumbis vão atrás de quem for.' },
    { id: 'armas', icon: '🔫', title: 'Armas do líder', tab: 'armas', when: () => !S.horde.active && Unlocks.tab('armas'),
      text: '🔫 Compre armas que ficam para sempre. Leve até 3 por noite e troque entre elas durante a horda.' },
    { id: 'vasculhar', icon: '🔍', title: 'Mãos à obra', when: () => seen('equipe'),
      text: 'Use <b>Vasculhar</b> para juntar comida e sucata.' },
    { id: 'construir', icon: '🏗️', title: 'Construa', tab: 'construir', when: () => S.res.sucata >= 25,
      text: 'Construa para crescer: ⛺ mais gente, 🧱 muro mais forte, 🥬 🛠️ mais produção.' },
    // aviso único, logo no começo: os atalhos não aparecem na tela, só nesta lista (só no PC; o celular não tem teclado)
    { id: 'atalhos', icon: '⌨️', title: 'Atalhos de teclado', when: () => seen('construir') && !S.horde.active && !Mobile.on(),
      text: 'Quase tudo no jogo tem atalho de teclado. Veja a lista em <b>Atalhos</b>, no rodapé, ou aperte <b>(H)</b>.' },
    { id: 'comida', icon: '🥫', title: 'Comida no vermelho', tab: 'equipe', when: () => rates().comida < 0 && S.res.comida < 40,
      text: 'O grupo come mais do que produz. Coloque mais forrageiros 🌾 antes que a comida acabe.' },
    { id: 'muro', icon: '🧱', title: 'Muro danificado', when: () => !S.horde.active && S.wallHp < maxWall() * 0.6,
      text: 'Use <b>Reparar muro</b> para consertar (custa sucata).' },
    { id: 'expedicoes', icon: '🎒', title: 'Expedições', tab: 'cidade', when: () => !S.horde.active && Unlocks.tab('cidade') && !hasMod('semexp'),
      text: 'Na aba <b>Cidade</b>, mande ociosos buscar suprimentos. Cada um corre o risco de não voltar.' },
    { id: 'backup', icon: '💾', title: 'Guarde seu progresso', when: () => S.best >= 5,
      text: 'O jogo salva sozinho. Use <b>Exportar</b>, em Configurações › Dados, para levar o save a outro aparelho.' },
    { id: 'evacuar', icon: '🚁', title: 'Evacuação liberada', tab: 'evacuacao', when: () => S.best >= EVAC_WAVE,
      text: 'Agora você pode evacuar: recomece numa cidade nova, mas leve ✨ <b>Esperança</b>, que dá bônus para sempre.' },
  ];
  const TAB_NAMES = { equipe: 'Equipe', construir: 'Construir', cidade: 'Cidade', armas: 'Armas', pesquisa: 'Pesquisa', evacuacao: 'Evacuar' };

  const T = () => S.meta.tutorial || (S.meta.tutorial = {});
  const seen = id => !!T()[id];
  let cur = null, wait = 2;

  // a dica ocupa o quadro inteiro do canto de baixo (o primeiro card, das informações do grupo), sem sobrar borda;
  // se ele não estiver visível (tela estreita), fica no canto da tela, como antes
  function place() {
    const box = $('tip'), card = document.querySelector('.strip .card');
    const r = card && card.offsetParent ? card.getBoundingClientRect() : null;
    const ok = r && r.width >= 200 && r.height >= 120;
    box.classList.toggle('docked', !!ok);
    if (!ok) { box.style.left = box.style.top = box.style.width = box.style.height = ''; return; }
    box.style.left = `${r.left}px`; box.style.top = `${r.top}px`;
    box.style.width = `${r.width}px`; box.style.height = `${r.height}px`;
  }
  addEventListener('resize', () => { if (cur) place(); });

  function show(tip) {
    cur = tip;
    const box = $('tip');
    box.innerHTML = `
      <div class="tip-icon">${tip.icon}</div>
      <div class="tip-body">
        <div class="tip-label">Dica</div>
        <div class="tip-title">${plainIcons(tip.title)}</div>
        <div class="tip-text">${plainIcons(typeof tip.text === 'function' ? tip.text() : tip.text)}</div>
        <div class="tip-actions">
          ${tip.tab ? `<button data-tip="tab">Abrir ${TAB_NAMES[tip.tab]}</button>` : ''}
          <button class="primary" data-tip="ok">Entendi</button>
          <button class="link" data-tip="skip">Pular tutorial</button>
        </div>
      </div>`;
    highlight(box.querySelector('.tip-text'));
    place();
    box.classList.remove('hidden');
  }

  function dismiss(all) {
    if (cur) T()[cur.id] = 1;
    if (all) T().off = true;
    cur = null;
    wait = 4;
    $('tip').classList.add('hidden');
  }

  function setup() {
    $('tip').addEventListener('click', e => {
      const b = e.target.closest('[data-tip]');
      if (!b) return;
      if (b.dataset.tip === 'tab' && cur) openTab(cur.tab);
      dismiss(b.dataset.tip === 'skip');
    });
  }

  // chamado junto com o render (~7x por segundo)
  function update(dt) {
    // dicas desligadas: no tutorial ("Pular tutorial", só neste save) ou nas Configurações (todos os saves)
    if (T().off || !Settings.get('tips')) { if (cur) { cur = null; $('tip').classList.add('hidden'); } return; }
    // o tutorial guiado está explicando: nenhuma dica solta por cima dele
    if (typeof Guide !== 'undefined' && Guide.active()) { if (cur) { cur = null; $('tip').classList.add('hidden'); } return; }
    if (cur) place();   // o quadro muda de tamanho com o layout
    if (cur || awaitingChoice || modalOpen) return;
    wait -= dt;
    if (wait > 0) return;
    const tip = TIPS.find(t => !seen(t.id) && t.when());
    if (tip) show(tip);
  }

  // Ao recomeçar do zero, o tutorial volta a valer
  const reset = () => { S.meta.tutorial = {}; if (cur) { cur = null; $('tip').classList.add('hidden'); } };

  return { setup, update, reset };
})();

// ---------- atalhos de teclado ----------
const SHORTCUTS = [
  ['1 – 8', 'Trocar de aba, na ordem em que aparecem (nas janelas, escolher a opção com o mesmo número)'],
  ['9', 'Conquistas'],
  ['0', 'Loja'],
  ['Q W E', 'Trocar de arma durante a horda (ou a roda do mouse)'],
  ['A', 'Habilidade ativa do herói de campo (durante a horda)'],
  ['S', 'Suprema do herói de campo (quando a barra estiver cheia)'],
  ['Clique', 'Atirar durante a horda (segure para as armas automáticas)'],
  ['Espaço', 'Pausar / continuar'],
  ['V', 'Vasculhar'],
  ['R', 'Recarregar a arma durante a horda (de dia, recrutar)'],
  ['G', 'Recrutar'],
  ['C', 'Consertar o muro'],
  ['F', 'Velocidade 2x de dia (liga / desliga)'],
  ['M', 'Ligar / desligar todo o som'],
  ['O', 'Abrir o comerciante (quando ele estiver no abrigo)'],
  ['K', 'Visual: trocar as skins das armas e do personagem'],
  ['B', 'Bestiário e Glossário: fichas dos inimigos e fraquezas descobertas'],
  ['H ou ?', 'Mostrar esta lista'],
  ['Esc', 'Fechar janela'],
];

function showShortcuts() {
  openDialog({
    title: '⌨️ Atalhos de teclado',
    // teclas no formato (R), (1), (Q)...
    body: `<table class="keys">${SHORTCUTS.map(([k, d]) => `<tr><td>${k.split(' ').map(x => ['ou', 'e', '–'].includes(x) ? x : `<b class="hk">(${x})</b>`).join(' ')}</td><td>${d}</td></tr>`).join('')}</table>`,
    cancel: 'Fechar',
  });
}

// ---------- pausa ----------
// A pausa é para sair da frente do jogo, não para planejar com o tempo parado: sem limite de tempo, em todas as
// dificuldades, e pausado nada que mude a partida responde (body.is-paused no CSS desliga os cliques). Continuam
// livres o que é só de olhar ou cosmético: Bestiário, Visual (skins), Conquistas, a parte de skins da Loja,
// Configurações, Menu e Atalhos. No teclado: continuar, Atalhos, som, Esc, Bestiário (B), Visual (K),
// Conquistas (9) e Loja (0).
const PAUSE_KEYS = [' ', 'h', '?', 'm', 'escape', 'b', 'k', '9', '0'];
// ações que não mudam a partida: resgatar conquistas e comprar, equipar e testar skins (armas e roupas)
const PAUSE_FREE = ['claim', 'claimAll', 'wskBuy', 'wskEquip', 'wskTest', 'wskTab', 'wskRar', 'wskCat', 'oskBuy', 'oskEquip', 'lwSkin'];

// quiet: sem mensagem no registro (pausa automática das Configurações)
function togglePause(force, quiet) {
  const want = force ?? !paused;
  if (want === paused) return;
  paused = want;
  document.body.classList.toggle('is-paused', paused);
  if (!quiet) addLog(paused ? '⏸ Jogo pausado.' : '▶ Jogo retomado.');
  render();
}

// chamado no render: texto do aviso de pausa
function pauseTick() {
  const badge = $('pause-badge');
  if (!badge || !paused || badge.querySelector('.pb-head')) return;
  badge.innerHTML = '<span class="pb-head">⏸ PAUSADO</span><small class="pb-sub">Tudo parado. Clique para continuar.</small>';
}

// pausado: nenhuma ação da partida funciona, mesmo por algum caminho que escape do CSS (o aviso de pausa treme)
function lockWhilePaused() {
  for (const n of Object.keys(actions)) {
    const f = actions[n];
    if (typeof f !== 'function' || f.locked || PAUSE_FREE.includes(n)) continue;
    actions[n] = Object.assign((...a) => {
      if (!paused) return f(...a);
      const b = $('pause-badge');
      if (b) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); }
    }, { locked: true });
  }
}

let lastNope = 0;   // evita repetir o aviso de botão indisponível
function setupKeys() {
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    if (e.key === 'Escape') { if (dialogEsc()) e.preventDefault(); return; }
    const k = e.key.toLowerCase();
    // pausado: só continuar, Atalhos e som (o resto do jogo não responde)
    if (paused && !modalOpen && !PAUSE_KEYS.includes(k)) {
      const b = $('pause-badge');
      if (b && !e.repeat) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); }
      return;
    }
    // nas janelas, os números escolhem as opções na ordem (1 = a primeira)
    if (modalOpen && /^[0-9]$/.test(k)) {
      const b = document.querySelector(`#dialog:not(.hidden) [data-hotkey="${k}"]`);
      if (b && !b.disabled) { b.click(); e.preventDefault(); }
      return;
    }
    if (modalOpen || awaitingChoice) return;

    // números: as abas visíveis, na ordem; (9) Conquistas e (0) Loja, que ficam no topo
    if (/^[0-9]$/.test(k)) {
      if (k === '9' || k === '0') { $(k === '9' ? 'btn-ach' : 'btn-shop').click(); e.preventDefault(); return; }
      const tabs = [...document.querySelectorAll('.side > .tabs .tab:not(.hub-tab)')].filter(t => !t.hidden);
      const t = tabs[+k - 1];
      if (t) { t.click(); e.preventDefault(); }
      return;
    }
    // botão indisponível: treme e (se houver) diz o motivo, para o atalho não parecer quebrado
    const click = (id, why) => {
      const b = $(id);
      if (!b) return;
      if (!b.disabled) { b.click(); return; }
      b.classList.remove('nope');
      void b.offsetWidth;
      b.classList.add('nope');
      const msg = why && why();
      if (msg && !e.repeat && Date.now() - lastNope > 1500) { lastNope = Date.now(); addLog(msg, 'warn'); }
    };
    const recruitWhy = () => ({
      iso: '📵 Desafio "Isolados": ninguém pode ser recrutado nesta cidade.',
      full: `🧍 Abrigo lotado (${S.survivors}/${maxSurv()}): construa barracas para recrutar mais gente.`,
      night: `🌙 No ${D().nome}, só dá para recrutar de dia, entre as hordas.`,
      cap: `🧍 Recrutas de hoje esgotados (${D().recruitDay} por dia no ${D().nome}). Volta depois da próxima horda.`,
    }[recruitBlock()] || `🧍 Comida insuficiente para recrutar: precisa de ${RES.comida.icon} ${fmt(recruitCost())} (${exact(recruitCost())}).`);
    const scavWhy = () => nightLocked() ? `🌙 No ${D().nome}, só dá para vasculhar de dia, entre as hordas.`
      : S.scav < 1 ? `😮‍💨 O líder está sem fôlego: 1 carga volta a cada ${scavRegen()}s.` : '';
    switch (k) {
      case ' ':
        e.preventDefault();
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        if (!e.repeat) togglePause();
        break;
      case 'v': if (!e.repeat) click('btn-scavenge', scavWhy); break;
      case 'r': if (S.horde.active) { Weapons.startReload(); render(); } else click('btn-recruit', recruitWhy); break;
      case 'g': click('btn-recruit', recruitWhy); break;
      case 'q': case 'w': case 'e': Weapons.select('qwe'.indexOf(k)); render(); break;
      case 'c': click('btn-repair'); break;
      case 'a': if (!e.repeat) { if (Champions.useActive()) render(); else if (Champions.cur()) Champions.hudNope('act'); } break;
      case 's': if (!e.repeat) { if (Champions.useSupreme()) render(); else if (Champions.cur()) Champions.hudNope('sup'); } break;
      case 'f': Settings.set('speed2x', !Settings.get('speed2x')); render(); break;
      case 'o': if (S.merchant) Events.openMerchant(); break;
      case 'm': {
        const mb = $('snd-music'), sb = $('snd-sfx');
        const anyOn = !mb.classList.contains('off') || !sb.classList.contains('off');
        if (anyOn !== mb.classList.contains('off')) mb.click();
        if (anyOn !== sb.classList.contains('off')) sb.click();
        break;
      }
      case 'k': showLocker('armas'); break;
      case 'b': Codex.open(); break;
      case 'h': case '?': showShortcuts(); break;
      default: return;
    }
  });
}
