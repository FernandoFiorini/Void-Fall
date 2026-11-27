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
    const fs = document.createElement('button');
    fs.type = 'button'; fs.className = 'mmenu-fs'; fs.textContent = '⛶ Tela cheia';
    fs.onclick = () => { const d = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) { /* sem tela cheia (iPhone) */ } };
    if (document.documentElement.requestFullscreen) panel.appendChild(fs);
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
