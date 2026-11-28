'use strict';

// Modo celular (celular deitado): liga o layout compacto pela classe "m" no <body> (todo o visual fica no CSS, em body.m).
// Liga sozinho em tela de toque pequena; o debug pode forçar ligado ou desligado (ultimoAbrigo.mobile = '1' ou '0').
// No celular: os botões do topo vão para o menu ☰, as abas viram um trilho de ícones, na horda o painel recolhe e as
// armas e habilidades viram uma coluna à direita, e com o celular em pé aparece o aviso para girar.
const Mobile = (() => {
  const KEY = 'ultimoAbrigo.mobile';
  let on = false, ready = false;
  // instalar como app (PWA): o Android avisa que dá para instalar (guardamos o aviso para o botão 📲 do ☰);
  // no iPhone não tem aviso, o botão mostra o caminho pelo Compartilhar do Safari
  let installEv = null, installBtn = null;
  const standalone = () => (typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) || navigator.standalone === true;
  const isIOS = () => typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const showInstall = () => { if (installBtn) installBtn.hidden = standalone() || !(installEv || isIOS()); };
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; showInstall(); });
    window.addEventListener('appinstalled', () => { installEv = null; showInstall(); });
  }
  // deitado: instalado, o manifest já trava; no navegador, só dá para travar em tela cheia (Android)
  const lockLandscape = () => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* sem trava */ } };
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
    const toggleFs = () => { try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(lockLandscape, () => {}); } catch (e) { /* sem tela cheia */ } };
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
    // 📲 instalar o jogo (some quando já está instalado ou o navegador não oferece)
    if (foot) {
      installBtn = document.createElement('button');
      installBtn.type = 'button'; installBtn.id = 'btn-install'; installBtn.textContent = '📲 Instalar o jogo'; installBtn.hidden = true;
      installBtn.onclick = () => {
        if (installEv) { const ev = installEv; installEv = null; ev.prompt(); (ev.userChoice || Promise.resolve()).finally(showInstall); return; }
        if (typeof openDialog === 'function') openDialog({
          title: '📲 Instalar o Voidfall',
          body: '<p>No iPhone, o jogo vira um app pela tela de início:</p><ol><li>Abra este site no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</li><li>Escolha <b>Adicionar à Tela de Início</b>.</li></ol><p>Depois é só abrir pelo ícone do Voidfall: sem a barra do navegador e funcionando sem internet.</p><p><b>Seu progresso:</b> no iPhone, o app instalado não enxerga o save do Safari. Antes de instalar, toque em <b>Exportar</b> aqui no ☰ e copie o código; depois, no menu do app, toque em <b>📥 Importar progresso</b> num espaço de save e cole.</p>',
          plain: true, cancel: true,
        });
      };
      foot.insertBefore(installBtn, home ? home.nextSibling : null);
      showInstall();
    }
    if (standalone()) lockLandscape();
    // pausar/continuar (no computador é a tecla Espaço)
    const pz = document.createElement('button');
    pz.id = 'btn-mpause'; pz.className = 'mpause-btn'; pz.type = 'button'; pz.textContent = '⏸'; pz.setAttribute('aria-label', 'Pausar');
    pz.onclick = e => { e.stopPropagation(); if (typeof togglePause === 'function') togglePause(); sync(); };
    header.appendChild(pz);
    const topFs = header.querySelector('.mfs-btn');
    if (topFs) header.appendChild(topFs);   // ordem no topo: pausar, tela cheia, ☰
    header.appendChild(btn);
    document.body.appendChild(panel);
    // fechar o ☰ anima (encolhe para o canto); reabrir no meio cancela
    let mT = 0;
    const closeMenu = () => {
      if (!panel.classList.contains('open') || panel.classList.contains('closing')) return;
      if (document.body.classList.contains('calm')) { panel.classList.remove('open'); return; }
      panel.classList.add('closing');
      mT = setTimeout(() => panel.classList.remove('open', 'closing'), 130);
    };
    btn.onclick = e => {
      e.stopPropagation();
      if (panel.classList.contains('open') && !panel.classList.contains('closing')) closeMenu();
      else { clearTimeout(mT); panel.classList.remove('closing'); panel.classList.add('open'); }
    };
    // qualquer toque num botão do menu ou fora dele fecha o painel
    panel.addEventListener('click', e => { if (e.target.closest('button')) closeMenu(); });
    document.addEventListener('pointerdown', e => { if (panel.classList.contains('open') && !panel.contains(e.target) && e.target !== btn) closeMenu(); });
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
    // vibração (onde o celular deixa): golpes no muro, cada chefe com a sua assinatura, tiros de cada arma e o abrigo caindo.
    // Prioridade: um padrão mais importante não é cortado por um menor (tiro 0 < muro 1 < golpe de chefe 2 < chefe surgindo,
    // impacto e morte de chefe 3 < abrigo caindo 4); um igual ou maior substitui o que está vibrando
    let vibT = 0, busyUntil = 0, busyPrio = 0;
    const can = k => navigator.vibrate && (typeof Settings === 'undefined' || Settings.get(k));
    const dur = p => (Array.isArray(p) ? p.reduce((a, b) => a + b, 0) : p);
    const play = (p, prio) => {
      const now = Date.now();
      if (now < busyUntil && prio < busyPrio) return false;
      busyUntil = now + dur(p); busyPrio = prio;
      try { navigator.vibrate(p); } catch (e) { /* sem vibração */ }
      return true;
    };
    const buzz = (p, prio = 1, gap = 0) => {
      if (!p || !can('vibrate')) return;
      const now = Date.now(); if (now - vibT < gap) return;
      if (play(p, prio)) vibT = now;
    };
    // tiros do líder: cada arma com o seu padrão, crescendo da pistola até a bazuca
    // (fire: ao disparar; boom: quando a granada ou o foguete explode; gap: intervalo mínimo entre vibrações da mesma arma)
    const GUNBUZZ = {
      pistola: { fire: 12 },
      smg: { fire: 9, gap: 70 },                       // rajada: um tremor curto por bala, vira um zumbido ritmado
      espingarda: { fire: 45 },
      rifle: { fire: [55, 20, 15] },                   // estalo e um coice
      chamas: { fire: 22, gap: 110 },                  // chiado contínuo enquanto segura
      granadas: { fire: 20, boom: [70, 30, 40] },
      bazuca: { fire: [50, 20, 30], boom: [180, 40, 120, 40, 90, 30, 50] },
      revolver: { fire: 28 },
      pregadeira: { fire: 8, gap: 120 },
      besta: { fire: [30, 30, 12] },                   // corda soltando
      arpao: { fire: [40, 40, 60] },                   // disparo e o tranco da corda
      escopeta: { fire: 50 },
      fuzil: { fire: [16, 50, 16, 50, 16] },           // rajada de 3
      metralhadora: { fire: 14, gap: 60 },
      rifle50: { fire: [90, 30, 40] },
    };
    const gunT = {};
    const gun = (k, which) => {
      const g = GUNBUZZ[k], p = g && g[which];
      if (!p || !can('vibrateGun')) return;
      const now = Date.now();
      if (now - (gunT[k] || 0) < (g.gap || 0)) return;
      gunT[k] = now;
      play(p, which === 'boom' ? 1 : 0);   // a explosão não é cortada pelo próximo tiro
    };
    // cada chefe se anuncia com a sua assinatura ao surgir (os de evento têm a sua; sem uma própria, usa a do chefe base)
    const rep = (p, n) => Array.from({ length: n }, () => p).flat();
    const BOSS_IN = {
      chefe: [80, 60, 80],
      saltador: [60, 90, 60, 90, 160],                   // quica e cai
      rolador: rep([30, 20], 8),                         // ronco de pedra rolando
      matriarca: rep([12, 28], 7),                       // patinhas correndo
      colosso: [260, 140, 260, 140, 260],                // passos pesados
      escavador: rep([18, 10], 10),                      // broca
      colossal: [30, 80, 50, 70, 80, 60, 140],           // inchando
      carcaca: [110, 50, 25, 50, 25, 50, 25],            // ossos estalando
      cuspideira: [25, 110, 25, 110, 70],                // borbulha
      reiuivador: [60, 30, 120, 30, 260],                // uivo crescendo
      gigante: [70, 40, 50, 40, 30, 40, 20],             // esporos se espalhando
      chefao: rep([45, 55], 5),                          // tropa marchando
      mula: [30, 50, 30, 180, 30, 50, 30, 180, 120],     // galope
      bruxa: rep([20, 70], 5),                           // gargalhada
      lobisomem: [90, 30, 160, 30, 360],                 // uivo longo
      boneco: [260, 140, 260, 140, 260],                 // passos pesados na neve
      rena: [30, 50, 30, 180, 30, 50, 30, 180, 120],     // galope
      krampus: rep([20, 40], 8),                         // correntes
      noelmau: rep([45, 55], 5),                         // gangue marchando
      treno: rep([10, 60], 8),                           // guizos fantasmas
      pinheiro: [200, 80, 40, 80, 40, 80, 200],          // raízes rasgando o chão
      rainha: [15, 100, 15, 100, 15, 100, 300],          // cristais e um tremor gelado
      saco: [60, 40, 60, 40, 400],                       // arrastando o saco
      dama: [10, 220, 10, 220, 10, 220, 40],             // sussurro gelado
      saci: rep([14, 22], 9),                            // redemoinho
      boitata: rep([40, 18], 7),                         // cobra deslizando
      ilusionista: [50, 120, 50, 120, 50],               // truque de mágica
      necromante: [200, 160, 200, 160, 120],             // batidas de tambor
      breu: [700],                                       // um tremor só, fundo e longo
    };
    // os golpes de cada chefe (o evento 'boss' com o momento k): o aviso é leve, o golpe é forte
    const BOSS_K = {
      crouch: [25, 2], leap: [60, 2], land: [[200, 40, 90], 3], interrupt: [[60, 40, 30], 2],
      curl: [30, 2], roll: [rep([28, 14], 6), 2], impact: [[220, 50, 110], 3],
      brood: [[15, 25, 15, 25, 15], 2], shell: [[130, 40, 130], 3], split: [[90, 40, 40, 40, 40], 2],
      dig: [rep([18, 12], 4), 2], rise: [[160, 30, 70], 3],
      fuse: [[20, 90, 20, 70, 20, 50, 20, 30, 20], 2], wallBoom: [[320, 80, 200], 3], nearBoom: [160, 2], farBoom: [60, 2],
      open: [25, 2], lobTell: [15, 2], acid: [45, 2],
      howlTell: [[30, 30, 30], 2], howl: [[120, 40, 260], 3],
      fade: [15, 2], appear: [[10, 40, 10, 40, 110], 2],
      raiseTell: [[20, 60, 20], 2], raise: [[110, 40, 110, 40, 110], 3],
      mirror: [[30, 30, 30], 2], poof: [20, 2],
      whirl: [[14, 22, 14, 22, 14], 2], trickTell: [20, 2], prank: [[40, 40, 80], 2], escape: [rep([14, 20], 3), 2],
      segment: [50, 2], stash: [40, 2], stunAll: [[200, 50, 200], 3], dawn: [[60, 60, 60, 60, 220], 3], untie: [20, 1],
      smash: [70, 2],
    };
    const zb = t => (typeof zbase === 'function' ? zbase(t) : t);
    if (typeof listeners !== 'undefined') listeners.push((t, d) => {
      if (t === 'shot' && d && d.src === 'player' && d.w) { if (!(d.quiet && d.w !== 'chamas')) gun(d.w, 'fire'); }
      else if (t === 'explode' && d && d.w) gun(d.w, 'boom');
      else if (t === 'wallHit' && d && d.pct >= 0.03) buzz(d.pct >= 0.1 ? 90 : 40, 1, 300);
      else if (t === 'bossSpawn' && d) buzz(BOSS_IN[d.type] || BOSS_IN[zb(d.type)] || BOSS_IN.chefe, 3);
      else if (t === 'boss' && d && BOSS_K[d.k]) buzz(BOSS_K[d.k][0], BOSS_K[d.k][1]);
      // chefe derrotado: um "tum-tum-tuuum" de vitória
      else if (t === 'zdeath' && d && ZTYPES[d.type] && ZTYPES[d.type].boss) buzz([90, 60, 90, 60, 320], 3);
      else if (t === 'gameOver') buzz([200, 100, 400], 4);
      // abrir caixa: o baque ao cair, a sacudida, a estrela subindo, a tampa estourando e o suspense das cartas raras
      else if (t === 'boxLand') buzz(45, 2);
      // herói chegando ao telhado: um tremor leve enquanto cai e o estrondo quando pousa
      else if (t === 'champPick') buzz([20, 380, 280, 60, 90], 3);
      else if (t === 'boxShake') buzz(rep([18, 22], 4 + (d.n || 1) * 2).slice(0, -1), 2);
      else if (t === 'boxStar' && d && d.n >= 2) buzz(d.n >= 3 ? [60, 40, 60, 40, 220] : [50, 40, 110], 3);
      else if (t === 'boxFail') buzz([30, 60, 20], 2);
      else if (t === 'boxOpen' && d) buzz(d.n >= 3 ? [160, 50, 90, 50, 260] : d.n >= 2 ? [120, 40, 140] : 90, 3);
      else if (t === 'boxTell' && d) buzz(d.rare >= 3 ? rep([12, 30], 12) : rep([10, 40], 5), 2);
      else if (t === 'boxItem' && d && d.rare >= 3) buzz([70, 40, 200], 3);
    });
    // Conquistas e Loja abrem o painel em tela cheia: o ✕ volta para a aba anterior (o mesmo que tocar no botão de novo)
    const side = document.querySelector('.side');
    if (side) {
      const sx = document.createElement('button');
      sx.type = 'button'; sx.className = 'm-x side-x'; sx.textContent = '✕'; sx.setAttribute('aria-label', 'Fechar');
      sx.onclick = e => { e.stopPropagation(); const a = document.querySelector('.side > .tabs .tab.active'); const h = a && document.querySelector(`[data-hub="${a.dataset.tab}"]`); if (h) h.click(); };
      side.appendChild(sx);
    }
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
