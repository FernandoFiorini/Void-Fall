'use strict';

// Filtros visuais: mudam o "jeito" da imagem do cenário (e do menu), por cima do que já é desenhado.
// A cor vem de um filtro CSS/SVG no canvas; linhas de TV, grade de tela, vinheta e chuvisco são desenhados
// por cima do quadro pronto (VFilter.overlay, chamado no fim do desenho da cena).
// Liberados vencendo (encontrando a Cura): vencer numa dificuldade libera o filtro dela e os das menores.
// Valem para todos os saves deste navegador (a escolha fica nas Configurações, o desbloqueio no Perfil).
// diff: dificuldade que libera (null: sempre liberado)
const VFILTERS = {
  none:     { icon: '🚫', nome: 'Nenhum', diff: null, desc: 'A imagem original do jogo' },
  crt:      { icon: '📺', nome: 'TV de tubo', diff: 'facil', desc: 'Linhas de TV antiga, cores mais vivas e cantos escurecidos',
    css: 'contrast(1.12) saturate(1.3) brightness(1.06)', lines: 0.28, vig: 0.55 },
  sepia:    { icon: '📜', nome: 'Fotografia antiga', diff: 'normal', desc: 'Tons de sépia, como uma foto achada nos escombros',
    css: 'sepia(0.85) contrast(1.06) brightness(0.96)', vig: 0.6, grain: 0.05 },
  noturna:  { icon: '🟢', nome: 'Visão noturna', diff: 'dificil', desc: 'Tudo em verde pelos óculos de visão noturna, com chuvisco',
    svg: 'noturna', css: 'brightness(1.25) contrast(1.1)', lines: 0.18, vig: 0.85, grain: 0.1 },
  sangue:   { icon: '🩸', nome: 'Preto, branco e sangue', diff: 'pesadelo', desc: 'Preto e branco de alto contraste: só o vermelho continua colorido',
    svg: 'sangue', vig: 0.5, grain: 0.06 },
  camera:   { icon: '📼', nome: 'Câmera de segurança', diff: 'apocalipse', desc: 'Gravação de uma câmera de vigilância: cinza azulado, chiado, ● REC e o relógio na tela',
    svg: 'camera', css: 'contrast(1.15) brightness(1.08)', lines: 0.22, vig: 0.7, grain: 0.09, rec: true },
  // prêmios do evento de Halloween (season: liberados ao completar as metas do evento) · vigC: cor da vinheta
  // flicker: a imagem tremula · scratch: riscos de película
  hw_abobora: { icon: '🎃', nome: 'Lanterna de Abóbora', season: 'halloween', desc: 'Tudo puxado para o laranja de vela, com as bordas da tela em roxo, como se você olhasse de dentro de uma abóbora entalhada',
    css: 'sepia(0.35) saturate(1.6) hue-rotate(-12deg) contrast(1.08)', vig: 0.7, vigC: '40,0,50', grain: 0.04 },
  hw_terror: { icon: '🎞️', nome: 'Filme de Terror Antigo', season: 'halloween', desc: 'Preto e branco de alto contraste, granulado, com riscos de película e a imagem tremulando, como um filme de monstro dos anos 30',
    css: 'grayscale(1) contrast(1.35) brightness(0.95)', vig: 0.75, grain: 0.12, flicker: true, scratch: true },
  hw_sangue: { icon: '🌑', nome: 'Lua de Sangue', season: 'halloween', desc: 'A noite inteira tingida de vermelho, como sob um eclipse',
    css: 'sepia(0.6) saturate(2.2) hue-rotate(-40deg) brightness(0.9) contrast(1.1)', vig: 0.6, vigC: '60,0,0' },
  // prêmios do evento de Natal · card: borda de papel de cartão · snow: flocos caindo por cima da cena
  xm_cartao: { icon: '💌', nome: 'Cartão de Natal', season: 'natal', desc: 'Cores quentes e um leve granulado de cartão antigo, com a cena emoldurada por bordas de papel e um filete vermelho e verde',
    css: 'sepia(0.25) saturate(1.25) contrast(1.05) brightness(1.04)', vig: 0.3, vigC: '90,20,10', grain: 0.04, card: true },
  xm_neve: { icon: '❄️', nome: 'Noite de Neve', season: 'natal', desc: 'Tudo azulado e frio, com flocos de neve caindo por cima da cena',
    svg: 'neve', css: 'brightness(1.05) contrast(1.04)', vig: 0.45, vigC: '10,20,50', snow: true },
};

