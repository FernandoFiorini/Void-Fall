'use strict';

// Caixas desenhadas em pixel art (no lugar do emoji 📦): uma cara para cada tipo e um material para cada estrela.
//   chefe: caixote de madeira com caveira estampada · airdrop: caixote militar com faixa de perigo e as alças do paraquedas
//   presente: caixote com fita e laço · diario: caixote com a folhinha do calendário · abobora: abóbora entalhada
//   natal: presente embrulhado em papel vermelho com bolinhas, fita e laço dourados
//   ★ cantoneiras de ferro e uma luz fraca nas frestas · ★★ aço azul e luz azul · ★★★ ouro, luz dourada e brilhos em volta
// A tela tem 48×40 pixels e é ampliada pelo CSS (image-rendering: pixelated). A tampa é desenhada numa tela própria,
// por cima, para poder voar quando a caixa abre.
const BoxArt = (() => {
  const W = 48, H = 40;
  const TIER = {
    1: { trim: '#7d838a', trimL: '#b9c0c8', trimD: '#4a4f55', glow: '#ffe2a0', base: 0.18 },
    2: { trim: '#3f78c2', trimL: '#9fd0ff', trimD: '#244878', glow: '#8fc8ff', base: 0.45 },
    3: { trim: '#c8961e', trimL: '#ffe58a', trimD: '#7a5a10', glow: '#ffd84a', base: 0.75 },
  };
  const WOOD = {
    chefe: { b: '#8a5a2b', d: '#5a3818', l: '#ad7739', x: '#3a230e' },
    diario: { b: '#7e4a2e', d: '#52301b', l: '#a0623e', x: '#33190c' },
    airdrop: { b: '#5a6b34', d: '#3c4822', l: '#7a8c4a', x: '#262e15' },
    presente: { b: '#b88a4e', d: '#80592c', l: '#d8ab6a', x: '#5a3c1c' },
    resgate: { b: '#4f5f3a', d: '#36422a', l: '#6c7d52', x: '#222a18' },
    natal: { b: '#b8202a', d: '#8a1420', l: '#d8404a', x: '#5a0a12' },
  };
  const GOLD_RIBBON = ['#e8b830', '#fff0a0', '#8a6a10'];
  const RIBBON = { 1: ['#c0392b', '#ec5f4f', '#7a1f16'], 2: ['#2f6fc4', '#6fb0ff', '#1a3f73'], 3: ['#d9a521', '#ffe27a', '#7d5c0c'] };
  const PUMP_GLOW = { 1: '#ffb347', 2: '#7fe6ff', 3: '#ffe066' };

  let g = null;
  const px = (x, y, w = 1, h = 1, c) => { if (c) g.fillStyle = c; g.fillRect(x, y, w, h); };
  const alpha = (a, f) => { const o = g.globalAlpha; g.globalAlpha = o * Math.max(0, Math.min(1, a)); f(); g.globalAlpha = o; };
  // linha da face de cima (perspectiva): na linha y, de xl a xr
  const topL = y => 12 - (y - 8), topR = y => 35 + (y - 8);

  // ---------- caixote (chefe, airdrop, presente, diário)
  function crateLid(kind, T, tier) {
    const M = WOOD[kind];
    // face de cima: tábuas no sentido do comprimento
    for (let y = 8; y <= 14; y++) px(topL(y), y, topR(y) - topL(y) + 1, 1, y === 8 ? M.l : y === 11 ? M.d : (y % 2 ? M.b : M.l));
    px(topL(8), 8, topR(8) - topL(8) + 1, 1, M.l);
    for (let y = 8; y <= 14; y++) { px(topL(y), y, 2, 1, T.trim); px(topR(y) - 1, y, 2, 1, T.trimD); }
    // aba da tampa (a frente)
    px(6, 15, 36, 4, M.b); px(6, 15, 36, 1, M.l); px(6, 18, 36, 1, M.d);
    px(6, 15, 3, 4, T.trim); px(6, 15, 1, 4, T.trimL); px(39, 15, 3, 4, T.trim); px(41, 15, 1, 4, T.trimD);
    if (kind === 'airdrop' || kind === 'resgate') {
      for (const sx of [14, 32]) { for (let y = 8; y <= 14; y++) px(sx + Math.round((sx < 24 ? -1 : 1) * (y - 8) * 0.25), y, 2, 1, '#cbbb8c'); px(sx, 15, 2, 4, '#cbbb8c'); px(sx + 1, 15, 1, 4, '#9c8d63'); }
    }
    if (kind === 'presente' || kind === 'natal') {
      const [r, rl, rd] = kind === 'natal' ? GOLD_RIBBON : RIBBON[tier];
      for (let y = 8; y <= 14; y++) px(22, y, 4, 1, y % 2 ? r : rl);
      px(22, 15, 4, 4, r); px(22, 15, 1, 4, rl); px(25, 15, 1, 4, rd);
      // laço: duas alças e o nó
      const loop = [[0, 0, 4], [-1, 1, 6], [-1, 2, 6], [0, 3, 5], [2, 4, 3]];
      for (const [dx, dy, w] of loop) { px(22 - dx - w, 2 + dy, w, 1, r); px(26 + dx, 2 + dy, w, 1, r); }
      px(17, 3, 2, 1, rl); px(30, 3, 2, 1, rl); px(19, 4, 2, 1, rd); px(27, 4, 2, 1, rd);
      px(22, 4, 4, 4, rd); px(22, 4, 4, 1, rl);
      px(20, 7, 2, 3, r); px(26, 7, 2, 3, r);   // pontas da fita caindo
    } else {
      // cadeado no meio da aba (a cor da estrela)
      px(22, 15, 4, 6, T.trim); px(22, 15, 4, 1, T.trimL); px(25, 16, 1, 5, T.trimD); px(23, 17, 2, 2, '#1a1410');
    }
  }
  function crateBody(kind, T, tier) {
    const M = WOOD[kind];
    px(6, 20, 36, 16, M.b);
    if (kind === 'natal') {   // papel de presente: bolinhas verdes e brancas, sem tábuas nem pregos
      for (let y = 21; y < 35; y += 3) for (let x = 8 + (y % 2) * 2; x < 40; x += 5) px(x, y, 1, 1, (x + y) % 2 ? '#3a9a4a' : '#f4f0e8');
      px(6, 35, 36, 1, M.x);
    } else {
    for (const y of [20, 24, 28, 32]) { px(6, y, 36, 1, M.d); px(6, y + 1, 36, 1, M.l); }
    px(6, 35, 36, 1, M.x);
    // pregos
    for (const y of [22, 26, 30, 34]) { px(11, y, 1, 1, M.x); px(36, y, 1, 1, M.x); }
    }
    if (kind === 'chefe' || kind === 'diario') {
      // caveira estampada (tinta preta gasta)
      alpha(0.75, () => {
        const sk = ['.XXXXX.', 'XXXXXXX', 'X..X..X', 'XXX.XXX', '.X.X.X.'];
        sk.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') px(kind === 'diario' ? 13 + i : 21 + i, 25 + j, 1, 1, '#1c120a'); }));
      });
    }
    if (kind === 'diario') {
      // folhinha do calendário pendurada no cadeado: o "7" do sétimo dia
      px(28, 22, 9, 10, '#efe6cf'); px(28, 22, 9, 2, '#c0392b'); px(29, 21, 1, 2, '#555'); px(35, 21, 1, 2, '#555');
      px(28, 31, 9, 1, '#b9ad8c');
      ['XXX', '..X', '.X.', '.X.', '.X.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') px(31 + i, 25 + j, 1, 1, '#2a2a2a'); }));
    }
    if (kind === 'airdrop') {
      // faixa de perigo amarela e preta
      for (let x = 6; x < 42; x++) for (let y = 27; y <= 30; y++) px(x, y, 1, 1, ((x + y) >> 1) % 2 ? '#e8c22c' : '#1d1d18');
      for (const sx of [14, 32]) { px(sx, 20, 2, 16, '#cbbb8c'); px(sx + 1, 20, 1, 16, '#9c8d63'); }
      alpha(0.8, () => { px(20, 22, 8, 1, '#e8e4d0'); px(23, 21, 2, 1, '#e8e4d0'); px(21, 33, 6, 1, '#e8e4d0'); });   // estêncil
    }
    if (kind === 'resgate') {
      // caixa do resgate: faixa branca com a cruz vermelha da equipe Aurora e as alças do helicóptero
      px(6, 25, 36, 7, '#e6e2d4'); px(6, 25, 36, 1, '#ffffff'); px(6, 31, 36, 1, '#b8b2a0');
      px(22, 25, 4, 7, '#c0392b'); px(20, 27, 8, 3, '#c0392b'); px(22, 25, 1, 7, '#e05a4a');
      for (const sx of [14, 32]) { px(sx, 20, 2, 16, '#cbbb8c'); px(sx + 1, 20, 1, 16, '#9c8d63'); }
    }
    if (kind === 'presente' || kind === 'natal') {
      const [r, rl, rd] = kind === 'natal' ? GOLD_RIBBON : RIBBON[tier];
      px(22, 20, 4, 16, r); px(22, 20, 1, 16, rl); px(25, 20, 1, 16, rd);
      px(6, 26, 36, 4, r); px(6, 26, 36, 1, rl); px(6, 29, 36, 1, rd);
      px(22, 26, 4, 4, rl);
    }
    // cantoneiras
    px(6, 19, 3, 17, T.trim); px(6, 19, 1, 17, T.trimL); px(39, 19, 3, 17, T.trim); px(41, 19, 1, 17, T.trimD);
    for (const y of [22, 33]) { px(7, y, 1, 1, T.trimD); px(40, y, 1, 1, T.trimL); }
  }
  // a fresta entre a tampa e o corpo (e, com a caixa carregando, as frestas das tábuas) deixam vazar a luz
  function crateGlow(T, a, heat, t) {
    alpha(a, () => px(9, 19, 30, 1, T.glow));
    if (heat > 0.25) for (const y of [24, 28, 32]) for (let x = 10; x < 38; x += 3) {
      const k = Math.sin(x * 1.7 + y * 3.1 + t * 9) * 0.5 + 0.5;
      alpha((heat - 0.25) * 1.2 * k, () => px(x, y, 2, 1, T.glow));
    }
  }
  function crateOpen(kind, T, a) {
    const M = WOOD[kind];
    // a boca aberta vista de cima: as bordas de madeira e o fundo escuro, iluminado por dentro
    for (let y = 12; y <= 19; y++) { const l = 6 + Math.max(0, 15 - y) * 0, r = 41; px(l, y, r - l + 1, 1, '#1a120a'); }
    px(6, 12, 36, 2, M.l); px(6, 12, 2, 8, M.b); px(40, 12, 2, 8, M.d); px(6, 19, 36, 1, M.d);
    const gr = g.createRadialGradient(24, 19, 1, 24, 17, 18);
    gr.addColorStop(0, T.glow); gr.addColorStop(1, 'rgba(0,0,0,0)');
    alpha(0.55 + a * 0.45, () => { g.fillStyle = gr; g.fillRect(8, 14, 32, 6); });
  }

  // ---------- abóbora
  const PC = 24, PY = 25, PRX = 17, PRY = 12;
  const inPump = (x, y) => ((x + 0.5 - PC) / PRX) ** 2 + ((y + 0.5 - PY) / PRY) ** 2 <= 1;
  const capCut = x => 17 + ((x >> 1) % 2);   // linha em zigue-zague do corte da tampa
  function pumpkin(part, tier, a, open) {
    const glow = PUMP_GLOW[tier];
    for (let y = PY - PRY; y <= PY + PRY; y++) for (let x = PC - PRX; x <= PC + PRX; x++) {
      if (!inPump(x, y)) continue;
      const cap = y < capCut(x);
      if ((part === 'lid') !== cap) continue;
      const dx = (x - PC) / PRX, rib = Math.abs(Math.sin((x - PC) * 0.52)) < 0.18;
      let c = dx < -0.45 ? '#f39a3d' : dx > 0.5 ? '#b8560f' : '#e07b1a';
      if (rib) c = dx > 0.1 ? '#93440b' : '#c4630f';
      if (y === PY + PRY || !inPump(x, y + 1)) c = '#7d3708';
      if (tier === 3 && !rib && dx < -0.3 && y < PY) c = '#ffb04f';
      px(x, y, 1, 1, c);
    }
    if (part === 'lid') {
      // talo e folhinha
      px(22, 8, 3, 6, '#5b6b2a'); px(22, 8, 1, 6, '#7c8f3a'); px(24, 9, 1, 5, '#3d4a1a'); px(21, 7, 4, 1, '#4c5a22');
      px(25, 10, 4, 1, '#6f8a2e'); px(28, 9, 2, 1, '#6f8a2e'); px(29, 8, 1, 1, '#6f8a2e');
      if (tier >= 2) { px(21, 7, 1, 1, TIER[tier].trimL); px(25, 7, 1, 1, TIER[tier].trimL); }   // anel de metal no talo
      return;
    }
    // rosto entalhado, aceso por dentro
    const face = (x, y, w = 1, h = 1) => { px(x, y, w, h, '#2a1004'); alpha(0.55 + a * 0.45, () => px(x, y, w, h, glow)); };
    const eye = cx => { for (let i = 0; i < 3; i++) face(cx - i, 19 + i, 2 * i + 1, 1); };
    eye(17); eye(31);
    face(24, 23, 1, 1); face(23, 24, 3, 1);
    face(13, 27, 23, 2); face(15, 29, 19, 1); face(17, 30, 15, 1);
    face(13, 26, 2, 1); face(34, 26, 2, 1);
    alpha(1, () => { px(19, 27, 2, 1, '#e07b1a'); px(28, 27, 2, 1, '#e07b1a'); px(23, 29, 2, 2, '#e07b1a'); });   // dentes
    if (open) {
      for (let x = PC - PRX + 3; x <= PC + PRX - 3; x++) { const cy = capCut(x); if (inPump(x, cy)) px(x, cy, 1, 2, '#2a1004'); }
      const gr = g.createRadialGradient(24, 18, 1, 24, 18, 16);
      gr.addColorStop(0, glow); gr.addColorStop(1, 'rgba(0,0,0,0)');
      alpha(0.6 + a * 0.4, () => { g.fillStyle = gr; g.fillRect(8, 12, 32, 9); });
    }
  }

  // sombra no chão e, no ★★★, brilhos piscando em volta
  function shadow() { alpha(0.35, () => { g.fillStyle = '#000'; g.beginPath(); g.ellipse(24, 37.5, 20, 2.2, 0, 0, Math.PI * 2); g.fill(); }); }
  function sparkles(tier, t) {
    if (tier < 3) return;
    const P = [[3, 10], [44, 14], [2, 28], [45, 31], [9, 3], [39, 5]];
    P.forEach(([x, y], i) => {
      const k = Math.sin(t * 3 + i * 1.9);
      if (k < 0.35) return;
      alpha(k, () => { px(x, y, 1, 1, '#fff'); px(x - 1, y, 1, 1, TIER[3].trimL); px(x + 1, y, 1, 1, TIER[3].trimL); px(x, y - 1, 1, 1, TIER[3].trimL); px(x, y + 1, 1, 1, TIER[3].trimL); });
    });
  }

  // desenha num contexto 48×40. o: { kind, tier, part: 'body' | 'lid' | 'all', open, heat (0..1), t (segundos) }
  function draw(ctx, o) {
    g = ctx;
    const k0 = o.kind === 'aurora' ? 'resgate' : o.kind;   // a caixa da Aurora (rádio) usa o desenho da caixa do resgate
    const kind = WOOD[k0] || k0 === 'abobora' ? k0 : 'chefe', tier = Math.max(1, Math.min(3, o.tier || 1)), T = TIER[tier];
    const t = o.t || 0, heat = o.heat || 0, part = o.part || 'all';
    const a = Math.min(1, T.base * (0.75 + 0.25 * Math.sin(t * 3)) + heat * 0.9);
    g.clearRect(0, 0, W, H);
    if (part !== 'lid') shadow();
    if (kind === 'abobora') {
      if (part !== 'lid') pumpkin('body', tier, a, o.open);
      if (part !== 'body' && !o.open) pumpkin('lid', tier, a, false);
    } else {
      if (part !== 'lid') { crateBody(kind, T, tier); if (o.open) crateOpen(kind, T, a); else crateGlow(T, a, heat, t); }
      if (part !== 'body' && !o.open) crateLid(kind, T, tier);
    }
    if (part !== 'lid') sparkles(tier, t);
  }

  // monta a caixa animada num elemento: { set(tier), heat(v), open(), stop() }
  function mount(el, kind, tier = 1) {
    const mk = cls => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.className = cls; el.appendChild(c); return c; };
    const body = mk('ba-body'), lid = mk('ba-lid');
    const st = { kind, tier, heat: 0, want: 0, open: false };
    let raf = 0, last = performance.now();
    const frame = now => {
      if (!el.isConnected) { raf = 0; return; }
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      st.heat += (st.want - st.heat) * Math.min(1, dt * 6);
      const t = now / 1000;
      draw(body.getContext('2d'), { kind, tier: st.tier, part: 'body', open: st.open, heat: st.heat, t });
      if (!st.open) draw(lid.getContext('2d'), { kind, tier: st.tier, part: 'lid', heat: st.heat, t });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return {
      set(n) { st.tier = n; },
      heat(v) { st.want = v; },
      open() { st.open = true; },
      lid,
      stop() { if (raf) cancelAnimationFrame(raf); raf = 0; },
    };
  }

  // ícone parado (imagem) para o botão da caixa no cenário e o calendário do Diário
  const cache = {};
  function icon(kind, tier = 1) {
    const key = kind + tier;
    if (cache[key] || typeof document === 'undefined') return cache[key] || '';
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    draw(c.getContext('2d'), { kind, tier, t: 1.2 });
    return (cache[key] = c.toDataURL());
  }
  const img = (kind, tier = 1, cls = 'ba-ico') => `<img class="${cls}" src="${icon(kind, tier)}" alt="" draggable="false">`;

  return { draw, mount, icon, img, W, H, TIER };
})();
