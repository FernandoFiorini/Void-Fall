'use strict';

// Modo celular (celular deitado): liga o layout compacto pela classe "m" no <body> (todo o visual fica no CSS, em body.m).
// Liga sozinho em tela de toque pequena; o debug pode forçar ligado ou desligado (ultimoAbrigo.mobile = '1' ou '0').
// No celular: os botões do topo vão para o menu ☰, as abas viram um trilho de ícones, na horda o painel recolhe e as
// armas e habilidades viram uma coluna à direita, e com o celular em pé aparece o aviso para girar.
const Mobile = (() => {
  const KEY = 'ultimoAbrigo.mobile';
  let on = false, ready = false;
  const forced = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  function detect() {
    const f = forced();
    if (f === '1') return true;
    if (f === '0') return false;
    const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    return touch && Math.min(screen.width, screen.height) <= 600;
  }

  function init() {
    if (ready || typeof document === 'undefined') return;
    ready = true;
    on = detect();
    if (!on) return;
    document.body.classList.add('m');
    // menu ☰: os botões do topo (Diário, Bestiário, Visual, Conquistas, Loja, som e configurações) vão para um painel
    const header = document.querySelector('header');
    const btn = document.createElement('button');
    btn.id = 'btn-mmenu'; btn.className = 'mmenu-btn'; btn.type = 'button'; btn.textContent = '☰'; btn.setAttribute('aria-label', 'Menu');
    const panel = document.createElement('div');
    panel.id = 'mmenu'; panel.className = 'mmenu';
    const hub = header.querySelector('.hub-btns'), audio = header.querySelector('.audio-ctl');
    if (hub) panel.appendChild(hub);
    if (audio) panel.appendChild(audio);
    // tela cheia (Android; o iPhone não deixa site nenhum): no ☰ do jogo e no canto do menu principal.
    // O mesmo botão entra e sai, e o texto acompanha (também quando a pessoa sai arrastando a tela)
    const canFs = !!document.documentElement.requestFullscreen;
    const fsBtns = [];
    const fsLabel = () => { const inFs = !!document.fullscreenElement; for (const b of fsBtns) { b.textContent = inFs ? b.dataset.off : b.dataset.on; b.setAttribute('aria-label', inFs ? 'Sair da tela cheia' : 'Tela cheia'); } };
    const toggleFs = () => { try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) { /* sem tela cheia */ } };
    const fsBtn = (cls, on, off) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.dataset.on = on; b.dataset.off = off; b.onclick = e => { e.stopPropagation(); toggleFs(); }; fsBtns.push(b); return b; };
    if (canFs) {
      // no jogo: ícone no topo, ao lado do pausar (instalado como app ele some: já abre em tela cheia)
      const top = fsBtn('mfs-btn', '⛶', '⤡');
      top.title = 'Tela cheia';
      header.appendChild(top);
      const mm = document.getElementById('main-menu');
      if (mm) mm.appendChild(fsBtn('m-fs-menu', '⛶ Tela cheia', '⤡ Sair'));
      document.addEventListener('fullscreenchange', fsLabel);
      fsLabel();
    }
    // o rodapé do painel lateral (Salvar, Exportar, Importar, Menu principal, Reportar bug) também vai para o ☰
    const foot = document.querySelector('.side > footer');
    if (foot) { foot.classList.add('mmenu-foot'); panel.appendChild(foot); }
    const home = document.getElementById('btn-menu');
    if (home) home.textContent = '🏠 Menu principal';
    // pausar/continuar (no computador é a tecla Espaço)
    const pz = document.createElement('button');
    pz.id = 'btn-mpause'; pz.className = 'mpause-btn'; pz.type = 'button'; pz.textContent = '⏸'; pz.setAttribute('aria-label', 'Pausar');
    pz.onclick = e => { e.stopPropagation(); if (typeof togglePause === 'function') togglePause(); sync(); };
    header.appendChild(pz);
    const topFs = header.querySelector('.mfs-btn');
    if (topFs) header.appendChild(topFs);   // ordem no topo: pausar, tela cheia, ☰
    header.appendChild(btn);
    document.body.appendChild(panel);
    btn.onclick = e => { e.stopPropagation(); panel.classList.toggle('open'); };
    // qualquer toque num botão do menu ou fora dele fecha o painel
    panel.addEventListener('click', e => { if (e.target.closest('button')) panel.classList.remove('open'); });
    document.addEventListener('pointerdown', e => { if (panel.classList.contains('open') && !panel.contains(e.target) && e.target !== btn) panel.classList.remove('open'); });
    // ✕ no canto de cima das janelas (só quando dá para fechar): não precisa rolar até o "Fechar" lá embaixo
    const addX = (boxSel, onX) => {
      const box = document.querySelector(boxSel);
      if (!box) return;
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'm-x'; x.textContent = '✕'; x.setAttribute('aria-label', 'Fechar'); x.hidden = true;
      x.onclick = e => { e.stopPropagation(); onX(); };
      box.insertBefore(x, box.firstChild);
    };
    addX('#dialog .dialog-box', () => { if (typeof dlg !== 'undefined' && dlg && dlg.canCancel) { dlg.close(); if (typeof render === 'function') render(); } });
    addX('#modal .modal-box', () => { const c = document.getElementById('modal-cancel'); if (c && c.style.display !== 'none') c.click(); });
    // textos de introdução dos painéis: 2 linhas e "mais"; tocar abre o texto inteiro (e fecha de novo)
    document.querySelectorAll('.panes .pane > p.hint, .panes .subpane > p.hint').forEach(p => p.classList.add('m-clamp'));
    document.querySelector('.panes')?.addEventListener('click', e => { const p = e.target.closest('.m-clamp'); if (p) p.classList.toggle('open'); });
    // vibração (onde o celular deixa): golpes fortes no muro, chefe surgindo, impactos de chefe e o abrigo caindo
    let vibT = 0;
    const buzz = (p, gap = 250) => {
      if (!navigator.vibrate || (typeof Settings !== 'undefined' && !Settings.get('vibrate'))) return;
      const now = Date.now(); if (now - vibT < gap) return; vibT = now;
      try { navigator.vibrate(p); } catch (e) { /* sem vibração */ }
    };
    if (typeof listeners !== 'undefined') listeners.push((t, d) => {
      if (t === 'wallHit' && d && d.pct >= 0.03) buzz(d.pct >= 0.1 ? 90 : 40, 300);
      else if (t === 'bossSpawn') buzz([80, 60, 80], 0);
      else if (t === 'boss' && d && (d.k === 'land' || d.k === 'impact' || d.k === 'wallBoom')) buzz(140, 0);
      else if (t === 'gameOver') buzz([200, 100, 400], 0);
    });
    // celular em pé: aviso para girar
    const rot = document.createElement('div');
    rot.id = 'rotate'; rot.className = 'rotate';
    rot.innerHTML = '<span class="rot-ic">📱</span><b>Gire o celular</b><span>Voidfall é jogado com o celular deitado.</span>';
    document.body.appendChild(rot);
  }

  // a cada render: na horda, o painel lateral recolhe (body.in-horde)
  function sync() {
    if (!on) return;
    // o ✕ das janelas aparece só quando a janela tem como ser fechada (algumas pedem uma escolha)
    const dx = document.querySelector('#dialog .m-x'), mx = document.querySelector('#modal .m-x'), mc = document.getElementById('modal-cancel');
    if (dx) dx.hidden = !(typeof dlg !== 'undefined' && dlg && dlg.canCancel);
    if (mx) mx.hidden = !(mc && mc.style.display !== 'none');
    // com o ✕ em cima, o "Fechar"/"Cancelar" de baixo sai (botões com outro texto, como "Esperar mais um pouco", ficam)
    const generic = b => b && /^(fechar|cancelar)$/i.test(b.textContent.trim());
    const dc = document.querySelector('#dialog-actions [data-btn="-1"]');
    if (dc) dc.classList.toggle('m-dup', !!(dx && !dx.hidden && generic(dc)));
    if (mc) mc.classList.toggle('m-dup', !!(mx && !mx.hidden && generic(mc)));
    if (typeof S === 'undefined' || !S || !S.horde) return;
    const pz = document.getElementById('btn-mpause');
    if (pz && typeof paused !== 'undefined') { const t = paused ? '▶' : '⏸'; if (pz.textContent !== t) { pz.textContent = t; pz.setAttribute('aria-label', paused ? 'Continuar' : 'Pausar'); pz.classList.toggle('on', paused); } }
    const h = !!S.horde.active;
    if (document.body.classList.contains('in-horde') !== h) document.body.classList.toggle('in-horde', h);
  }

  // debug: força ligado/desligado (recarrega a página para montar o layout do zero)
  function setForce(v) { try { if (v == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) { /* sem armazenamento */ } }

  return { init, sync, setForce, on: () => on, forced };
})();