const VFilter = (() => {
  let debugAll = false;   // menu de debug: todos liberados nesta sessão
  const rank = k => (VFILTERS[k] && VFILTERS[k].diff ? diffRank(VFILTERS[k].diff) : -1);
  const bestWin = () => {
    const p = typeof Profile !== 'undefined' ? Profile.get() : null;
    return p ? Math.max(-1, ...(p.winners || []).filter(w => DIFFS[w.d]).map(w => diffRank(w.d))) : -1;
  };
  // filtros de evento (season): liberados para quem completou as metas daquele evento
  const unlocked = k => !!VFILTERS[k] && (debugAll || (VFILTERS[k].season ? typeof Season !== 'undefined' && Season.completed(VFILTERS[k].season)
    : !VFILTERS[k].diff || bestWin() >= rank(k)));
  const how = k => { const F = VFILTERS[k], d = F.diff;
    if (F.season) return `Complete as metas do evento ${SEASONS[F.season].icon} ${SEASONS[F.season].nome}`;
    return d ? `Vença no ${DIFFS[d].icon} ${DIFFS[d].nome} (ou numa dificuldade maior)` : ''; };
  // o que está valendo: a escolha das Configurações, se estiver liberada
  const current = () => { const k = Settings.get('vfilter'); return k && unlocked(k) ? k : 'none'; };

  // ---------- filtros SVG (cor): ficam num <svg> escondido no documento
  const SVG = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
    <filter id="vf-noturna" color-interpolation-filters="sRGB">
      <feColorMatrix type="matrix" values="0.06 0.12 0.03 0 0  0.33 0.75 0.16 0 0.06  0.06 0.12 0.03 0 0  0 0 0 1 0"/>
    </filter>
    <filter id="vf-sangue" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" type="matrix" values="0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0 0 0 1 0" result="g0"/>
      <feComponentTransfer in="g0" result="gray">
        <feFuncR type="linear" slope="1.45" intercept="-0.18"/><feFuncG type="linear" slope="1.45" intercept="-0.18"/><feFuncB type="linear" slope="1.45" intercept="-0.18"/>
      </feComponentTransfer>
      <feColorMatrix in="SourceGraphic" type="matrix" values="1.2 0 0 0 0  0 0.6 0 0 0  0 0 0.6 0 0  2.2 -2 -1.2 0 -0.2" result="mask"/>
      <feComposite in="mask" in2="SourceGraphic" operator="in" result="red"/>
      <feMerge><feMergeNode in="gray"/><feMergeNode in="red"/></feMerge>
    </filter>
    <filter id="vf-neve" color-interpolation-filters="sRGB">
      <feColorMatrix type="matrix" values="0.55 0.25 0.05 0 0  0.12 0.68 0.1 0 0.02  0.12 0.25 0.78 0 0.08  0 0 0 1 0"/>
    </filter>
    <filter id="vf-camera" color-interpolation-filters="sRGB">
      <feColorMatrix type="matrix" values="0.27 0.53 0.1 0 0  0.29 0.57 0.11 0 0.01  0.31 0.6 0.12 0 0.04  0 0 0 1 0"/>
    </filter>
  </defs></svg>`;
  let svgIn = false;
  const cssOf = k => { const F = VFILTERS[k]; return [F.svg ? `url(#vf-${F.svg})` : '', F.css || ''].join(' ').trim() || 'none'; };

  function apply() {
    if (typeof document === 'undefined') return;
    if (!svgIn && document.body) { document.body.insertAdjacentHTML('beforeend', SVG); svgIn = true; }
    const k = current(), f = k === 'none' ? '' : cssOf(k);
    for (const id of ['scene', 'mm-scene']) { const c = document.getElementById(id); if (c) c.style.filter = f; }
    if (document.body) document.body.dataset.vf = k;
  }

  // ---------- por cima do quadro: linhas, grade, vinheta (pré-desenhadas e guardadas) e chuvisco
  // px: tamanho de um pixel do jogo em pixels do canvas
  let cache = null, cacheKey = '';
  function layer(k, w, h, px) {
    const key = `${k}|${w}|${h}|${px.toFixed(3)}`;
    if (key === cacheKey) return cache;
    const F = VFILTERS[k], c = cache || document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    const lineH = Math.max(1, Math.round(px * 0.4));
    if (F.lines && px >= 2) {
      g.fillStyle = `rgba(0,0,0,${F.lines})`;
      for (let y = 0; y < h; y += px) g.fillRect(0, Math.round(y + px - lineH), w, lineH);
    }
    if (F.vig) {
      const r = Math.hypot(w, h) / 2, gr = g.createRadialGradient(w / 2, h / 2, r * 0.45, w / 2, h / 2, r);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(1, `rgba(${F.vigC || '0,0,0'},${F.vig})`);
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    if (F.card) {   // borda de papel de cartão, com a beira serrilhada por dentro e um filete vermelho e verde
      const b = Math.max(4, Math.round(px * 3)), s = Math.max(1, Math.round(px));
      g.fillStyle = '#f2e8d4';
      g.fillRect(0, 0, w, b); g.fillRect(0, h - b, w, b); g.fillRect(0, 0, b, h); g.fillRect(w - b, 0, b, h);
      for (let x = 0; x < w; x += s * 2) { g.fillRect(x, b, s, s); g.fillRect(x + s, h - b - s, s, s); }
      for (let y = 0; y < h; y += s * 2) { g.fillRect(b, y, s, s); g.fillRect(w - b - s, y + s, s, s); }
      g.fillStyle = '#b8202a'; g.fillRect(s, s, w - s * 2, Math.max(1, s / 2)); g.fillRect(s, h - s * 1.5, w - s * 2, Math.max(1, s / 2));
      g.fillStyle = '#2a7a3a'; g.fillRect(s, s, Math.max(1, s / 2), h - s * 2); g.fillRect(w - s * 1.5, s, Math.max(1, s / 2), h - s * 2);
    }
    cache = c; cacheKey = key;
    return c;
  }
  // ctx: contexto do canvas · px: pixels do canvas por pixel do jogo
  function overlay(ctx, px) {
    const k = current();
    if (k === 'none') return;
    const F = VFILTERS[k], w = ctx.canvas.width, h = ctx.canvas.height;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    if (F.grain && !Settings.get('reduceFx')) {
      const n = Math.round(w * h / (px * px) / 90), s = Math.max(1, Math.round(px));
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${F.grain})` : `rgba(0,0,0,${F.grain * 1.5})`;
        ctx.fillRect(Math.floor(Math.random() * w / s) * s, Math.floor(Math.random() * h / s) * s, s, s);
      }
    }
    ctx.drawImage(layer(k, w, h, px), 0, 0);
    // filme antigo: a imagem tremula de vez em quando e passam riscos verticais de película
    if (F.snow) {   // flocos caindo devagar e balançando, do tamanho de um pixel do jogo
      const t = performance.now() / 1000, s = Math.max(1, Math.round(px)), n = Settings.get('reduceFx') ? 30 : 70;
      for (let i = 0; i < n; i++) {
        const x = ((i * 97.3 + t * (8 + (i % 5) * 3) * px * 0.4 + Math.sin(t * 0.8 + i) * px * 3) % w + w) % w, y = (i * 61.7 + t * (16 + (i % 4) * 5) * px) % h;
        ctx.fillStyle = `rgba(255,255,255,${0.5 + (i % 3) * 0.15})`; ctx.fillRect(Math.round(x), Math.round(y), i % 4 ? s : s * 2, i % 4 ? s : s * 2);
      }
    }
    if (F.flicker && !Settings.get('reduceFx') && Math.random() < 0.06) { ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(0, 0, w, h); }
    if (F.scratch && !Settings.get('reduceFx') && Math.random() < 0.3) { ctx.fillStyle = 'rgba(230,230,230,0.22)'; ctx.fillRect(Math.floor(Math.random() * w), 0, Math.max(1, Math.round(px * 0.5)), h); }
    if (F.rec) {   // câmera de segurança: ● REC piscando e a data/hora da gravação
      const fs = Math.max(9, Math.round(Math.min(w, h * 2.4) / 46)), m = Math.round(fs * 0.9), now = new Date();
      ctx.font = `bold ${fs}px monospace`; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      const pad = n => String(n).padStart(2, '0');
      const ts = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      ctx.textAlign = 'left'; ctx.fillText('● REC', m + 1, m + 1); ctx.textAlign = 'right'; ctx.fillText(ts, w - m + 1, m + 1); ctx.fillText('CAM 01', w - m + 1, h - m - fs + 1);
      ctx.fillStyle = '#e8ece8';
      ctx.textAlign = 'right'; ctx.fillText(ts, w - m, m); ctx.fillText('CAM 01', w - m, h - m - fs);
      ctx.textAlign = 'left';
      if (now.getMilliseconds() < 600) { ctx.fillStyle = '#ff3030'; ctx.fillText('●', m, m); }
      ctx.fillStyle = '#e8ece8'; ctx.fillText('  REC', m, m);
    }
    ctx.restore();
  }

  return {
    unlocked, how, current, apply, overlay,
    list: () => Object.keys(VFILTERS),
    get debugAll() { return debugAll; },
    set debugAll(v) { debugAll = !!v; apply(); },
  };
})();
Settings.on(k => { if (k === 'vfilter') VFilter.apply(); });
VFilter.apply();
