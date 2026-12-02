'use strict';

// Cena animada em pixel art desenhada no canvas.
const Scene = (() => {
  const { W, H, GY, WALL_X } = WORLD;
  const FIRE = { x: 100, y: 176 };
  const TOWER_TOP = 124;
  const LEADER = { x: 52, y: 99 };

  let cv, ctx, scale = 1, time = 0, night = 0;
  // EX: cenário extra à esquerda (em pixels do mundo) quando a área é mais larga que 480×200; o mundo do jogo continua de 0 a W
  let EX = 0;
  const worldT = () => ctx.setTransform(scale, 0, 0, scale, EX * scale, 0);
  let shake = 0, redFlash = 0, wallJolt = 0, leaderMuzzle = 0, champMuzzle = 0;
  const towerMuzzle = [0, 0, 0];
  const parts = [], decals = [], tracers = [], texts = [], corpses = [], people = [], lights = [];
  const travelers = [], flashes = [], planes = [], toasts = [];
  const later = [];   // efeitos agendados (ácido ou granada chegando no muro)
  const after = (t, fn) => later.push({ t, fn });
  let hordeVis = 0;
  const hitAt = new Map();
  let banner = null, pid = 1;
  let alert = null;   // alerta de onda perigosa (contagem até a horda)
  const ptr = { x: W / 2, y: H / 2, in: false, down: false };
  let dayHintT = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.floor(rand(a, b + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const shade = (c, f) => c.map(v => Math.max(0, Math.min(255, Math.round(v * f))));
  const prune = (arr, keep) => { for (let i = arr.length - 1; i >= 0; i--) if (!keep(arr[i])) arr.splice(i, 1); };

  // Cores em array recebem o tom da noite; strings (luzes) não.
  function T(c) {
    if (typeof c === 'string') return c;
    const n = night;
    return `rgb(${Math.round(c[0] * (1 - n * 0.5))},${Math.round(c[1] * (1 - n * 0.47))},${Math.round(c[2] * (1 - n * 0.3) + n * 14)})`;
  }
  function rect(c, x, y, w, h) { ctx.fillStyle = T(c); ctx.fillRect(x, y, w, h); }
  function circle(c, x, y, r) { ctx.fillStyle = T(c); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function light(x, y, r, c, a) { lights.push({ x, y, r, c, a }); }

  const city = (() => {
    const r = seeded(7), far = [], near = [];
    for (let x = -10; x < W + 20;) {
      const w = 18 + r() * 30, h = 40 + r() * 55;
      far.push({ x, w, h, jag: [r() * 8, r() * 10, r() * 6, r() * 10] });
      x += w + r() * 4;
    }
    for (let x = 60; x < W + 20;) {
      const w = 16 + r() * 26, h = 22 + r() * 40, win = [];
      for (let wy = 8; wy < h - 4; wy += 7)
        for (let wx = 3; wx < w - 4; wx += 6)
          if (r() < 0.55) win.push({ x: wx, y: wy, lit: r() < 0.15, f: r() * 10 });
      near.push({ x, w, h, win, jag: [r() * 6, r() * 12, r() * 4, r() * 9] });
      x += w + 3 + r() * 12;
    }
    const stars = Array.from({ length: 70 }, () => ({ x: r() * W, y: r() * 95, tw: r() * 6 }));
    const cracks = Array.from({ length: 25 }, () => ({ x: r() * W, y: 160 + r() * 34, w: 2 + r() * 8 }));
    const horde = Array.from({ length: 45 }, () => ({ x: 200 + r() * 300, y: GY - r() * 3, s: 0.5 + r() * 0.4, sp: 2 + r() * 3, ph: r() * 6 }));
    const fog = Array.from({ length: 6 }, () => ({ x: r() * W, y: 162 + r() * 30, w: 60 + r() * 80, sp: 3 + r() * 4 }));
    // à esquerda do abrigo (só aparece em telas largas): mais prédios e estrelas, com outra semente para não mexer nos de sempre
    const l = seeded(23);
    for (let x = -12; x > -700;) {
      const w = 18 + l() * 30, h = 40 + l() * 55; x -= w + l() * 4;
      far.unshift({ x, w, h, jag: [l() * 8, l() * 10, l() * 6, l() * 10] });
    }
    for (let x = -4; x > -700;) {
      const w = 16 + l() * 26, h = 22 + l() * 40, win = []; x -= w + 3 + l() * 12;
      for (let wy = 8; wy < h - 4; wy += 7) for (let wx = 3; wx < w - 4; wx += 6) if (l() < 0.55) win.push({ x: wx, y: wy, lit: l() < 0.15, f: l() * 10 });
      near.unshift({ x, w, h, win, jag: [l() * 6, l() * 12, l() * 4, l() * 9] });
    }
    for (let i = 0; i < 100; i++) stars.push({ x: -700 + l() * 700, y: l() * 95, tw: l() * 6 });
    return { far, near, stars, cracks, horde, fog };
  })();

  // Paletas dos estilos visuais (Configurações → Estilo do cenário)
  const LOOKS = {
    classic: { dayTop: [118, 128, 128], dayBot: [200, 152, 100], nightTop: [22, 28, 52], nightBot: [56, 52, 84], wave: [96, 34, 36],
               far: [128, 118, 110], near: [84, 80, 78], win: [46, 44, 48], lit: ['240,200,96'] },
    synth:   { dayTop: [46, 22, 92], dayBot: [255, 112, 150], nightTop: [26, 14, 56], nightBot: [100, 34, 124], wave: [126, 30, 96],
               far: [104, 50, 140], near: [44, 24, 72], win: [70, 36, 96], lit: ['255,80,200', '80,230,255'], neon: true },
    terror:  { dayTop: [96, 104, 98], dayBot: [156, 150, 124], nightTop: [18, 24, 20], nightBot: [46, 58, 46], wave: [78, 32, 28],
               far: [92, 98, 90], near: [54, 58, 52], win: [30, 34, 30], lit: ['190,220,120'], fog: 0.45 },
  };
  const look = () => LOOKS[sceneStyle()] || LOOKS.classic;

  function building(b, base, color, neon) {
    ctx.fillStyle = T(color);
    ctx.beginPath();
    ctx.moveTo(b.x, base);
    ctx.lineTo(b.x, base - b.h + b.jag[0]);
    ctx.lineTo(b.x + b.w * 0.35, base - b.h + b.jag[1]);
    ctx.lineTo(b.x + b.w * 0.6, base - b.h + b.jag[2]);
    ctx.lineTo(b.x + b.w, base - b.h + b.jag[3]);
    ctx.lineTo(b.x + b.w, base);
    ctx.fill();
    if (neon) {
      // contorno neon no topo dos prédios
      ctx.strokeStyle = neon; ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(b.x, base - b.h + b.jag[0]);
      ctx.lineTo(b.x + b.w * 0.35, base - b.h + b.jag[1]);
      ctx.lineTo(b.x + b.w * 0.6, base - b.h + b.jag[2]);
      ctx.lineTo(b.x + b.w, base - b.h + b.jag[3]);
      ctx.stroke();
    }
  }

  const SKINS = [[234, 192, 160], [200, 150, 110], [150, 100, 70], [110, 72, 50], [224, 176, 140]];
  const HAIRS = [[40, 30, 20], [90, 60, 30], [20, 20, 20], [160, 120, 60], [120, 120, 120], [150, 60, 30]];
  const JOBLOOK = {
    forrageiro: { shirt: [96, 122, 64], pants: [90, 70, 50] },
    coletor:    { shirt: [184, 112, 52], pants: [60, 64, 80] },
    armeiro:    { shirt: [80, 92, 112], pants: [50, 50, 58], apron: true },
    guarda:     { shirt: [88, 98, 62], pants: [70, 74, 52], helmet: true },
    medico:     { shirt: [222, 222, 216], pants: [90, 110, 140], cross: true },
    cientista:  { shirt: [236, 240, 240], pants: [60, 80, 100] },
    ocioso:     {},
    ferido:     { bandage: true },
  };
  const ZSKIN = [[112, 140, 92], [124, 134, 88], [98, 126, 96], [130, 140, 110]];
  const ZSHIRT = [[74, 62, 84], [96, 52, 52], [62, 74, 62], [80, 80, 90], [110, 96, 70]];

  // Armas do líder em pixel art (coordenadas locais do boneco virado para a direita, pés em 0,0).
  // tip: ponta do cano, de onde saem clarão, traçante, granada e foguete.
  const G_DARK = [34, 34, 38], G_STEEL = [96, 100, 108], G_WOOD = [112, 72, 36], G_OLIVE = [78, 88, 48];
  // cores de cada arma vêm da skin equipada (WSkins.pal: o padrão reproduz as cores originais); skin: detalhes por cima
  const gp = w => (typeof WSkins !== 'undefined' ? WSkins.pal(w) : { body: G_WOOD, bodyHi: G_WOOD, bodyLo: G_DARK, metal: G_DARK, metalHi: G_STEEL, metalLo: G_DARK, accent: [170, 40, 30], glow: [150, 200, 230] });
  const skinDeco = (w, R, dy) => { if (typeof WSkins !== 'undefined') WSkins.mini(w, (c, x, y, ww, hh) => R(c, x, y + dy, ww, hh), time); };
  // cor do traçante das armas novas (as outras usam o padrão)
  const LW_TRACE = { pregadeira: '190,190,200', besta: '200,160,90', arpao: '170,150,110', rifle50: '255,255,255', metralhadora: '255,200,120', fuzil: '255,235,170' };
  const GUNS = {
    pistola: { tip: [8, -11], draw(R, o, dy) {
      const k = gp('pistola');
      R(o.shirt, 0, -10 + dy, 5, 2);                                  // braço esticado
      R(k.metal, 5, -11 + dy, 3, 1); R(k.metalHi, 5, -12 + dy, 2, 1); // cano e ferrolho
      R(o.skin, 5, -10 + dy, 1, 2); R(k.body, 6, -10 + dy, 1, 1);     // mão no cabo
      skinDeco('pistola', R, dy);
    } },
    espingarda: { tip: [12, -11], draw(R, o, dy) {
      const k = gp('espingarda');
      R(k.body, -1, -10 + dy, 3, 2);                                  // coronha
      R(k.metal, 2, -11 + dy, 3, 2);                                  // caixa
      R(k.metalHi, 5, -11 + dy, 7, 1); R(k.metal, 5, -10 + dy, 5, 1); // cano duplo
      R(k.body, 7, -10 + dy, 2, 1);                                   // telha (pump)
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 7, -9 + dy, 2, 1);     // braços: gatilho e telha
      skinDeco('espingarda', R, dy);
    } },
    rifle: { tip: [13, -11], draw(R, o, dy) {
      const k = gp('rifle');
      R(k.body, -1, -10 + dy, 4, 2); R(k.body, 3, -11 + dy, 4, 1);    // coronha e guarda-mão
      R(k.metal, 7, -11 + dy, 6, 1);                                  // cano longo
      R(k.metal, 3, -13 + dy, 4, 1); R(k.metalHi, 4, -12 + dy, 1, 1); R(k.glow, 7, -13 + dy, 1, 1);   // luneta
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 6, -10 + dy, 1, 1);
      skinDeco('rifle', R, dy);
    } },
    smg: { tip: [10, -11], draw(R, o, dy) {
      const k = gp('smg');
      R(k.metal, -1, -11 + dy, 2, 1);                                 // coronha de arame
      R(k.metal, 1, -11 + dy, 6, 2); R(k.metalHi, 7, -11 + dy, 3, 1); // corpo e cano curto
      R(k.bodyLo, 4, -9 + dy, 1, 3);                                  // pente
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 3, -9 + dy, 1, 1); R(o.skin, 6, -10 + dy, 1, 1);
      skinDeco('smg', R, dy);
    } },
    granadas: { tip: [11, -11], draw(R, o, dy) {
      const k = gp('granadas');
      R(k.metal, -1, -10 + dy, 2, 1);                                 // coronha
      R(k.body, 1, -12 + dy, 9, 3);                                   // tubo grosso
      R(k.bodyLo, 3, -12 + dy, 3, 3);                                 // tambor
      R(k.metal, 10, -12 + dy, 1, 3);                                 // boca
      R(o.shirt, 0, -10 + dy, 2, 2); R(o.skin, 2, -9 + dy, 1, 2); R(o.skin, 7, -9 + dy, 1, 1);
      skinDeco('granadas', R, dy);
    } },
    chamas: { tip: [11, -11], draw(R, o, dy) {
      const k = gp('chamas');
      R(k.accent, -5, -13 + dy, 2, 7); R(shade(k.accent, 0.7), -5, -13 + dy, 2, 1);   // tanque nas costas
      R(k.metalLo, -3, -8 + dy, 3, 1);                                // mangueira
      R(k.metalHi, 1, -11 + dy, 8, 2); R(k.metal, 9, -11 + dy, 2, 1); // lança e bico
      R(k.body, 3, -9 + dy, 1, 2);                                    // cabo
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 3, -10 + dy, 1, 1);
      R(Math.random() < 0.5 ? [255, 160, 40] : [255, 220, 90], 11, -11 + dy, 1, 1);   // chama-piloto
      skinDeco('chamas', R, dy);
    } },
    bazuca: { tip: [15, -13], draw(R, o, dy) {
      const k = gp('bazuca');
      R(k.bodyLo, -6, -14 + dy, 3, 3);                                // traseira, saindo atrás da cabeça
      R(k.body, 3, -14 + dy, 10, 3);                                  // tubo no ombro, à frente do rosto
      R(k.bodyLo, 13, -15 + dy, 2, 5);                                // boca
      R(k.metal, 6, -16 + dy, 2, 2);                                  // mira
      R(k.metal, 3, -11 + dy, 1, 2); R(k.metal, 6, -11 + dy, 1, 2);   // empunhaduras
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 3, -10 + dy, 1, 1); R(o.skin, 6, -10 + dy, 1, 1);
      skinDeco('bazuca', R, dy);
    } },
    revolver: { tip: [9, -11], draw(R, o, dy) {
      const k = gp('revolver');
      R(o.shirt, 0, -10 + dy, 5, 2);                                  // braço esticado
      R(k.metal, 5, -11 + dy, 4, 1); R(k.metalHi, 6, -12 + dy, 2, 1); // cano e tambor
      R(k.body, 5, -10 + dy, 1, 2); R(o.skin, 5, -10 + dy, 1, 1);     // cabo de madeira e mão
      skinDeco('revolver', R, dy);
    } },
    pregadeira: { tip: [10, -11], draw(R, o, dy) {
      const k = gp('pregadeira');
      R(k.body, 2, -12 + dy, 6, 3); R(k.bodyHi, 2, -12 + dy, 6, 1);   // corpo da ferramenta
      R(k.metal, 8, -11 + dy, 2, 1);                                  // bico
      R(k.metalHi, 1, -13 + dy, 5, 1);                                // pente de pregos
      R(k.bodyLo, 3, -9 + dy, 2, 2);                                  // cabo
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 3, -9 + dy, 1, 1);
      skinDeco('pregadeira', R, dy);
    } },
    besta: { tip: [12, -11], draw(R, o, dy) {
      const k = gp('besta');
      R(k.body, -1, -10 + dy, 9, 1);                                  // coronha e trilho
      R(k.metal, 9, -14 + dy, 1, 7);                                  // arco
      R([226, 222, 206], 8, -13 + dy, 1, 5);                          // corda
      R(k.metalHi, 6, -11 + dy, 6, 1);                                // virote
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 3, -9 + dy, 1, 1);
      skinDeco('besta', R, dy);
    } },
    arpao: { tip: [13, -11], draw(R, o, dy) {
      const k = gp('arpao');
      R(k.metal, 0, -11 + dy, 10, 2);                                 // tubo
      R(k.metalHi, 10, -11 + dy, 3, 1); R(k.metalHi, 12, -12 + dy, 1, 3);   // ponta farpada
      R([180, 160, 120], 2, -9 + dy, 2, 2);                           // rolo de corda
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 5, -9 + dy, 1, 1);
      skinDeco('arpao', R, dy);
    } },
    escopeta: { tip: [12, -11], draw(R, o, dy) {
      const k = gp('escopeta');
      R(k.body, -1, -10 + dy, 3, 2);                                  // coronha
      R(k.metal, 2, -11 + dy, 9, 2); R(k.metalHi, 5, -12 + dy, 6, 1); // caixa e cano
      R(k.bodyLo, 4, -9 + dy, 3, 3);                                  // tambor
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 8, -9 + dy, 1, 1);
      skinDeco('escopeta', R, dy);
    } },
    fuzil: { tip: [13, -11], draw(R, o, dy) {
      const k = gp('fuzil');
      R(k.body, -1, -10 + dy, 3, 2);                                  // coronha
      R(k.metal, 2, -11 + dy, 8, 2); R(k.metalHi, 10, -11 + dy, 3, 1);   // corpo e cano
      R(k.bodyLo, 5, -9 + dy, 2, 3);                                  // pente curvo
      R(k.metal, 4, -12 + dy, 2, 1);                                  // mira
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 3, -9 + dy, 1, 1); R(o.skin, 8, -10 + dy, 1, 1);
      skinDeco('fuzil', R, dy);
    } },
    metralhadora: { tip: [14, -11], draw(R, o, dy) {
      const k = gp('metralhadora'), hot = (S.heat || 0) > 0.6 || S.heatLock > 0;
      R(k.metal, 0, -12 + dy, 10, 3);                                 // corpo pesado
      R(hot ? [255, 110, 50] : k.metalHi, 10, -11 + dy, 4, 1);        // cano (fica em brasa quando esquenta)
      R(k.metalLo, 11, -12 + dy, 1, 1); R(k.metalLo, 13, -12 + dy, 1, 1);   // furos do protetor
      R([200, 170, 60], 2, -9 + dy, 3, 2); R([150, 120, 40], 3, -8 + dy, 1, 2);   // fita de balas
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 4, -9 + dy, 1, 1);
      skinDeco('metralhadora', R, dy);
    } },
    rifle50: { tip: [16, -11], draw(R, o, dy) {
      const k = gp('rifle50');
      R(k.body, -2, -10 + dy, 4, 2);                                  // coronha
      R(k.metal, 2, -11 + dy, 10, 2); R(k.metalHi, 12, -11 + dy, 4, 1);   // corpo e cano longo
      R(k.metal, 15, -12 + dy, 1, 3);                                 // freio de boca
      R(k.metal, 4, -14 + dy, 5, 2); R(k.glow, 9, -14 + dy, 1, 1);    // luneta grande
      R(k.metal, 11, -9 + dy, 1, 2);                                  // bipé
      R(o.shirt, 0, -10 + dy, 3, 2); R(o.skin, 6, -10 + dy, 1, 1);
      skinDeco('rifle50', R, dy);
    } },
  };
  // ---------- mira: braço e arma do líder acompanham o ponteiro ----------
  // O braço e a arma são desenhados num canvas pequeno (coordenadas do boneco) e girados em volta do ombro como imagem,
  // com o filtro de pixel ligado: a pixel art continua nítida em qualquer ângulo.
  const AIM_PIV = { x: 1, y: -10 }, AIM_MIN = -0.55, AIM_MAX = 0.8;   // ombro · limites (radianos: para cima / para baixo)
  const GOFF = typeof document !== 'undefined' ? document.createElement('canvas') : null, GOX = 14, GOY = 26;
  if (GOFF) { GOFF.width = 48; GOFF.height = 34; }
  let aimAng = 0.2;
  function drawGunAimed(o, dy) {
    const main = ctx, g = GOFF.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, GOFF.width, GOFF.height); g.globalAlpha = 1;
    g.translate(GOX, GOY);
    // skins fantasmas (Caçador Espectral, Água-Viva): a arma inteira fica translúcida e cintila
    if (typeof WSkins !== 'undefined' && WSkins.ghost(o.gun)) g.globalAlpha = 0.6 + 0.2 * Math.sin(time * 3);
    ctx = g;
    GUNS[o.gun].draw((c, a, b, w, h) => rect(o.flash ? '#ffffff' : c, a, b, w, h), o, 0);
    ctx = main;
    main.save();
    main.translate(AIM_PIV.x, AIM_PIV.y + dy);
    main.rotate(o.aim);
    main.imageSmoothingEnabled = false;
    main.drawImage(GOFF, -GOX - AIM_PIV.x, -GOY - AIM_PIV.y);
    main.restore();
  }
  // ângulo da mira (suavizado): para o ponteiro durante a horda; parado, arma levemente abaixada
  function updateAim() {
    const want = S.horde.active && ptr.in
      ? Math.max(AIM_MIN, Math.min(AIM_MAX, Math.atan2(ptr.y - (LEADER.y + AIM_PIV.y), Math.max(4, ptr.x - (LEADER.x + AIM_PIV.x)))))
      : 0.12;
    aimAng += (want - aimAng) * 0.35;
  }
  // ponto girado em volta do ombro do líder
  const aimRot = (lx, ly) => { const dx = lx - AIM_PIV.x, dy = ly - AIM_PIV.y, c = Math.cos(aimAng), si = Math.sin(aimAng);
    return { x: LEADER.x + AIM_PIV.x + dx * c - dy * si, y: LEADER.y + AIM_PIV.y + dx * si + dy * c }; };
  let leaderSwap = 0;   // anima a troca de arma (abaixa e levanta)
  const leaderGun = () => (S.horde.active ? Weapons.current() : null);
  const gunTip = () => { const k = leaderGun(), g = GUNS[k]; const t = g ? g.tip : [9, -11]; return aimRot(t[0] + (k && typeof WSkins !== 'undefined' ? WSkins.tipDx(k) : 0), t[1]); };

  function drawHuman(x, y, o) {
    const s = o.scale || 1;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale((o.face || 1) * s, s * (o.sy || 1));   // sy: achata (agachado) ou estica (no salto)
    // partes soltas do corpo: oy desloca o pivô para o centro da parte; clip mostra só aquela faixa
    if (o.oy) ctx.translate(0, o.oy);
    if (o.clip) { ctx.beginPath(); ctx.rect(-12, o.clip[0], 24, o.clip[1] - o.clip[0]); ctx.clip(); }
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    const R = (c, a, b, w, h) => rect(o.flash ? '#ffffff' : c, a, b, w, h);
    if (o.rig) { o.rig(R, o); ctx.restore(); return; }   // corpo que não é humano (Mula sem Cabeça)
    const p = o.pose || 'stand';
    const moving = p === 'walk' || p === 'carry' || p === 'zwalk';
    const sw = moving ? Math.round(Math.sin(o.phase) * 1.5) : 0;
    const bob = moving ? -Math.round(Math.abs(Math.sin(o.phase))) : 0;
    const crouch = p === 'work' && o.crouch ? 2 : 0;
    const sit = p === 'sit' ? 3 : 0;
    const dy = bob + crouch + sit;
    const shoe = o.boots || [40, 34, 30];

    // pernas
    if (sit) { R(o.pants, -2, -3, 6, 2); R(shoe, 4, -3, 1, 2); }
    else if (crouch) { R(o.pants, -2, -3, 5, 3); R(shoe, -2, -1, 2, 1); R(shoe, 2, -1, 2, 1); }
    else {
      R(o.pants, -2 + sw, -5, 2, 4); R(o.pants, 1 - sw, -5, 2, 4);
      R(shoe, -2 + sw, -1, 2, 1); R(shoe, 1 - sw, -1, 2, 1);
    }
    if (o.pack) { R(o.pack, -5, -11 + dy, 2, 5); R(shade(o.pack, 0.75), -5, -11 + dy, 2, 1); }
    // corpo
    if (o.fat) {
      R(o.shirt, -4, -12 + dy, 8, 7); R(o.skin, -3, -8 + dy, 6, 2);
      R([190, 160, 90], -2, -10 + dy, 1, 1); R([190, 160, 90], 2, -7 + dy, 1, 1); R([190, 160, 90], 0, -11 + dy, 1, 1);
    } else R(o.shirt, -3, -11 + dy, 6, 6);
    R(o.belt || [40, 32, 26], -3, -6 + dy, 6, 1);
    if (o.vest) { R(o.vest, -3, -11 + dy, 6, 4); R([220, 190, 40], -3, -9 + dy, 6, 1); }
    if (o.spores) { R([190, 120, 220], -2, -10 + dy, 1, 1); R([190, 120, 220], 1, -8 + dy, 1, 1); R([150, 90, 190], 2, -11 + dy, 1, 1); }
    if (o.spikes) { R([220, 210, 190], -4, -13 + dy, 1, 2); R([220, 210, 190], -4, -10 + dy, 1, 2); R([220, 210, 190], -3, -15 + dy, 1, 2); R([120, 20, 20], -1, -10 + dy, 3, 2); }
    if (o.apron) R([110, 80, 50], -1, -9 + dy, 4, 4);
    if (o.cross) { R([200, 40, 40], 0, -10 + dy, 1, 3); R([200, 40, 40], -1, -9 + dy, 3, 1); }
    if (o.torn) { R(o.skin, -2, -8 + dy, 2, 1); R(o.skin, 1, -10 + dy, 1, 1); R([120, 20, 20], 0, -7 + dy, 1, 1); }
    if (o.body) o.body(R, dy, o);   // roupas com detalhes (skins de personagem)
    // cabeça
    const hx = -2 + (o.lean || 0);
    const hairOn = !o.noHair;   // capacetes e capuzes fechados escondem o cabelo
    if (hairOn && o.afro) R(o.hair, hx - 1, -19 + dy, 7, 4);
    if (hairOn && o.bun) R(o.hair, hx - 1, -19 + dy, 3, 2);
    R(o.skin, hx, -16 + dy, 5, 5);
    if (hairOn) {
      if (o.bald || o.mohawk) R(o.hair, hx, -15 + dy, 1, 2);   // só os lados
      else { R(o.hair, hx, -17 + dy, 5, 2); R(o.hair, hx, -16 + dy, 1, 3); }
      if (o.mohawk) R(o.hair, hx + 1, -19 + dy, 3, 3);
      if (o.longHair) R(o.hair, hx - 1, -16 + dy, 2, 7);
      if (o.afro) R(o.hair, hx - 1, -16 + dy, 2, 4);
    }
    if (o.cap) { R(o.cap, hx - 1, -18 + dy, 6, 2); R(o.cap, hx + 4, -17 + dy, 2, 1); }
    if (o.helmet) R(o.helmet === true ? [70, 78, 50] : o.helmet, hx - 1, -18 + dy, 7, 3);
    if (o.bandage) { R([236, 232, 220], hx, -16 + dy, 5, 1); R([180, 30, 30], hx + 1, -16 + dy, 1, 1); R([236, 232, 220], -1, -9 + dy, 4, 2); }
    R(o.eye || [20, 20, 20], hx + 3, -14 + dy, 1, 1);
    if (o.beard) { R(o.beard, hx + 1, -12 + dy, 4, 2); R(o.beard, hx, -14 + dy, 1, 3); }
    if (o.mustache) R(o.mustache, hx + 2, -12 + dy, 3, 1);
    if (o.glasses) { R([30, 30, 30], hx + 2, -14 + dy, 3, 1); R(o.glasses === 'sun' ? [20, 20, 20] : [170, 210, 230], hx + 3, -14 + dy, 1, 1); }
    if (o.goggles) { R([50, 50, 55], hx, -15 + dy, 5, 1); R([120, 200, 220], hx + 3, -15 + dy, 2, 1); }
    if (o.patch) { R([20, 20, 20], hx, -15 + dy, 5, 1); R([20, 20, 20], hx + 3, -14 + dy, 2, 1); }
    if (o.hardhat) { R(o.hardhat, hx - 1, -19 + dy, 6, 3); R(o.hardhat, hx + 5, -17 + dy, 1, 1); R(shade(o.hardhat, 0.8), hx - 1, -17 + dy, 7, 1); }
    if (o.beret) { R(o.beret, hx - 1, -18 + dy, 6, 2); R(o.beret, hx + 4, -19 + dy, 2, 1); }
    if (o.bandana) { R(o.bandana, hx, -17 + dy, 5, 2); R(o.bandana, hx - 2, -16 + dy, 2, 1); R(o.bandana, hx - 2, -15 + dy, 1, 1); }
    if (o.scarf) { R(o.scarf, -3, -11 + dy, 6, 1); R(o.scarf, -4, -11 + dy, 1, 3); }
    if (o.mask) R(o.mask, hx + 1, -13 + dy, 4, 2);
    if (o.riot) { R([24, 28, 38], hx - 1, -18 + dy, 7, 4); R([110, 150, 180], hx + 3, -16 + dy, 3, 2); R([24, 28, 38], hx - 1, -14 + dy, 1, 3); }
    if (o.spores) { R([190, 120, 220], hx + 1, -16 + dy, 1, 1); R([150, 90, 190], hx + 4, -13 + dy, 1, 1); }
    if (o.mouth) R([90, 20, 20], hx + 3, -12 + dy, 2, 1);
    if (o.drool) R('#9be35a', hx + 4, -12 + dy, 1, 2 + Math.round(Math.abs(Math.sin(o.phase))));
    if (o.head) o.head(R, dy, o, hx);   // chapéus, capacetes e máscaras das skins de personagem
    // braços
    switch (p) {
      case 'aim':
        if (o.gun && GUNS[o.gun] && o.aim != null) { drawGunAimed(o.sleeve || o.glove ? { ...o, shirt: o.sleeve || o.shirt, skin: o.glove || o.skin } : o, dy + (o.gunDy || 0)); break; }
        if (o.gun && GUNS[o.gun]) { GUNS[o.gun].draw(R, o.sleeve || o.glove ? { ...o, shirt: o.sleeve || o.shirt, skin: o.glove || o.skin } : o, dy + (o.gunDy || 0)); break; }
        R(o.shirt, 0, -10 + dy, 4, 2); R(o.skin, 4, -10 + dy, 1, 2);
        R([30, 30, 30], 2, -11 + dy, 7, 1); R([90, 60, 30], 0, -10 + dy, 2, 1);
        break;
      case 'work': {
        const up = Math.sin(o.phase * 2.5) > 0, tool = o.crouch ? [90, 70, 40] : [140, 140, 150];
        if (up) { R(o.shirt, 1, -12 + dy, 2, 3); R(o.skin, 1, -13 + dy, 2, 1); R(tool, 2, -16 + dy, 1, 3); }
        else { R(o.shirt, 1, -10 + dy, 3, 2); R(o.skin, 4, -9 + dy, 1, 2); R(tool, 5, -10 + dy, 1, 3); }
        break;
      }
      case 'carry':
        R([122, 90, 48], -6, -13 + dy, 4, 6); R([90, 64, 32], -6, -13 + dy, 4, 1);
        R(o.shirt, 0, -10 + dy, 2, 4);
        break;
      case 'zwalk': case 'zattack': {
        const a = p === 'zattack' ? Math.round(Math.sin(o.phase * 1.5) * 2) : 0;
        if (!o.oneArm) { R(shade(o.shirt, 0.8), 1, -11 + dy - a, 5, 2); R(o.skin, 6, -11 + dy - a, 1, 2); }
        else R([120, 20, 20], 1, -11 + dy, 1, 2);
        R(o.shirt, 0, -9 + dy + a, 5, 2); R(o.skin, 5, -9 + dy + a, 1, 2);
        break;
      }
      case 'sit':
        R(o.shirt, 1, -10 + dy, 2, 3); R(o.skin, 2, -7 + dy, 2, 1);
        break;
      default:
        R(shade(o.sleeve || o.shirt, 0.85), -1 - sw, -10 + dy, 2, 5); R(o.glove || o.skin, -1 - sw, -5 + dy, 2, 1);
    }
    if (o.front) o.front(R, dy, o, hx);   // objetos na frente do corpo (cajado...)
    // detalhes próprios de cada chefe, nas mesmas coordenadas do boneco
    if (o.extra) o.extra(R, dy, o);
    ctx.restore();
  }

  const ZPANTS = [[52, 50, 62], [70, 60, 46], [40, 44, 70], [80, 76, 70]];
  const ZHAIR = [[40, 46, 36], [70, 60, 50], [110, 90, 60], [30, 30, 30], [140, 140, 130]];
  const ZCAPS = [[160, 40, 40], [40, 70, 140], [200, 170, 60]];
  const lookCache = new Map();

  // ---------- chefes: cores próprias e detalhes desenhados por cima do boneco ----------
  const BONE = [214, 204, 180], BONE_D = [160, 150, 128];
  const BOSSLOOK = {
    saltador:   { skin: [120, 152, 172], shirt: [56, 66, 88], pants: [40, 46, 64], eye: [120, 255, 240], lean: 2 },
    rolador:    { skin: [156, 112, 78], shirt: [118, 80, 48], pants: [88, 60, 40], eye: [255, 150, 40] },
    matriarca:  { skin: [150, 118, 140], shirt: [98, 58, 88], pants: [70, 40, 60], eye: [255, 80, 170], hair: [60, 30, 50], longHair: true, bald: false },
    colosso:    { skin: [150, 92, 80], shirt: [96, 74, 62], pants: [62, 50, 44], eye: [255, 200, 60] },
    escavador:  { skin: [128, 116, 88], shirt: [112, 90, 58], pants: [70, 60, 40], eye: [255, 230, 120], hardhat: [220, 176, 46] },
    colossal:   { skin: [176, 156, 108], shirt: [136, 124, 100], pants: [90, 80, 70], eye: [255, 255, 120], fat: true },
    carcaca:    { skin: [196, 186, 164], shirt: [72, 40, 40], pants: [42, 30, 30], eye: [255, 60, 40] },
    cuspideira: { skin: [138, 170, 62], shirt: [68, 90, 40], pants: [50, 60, 36], eye: [200, 255, 80], drool: true },
    reiuivador: { skin: [192, 192, 176], hair: [244, 244, 232], longHair: true, bald: false, shirt: [84, 40, 116], pants: [60, 30, 84], eye: [255, 240, 120] },
    // chefes do evento de Halloween (mesma luta do chefe base, outro visual)
    mula:       { skin: [92, 60, 38], shirt: [92, 60, 38], pants: [60, 38, 24], eye: [255, 160, 40], rig: drawMula },
    bruxa:      { skin: [126, 160, 96], hair: [30, 24, 36], longHair: true, bald: false, shirt: [52, 36, 72], pants: [40, 28, 56], eye: [255, 70, 40], boots: [30, 24, 30], mouth: true },
    ilusionista: { skin: [196, 196, 178], hair: [24, 22, 26], bald: false, shirt: [30, 30, 36], pants: [30, 30, 36], eye: [220, 40, 50], mustache: [24, 22, 26], mouth: false, torn: false, oneArm: false },
    necromante: { skin: [176, 186, 160], hair: [30, 40, 30], bald: true, shirt: [34, 44, 36], pants: [34, 44, 36], eye: [120, 255, 120], mouth: false, torn: false, oneArm: false, boots: [24, 30, 26] },
    breu:       { skin: [18, 16, 22], hair: [14, 12, 18], bald: true, shirt: [16, 14, 20], pants: [16, 14, 20], eye: [255, 250, 220], mouth: false, torn: false, oneArm: false, boots: [12, 10, 14] },
    saci:       { skin: [86, 56, 40], shirt: [86, 56, 40], pants: [190, 40, 40], eye: [250, 250, 240], rig: drawSaci },
    dama:       { skin: [232, 222, 214], hair: [22, 20, 26], longHair: true, bald: false, shirt: [238, 238, 246], pants: [238, 238, 246], eye: [40, 40, 70], mouth: false, torn: false, oneArm: false, boots: [238, 238, 246] },
    // chefes do evento de Natal
    boneco:     { skin: [236, 240, 248], shirt: [236, 240, 248], pants: [236, 240, 248], eye: [20, 20, 24], rig: drawBoneco },
    rena:       { skin: [140, 96, 58], shirt: [140, 96, 58], pants: [96, 64, 38], eye: [20, 16, 14], rig: drawRena },
    krampus:    { skin: [70, 48, 42], hair: [40, 28, 24], bald: false, shirt: [52, 36, 30], pants: [40, 30, 26], eye: [255, 200, 40], boots: [30, 24, 20], mouth: false },
    treno:      { skin: [180, 240, 255], shirt: [180, 240, 255], pants: [180, 240, 255], eye: [255, 255, 255], rig: drawTreno, alpha: 0.88 },
    pinheiro:   { skin: [44, 110, 60], shirt: [44, 110, 60], pants: [96, 64, 36], eye: [255, 220, 60], rig: drawPinheiro },
    rainha:     { skin: [200, 226, 240], hair: [230, 245, 255], longHair: true, bald: false, shirt: [120, 180, 230], pants: [90, 150, 210], eye: [140, 220, 255], boots: [200, 230, 255], mouth: false, torn: false, oneArm: false },
    saco:       { skin: [86, 74, 66], hair: [40, 30, 26], bald: true, shirt: [60, 44, 36], pants: [44, 34, 28], eye: [255, 90, 40], boots: [30, 24, 20], mouth: false, oneArm: false },
    noelmau:    { skin: [196, 176, 150], hair: [170, 166, 156], bald: false, beard: [190, 186, 176], shirt: [150, 30, 34], pants: [120, 28, 30], eye: [255, 50, 40], belt: [20, 20, 20], boots: [20, 20, 20], mask: null, helmet: false },
    lobisomem:  { skin: [104, 74, 50], hair: [84, 58, 38], longHair: true, bald: false, shirt: [72, 52, 90], pants: [56, 60, 74], eye: [255, 204, 48], torn: true, mouth: false },
    gigante:    { skin: [128, 108, 160], shirt: [70, 54, 96], pants: [52, 42, 70], eye: [220, 150, 255], spores: true },
    chefao:     { shirt: [44, 44, 48], pants: [52, 42, 32], helmet: true, mask: [150, 20, 20], eye: [20, 20, 20], bald: false },
    cria:       { skin: [160, 122, 146], shirt: [150, 112, 136], pants: [140, 104, 126], eye: [255, 80, 170], mouth: true },
    broto:      { skin: [128, 116, 150], shirt: [70, 60, 90], spores: true },
  };
  // detalhes (coordenadas locais: frente em +x, pés em 0) · z: o zumbi, para animar com o estado
  const BOSSX = {
    saltador(R, dy, o, z) {
      const sk = shade(o.skin, 0.75);
      R(sk, -4, -13 + dy, 1, 7);                                   // espinha saltada
      R(sk, -3, -5, 2, 2); R(sk, 1, -5, 2, 2);                     // coxas enormes
      R([230, 230, 220], 7, -11 + dy, 1, 1); R([230, 230, 220], 6, -8 + dy, 1, 1);   // garras
    },
    rolador(R, dy, o) {
      for (let i = 0; i < 4; i++) R(i % 2 ? [128, 100, 70] : [96, 74, 52], -5, -15 + dy + i * 3, 4, 3);   // placas das costas
      R([128, 100, 70], -3, -18 + dy, 7, 2);
    },
    matriarca(R, dy, o) {
      const p = Math.round(Math.sin(time * 4) * 0.8);
      R([170, 120, 150], -9 - p, -16 + dy, 6 + p, 10);              // bolsa de ovos nas costas, pulsando
      R([220, 200, 160], -8, -14 + dy, 1, 1); R([220, 200, 160], -6, -11 + dy, 1, 1); R([220, 200, 160], -8, -9 + dy, 1, 1);
      R(o.skin, 1, -7 + dy, 5, 1); R(o.skin, 6, -6 + dy, 1, 1);    // braços extras
    },
    colosso(R, dy, o, z) {
      if (!z.ph) {                                                 // casca de pedra
        R([112, 110, 104], -5, -14 + dy, 10, 10); R([90, 88, 84], -5, -10 + dy, 10, 1); R([90, 88, 84], -1, -14 + dy, 1, 4);
        R([112, 110, 104], -3, -19 + dy, 8, 3);
      } else {                                                     // carne exposta
        R([176, 52, 52], -3, -11 + dy, 6, 6); R([120, 20, 20], -1, -10 + dy, 1, 4); R([120, 20, 20], 1, -8 + dy, 2, 1);
      }
    },
    escavador(R, dy, o) {
      R([206, 196, 176], 6, -12 + dy, 2, 2); R([206, 196, 176], 7, -10 + dy, 2, 2); R([206, 196, 176], 6, -8 + dy, 2, 2);   // garras de pá
      R([255, 244, 170], 1, -19 + dy, 1, 1);                       // lanterna do capacete
    },
    colossal(R, dy, o, z) {
      const k = z.state === 'fuse' ? Math.min(1, (z.tt || 0) / ZTYPES.colossal.bloat.fuse) : 0;
      const w = 12 + Math.round(k * 3);
      R(o.skin, -w / 2, -14 + dy, w, 10);                          // barriga gigante
      for (const [x, y] of [[-4, -12], [2, -9], [-1, -13], [3, -12], [-3, -7]]) R(k && Math.sin(time * 20) > 0 ? [255, 90, 60] : [200, 170, 80], x, y + dy, 1, 1);
    },
    carcaca(R, dy, o, z) {
      for (let i = 0; i < 4; i++) R(i % 2 ? BONE : BONE_D, -3, -11 + dy + i * 2, 6, 1);   // costelas
      R(BONE, -2, -18 + dy, 5, 2);                                  // crânio
      if (z.open) { const g = Math.sin(time * 14) > 0; R(g ? [255, 210, 80] : [255, 110, 50], -1, -10 + dy, 3, 3); }
      else { R(BONE_D, -2, -10 + dy, 2, 3); R(BONE, 0, -10 + dy, 2, 3); }   // placas fechadas sobre o tumor
    },
    cuspideira(R, dy, o, z) {
      const p = z.told ? 2 : Math.round(Math.abs(Math.sin(time * 3)));
      R([110, 190, 50], 0, -12 + dy, 5 + p, 4 + p);                // papo cheio de ácido
      R([170, 240, 90], 1, -11 + dy, 2, 1);
    },
    reiuivador(R, dy, o) {
      R(o.shirt, -3, -11 + dy, 6, 10); R(shade(o.shirt, 0.7), -3, -2, 6, 1);   // manto até os pés
      R(BONE, -2, -18 + dy, 5, 1); R(BONE, -2, -20 + dy, 1, 2); R(BONE, 0, -21 + dy, 1, 3); R(BONE, 2, -20 + dy, 1, 2);   // coroa de ossos
    },
    gigante(R, dy, o) {
      R([180, 50, 60], -3, -19 + dy, 7, 2); R([240, 230, 220], -2, -19 + dy, 1, 1); R([240, 230, 220], 2, -19 + dy, 1, 1);   // cogumelo na cabeça
      R([170, 100, 200], -5, -13 + dy, 3, 2); R([150, 80, 180], -5, -9 + dy, 2, 2); R([170, 100, 200], 3, -6 + dy, 2, 2);   // brotos no corpo
    },
    chefao(R, dy) {
      R([96, 98, 108], 5, -16 + dy, 2, 12); R([140, 144, 156], 5, -16 + dy, 1, 12); R([200, 40, 40], 6, -11 + dy, 1, 2);   // escudo
    },
    broto(R, dy) { R([170, 100, 200], -4, -12 + dy, 2, 2); R([180, 50, 60], -2, -18 + dy, 5, 1); },
    // Krampus: chifres curvos, língua comprida, correntes, um saco nas costas e cascos
    krampus(R, dy, o, z) {
      const hx = -2 + (o.lean || 0), H = [220, 210, 180], F = [40, 28, 24];
      R(F, -3, -12 + dy, 6, 2); R(F, -4, -9 + dy, 1, 3); R(F, 3, -8 + dy, 1, 2);                          // pelo
      R(H, hx - 1, -19 + dy, 1, 2); R(H, hx - 2, -21 + dy, 1, 2); R(H, hx - 3, -23 + dy, 1, 2); R(H, hx - 2, -24 + dy, 1, 1);   // chifre de trás
      R(H, hx + 4, -19 + dy, 1, 2); R(H, hx + 5, -21 + dy, 1, 2); R(H, hx + 4, -23 + dy, 1, 2); R(H, hx + 5, -24 + dy, 1, 1);   // chifre da frente
      R([200, 40, 50], hx + 4, -12 + dy, 1, 4); R([240, 90, 100], hx + 4, -9 + dy, 1, 1);                 // língua
      const C = Math.floor(time * 6 + (z.id || 0)) % 2 ? [150, 150, 160] : [110, 110, 120];
      for (let i = 0; i < 5; i++) R(i % 2 ? C : [90, 90, 98], -3 + i, -11 + dy + i, 1, 1);                  // corrente
      R([150, 112, 64], -8, -15 + dy, 4, 8); R([120, 88, 48], -8, -15 + dy, 4, 1); R([90, 64, 34], -7, -16 + dy, 2, 1);   // saco
      R([24, 18, 14], -2, -1, 2, 1); R([24, 18, 14], 1, -1, 2, 1);                                         // cascos
    },
    // Rainha do Gelo: vestido longo, capa, coroa de gelo e o cetro de cristal
    rainha(R, dy, o, z) {
      const hx = -2 + (o.lean || 0), C = [220, 245, 255], I = [150, 210, 245];
      R(o.shirt, -3, -11 + dy, 6, 10); R(shade(o.shirt, 0.8), -4, -2, 8, 1); R(C, -3, -11 + dy, 6, 1);       // vestido
      R([200, 230, 255], -5, -12 + dy, 2, 11); R(I, -5, -2, 2, 1);                                            // capa
      R(C, hx, -19 + dy, 5, 1); R(C, hx, -21 + dy, 1, 2); R(C, hx + 2, -22 + dy, 1, 3); R(C, hx + 4, -21 + dy, 1, 2);   // coroa
      R([255, 255, 255], hx + 2, -22 + dy, 1, 1);
      R([200, 240, 255], 6, -16 + dy, 1, 15); R([255, 255, 255], 5, -18 + dy, 3, 2); R(I, 6, -19 + dy, 1, 1);  // cetro
    },
    // Saco do Krampus: criatura corcunda com chifrinhos e um saco enorme nas costas (que se mexe quando leva alguém)
    saco(R, dy, o, z) {
      const hx = -2 + (o.lean || 0), H = [200, 190, 160], full = !!(z && z.carry), w = full ? Math.round(Math.sin(time * 14)) : 0;
      R(H, hx, -18 + dy, 1, 2); R(H, hx - 1, -19 + dy, 1, 1); R(H, hx + 4, -18 + dy, 1, 2); R(H, hx + 5, -19 + dy, 1, 1);   // chifrinhos
      const S0 = [150, 112, 64], SD = [112, 82, 44];
      if (full) { R(S0, -12 + w, -20 + dy, 9, 14); R(SD, -12 + w, -20 + dy, 9, 1); R([40, 34, 30], -11 + w, -22 + dy, 2, 2); R([40, 34, 30], -7 - w, -22 + dy, 2, 2); }   // saco cheio: pés para fora
      else { R(S0, -10, -16 + dy, 6, 9); R(SD, -10, -16 + dy, 6, 1); R(SD, -8, -17 + dy, 2, 1); }
      R([120, 120, 128], -3, -9 + dy, 6, 1);                                                                     // corrente na cintura
    },
    // Noel Corrompido: gorro rasgado, barba suja, cinto de cartucheira e o trenó virado como escudo
    noelmau(R, dy, o) {
      const hx = -2 + (o.lean || 0), V = [150, 30, 34], W = [200, 196, 186];
      R(V, hx, -19 + dy, 5, 2); R(V, hx + 2, -20 + dy, 3, 1); R(V, hx + 4, -21 + dy, 2, 1); R(W, hx - 1, -17 + dy, 7, 1); R([120, 116, 106], hx + 5, -22 + dy, 2, 2);
      R([30, 30, 30], hx + 1, -17 + dy, 1, 1);                                                             // rasgo no gorro
      R(W, -1, -11 + dy, 2, 5); R([200, 160, 60], -3, -7 + dy, 6, 1); for (let x = -3; x < 3; x += 2) R([200, 160, 60], x, -10 + dy, 1, 1);
      R([150, 40, 30], 5, -17 + dy, 2, 13); R([190, 60, 40], 5, -17 + dy, 1, 13); R([200, 160, 60], 6, -12 + dy, 1, 2);   // trenó-escudo
      R([110, 110, 118], 4, -18 + dy, 4, 1); R([110, 110, 118], 7, -19 + dy, 1, 1); R([110, 110, 118], 4, -4 + dy, 4, 1);   // patins
    },
    // Bruxa do Caldeirão: vestido até os pés, chapéu pontudo torto, nariz comprido e o caldeirão borbulhando à frente
    bruxa(R, dy, o, z) {
      const hx = -2 + (o.lean || 0), H = [34, 22, 48];
      R(o.shirt, -3, -11 + dy, 6, 10); R(shade(o.shirt, 0.7), -4, -2, 8, 1);                      // vestido
      R(H, hx - 3, -17 + dy, 11, 1); R(H, hx - 1, -19 + dy, 7, 2); R(H, hx, -21 + dy, 5, 2);      // chapéu
      R(H, hx + 1, -23 + dy, 3, 2); R(H, hx + 1, -25 + dy, 2, 2); R(H, hx - 1, -26 + dy, 2, 1);
      R([120, 200, 60], hx - 1, -18 + dy, 7, 1);                                                  // fita verde
      R(o.skin, hx + 5, -14 + dy, 1, 2); R([90, 118, 66], hx + 5, -13 + dy, 1, 1);               // nariz com verruga
      const hot = z.told ? 1 : 0, b = Math.floor((time * (3 + hot * 5) + (z.id || 0)) % 3);
      R([28, 28, 34], 6, -5, 8, 5); R([58, 58, 68], 5, -6, 10, 1);                                // caldeirão
      R(hot ? [170, 255, 110] : [90, 220, 50], 6, -7, 8, 1);                                      // poção
      R([200, 255, 170], 7 + b * 2, -8 - (b % 2), 1, 1); R([150, 255, 100], 12 - b, -9 + (b % 2), 1, 1);   // bolhas
      const st = Math.round(Math.sin(time * (3 + hot * 6) + (z.id || 0)) * 1.5);
      R([122, 90, 52], 9 + st, -12 + dy, 1, 6); R([150, 112, 66], 9 + st, -12 + dy, 1, 1);       // colher de pau mexendo
    },
    // Ilusionista: capa preta forrada de vermelho, gravata-borboleta, luvas brancas, varinha e cartola
    ilusionista(R, dy, o) {
      const hx = -2 + (o.lean || 0), K = [20, 20, 24];
      R([150, 24, 36], -5, -12 + dy, 2, 11); R(K, -6, -12 + dy, 1, 11); R(K, -5, -2, 2, 1);      // capa
      R([236, 236, 236], -1, -11 + dy, 2, 3); R([200, 30, 40], -1, -11 + dy, 2, 1);             // camisa e gravata-borboleta
      R(K, hx - 2, -18 + dy, 9, 1); R(K, hx - 1, -23 + dy, 7, 5); R([200, 30, 40], hx - 1, -19 + dy, 7, 1);   // cartola
      R([240, 240, 240], 5, -9 + dy, 2, 2); R(K, 7, -12 + dy, 1, 4); R([250, 250, 250], 7, -13 + dy, 1, 1);  // luva e varinha
    },
    // Necromante: manto até os pés, capuz pontudo, rosto de caveira e cajado com orbe verde
    necromante(R, dy, o, z) {
      const hx = -2 + (o.lean || 0), M = [34, 44, 36], M2 = [24, 32, 26], glow = z.told ? [200, 255, 170] : [110, 240, 110];
      R(M, -4, -11 + dy, 8, 11); R(M2, -4, -11 + dy, 1, 11); R([90, 200, 90], -4, -1, 8, 1);        // manto com barra bordada
      R(M2, hx - 1, -18 + dy, 7, 2); R(M2, hx - 1, -16 + dy, 1, 6); R(M2, hx, -20 + dy, 4, 2); R(M2, hx - 1, -21 + dy, 2, 1);   // capuz
      R([60, 70, 56], hx + 3, -13 + dy, 2, 1);                                                      // boca de caveira
      R([120, 96, 60], 6, -20 + dy, 1, 20); R([90, 70, 44], 6, -20 + dy, 1, 1);                     // cajado
      R(glow, 5, -23 + dy, 3, 3); R([240, 255, 230], 6, -22 + dy, 1, 1);                            // orbe
    },
    // Senhor do Breu: capa larga até o chão, capuz pontudo sem rosto (só os olhos) e a lanterna na mão da frente
    breu(R, dy, o) {
      const hx = -2 + (o.lean || 0), K = [16, 14, 20], K2 = [30, 26, 38];
      R(K, -5, -12 + dy, 9, 12); R(K2, -5, -12 + dy, 1, 12); R(K2, -6, -1, 11, 1);                  // capa
      R(K, hx - 1, -18 + dy, 7, 7); R(K, hx, -21 + dy, 5, 3); R(K, hx + 1, -23 + dy, 3, 2); R(K, hx, -24 + dy, 2, 1);   // capuz
      R([255, 250, 220], hx + 2, -15 + dy, 1, 1); R([255, 250, 220], hx + 4, -15 + dy, 1, 1);       // olhos
      R([70, 58, 34], 6, -12 + dy, 3, 1); R([70, 58, 34], 7, -13 + dy, 1, 1);                       // alça
      R([70, 58, 34], 5, -11 + dy, 5, 5); R([255, 214, 110], 6, -10 + dy, 3, 3); R([255, 250, 210], 7, -9 + dy, 1, 1);   // lanterna acesa
    },
    // Dama de Branco: vestido longo até o chão com a barra rasgada, véu e cabelo preto escorrido cobrindo o rosto
    dama(R, dy, o) {
      const hx = -2 + (o.lean || 0), W_ = [238, 238, 246], Sh = [206, 206, 222], H = o.hair;
      R(W_, -4, -11 + dy, 8, 11); R(Sh, -4, -7 + dy, 1, 7); R(Sh, 2, -9 + dy, 1, 9);               // vestido
      const f = Math.floor(time * 6) % 2;
      R(W_, -5 + f, -1, 2, 1); R(W_, -1 - f, 0, 2, 1); R(W_, 3 + f, -1, 2, 1);                       // barra rasgada esvoaçando
      R(H, hx - 1, -17 + dy, 7, 2); R(H, hx - 1, -16 + dy, 2, 10); R(H, hx + 3, -15 + dy, 2, 6);    // cabelo escorrido sobre o rosto
      R([210, 210, 230], hx - 2, -18 + dy, 4, 1); R([210, 210, 230], hx - 3, -17 + dy, 1, 6);        // véu
    },
    // Lobisomem Alfa: orelhas, focinho (para cima quando uiva), presas, rabo e uma coroa velha e torta
    lobisomem(R, dy, o, z) {
      const hx = -2 + (o.lean || 0), G = [176, 140, 52], up = z.state === 'howl' && z.told;
      R([138, 104, 72], -1, -10 + dy, 3, 3);                                                     // peito claro
      R(o.hair, -3, -12 + dy, 6, 1);                                                             // juba nos ombros
      R(o.skin, hx, -19 + dy, 2, 3); R(o.skin, hx + 3, -19 + dy, 2, 3); R([60, 40, 30], hx + 1, -18 + dy, 1, 1);   // orelhas
      if (up) { R(o.skin, hx + 4, -17 + dy, 2, 3); R(o.skin, hx + 5, -19 + dy, 2, 2); R([20, 16, 16], hx + 6, -20 + dy, 1, 1); R([90, 20, 20], hx + 5, -15 + dy, 2, 2); }
      else { R(o.skin, hx + 4, -14 + dy, 4, 2); R(shade(o.skin, 1.3), hx + 4, -12 + dy, 3, 1); R([20, 16, 16], hx + 8, -14 + dy, 1, 1); R([240, 240, 230], hx + 5, -12 + dy, 1, 1); R([240, 240, 230], hx + 7, -12 + dy, 1, 1); }
      R(G, hx, -20 + dy, 5, 1); R(G, hx, -21 + dy, 1, 1); R(G, hx + 2, -22 + dy, 1, 2); R(G, hx + 4, -21 + dy, 1, 1);   // coroa velha
      R([200, 40, 40], hx + 2, -20 + dy, 1, 1);
      R(o.hair, -6, -8 + dy, 2, 2); R(o.hair, -7, -6 + dy, 2, 2);                                // rabo
      R([230, 230, 220], 7, -9 + dy, 1, 1); R([230, 230, 220], 7, -11 + dy, 1, 1);               // garras
    },
  };
  // Saci: uma perna só (pulando), bermuda e gorro vermelhos, cachimbo
  function drawSaci(R, o) {
    const C = o.skin, P = o.pants, hop = o.pose === 'zwalk' ? -Math.round(Math.abs(Math.sin(o.phase * 2.2)) * 3) : 0, d = hop;
    R(C, 0, -5 + d, 2, 5); R([60, 40, 28], 0, -1 + d, 3, 1);            // a perna
    R(P, -2, -8 + d, 5, 3);                                                                  // bermuda
    R(C, -2, -13 + d, 5, 5); R(shade(C, 1.2), 0, -12 + d, 2, 2);                             // tronco
    R(C, 2, -12 + d, 3, 1); R(C, 4, -13 + d, 1, 1);                                          // braço com o cachimbo
    R(C, -3, -12 + d, 1, 4);                                                                 // outro braço
    R(C, -1, -18 + d, 5, 5); R(o.eye, 2, -16 + d, 1, 1); R([30, 20, 16], 3, -16 + d, 1, 1);  // cabeça e olho
    R([240, 240, 230], 2, -14 + d, 2, 1);                                                    // sorriso
    R([214, 40, 40], -1, -20 + d, 5, 2); R([214, 40, 40], -2, -21 + d, 3, 1); R([214, 40, 40], -3, -22 + d, 2, 1);   // gorro com a ponta caída
    R([110, 74, 40], 4, -15 + d, 2, 1); R([110, 74, 40], 5, -17 + d, 2, 2);                  // cachimbo
  }
  // Boitatá: segmentos em chamas atrás da cabeça (ondulando), cabeça com olhos de brasa
  function drawBoitata(z, L, s) {
    const n = z.portrait ? 3 : (z.segN ?? Bosses.segsOf(z)), k = s / 1.6, gap = 9 * k, hx = z.portrait ? z.x - 12 * k : z.x;
    const C = L.flash ? '#ffffff' : null, y0 = z.y - (z.lift || 0);
    const wav = i => Math.sin(time * 5 - i * 0.8 + z.id) * 2.5 * k;
    const pts = [[hx, y0 - 7 * k + wav(0)]];
    for (let i = 1; i <= n; i++) pts.push([hx + i * gap, y0 - 6 * k + wav(i)]);
    // corpo contínuo por baixo dos segmentos (afinando até a cauda)
    ctx.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      ctx.strokeStyle = C || '#5a1406'; ctx.lineWidth = (10 - i * 0.7) * k;
      ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
    }
    if (n) { const [tx, ty] = pts[n]; ctx.strokeStyle = C || '#5a1406'; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 7 * k, ty - 2 * k + wav(n + 1)); ctx.stroke(); }   // ponta da cauda
    for (let i = n; i >= 1; i--) {
      const [x, y] = pts[i], r = (5.6 - i * 0.35) * k;
      ctx.fillStyle = C || '#8a1e08'; ctx.beginPath(); ctx.ellipse(x, y, r + 0.8, r, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C || '#e0501a'; ctx.beginPath(); ctx.ellipse(x, y - 0.8, r - 0.8, r - 1.4, 0, 0, Math.PI * 2); ctx.fill();
      rect(C || '#ffc040', x - 1.5 * k, y - 1.5 * k, 3 * k, 1); rect(C || '#ffe890', x - 0.5, y - 2 * k, 1, 1);   // brasa acesa no meio
      const fl = Math.abs(Math.sin(time * 11 + i * 1.7));                    // chama em cima do segmento
      const fh = 1 + Math.round(fl * 1.5);                                   // labareda curtinha, colada no corpo
      rect(C || '#ff8a20', x - 0.5, y - r - fh + 0.5, 1, fh);
      if (!z.portrait) light(x, y, 14, '255,120,40', 0.3);
    }
    // cabeça
    const [, y] = pts[0], r = 7 * k;
    ctx.fillStyle = C || '#8a2008'; ctx.beginPath(); ctx.ellipse(hx, y, r + 1.5, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C || '#e8601a'; ctx.beginPath(); ctx.ellipse(hx - 1, y - 0.8, r - 0.6, r - 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C || '#8a2008'; ctx.beginPath(); ctx.ellipse(hx - r - 1.5 * k, y + 1.5 * k, 4 * k, 2.6 * k, 0, 0, Math.PI * 2); ctx.fill();   // focinho
    rect(C || '#2a0a04', hx - r - 4 * k, y + 0.5 * k, 1, 1);                                                    // narina
    const eye = 0.7 + 0.3 * Math.sin(time * 6);
    rect(C || `rgb(255,${Math.round(220 * eye)},90)`, hx - 4 * k, y - 3.5 * k, 3.5 * k, 3 * k); rect(C || '#fffbe0', hx - 3.5 * k, y - 3 * k, 1.5 * k, 1.5 * k);   // olho de brasa
    rect(C || '#5a1406', hx - 4.5 * k, y - 4.5 * k, 4.5 * k, 1);                                               // sobrancelha brava
    if (Math.sin(time * 3 + z.id) > 0.3) { rect(C || '#ff3a2a', hx - r - 8 * k, y + 2.5 * k, 3 * k, 1); rect(C || '#ff3a2a', hx - r - 9 * k, y + 1.5 * k, 1, 1); rect(C || '#ff3a2a', hx - r - 9 * k, y + 3.5 * k, 1, 1); }   // língua bifurcada
    for (let i = 0; i < 3; i++) { const fh = 1 + Math.round(Math.abs(Math.sin(time * 10 + i * 2)) * (i === 1 ? 2.5 : 1.5)); rect(C || (i === 1 ? '#ffd060' : '#ff8a20'), hx - 2 * k + i * 2 * k, y - r - fh + 0.5, 1, fh); }   // crista de fogo, discreta
    if (!z.portrait) {
      light(hx, y, 26, '255,140,50', 0.55);
      light(hx - 3 * k, y - 2 * k, 8, '255,230,120', 0.5);
      if (Math.random() < 0.12) parts.push({ x: hx + rand(0, (n + 1) * gap), y: y - rand(4, 8), vx: rand(-6, 6), vy: rand(-24, -10), life: 0.5, max: 0.5, c: pick(['#ffb030', '#ffe080', '#e0401a']), s: 1, glow: '255,150,50' });
    }
    if (z.state === 'stun') stars(hx, y - 10 * k, 4);
  }
  // redemoinho de poeira e folhas (Saci chegando ou sumindo)
  function drawWhirl(x, y, s, k) {
    const h = 24 * s;
    for (let i = 0; i < 9; i++) {
      const f = i / 8, w = (2 + f * 9) * s * k, yy = y - f * h, a = time * 14 + i * 0.9;
      ctx.fillStyle = `rgba(${150 - i * 6},${130 - i * 5},${100 - i * 4},${0.5 * k})`;
      ctx.fillRect(Math.round(x - w / 2 + Math.sin(a) * 2 * s), Math.round(yy), Math.round(w), Math.max(1, Math.round(2 * s)));
    }
    for (let i = 0; i < 6; i++) { const a = time * 10 + i; rect(i % 2 ? '#8a6a3a' : '#5a7a3a', x + Math.cos(a) * 7 * s * k, y - (i / 6) * h - 2, 1, 1); }
  }
  // Mula sem Cabeça: corpo de mula inteiro (no lugar do boneco), pescoço cortado e fogo no lugar da cabeça
  function drawMula(R, o) {
    const C = o.skin, D = o.pants, moving = o.pose === 'zwalk';
    const g = moving ? Math.round(Math.sin(o.phase * 1.6) * 1.2) : 0;
    R(D, -7 + g, -6, 2, 6); R(D, -4 - g, -6, 2, 6); R(D, 3 - g, -6, 2, 6); R(D, 6 + g, -6, 2, 6);   // pernas
    R([30, 22, 16], -7 + g, -1, 2, 1); R([30, 22, 16], -4 - g, -1, 2, 1); R([30, 22, 16], 3 - g, -1, 2, 1); R([30, 22, 16], 6 + g, -1, 2, 1);   // cascos
    R(C, -8, -12, 15, 6); R(shade(C, 1.25), -7, -12, 13, 1); R(shade(C, 0.8), -8, -7, 15, 1);    // corpo
    R([120, 40, 30], -3, -12, 6, 3); R([200, 160, 60], -1, -10, 2, 1);                          // sela velha com fivela
    R(D, -10, -12, 2, 2); R(D, -11, -10, 2, 4); R([40, 28, 20], -11, -7, 2, 2);                 // rabo
    R(C, 4, -15, 4, 5); R(C, 5, -17, 4, 3); R(D, 4, -17, 1, 4);                                 // pescoço e crina
    R([150, 40, 26], 5, -18, 4, 1);                                                             // corte do pescoço
    for (let i = 0; i < 6; i++) {                                                               // fogo no lugar da cabeça
      const fy = -20 - i * 1.6 - Math.abs(Math.sin(time * 9 + i * 1.3)) * 1.5, fx = 5 + (i % 2) + Math.round(Math.sin(time * 6 + i) * 0.6);
      R(i < 2 ? [255, 240, 160] : i < 4 ? [255, 176, 48] : [224, 64, 26], fx, fy, 4 - Math.floor(i / 2), 2);
    }
    R([255, 240, 160], 6, -19, 2, 1);
  }
  // ---------- chefes do Natal com corpo próprio ----------
  // bola de neve (círculo de pixels) com sombra embaixo
  function snowball(R, cx, cy, r, c) {
    for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); R(y > r * 0.5 ? shade(c, 0.86) : c, cx - w, cy + y, w * 2 + 1, 1); }
  }
  // Boneco de Neve Gigante: três bolas (cada fase perde uma), cartola, nariz de cenoura, braços de graveto e cachecol
  function drawBoneco(R, o) {
    const z = o.zref || {}, ph = Math.min(2, z.ph || 0), C = o.skin, K = [24, 24, 28], atk = o.pose === 'zattack';
    const balls = [[[0, -5, 5], [0, -13, 4], [0, -19, 3]], [[0, -4, 4], [0, -10, 3]], [[0, -3, 3]]][ph];
    for (const [x, y, r] of balls) snowball(R, x, y, r, C);
    const hy = balls[balls.length - 1][1];
    if (ph < 2) {   // botões de carvão, braços de graveto e cachecol no corpo do meio
      const my = balls[balls.length - 2][1], wave = atk ? Math.round(Math.sin(time * 14) * 2) : 0;
      R(K, 0, my - 2, 1, 1); R(K, 0, my, 1, 1); R(K, 0, my + 2, 1, 1);
      R([110, 74, 40], 3, my - 1, 4, 1); R([110, 74, 40], 7, my - 2 - wave, 1, 1); R([110, 74, 40], 8, my - 3 - wave, 1, 1);
      R([110, 74, 40], -7, my - 1, 4, 1); R([110, 74, 40], -8, my - 2, 1, 1);
      R([200, 40, 40], -3, hy + 3, 7, 1); R([200, 40, 40], -3, hy + 4, 1, 3);
    }
    // cabeça: olhos, sobrancelha brava, nariz de cenoura, boca de carvão e cartola (a cabeça sozinha rola, sem a cartola)
    const ex = ph === 2 ? Math.round(Math.sin(time * 8)) : 0;
    R(K, 1 + ex, hy - 1, 1, 1); R(K, -1 + ex, hy - 1, 1, 1); R([190, 30, 30], -1 + ex, hy - 2, 3, 1);
    R([240, 130, 30], 3 + ex, hy, 3, 1); R(K, 0 + ex, hy + 2, 1, 1); R(K, 2 + ex, hy + 2, 1, 1);
    if (ph < 2) { R(K, -4, hy - 4, 9, 1); R(K, -3, hy - 9, 7, 5); R([200, 40, 40], -3, hy - 5, 7, 1); }
  }
  // Trenó Fantasma: trenó translúcido puxado por duas renas fantasmas, com um cocheiro encapuzado
  function drawTreno(R, o) {
    const G = [180, 240, 255], GD = [120, 190, 220], RED = [190, 40, 50], GOLD = [240, 200, 90], z = o.zref || {}, down = z.state === 'down';
    const g = Math.round(Math.sin(time * 9) * 1);
    R([200, 210, 220], -10, -1, 18, 1); R([200, 210, 220], 8, -3, 1, 2); R([200, 210, 220], -11, -2, 1, 1);   // patins
    R(RED, -9, -8, 15, 6); R(shade(RED, 0.7), -9, -3, 15, 1); R(GOLD, -9, -8, 15, 1); R(GOLD, -3, -6, 1, 3);    // corpo do trenó
    R(RED, -10, -12, 3, 5); R(GOLD, -10, -12, 3, 1);                                                            // encosto
    R([150, 112, 64], -7, -12, 5, 4); R([200, 40, 40], -5, -13, 1, 2);                                          // saco de presentes
    R(G, -1, -15, 4, 7); R(GD, -1, -15, 4, 1); R([20, 40, 60], 1, -13, 1, 1); R([20, 40, 60], 2, -13, 1, 1);    // cocheiro fantasma
    if (down) { R([240, 240, 240], 4, -8, 2, 1); return; }                                                     // caído: sem as renas
    R(GOLD, 6, -7, 5, 1);                                                                                       // rédeas
    for (const [dx, ph] of [[10, 0], [17, 1]]) {                                                                // duas renas fantasmas
      const gg = ph ? -g : g;
      R(G, dx, -9, 6, 3); R(GD, dx, -7, 6, 1);
      R(G, dx + gg, -6, 1, 3); R(G, dx + 4 - gg, -6, 1, 3);
      R(G, dx + 5, -12, 2, 3); R(G, dx + 6, -13, 2, 2);
      R(GD, dx + 5, -15, 1, 2); R(GD, dx + 7, -15, 1, 2); R(GD, dx + 6, -16, 1, 1);
    }
  }
  // Pinheiro Vivo: uma árvore de Natal com raízes de perna, cara brava, pisca-pisca e a estrela torta
  function drawPinheiro(R, o) {
    const z = o.zref || {}, G = o.skin, GD = shade(G, 0.72), T = o.pants, rooted = !!z.rooted, mv = !rooted && o.pose === 'zwalk';
    const sw = mv ? Math.round(Math.sin(o.phase) * 1.5) : 0, up = z.told ? -2 : 0;
    if (rooted) { R(T, -2, -5, 4, 5); R(T, -7, -1, 5, 1); R(T, 3, -1, 5, 1); R(T, -8, 0, 2, 1); R(T, 7, 0, 2, 1); R(T, -4, -2, 2, 1); R(T, 3, -2, 2, 1); }
    else { R(T, -2 + sw, -5, 2, 5); R(T, 1 - sw, -5, 2, 5); }                                                // tronco: raízes ou pernas
    for (const [y0, y1, w0, w1] of [[-21, -17, 1, 4], [-17, -12, 2, 6], [-12, -5, 3, 8]])
      for (let y = y0; y < y1; y++) { const w = Math.round(w0 + (w1 - w0) * (y - y0) / (y1 - y0)); R(G, -w, y, w * 2 + 1, 1); R(GD, 1, y, w, 1); }
    R([10, 30, 14], -4, -13 + up, 2, 1); R([10, 30, 14], 2, -13 + up, 2, 1);                                  // sobrancelhas
    R(o.eye, -3, -12, 1, 1); R(o.eye, 2, -12, 1, 1); R([30, 14, 10], -2, -9, 5, 1); R([240, 240, 230], -1, -9, 1, 1); R([240, 240, 230], 1, -9, 1, 1);   // olhos e boca
    R([96, 64, 36], -9, -10 + up, 3, 1); R([96, 64, 36], 7, -10 + up, 3, 1);                                  // galhos-braços
    const C = [[255, 64, 64], [80, 220, 100], [255, 210, 80], [90, 160, 255]];
    [[-5, -7], [4, -6], [-3, -15], [3, -14], [0, -19], [-6, -10], [6, -10]].forEach(([x, y], i) => R(Math.floor(time * 3 + i) % 3 ? C[i % 4] : shade(C[i % 4], 0.4), x, y, 1, 1));
    R([255, 214, 90], -1, -23, 3, 1); R([255, 214, 90], 0, -24, 1, 3);                                       // estrela
  }
  // Rena Desgovernada: quatro patas, chifres grandes e o nariz vermelho que pisca (rápido antes da investida)
  function drawRena(R, o) {
    const z = o.zref || {}, C = o.skin, D = o.pants, A = [214, 190, 150], run = o.charge || o.pose === 'zwalk';
    const sp = o.charge ? 3 : 1.6, g = run ? Math.round(Math.sin(o.phase * sp) * (o.charge ? 2 : 1.2)) : 0, low = o.charge ? 2 : 0;
    R(D, -7 + g, -6, 2, 6); R(D, -4 - g, -6, 2, 6); R(D, 3 - g, -6, 2, 6); R(D, 6 + g, -6, 2, 6);          // patas
    for (const x of [-7 + g, -4 - g, 3 - g, 6 + g]) R([40, 28, 18], x, -1, 2, 1);                          // cascos
    R(C, -8, -12, 15, 6); R(shade(C, 1.2), -7, -12, 13, 1); R([220, 200, 170], -5, -8, 9, 2);               // corpo e barriga clara
    R([200, 40, 40], 2, -13, 4, 2); R([230, 190, 60], 3, -11, 1, 1);                                          // coleira com sininho
    R([240, 236, 226], -10, -12, 2, 2);                                                                       // rabinho
    R(C, 5, -16 + low, 4, 5); R(C, 7, -18 + low, 5, 4);                                                      // pescoço e cabeça
    R([20, 16, 14], 9, -17 + low, 1, 1);                                                                     // olho
    for (const [x, y] of [[6, -19], [6, -20], [5, -21], [5, -22], [4, -23], [4, -24], [6, -22], [7, -23], [9, -19], [9, -20], [10, -21], [10, -22], [11, -23], [11, -24], [9, -22], [8, -23]]) R(A, x, y + low, 1, 1);   // chifres em galhos
    const tell = z.state === 'curl', blink = tell ? Math.sin(time * 30) > 0 : Math.sin(time * 4) > 0;
    R(blink ? [255, 40, 40] : [140, 20, 20], 12, -16 + low, 2, 2);   // a luz do nariz vem de drawBossBody
  }
  const BOSSCOLOR = { chefe: '#ff3a3a', saltador: '#6fe0ff', rolador: '#ff9a40', matriarca: '#ff70c0', colosso: '#d8b080', escavador: '#e0c060',
    colossal: '#ffe060', carcaca: '#f0e6d0', cuspideira: '#a8f060', reiuivador: '#c890ff', gigante: '#d080ff', chefao: '#ff5a4a', mula: '#ff8a30', bruxa: '#9aff6a', lobisomem: '#ffcc30', treno: '#b4f0ff', pinheiro: '#5ad86a', rainha: '#a8e0ff', saco: '#c8a070', boneco: '#dfefff', rena: '#ff5050', krampus: '#c8a070', noelmau: '#ff3030', dama: '#e8ecff', saci: '#ff4a4a', boitata: '#ff7a1a', ilusionista: '#c070ff', necromante: '#7aff7a', breu: '#ffd890' };

  function zlook(z) {
    let L = lookCache.get(z.id);
    if (L) return { ...L };
    const i = z.id, t = z.type;
    L = {
      skin: ZSKIN[i % 4], shirt: ZSHIRT[(i * 7) % ZSHIRT.length], pants: ZPANTS[(i * 3) % ZPANTS.length],
      hair: ZHAIR[(i * 5) % ZHAIR.length], eye: [230, 40, 30], mouth: true, torn: true, lean: 1,
      scale: ZTYPES[t].scale, face: -1,
      longHair: i % 4 === 1, cap: i % 6 === 2 ? ZCAPS[(i >> 1) % 3] : null, oneArm: i % 7 === 3,
    };
    if (t === 'corredor') L.lean = 2;
    if (t === 'tanque') Object.assign(L, { shirt: [60, 50, 45], longHair: false, cap: null });
    if (t === 'cuspidor') Object.assign(L, { skin: [150, 172, 70], shirt: [70, 90, 50], drool: true, oneArm: false });
    if (t === 'explosivo') Object.assign(L, { skin: [156, 128, 150], shirt: [120, 110, 120], fat: true, cap: null, longHair: false });
    if (t === 'mordido') Object.assign(L, { skin: [168, 172, 140], shirt: [70, 92, 128], pants: [60, 60, 70], bandage: true, oneArm: false, cap: null });
    if (t === 'uivador') Object.assign(L, { skin: [180, 184, 160], hair: [225, 225, 215], longHair: true, shirt: [90, 70, 100], eye: [255, 240, 120], cap: null });
    if (t === 'hospedeiro') Object.assign(L, { skin: [128, 116, 150], shirt: [70, 60, 90], spores: true, cap: null, oneArm: false });
    if (t === 'arremessador') Object.assign(L, { shirt: [110, 90, 60], pack: [90, 84, 76], oneArm: false, cap: null });
    if (t === 'gosma') Object.assign(L, { skin: [96, 196, 88], shirt: [62, 150, 70], pants: [44, 112, 52], hair: [70, 170, 64], eye: [240, 255, 140],
      fat: true, cap: null, longHair: false, oneArm: false, bald: true, goo: true });
    // Zumbi Fantasiado (evento de Halloween): lençol de fantasma, chapéu de bruxa ou máscara de abóbora
    if (t === 'fantasiado') {
      const c = i % 3;
      if (c === 0) Object.assign(L, { shirt: [232, 232, 238], pants: [214, 214, 222], cap: null, longHair: false, oneArm: false,
        head: (R, dy, o, hx) => { R([236, 236, 240], hx - 1, -18 + dy, 7, 8); R([20, 20, 24], hx + 1, -15 + dy, 1, 2); R([20, 20, 24], hx + 3, -15 + dy, 1, 2); } });
      if (c === 1) Object.assign(L, { shirt: [70, 34, 100], cap: null,
        head: (R, dy, o, hx) => { const H = [46, 20, 66]; R(H, hx - 3, -17 + dy, 11, 1); R(H, hx - 1, -19 + dy, 7, 2); R(H, hx, -21 + dy, 5, 2); R(H, hx + 1, -23 + dy, 3, 2); R(H, hx + 2, -24 + dy, 2, 1); R([200, 160, 60], hx - 1, -18 + dy, 7, 1); } });
      if (c === 2) Object.assign(L, { shirt: [40, 60, 40], cap: null, longHair: false,
        head: (R, dy, o, hx) => { R([224, 120, 32], hx - 1, -17 + dy, 7, 6); R([180, 80, 20], hx + 1, -17 + dy, 1, 6); R([255, 220, 90], hx + 2, -15 + dy, 1, 1); R([255, 220, 90], hx + 4, -15 + dy, 1, 1); R([255, 220, 90], hx + 1, -13 + dy, 5, 1); R([60, 110, 50], hx + 2, -19 + dy, 2, 2); } });
    }
    // Zumbi Natalino (evento de Natal): gorro de Papai Noel, suéter feio de Natal ou chifre de rena com nariz vermelho
    if (t === 'natalino') {
      const c = i % 3;
      if (c === 0) Object.assign(L, { shirt: [160, 34, 40], cap: null,
        head: (R, dy, o, hx) => { const G = [196, 30, 36], W = [240, 240, 244]; R(G, hx, -20 + dy, 5, 2); R(G, hx + 2, -21 + dy, 4, 1); R(G, hx + 5, -22 + dy, 2, 1); R(W, hx - 1, -18 + dy, 7, 1); R(W, hx + 6, -23 + dy, 2, 2); } });
      if (c === 1) Object.assign(L, { shirt: [38, 104, 58], cap: null,
        body: (R, dy) => { const W = [236, 236, 240], V = [200, 40, 44]; R(W, -3, -10 + dy, 6, 1); R(V, -2, -9 + dy, 1, 1); R(V, 0, -9 + dy, 1, 1); R(V, 2, -9 + dy, 1, 1); R(W, -3, -8 + dy, 6, 1); R(W, -1, -7 + dy, 2, 1); } });
      if (c === 2) Object.assign(L, { shirt: [112, 78, 52], cap: null, longHair: false,
        head: (R, dy, o, hx) => { const A = [150, 108, 66]; R(A, hx, -19 + dy, 1, 2); R(A, hx - 1, -21 + dy, 1, 2); R(A, hx + 1, -21 + dy, 1, 1); R(A, hx + 3, -19 + dy, 1, 2); R(A, hx + 4, -21 + dy, 1, 2); R(A, hx + 2, -21 + dy, 1, 1); R([235, 40, 40], hx + 5, -13 + dy, 1, 1); } });
    }
    if (t === 'blindado') Object.assign(L, { shirt: [34, 44, 74], pants: [28, 32, 52], vest: [26, 30, 40], riot: true, cap: null, longHair: false, oneArm: false });
    // elite
    if (t === 'batedor') Object.assign(L, { shirt: [200, 84, 60], pants: [40, 40, 60], lean: 3, cap: [200, 40, 40], longHair: false });
    if (t === 'saltinho') Object.assign(L, { skin: [120, 152, 172], shirt: [56, 66, 88], pants: [40, 46, 64], eye: [120, 255, 240], lean: 2, cap: null, oneArm: false });
    if (t === 'rastejante') Object.assign(L, { skin: [150, 140, 118], shirt: [80, 70, 60], pants: [60, 54, 46], lean: 3, cap: null, longHair: false });
    if (t === 'escudeiro') Object.assign(L, { shirt: [34, 44, 74], pants: [28, 32, 52], vest: [26, 30, 40], riot: true, cap: null, longHair: false, oneArm: false });
    if (t === 'carniceiro') Object.assign(L, { skin: [172, 122, 112], shirt: [214, 204, 194], pants: [70, 60, 50], fat: true, bald: true, cap: null, longHair: false, oneArm: false });
    if (t === 'gasoso') Object.assign(L, { shirt: [90, 100, 60], pants: [50, 56, 40], mask: [60, 70, 60], pack: [90, 130, 70], cap: null, longHair: false, oneArm: false });
    if (t === 'regenerador') Object.assign(L, { skin: [190, 92, 92], shirt: [120, 40, 40], pants: [80, 30, 30], eye: [120, 255, 140], cap: null, oneArm: false });
    if (t === 'colete') Object.assign(L, { shirt: [86, 96, 62], pants: [70, 74, 52], vest: [60, 66, 44], helmet: true, cap: null, longHair: false, oneArm: false });
    if (z.gold) Object.assign(L, { shirt: [214, 170, 50], pants: [160, 120, 30] });
    if (ZTYPES[t].human) {
      // gente viva: pele e olhos normais, de pé, rosto coberto por um pano
      Object.assign(L, { skin: SKINS[i % 5], hair: HAIRS[i % 6], eye: [20, 20, 20], mouth: false, torn: false, lean: 0, oneArm: false,
        shirt: pick([[170, 60, 50], [60, 110, 150], [150, 130, 60], [80, 80, 80], [120, 70, 130]]), pants: pick([[50, 60, 90], [40, 40, 44], [80, 70, 55]]),
        mask: t === 'incendiario' ? [30, 30, 30] : pick([[170, 30, 30], [30, 30, 30], [40, 60, 120]]), human: true,
        cap: t === 'incendiario' ? [30, 30, 30] : i % 3 === 0 ? ZCAPS[i % 3] : null, longHair: i % 5 === 1 });
    }
    if (t === 'chefe') Object.assign(L, { skin: [140, 70, 70], shirt: [80, 30, 30], pants: [50, 30, 30], spikes: true,
      eye: [255, 220, 40], longHair: false, cap: null, oneArm: false });
    if (BOSSLOOK[t]) Object.assign(L, { longHair: false, cap: null, oneArm: false, bald: true }, BOSSLOOK[t]);
    lookCache.set(z.id, L);
    if (lookCache.size > 300) lookCache.delete(lookCache.keys().next().value);
    return { ...L };
  }

  // roupa de cada um: a da função e, por cima, o uniforme do grupo (skins de sobrevivente) se houver um equipado
  const THEME_KEYS = ['scarf', 'vest', 'hardhat', 'beret', 'mask', 'body', 'head', 'front', 'boots', 'belt', 'glasses', 'glove', 'sleeve', 'pack', 'cape', 'noHair'];
  function styleOf(p, job) {
    const jl = JOBLOOK[job] || {};
    for (const k of THEME_KEYS) p[k] = undefined;
    p.shirt = jl.shirt || p.ownShirt;
    p.pants = jl.pants || [60, 60, 70];
    p.apron = !!jl.apron; p.helmet = !!jl.helmet; p.cross = !!jl.cross; p.bandage = !!jl.bandage;
    if (typeof OSkins !== 'undefined') OSkins.applySurvivor(p, job);
    applyHonor(p);
  }
  // homenageado com roupa fixa (HONORED.roupa): veste por cima de tudo, inclusive do uniforme do grupo
  function applyHonor(p) {
    if (!p.who || typeof Honored === 'undefined' || typeof OSkins === 'undefined') return;
    const h = Honored.byName(p.who), d = h && h.roupa && OSkins.byId[h.roupa];
    if (!d) return;
    for (const k of THEME_KEYS) p[k] = undefined;
    p.apron = false; p.cross = false; p.helmet = false;
    Object.assign(p, d.look, { body: d.body, head: d.head, front: d.front, noHair: !!d.noHair });
  }
  function dress(p, job) {
    p.job = job;
    styleOf(p, job);
    p.st = 'init'; p.hidden = false; p.carry = false;
  }
  // uniforme trocado: veste de novo quem já está no cenário, sem mexer no que estão fazendo
  const restyle = () => { for (const p of people) styleOf(p, p.job); };
  // mulheres no cenário na mesma proporção do grupo (pelos nomes): cabelo comprido ou coque; homens com cabelo curto,
  // às vezes barba, bigode ou careca
  const femShare = () => {
    const ps = (typeof S !== 'undefined' && S.people) || [];
    return ps.length ? ps.filter(isFemale).length / ps.length : 0.5;
  };
  function newPerson(job) {
    const fem = Math.random() < femShare(), hair = pick(HAIRS);
    const p = {
      id: pid++, x: 33, y: 158, tx: 33, ty: 158, timer: 0, phase: Math.random() * 6, face: 1,
      speed: rand(16, 22), skin: pick(SKINS), hair, muzzle: 0, pose: 'stand', fem,
      ownShirt: pick(fem ? [[150, 70, 110], [70, 110, 130], [130, 120, 80], [110, 80, 140], [160, 90, 60]] : [[120, 60, 60], [60, 80, 120], [130, 120, 80], [90, 90, 90]]),
    };
    if (fem) { const r = Math.random(); if (r < 0.7) p.longHair = true; else p.bun = true; }
    else { const r = Math.random(); if (r < 0.2) p.beard = hair; else if (r < 0.35) p.mustache = hair; if (Math.random() < 0.12) p.bald = true; }
    dress(p, job);
    return p;
  }

  const CAP = 10;
  function syncPeople() {
    const want = { ...S.jobs, ocioso: Math.max(0, idle()), ferido: hurt() };
    const pool = [];
    for (const job in want) {
      const mine = people.filter(p => p.job === job);
      const n = Math.min(want[job], CAP);
      for (let i = mine.length - 1; i >= n; i--) { people.splice(people.indexOf(mine[i]), 1); pool.push(mine[i]); }
    }
    for (const job in want) {
      const have = people.filter(p => p.job === job).length;
      const n = Math.min(want[job], CAP);
      for (let i = have; i < n; i++) {
        const p = pool.pop() || newPerson(job);
        dress(p, job);
        people.push(p);
      }
    }
    assignNames();   // cada boneco com o nome de alguém do grupo (e a roupa fixa dos homenageados)
  }

  const plotCount = () => Math.min(5, 1 + S.build.horta);
  const bedPos = k => ({ x: 66 + (k % 5) * 8, y: 193 - Math.floor(k / 5) * 5 });
  const towerX = k => WALL_X - 20 - k * 22;
  const guards = () => people.filter(p => p.job === 'guarda');

  function updatePeople(dt) {
    syncPeople();
    const wave = S.horde.active;
    // muro caído: quem não está ferido nem no posto de tiro parte para cima de quem entrou
    const inside = Invasion.fighters() ? S.horde.zs.filter(z => !z.dead && z.state === 'invade') : [];
    const slots = {};
    for (const p of people) { slots[p.job] = (slots[p.job] || 0); p.slot = slots[p.job]++; }

    for (const p of people) {
      p.muzzle = Math.max(0, p.muzzle - dt);
      p.crouch = false;
      p.idlePose = 'stand';
      let moving = false;
      const go = (x, y) => { p.tx = x; p.ty = y; };
      const arrive = () => {
        const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
        if (d < 0.8) { p.x = p.tx; p.y = p.ty; return true; }
        const st = Math.min(d, p.speed * dt);
        p.x += dx / d * st; p.y += dy / d * st;
        if (Math.abs(dx) > 0.3) p.face = dx > 0 ? 1 : -1;
        moving = true;
        return false;
      };

      if (inside.length && !p.hidden && p.job !== 'guarda' && p.job !== 'ferido') {
        let z = inside.find(q => q.id === p.foe);
        if (!z) { z = inside[p.slot % inside.length]; p.foe = z.id; p.st = 'x'; }
        go(z.x - 7 - (p.id % 3) * 2, z.y + ((p.id % 5) - 2));
        if (arrive()) { p.face = 1; p.idlePose = 'work'; }
        p.pose = moving ? 'walk' : p.idlePose;
        p.phase += dt * (moving ? 11 : 4);
        continue;
      }

      switch (p.job) {
        case 'forrageiro':
          if (p.st !== 'go' && p.st !== 'work') {
            const i = ri(0, plotCount() - 1);
            go(6 + i * 14 + rand(0, 7), 185); p.st = 'go';
          }
          if (p.st === 'go') { if (arrive()) { p.st = 'work'; p.timer = rand(3, 6); } }
          else {
            p.idlePose = 'work'; p.crouch = true; p.timer -= dt;
            if (p.timer <= 0) {
              p.st = 'x';
              emit('harvest', { x: p.x });
              texts.push({ x: p.x, y: p.y - 18, t: '🥬', c: '#9be35a', life: 0.9 });
            }
          }
          break;

        case 'coletor':
          if (!['out', 'away', 'back', 'drop'].includes(p.st)) { p.st = 'out'; go(-14, rand(156, 166)); }
          if (p.st === 'out') { if (arrive()) { p.st = 'away'; p.hidden = true; p.timer = rand(4, 9); } }
          else if (p.st === 'away') {
            p.timer -= dt;
            if (p.timer <= 0) { p.st = 'back'; p.hidden = false; p.carry = true; go(rand(68, 80), rand(157, 161)); }
          } else if (p.st === 'back') { if (arrive()) { p.st = 'drop'; p.carry = false; p.timer = 1; } }
          else { p.timer -= dt; if (p.timer <= 0) { p.st = 'out'; go(-14, rand(156, 166)); } }
          break;

        case 'armeiro': {
          const tx = 143 + (p.slot % 3) * 5, ty = 163 + Math.floor(p.slot / 3) * 4;
          go(tx, ty);
          if (arrive()) {
            p.face = 1; p.idlePose = 'work';
            if (Math.random() < dt * 2.5) sparks(149, 153);
          }
          break;
        }

        case 'guarda': {
          const i = p.slot;
          go(WALL_X - 7 - (i % 4) * 7 - Math.floor(i / 4) * 3, 161 + (i % 4) * 8 + (Math.floor(i / 4) % 2) * 3);
          if (arrive()) { p.face = 1; p.idlePose = wave ? 'aim' : 'stand'; }
          break;
        }

        case 'cientista': {
          // trabalham na frente do prédio, mexendo em frascos
          const tx = 6 + (p.slot % 4) * 5, ty = 157 + Math.floor(p.slot / 4) * 4;
          go(tx, ty);
          if (arrive()) {
            p.face = 1; p.idlePose = 'work';
            if (Math.random() < dt * 1.5) parts.push({ x: tx + 5, y: ty - 12, vx: rand(-3, 3), vy: rand(-10, -5), life: 0.8, max: 0.8, c: '#9be35a', s: 1, a: 0.8 });
          }
          break;
        }

        case 'medico':
          // cada médico cuida de um ferido
          if (p.slot < hurt() && p.slot < CAP) {
            const b = bedPos(p.slot);
            go(b.x + 5, b.y - 1); p.st = 'x';
            if (arrive()) {
              p.face = -1; p.idlePose = 'work'; p.crouch = true;
              if (Math.random() < dt * 0.8) texts.push({ x: b.x, y: b.y - 12, t: '✚', c: '#ff8a8a', life: 0.8 });
            }
            break;
          }
          if (p.st !== 'walk' && p.st !== 'wait') { p.st = 'walk'; go(rand(70, 140), rand(162, 190)); }
          if (p.st === 'walk') { if (arrive()) { p.st = 'wait'; p.timer = rand(2, 5); } }
          else { p.timer -= dt; if (p.timer <= 0) p.st = 'x'; }
          break;

        case 'ferido': {
          const b = bedPos(p.slot);
          go(b.x, b.y);
          if (arrive()) { p.idlePose = 'sit'; p.face = 1; }
          break;
        }

        default: { // ocioso: senta em volta da fogueira
          const n = Math.max(1, slots.ocioso || 1);
          const a = (p.slot / n) * Math.PI * 2 + 0.4;
          const tx = FIRE.x + Math.cos(a) * 13, ty = FIRE.y + Math.sin(a) * 5;
          go(tx, ty);
          if (arrive()) { p.idlePose = 'sit'; p.face = tx < FIRE.x ? 1 : -1; }
        }
      }
      p.pose = moving ? (p.carry ? 'carry' : 'walk') : p.idlePose;
      p.phase += dt * (moving ? 9 : 3);
    }
  }

  const gore = () => Settings.get('blood');
  function blood(x, y, n, floor) {
    // sem sangue: o impacto levanta poeira
    const cols = gore() ? [[150, 20, 20], [110, 10, 10], [90, 130, 60]] : [[120, 112, 96], [96, 90, 80]];
    for (let i = 0; i < n; i++) parts.push({
      x, y, vx: rand(-28, 28), vy: rand(-38, -5), g: 130, life: rand(0.4, 0.9), max: 0.9,
      c: pick(cols), s: pick([1, 1, 2]), floor: floor ?? y + 10,
    });
  }
  function sparks(x, y) {
    for (let i = 0; i < 4; i++) parts.push({ x, y, vx: rand(-20, 20), vy: rand(-25, -5), g: 90, life: 0.3, max: 0.3, c: '#ffd060', s: 1 });
    light(x, y, 8, '255,200,80', 0.5);
  }
  function chips(y) {
    for (let i = 0; i < 5; i++) parts.push({ x: WALL_X + 10, y: y - 10, vx: rand(-5, 30), vy: rand(-30, -5), g: 120, life: 0.6, max: 0.6, c: pick([[128, 92, 56], [90, 64, 36]]), s: 1, floor: y + 2 });
  }

  // explosão (granadas, foguetes, inchados e o Inchado Colossal)
  function blastFx(x, y, big) {
    blasts.push({ x, y, t: time, r: big ? 40 : 30 });
    if (blasts.length > 12) blasts.shift();
    for (let i = 0; i < 26; i++) parts.push({
      x, y, vx: rand(-60, 60), vy: rand(-70, -5), g: 120, life: rand(0.3, 0.8), max: 0.8,
      c: pick(['#ffd040', '#ff8a20', '#ff5020', [90, 80, 80], [150, 120, 140]]), s: pick([1, 2, 2, 3]), floor: y + 14,
    });
    flashes.push({ x, y, r: big ? 90 : 45, c: '255,150,50', a: 0.9, life: big ? 0.6 : 0.35, max: big ? 0.6 : 0.35 });
    { const life = rand(90, 160); decals.push({ x, y: y + 9, w: big ? 26 : 12, life, max: life, c: [40, 34, 30] }); }
    if (big) for (let i = 0; i < 30; i++) parts.push({ x: x + rand(-20, 20), y: y + rand(-10, 6), vx: rand(-25, 25), vy: rand(-30, -8), life: rand(1, 2), max: 2, c: [90, 85, 85], s: 3, a: 0.5 });
    shake = Math.max(shake, big ? 7 : 3.5);
  }
  // poeira levantada no chão (pouso, impacto, saída da terra)
  const DIRT = [[110, 90, 60], [90, 72, 48], [130, 110, 80]];
  function dust(x, y, n, spread, cols) {
    for (let i = 0; i < n; i++) parts.push({ x: x + rand(-spread, spread), y: y - rand(0, 3), vx: rand(-45, 45), vy: rand(-45, -8), g: 110, life: rand(0.5, 1), max: 1,
      c: pick(cols || [[150, 135, 110], [120, 108, 88], [170, 156, 130]]), s: pick([1, 2, 2, 3]), floor: y + 2, a: 0.85 });
  }
  const say = (x, y, t, c, big) => texts.push({ x, y, t, c, life: big ? 1.8 : 1.2, big });
  // ---------- balões de fala dos homenageados ----------
  // cada homenageado "mora" num boneco do cenário (do mesmo sexo, se der) e fala por cima dele; o visual opcional vale nesse boneco
  const bubbles = [];
  // ---------- reparo do muro: um trabalhador martelando ao lado do muro e as fileiras novas acendendo ----------
  let repairFx = null;   // { t, dur, from, to }
  const REPAIR_DUR = 1.6;
  // cada boneco do cenário representa alguém do grupo (nome e, nos homenageados, o visual)
  function assignNames() {
    const alive = (typeof S !== 'undefined' && S && S.people) || [], used = new Set();
    for (const p of people) {
      if (p.who && alive.includes(p.who) && !used.has(p.who)) { used.add(p.who); continue; }
      const had = p.honor;
      if (p.honorLook) { Object.assign(p, p.honorLook); delete p.honorLook; }
      p.who = null; delete p.honor;
      if (had) styleOf(p, p.job);   // tira a roupa fixa de quem deixou de ser o homenageado
    }
    for (const p of people) {
      if (p.who) continue;
      const pool = alive.filter(n => !used.has(n));
      if (!pool.length) break;
      const n = pool.find(m => isFemale(m) === !!p.fem) || pool[0];
      p.who = n; used.add(n);
    }
    // homenageados com visual próprio: aplica no boneco deles
    if (typeof Honored !== 'undefined') for (const p of people) {
      const h = p.who && Honored.byName(p.who);
      if (h && p.honor !== p.who) {
        p.honor = p.who;
        if (h.visual) { p.honorLook = Object.fromEntries(Object.keys(h.visual).map(k => [k, p[k]])); Object.assign(p, h.visual); }
        applyHonor(p);
      }
    }
  }
  function speaker(name, fem, look) {
    assignNames();
    const mine = people.find(q => q.who === name);
    if (mine) return mine;
    for (const p of people) if (p.honor && !(S.people || []).includes(p.honor)) { delete p.honor; if (p.honorLook) { Object.assign(p, p.honorLook); delete p.honorLook; } }
    let p = people.find(q => q.honor === name);
    if (!p) {
      const free = people.filter(q => !q.honor && q.job !== 'ferido');
      p = free.find(q => !!q.fem === !!fem) || free[0];
      if (!p) return null;
      p.honor = name;
      if (look) { p.honorLook = Object.fromEntries(Object.keys(look).map(k => [k, p[k]])); Object.assign(p, look); }
    }
    return p;
  }

  // chefes do evento: mesmos golpes, efeitos com o tema (devolve true quando substitui o efeito padrão)
  const SEASON_FX = {
    mula(d) {
      const ember = (n, vy) => { for (let i = 0; i < n; i++) parts.push({ x: d.x + rand(-6, 6), y: d.y - rand(4, 16), vx: rand(-30, 30), vy: rand(vy, -5), g: 60, life: rand(0.4, 0.8), max: 0.8, c: pick(['#ffb030', '#ffe080', '#e0401a']), s: pick([1, 2]), glow: '255,150,50' }); };
      if (d.k === 'crouch') ember(6, -30);
      if (d.k === 'leap') { dust(d.x, d.y, 16, 8); ember(18, -60); flashes.push({ x: d.x, y: d.y - 6, r: 34, c: '255,150,50', a: 0.5, life: 0.3, max: 0.3 }); say(d.x, d.y - 34, 'IIIHÓÓ!', '#ffb060', true); return true; }
      if (d.k === 'land') { ember(26, -70); flashes.push({ x: d.x, y: d.y - 8, r: 56, c: '255,140,40', a: 0.5, life: 0.4, max: 0.4 }); }
      return false;
    },
    bruxa(d) {
      if (d.k === 'lobTell') { say(d.x, d.y - 30, 'hehehe...', '#b8ff80'); return false; }
      if (d.k !== 'acid') return false;
      // poção arremessada: frasco roxo com líquido verde, que estoura em respingos, cacos e fumaça
      const tx = WALL_X + 9, ty = d.ty - 14, vx = (tx - d.x) / 0.85;
      parts.push({ x: d.x, y: d.y, vx, vy: (ty - d.y) / 0.85 - 85, g: 200, life: 0.85, max: 0.85, solid: true, c: '#b46cff', s: 3, glow: '180,108,255' });
      parts.push({ x: d.x, y: d.y - 2, vx, vy: (ty - d.y) / 0.85 - 85, g: 200, life: 0.85, max: 0.85, solid: true, c: '#9aff6a', s: 2, glow: '150,255,80' });
      after(0.85, () => {
        for (let i = 0; i < 18; i++) parts.push({ x: tx, y: ty, vx: rand(-40, 30), vy: rand(-50, -5), g: 150, life: rand(0.4, 0.8), max: 0.8, c: pick(['#9be35a', '#c8ff80', '#6fbf30']), s: pick([1, 2]), floor: d.ty + 2, glow: '150,255,80' });
        for (let i = 0; i < 8; i++) parts.push({ x: tx + rand(-4, 4), y: ty, vx: rand(-8, 8), vy: rand(-22, -8), life: rand(0.8, 1.4), max: 1.4, c: pick([[150, 90, 210], [110, 70, 160]]), s: 3, a: 0.5 });
        for (let i = 0; i < 4; i++) parts.push({ x: tx, y: ty, vx: rand(-50, 20), vy: rand(-60, -20), g: 200, life: 0.6, max: 0.6, c: '#e0d0ff', s: 1, floor: d.ty + 2 });
        chips(d.ty);
      });
      return true;
    },
    lobisomem(d) {
      if (d.k === 'howlTell') { say(d.x, d.y - 30, 'rosnando...', '#ffd060'); return true; }
      if (d.k !== 'howl') return false;
      flashes.push({ x: d.x, y: d.y, r: 160, c: '255,210,120', a: 0.5, life: 0.8, max: 0.8 });
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; parts.push({ x: d.x, y: d.y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 35, life: 0.6, max: 0.6, c: pick([[255, 220, 130], [255, 250, 210]]), s: 1, a: 0.9 }); }
      shake = Math.max(shake, 3);
      say(d.x, d.y - 30, d.n ? `AUUUU! ${d.n} curados e mais rápidos` : 'AUUUU!', '#ffd060', true);
      return true;
    },
  };
  // chefes do Natal: neve no lugar de poeira e pedra
  const snowPuff = (x, y, n, sp = 40) => { for (let i = 0; i < n; i++) parts.push({ x: x + rand(-6, 6), y: y - rand(2, 14), vx: rand(-sp, sp), vy: rand(-sp, -5), g: 70, life: rand(0.5, 1), max: 1, c: pick([[246, 250, 255], [214, 226, 240]]), s: pick([1, 2]) }); };
  SEASON_FX.boneco = d => {
    if (d.k === 'shell') { snowPuff(d.x, d.y, 40, 60); shake = Math.max(shake, 5); say(d.x, d.y - 30, 'perdeu uma bola!', '#dfefff', true); return true; }
    if (d.k === 'smash') snowPuff(d.x, d.y, 8);
    return false;
  };
  SEASON_FX.rena = d => {
    if (d.k === 'curl') { say(d.x, d.y - 30, 'o nariz está piscando...', '#ff8080'); return true; }
    if (d.k === 'impact') snowPuff(d.x, d.y, 20, 50);
    return false;
  };
  SEASON_FX.krampus = d => {
    if (d.k === 'leap') { snowPuff(d.x, d.y, 14); say(d.x, d.y - 34, 'KRAMPUS!', '#c8a070', true); return false; }
    if (d.k === 'land') snowPuff(d.x, d.y, 24, 60);
    return false;
  };
  SEASON_FX.treno = d => {
    if (d.k === 'sleighDrop') {   // presente caindo do trenó até o muro, e o estouro
      const tx = WALL_X + 9, ty = d.ty - 14;
      parts.push({ x: d.x, y: d.y, vx: (tx - d.x) / 0.7, vy: (ty - d.y) / 0.7 - 30, g: 90, life: 0.7, max: 0.7, solid: true, c: '#d02a2a', s: 3, glow: '255,210,80' });
      after(0.7, () => { blastFx(tx + 2, ty, false); chips(d.ty); for (let i = 0; i < 12; i++) parts.push({ x: tx, y: ty, vx: rand(-50, 30), vy: rand(-60, -10), g: 140, life: rand(0.5, 0.9), max: 0.9, c: pick(['#ff4a4a', '#ffd84a', '#5ad86a', '#ffffff']), s: 1, floor: d.ty + 2 }); });
      return true;
    }
    if (d.k === 'sleighCrash') { snowPuff(d.x, d.y, 30, 60); dust(d.x, d.y, 20, 10); shake = Math.max(shake, 5); say(d.x, d.y - 26, 'CAIU! ATAQUE!', '#b4f0ff', true); return true; }
    if (d.k === 'sleighRise') { snowPuff(d.x, d.y + 10, 16); say(d.x, d.y - 20, 'vai voltar a voar...', '#b4f0ff'); return true; }
    if (d.k === 'harpoonDown') { say(d.x, d.y - 20, 'PRESO PELO ARPÃO!', '#ffd27a', true); return true; }
    return false;
  };
  SEASON_FX.pinheiro = d => {
    if (d.k === 'treeRoot') { dust(d.x, d.y, 18, 8); for (let i = 0; i < 10; i++) parts.push({ x: d.x + rand(-10, 10), y: d.y, vx: rand(-20, 20), vy: rand(-30, -10), g: 90, life: 0.7, max: 0.7, c: pick([[96, 64, 36], [70, 50, 30]]), s: pick([1, 2]) }); say(d.x, d.y - 40, 'ENRAIZOU!', '#5ad86a', true); return true; }
    if (d.k === 'ornTell') { say(d.x, d.y - 30, 'um enfeite...', '#ffd84a'); return true; }
    if (d.k === 'ornament') {   // bola de Natal em arco até o muro, que estoura em cacos coloridos
      const tx = WALL_X + 9, ty = d.ty - 14, c = pick(['#ff4040', '#50dc64', '#ffd250', '#5aa0ff']);
      parts.push({ x: d.x, y: d.y, vx: (tx - d.x) / 0.8, vy: (ty - d.y) / 0.8 - 80, g: 200, life: 0.8, max: 0.8, solid: true, c, s: 3, glow: '255,255,255' });
      after(0.8, () => { blastFx(tx + 2, ty, false); for (let i = 0; i < 16; i++) parts.push({ x: tx, y: ty, vx: rand(-60, 30), vy: rand(-60, -10), g: 160, life: rand(0.4, 0.8), max: 0.8, c: pick([c, '#ffffff', '#e8e8f0']), s: 1, floor: d.ty + 2 }); });
      return true;
    }
    if (d.k === 'shock') {   // o choque sobe pelo tiro até o líder
      const L0 = { x: LEADER.x + 6, y: LEADER.y - 12 };
      for (let i = 0; i < 3; i++) tracers.push({ x1: d.x + rand(-3, 3), y1: d.y, x2: L0.x + rand(-2, 2), y2: L0.y + rand(-2, 2), life: 0.25, c: '255,240,120' });
      flashes.push({ x: L0.x, y: L0.y, r: 22, c: '255,240,120', a: 0.6, life: 0.3, max: 0.3 });
      texts.push({ x: L0.x + 10, y: L0.y - 12, t: '⚡ CHOQUE! (arma curta)', c: '#ffe066', life: 1.2 });
      return true;
    }
    return false;
  };
  SEASON_FX.rainha = d => {
    if (d.k === 'melt') { for (let i = 0; i < 10; i++) parts.push({ x: d.x + rand(-8, 8), y: d.y + rand(-10, 6), vx: rand(-8, 8), vy: rand(-26, -10), life: 0.8, max: 0.8, c: [230, 240, 250], s: 2, a: 0.5 }); say(d.x, d.y - 28, 'derretendo!', '#ffb060'); return true; }
    return false;
  };
  SEASON_FX.saco = d => {
    if (d.k === 'grabTell') { say(d.x, d.y - 30, 'vem pro saco...', '#c8a070'); return true; }
    if (d.k === 'grab') { shake = Math.max(shake, 3); texts.push({ x: d.x, y: d.y - 34, t: `${d.name} foi agarrado!`, c: '#ff7060', life: 2 }); return true; }
    if (d.k === 'rescue') { texts.push({ x: d.x, y: d.y - 30, t: `${d.name} está livre!`, c: '#9be35a', life: 2 }); for (let i = 0; i < 12; i++) parts.push({ x: d.x, y: d.y, vx: rand(-40, 40), vy: rand(-60, -20), g: 120, life: 0.7, max: 0.7, c: pick(['#9be35a', '#ffffff']), s: 1 }); return true; }
    if (d.k === 'sackEscape') { texts.push({ x: W - 60, y: 120, t: `levou ${d.name}!`, c: '#ff7060', life: 2.2 }); return true; }
    return false;
  };
  // Dama de Branco: some numa névoa e reaparece mais perto com um grito
  SEASON_FX.dama = d => {
    if (d.k === 'fade') {
      for (let i = 0; i < 14; i++) parts.push({ x: d.x + rand(-6, 6), y: d.y + rand(-14, 8), vx: rand(-12, 12), vy: rand(-14, -2), life: rand(0.6, 1.1), max: 1.1, c: [220, 225, 255], s: pick([1, 2]), a: 0.5 });
      say(d.x, d.y - 28, 'sumiu...', '#c8d0ff');
      return true;
    }
    if (d.k !== 'appear') return false;
    for (let i = 0; i < 10; i++) parts.push({ x: d.x0 + rand(-5, 5), y: d.y + rand(-12, 8), vx: rand(-20, -5), vy: rand(-6, 6), life: 0.5, max: 0.5, c: [200, 210, 255], s: 1, a: 0.5 });
    flashes.push({ x: d.x, y: d.y, r: 70, c: '220,230,255', a: 0.5, life: 0.35, max: 0.35 });
    shake = Math.max(shake, 2.5);
    say(d.x, d.y - 30, d.guards ? 'AAAAH! guardas mais cansados' : 'AAAAH!', '#e8ecff', true);
    return true;
  };
  // Saci: redemoinho, travessura (corda voando até a torre), fuga e munição recuperada
  SEASON_FX.saci = d => {
    if (d.k === 'whirl') { dust(d.x, d.y, 14, 8); return true; }
    if (d.k === 'trickTell') { say(d.x, d.y - 26, 'hihihi...', '#ff8a6a'); return true; }
    return false;
  };
  const bossType = id => { if (id == null || !S.horde) return null; const z = S.horde.zs.find(o => o.id === id); return z ? z.type : null; };

  // efeitos das ações dos chefes (evento 'boss')
  function bossFx(d) {
    const st = bossType(d.id);
    if (st && SEASON_FX[st] && SEASON_FX[st](d)) return;
    switch (d.k) {
      case 'crouch': dust(d.x, d.y, 6, 6); break;
      case 'leap':
        dust(d.x, d.y, 16, 8);
        flashes.push({ x: d.x, y: d.y - 6, r: 30, c: '120,230,255', a: 0.4, life: 0.3, max: 0.3 });
        break;
      case 'land':
        dust(d.x, d.y, 34, 14); chips(d.y); chips(d.y - 12);
        shake = Math.max(shake, 6); wallJolt = 0.3;
        flashes.push({ x: d.x, y: d.y - 8, r: 50, c: '200,220,255', a: 0.5, life: 0.35, max: 0.35 });
        say(d.x + 4, d.y - 40, 'ESTRONDO!', '#9fe8ff', true);
        break;
      case 'interrupt':
        say(d.x, d.y - 20, 'SALTO INTERROMPIDO!', '#ffe066', true);
        sparks(d.x, d.y);
        break;
      case 'curl': dust(d.x, d.y, 8, 6); break;
      case 'roll': dust(d.x, d.y, 18, 6); say(d.x, d.y - 30, 'ROLANDO!', '#ffb060'); break;
      case 'impact':
        dust(d.x, d.y, 30, 10); chips(d.y); chips(d.y - 8); chips(d.y - 16);
        shake = Math.max(shake, 7); wallJolt = 0.35; redFlash = Math.max(redFlash, 0.25);
        flashes.push({ x: d.x, y: d.y - 8, r: 55, c: '255,170,80', a: 0.6, life: 0.35, max: 0.35 });
        say(d.x + 6, d.y - 36, 'BUM!', '#ff9a40', true);
        break;
      case 'daze': say(d.x, d.y - 20, 'TONTO! ATAQUE AGORA!', '#ffe066'); break;
      case 'brood':
        for (let i = 0; i < 16; i++) parts.push({ x: d.x, y: d.y, vx: rand(-30, 30), vy: rand(-40, -5), g: 120, life: rand(0.4, 0.8), max: 0.8, c: pick([[190, 140, 170], [150, 100, 130], [220, 200, 160]]), s: pick([1, 2]), floor: d.y + 10 });
        say(d.x, d.y - 26, `+${d.n} crias`, '#ff90c8');
        break;
      case 'shell':
        for (let i = 0; i < 22; i++) pieces.push({ chunk: true, x: d.x + rand(-6, 6), y: d.y + rand(-12, 6), vx: rand(-70, 70), vy: rand(-110, -30),
          w: pick([2, 3, 3]), h: pick([2, 2, 3]), c: pick([[112, 110, 104], [90, 88, 84], [130, 128, 120]]), floor: d.y + 22 + rand(-2, 4), t: 0, life: 60, rest: false });
        shake = Math.max(shake, 5);
        flashes.push({ x: d.x, y: d.y, r: 60, c: '255,200,140', a: 0.6, life: 0.4, max: 0.4 });
        banner = { t: d.ph === 1 ? '🗿 A CASCA QUEBROU!' : '🗿 ELE RASTEJA!', sub: d.ph === 1 ? 'Menor e muito mais rápido!' : 'Pouca vida, indo direto ao muro!', c: '#d8b080', life: 2.2, max: 2.2 };
        break;
      case 'dig': dust(d.x, d.y, 20, 8, DIRT); say(d.x, d.y - 40, 'CAVANDO!', '#e0c060'); break;
      case 'rise':
        dust(d.x, d.y, 40, 10, DIRT);
        shake = Math.max(shake, 4);
        say(d.x, d.y - 40, 'EMERGIU!', '#e0c060', true);
        break;
      case 'fuse': say(d.x, d.y - 30, 'VAI EXPLODIR!', '#ff5a3a', true); redFlash = Math.max(redFlash, 0.3); break;
      case 'wallBoom': redFlash = Math.max(redFlash, 0.8); shake = Math.max(shake, 10); chips(170); chips(180); chips(160); break;
      case 'nearBoom': say(d.x, d.y - 30, 'PERTO DEMAIS DO MURO!', '#ff6a4a', true); chips(175); break;
      case 'farBoom': say(d.x, d.y - 30, 'LONGE DO MURO!', '#6fe39a', true); break;
      case 'open':
        flashes.push({ x: d.x, y: d.y, r: 30, c: '255,140,50', a: 0.7, life: 0.4, max: 0.4 });
        say(d.x, d.y - 26, 'PONTO FRACO!', '#ffd040');
        break;
      case 'close': sparks(d.x, d.y); break;
      case 'lobTell':
        for (let i = 0; i < 6; i++) parts.push({ x: d.x + rand(-3, 3), y: d.y, vx: rand(-8, 8), vy: rand(-20, -8), life: 0.5, max: 0.5, c: '#b0ff60', s: 1, glow: '150,255,80' });
        break;
      case 'acid': {
        const tx = WALL_X + 9, ty = d.ty - 14;
        parts.push({ x: d.x, y: d.y, vx: (tx - d.x) / 0.85, vy: (ty - d.y) / 0.85 - 85, g: 200, life: 0.85, max: 0.85, solid: true, c: '#9be35a', s: 4, glow: '150,255,80' });
        after(0.85, () => {
          for (let i = 0; i < 20; i++) parts.push({ x: tx, y: ty, vx: rand(-40, 30), vy: rand(-50, -5), g: 150, life: rand(0.4, 0.8), max: 0.8, c: pick(['#9be35a', '#c8ff80', '#6fbf30']), s: pick([1, 2]), floor: d.ty + 2, glow: '150,255,80' });
          chips(d.ty);
        });
        break;
      }
      case 'howlTell': say(d.x, d.y - 30, 'vai uivar...', '#c890ff'); break;
      case 'howl':
        flashes.push({ x: d.x, y: d.y, r: 160, c: '200,90,255', a: 0.55, life: 0.8, max: 0.8 });
        for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; parts.push({ x: d.x, y: d.y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 35, life: 0.6, max: 0.6, c: pick([[200, 120, 255], [255, 160, 220]]), s: 1, a: 0.9 }); }
        shake = Math.max(shake, 3);
        say(d.x, d.y - 30, d.n ? `UIVO! ${d.n} curados e mais rápidos` : 'UIVO!', '#d0a0ff', true);
        break;
      case 'prank': {
        if (d.slot != null) {
          const tx = towerX(d.slot) + 6, ty = TOWER_TOP - 6;
          for (let i = 0; i < 12; i++) { const f = i / 11; parts.push({ x: d.x + (tx - d.x) * f, y: d.y + (ty - d.y) * f - Math.sin(f * Math.PI) * 18, vx: 0, vy: 0, life: 0.5 + f * 0.3, max: 0.8, c: [196, 160, 96], s: 1 }); }
          say(tx, ty - 22, 'AMARRADA!', '#ff8a6a', true);
        }
        if (d.ammo) say(d.x, d.y - 30, `-${d.ammo} munição 🔫`, '#ffb060');
        break;
      }
      case 'segment':
        for (let i = 0; i < 18; i++) parts.push({ x: d.x, y: d.y, vx: rand(-40, 40), vy: rand(-60, -10), g: 100, life: rand(0.4, 0.8), max: 0.8, c: pick(['#ffb030', '#ffe080', '#e0401a']), s: pick([1, 2]), glow: '255,150,50' });
        flashes.push({ x: d.x, y: d.y, r: 30, c: '255,140,40', a: 0.5, life: 0.3, max: 0.3 });
        say(d.x, d.y - 22, d.n ? `segmento destruído! (${d.n} restam)` : 'CABEÇA EXPOSTA!', d.n ? '#ffb060' : '#ff5a3a', !d.n);
        break;
      case 'dawn':
        flashes.push({ x: d.x, y: d.y, r: 260, c: '255,240,200', a: 0.5, life: 0.6, max: 0.6 });
        banner = { t: '🕯️ A LUZ VOLTOU!', sub: 'Guardas e torres voltam a enxergar', c: '#ffd890', life: 2.2, max: 2.2 };
        break;
      case 'raiseTell': say(d.x, d.y - 34, 'ERGAM-SE...', '#8aff8a'); break;
      case 'raise':
        flashes.push({ x: d.x - 8, y: d.y - 14, r: 40, c: '110,255,110', a: 0.5, life: 0.4, max: 0.4 });
        for (const p of d.pts) {   // feixe verde do orbe até cada cova
          for (let i = 0; i < 10; i++) { const f = i / 9; parts.push({ x: d.x - 8 + (p.x - d.x + 8) * f, y: d.y - 14 + (p.y - d.y + 14) * f - Math.sin(f * Math.PI) * 14, vx: 0, vy: 0, life: 0.3 + f * 0.3, max: 0.6, c: [150, 255, 140], s: 1, glow: '110,255,110' }); }
          flashes.push({ x: p.x, y: p.y, r: 16, c: '110,255,110', a: 0.5, life: 0.5, max: 0.5 });
        }
        if (!d.pts.length) say(d.x, d.y - 30, 'nenhum morto por perto...', '#8aff8a');
        break;
      case 'mirror':   // fumaça roxa nas três faixas: embaralhou
        for (const y of d.ys) {
          for (let i = 0; i < 14; i++) parts.push({ x: d.x + rand(-6, 6), y: y - rand(0, 18), vx: rand(-14, 14), vy: rand(-16, 4), life: rand(0.5, 0.9), max: 0.9, c: pick([[150, 90, 210], [190, 130, 255], [90, 60, 140]]), s: pick([2, 3]), a: 0.6 });
          flashes.push({ x: d.x, y: y - 10, r: 22, c: '180,100,255', a: 0.5, life: 0.3, max: 0.3 });
        }
        say(d.x, Math.min(...d.ys) - 34, 'QUAL É O VERDADEIRO?', '#d0a0ff', true);
        break;
      case 'poof':
        for (let i = 0; i < 12; i++) parts.push({ x: d.x + rand(-4, 4), y: d.y + rand(-8, 8), vx: rand(-20, 20), vy: rand(-20, 5), life: rand(0.3, 0.6), max: 0.6, c: pick([[190, 130, 255], [230, 210, 255]]), s: pick([1, 2]), a: 0.7 });
        if (d.hit) say(d.x, d.y - 20, 'era falso!', '#c8a0ff');
        break;
      case 'untie': say(towerX(d.slot) + 6, TOWER_TOP - 26, 'soltou!', '#9fe8a0'); break;
      case 'escape': dust(d.x, d.y, 20, 10); say(d.x, d.y - 30, d.ammo ? `FUGIU com ${d.ammo} de munição!` : 'FUGIU!', '#ff6a4a', true); break;
      case 'stash': say(d.x, d.y - 34, `+${d.ammo} munição recuperada!`, '#6fe39a', true); break;
      case 'stunAll':
        flashes.push({ x: d.x, y: d.y, r: 220, c: '255,255,255', a: 0.6, life: 0.6, max: 0.6 });
        if (d.n) banner = { t: '👑 HORDA ATORDOADA!', sub: `${d.n} zumbis parados por alguns segundos`, c: '#c890ff', life: 2.2, max: 2.2 };
        break;
      case 'split':
        flashes.push({ x: d.x, y: d.y, r: d.big ? 50 : 30, c: '180,100,230', a: 0.6, life: 0.4, max: 0.4 });
        for (let i = 0; i < (d.big ? 30 : 14); i++) parts.push({ x: d.x, y: d.y, vx: rand(-50, 50), vy: rand(-55, -5), g: 100, life: rand(0.4, 0.9), max: 0.9, c: pick([[190, 120, 220], [140, 200, 90], [180, 50, 60]]), s: pick([1, 2]) });
        say(d.x, d.y - 24, d.big ? 'ELE SE DIVIDIU!' : 'dividiu!', '#d080ff', d.big);
        break;
      case 'smash':
        if (d.type !== 'chefe') { dust(WALL_X + 14, d.y, 6, 4); shake = Math.max(shake, 2.5); }
        break;
    }
  }

  let heliT = 0;
  function on(type, d) {
    if (type === 'zdeath' || type === 'waveEnd') viradaOnEvent(type, d);
    if (type === 'heli' && (d.k === 'arrive' || d.k === 'leave')) heliAnim = { k: d.k === 'arrive' ? 'in' : 'out', t: 0 };
    switch (type) {
      case 'weaponSwap': leaderSwap = 0.22; break;
      case 'shot': {
        let ox, oy;
        if (d.src === 'guard' || d.src === 'rock') {
          const g = guards();
          const p = g.length ? g[d.idx % g.length] : null;
          if (p) { ox = p.x + 9; oy = p.y - 11; if (d.src === 'guard') p.muzzle = 0.08; }
        } else if (d.src === 'tower') {
          const k = d.tw ?? 1;
          ox = towerX(k) + 14; oy = TOWER_TOP - 11; towerMuzzle[k] = 0.08;
        } else if (d.src === 'player') {
          ({ x: ox, y: oy } = gunTip()); leaderMuzzle = 0.08;
        } else if (d.src === 'hero') {
          ox = CHAMP_POS.x + 8; oy = CHAMP_POS.y - 11; champMuzzle = 0.08;
        }
        if (ox == null) break;
        if (d.src === 'rock') {
          parts.push({ x: ox, y: oy, vx: (d.x - ox) / 0.5, vy: (d.y - oy) / 0.5 - 50, g: 200, life: 0.5, max: 0.5, c: [140, 140, 140], s: 2, solid: true });
        } else {
          const hot = S.meta.boosts.furia > 0;
          let tx = d.x, ty = d.y;
          // skin da arma: efeito próprio na boca do cano e cor do traçante
          const skinTr = d.src === 'player' && d.w && typeof WSkins !== 'undefined' ? WSkins.onShot(d, ox, oy) : null;
          if (d.launch) break;   // granadas, foguetes e fogo têm efeito próprio
          if (d.exact) {
            if (d.miss) for (let i = 0; i < 3; i++) parts.push({ x: tx, y: ty, vx: rand(-12, 12), vy: rand(-20, -6), g: 80, life: 0.35, max: 0.35, c: [150, 135, 110], s: 1 });
          } else if (d.miss) {
            // passa raspando e bate no chão atrás do zumbi
            tx = d.x + rand(8, 22); ty = Math.min(H - 6, d.y + rand(12, 24));
            for (let i = 0; i < 4; i++) parts.push({ x: tx, y: ty, vx: rand(-14, 14), vy: rand(-26, -8), g: 80, life: 0.45, max: 0.45, c: [150, 135, 110], s: 1 });
          }
          const big = d.w === 'rifle50' && !d.quiet;
          tracers.push({ x1: ox, y1: oy, x2: big ? Math.min(W, tx + 60) : tx, y2: ty, life: big ? 0.28 : 0.07, max: big ? 0.28 : 0.07, w: big ? 2.2 : 0, glow: big ? '255,220,150' : null,
            c: hot ? '255,110,50' : skinTr || d.c || (d.src === 'player' ? (LW_TRACE[d.w] || '255,250,200') : '255,220,120') });
          // .50: clarão grande na boca do cano, um tranco na tela e faíscas no fim do traço
          if (big) {
            flashes.push({ x: ox, y: oy, r: 30, c: '255,220,150', a: 0.8, life: 0.18, max: 0.18 });
            shake = Math.max(shake, 2.5);
            for (let i = 0; i < 8; i++) parts.push({ x: ox + 2, y: oy, vx: rand(10, 60), vy: rand(-25, 10), life: 0.5, max: 0.5, c: [180, 180, 180], s: 2, a: 0.5 });
          }
        }
        break;
      }
      case 'hit':
        hitAt.set(d.id, time);
        blood(d.x, d.y, 5);
        break;
      // número de dano no boneco do campo de treino (debug)
      case 'dmgNum':
        texts.push({ x: d.x + rand(-7, 7), y: d.y + rand(-3, 3), t: d.t, c: d.c, life: d.big ? 1.1 : 0.8, big: d.big });
        break;
      case 'spit': {
        const tx = WALL_X + 9, ty = d.ty - 14;
        const look = d.proj === 'rock' ? { c: [120, 112, 100], s: 2 } : d.proj === 'molotov' ? { c: '#ff9a30', s: 2, glow: '255,140,40' }
          : d.proj === 'gift' ? { c: '#d02a2a', s: 3, glow: '255,210,80' } : d.proj === 'giftbig' ? { c: '#2a8a3a', s: 4, glow: '255,210,80' }
          : d.proj === 'grenade' ? { c: [60, 70, 50], s: 3 } : { c: '#9be35a', s: 2, glow: '150,255,80' };
        parts.push({ x: d.x, y: d.y, vx: (tx - d.x) / 0.6, vy: (ty - d.y) / 0.6 - 60, g: 200, life: 0.6, max: 0.6, solid: true, ...look });
        if (d.proj === 'grenade' || d.proj === 'giftbig') after(0.6, () => { blastFx(tx + 2, ty, false); chips(d.ty); });
        if (d.proj === 'gift' || d.proj === 'giftbig') after(0.6, () => { for (let i = 0; i < 14; i++) parts.push({ x: tx, y: ty, vx: rand(-50, 30), vy: rand(-60, -10), g: 140, life: rand(0.5, 0.9), max: 0.9, c: pick(['#ff4a4a', '#ffd84a', '#5ad86a', '#ffffff']), s: 1, floor: d.ty + 2 }); });
        break;
      }
      case 'zbuff': {
        const haste = d.kind === 'haste';
        flashes.push({ x: d.x, y: d.y, r: haste ? 60 : 45, c: haste ? '255,70,50' : '180,100,230', a: 0.5, life: 0.5, max: 0.5 });
        for (let i = 0; i < 18; i++) parts.push({ x: d.x, y: d.y, vx: rand(-50, 50), vy: rand(-40, 20), life: rand(0.4, 0.8), max: 0.8,
          c: haste ? pick([[230, 70, 50], [255, 160, 120]]) : pick([[190, 120, 220], [140, 200, 90]]), s: pick([1, 2]), a: 0.8 });
        texts.push({ x: d.x, y: d.y - 14, t: haste ? (d.n ? `GRITO! ${d.n} mais rápido(s)` : 'GRITO!') : (d.n ? `ESPOROS! ${d.n} mais resistente(s)` : 'ESPOROS!'),
          c: haste ? '#ff7a60' : '#d0a0ff', life: 1.4 });
        break;
      }
      case 'armor':
        sparks(d.x - 3, d.y);
        if (d.msg) texts.push({ x: d.x, y: d.y - 14, t: d.msg, c: '#a8c0d8', life: 1 });
        else if (d.src === 'player' && d.msg === undefined) texts.push({ x: d.x, y: d.y - 12, t: 'blindado! mire na cabeça', c: '#a8c0d8', life: 0.9 });
        break;
      case 'boss':
        bossFx(d);
        break;
      case 'headshot':
        sparks(d.x - 2, d.y);
        texts.push({ x: d.x + rand(-3, 3), y: d.y - 8, t: 'HEADSHOT!', c: '#ffe066', life: 0.8 });
        break;
      case 'dangerWarn':
        alert = { t: d.t, icon: d.icon, nome: d.nome };
        redFlash = Math.max(redFlash, 0.5);
        break;
      case 'countdown':
        texts.push({ x: W / 2, y: 104, t: String(d.n), c: '#ff5a4a', life: 0.9, big: true });
        redFlash = Math.max(redFlash, 0.25);
        break;
      case 'rush':
        banner = { t: '⚠️ INVESTIDA!', sub: `${d.n} zumbis chegaram de uma vez!`, c: '#ff3a3a', life: 3, max: 3 };
        shake = Math.max(shake, 6); redFlash = Math.max(redFlash, 0.6);
        break;
      case 'weak': {
        const txt = d.text || (d.mult > 1 ? `${d.kind === 'fire' ? '🔥' : '💥'} fraco! ×${fmt(d.mult)}` : 'resiste!');
        texts.push({ x: d.x, y: d.y - 10, t: txt, c: d.text || d.mult > 1 ? '#ffb347' : '#9fb4c8', life: 1.1 });
        break;
      }
      case 'acidBurst':
        for (let i = 0; i < 22; i++) parts.push({ x: d.x + rand(-4, 4), y: d.y + rand(-4, 4), vx: rand(-45, 45), vy: rand(-40, 10), g: 70, life: rand(0.4, 0.8), max: 0.8, c: pick(['#b6f04a', '#7ed321', '#e8ff7a']), s: pick([1, 2]), glow: '160,240,60' });
        texts.push({ x: d.x, y: d.y - 14, t: '🤮 ácido explodiu!', c: '#b6f04a', life: 1.3 });
        shake = Math.max(shake, 1.5);
        break;
      case 'explode': blastFx(d.x, d.y, d.big); if (typeof WSkins !== 'undefined') WSkins.onExplode(d); break;
      case 'flame':
        for (let i = 0; i < 7; i++) parts.push({ x: d.x + rand(-d.r, d.r) * 0.7, y: d.y + rand(-4, 8), vx: rand(-8, 8), vy: rand(-30, -12), life: rand(0.25, 0.5), max: 0.5, c: pick(['#ffd040', '#ff8a20', '#ff5020']), s: pick([1, 2, 2]), glow: '255,140,40' });
        { const t = gunTip(); tracers.push({ x1: t.x, y1: t.y, x2: d.x, y2: d.y, life: 0.06, c: '255,150,60' }); }
        break;
      case 'pierce':
        tracers.push({ x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, life: 0.1, c: '255,250,200' });
        break;
      case 'lwAmmo':
        texts.push({ x: d.x, y: d.y, t: d.text, c: '#9be35a', life: 1.4 });
        break;
      case 'noAmmo':
        texts.push({ x: ptr.x, y: ptr.y - 8, t: d.special ? `sem ${SPECIAL_AMMO[d.special].plural}!` : 'sem munição no abrigo!', c: '#ff8070', life: 0.8 });
        break;
      case 'outOfRange':
        texts.push({ x: d.x, y: d.y - 8, t: 'longe demais', c: '#ff9a80', life: 0.6 });
        break;
      case 'cash': {
        const x = d.x ?? LEADER.x + 30, y = d.y ?? LEADER.y - 20;
        texts.push({ x, y, t: `+${d.n} 💵`, c: '#6fe39a', life: 2.2, big: true });
        for (let i = 0; i < 14; i++) parts.push({ x, y, vx: rand(-40, 40), vy: rand(-50, -10), g: 70, life: rand(0.5, 1), max: 1, c: pick(['#6fe39a', '#c8ffd8', '#ffe066']), s: pick([1, 2]) });
        flashes.push({ x, y, r: 22, c: '110,230,150', a: 0.6, life: 0.5, max: 0.5 });
        break;
      }
      case 'shop':
        texts.push({ x: W / 2, y: 52, t: d.text, c: '#6fe39a', life: 2.5, big: true });
        if (d.k === 'aereo') planes.push({ x: -60, y: 34, t: 0 }, { x: -95, y: 46, t: 0 });
        if (d.k === 'muro') for (let i = 0; i < 20; i++) parts.push({ x: WALL_X + rand(-4, 12), y: rand(130, 195), vx: rand(-10, 10), vy: rand(-30, -5), g: 40, life: 0.8, max: 0.8, c: '#ffe066', s: 1 });
        break;
      case 'achievement': // a notificação grande fica na página; aqui só um brilho dourado
        for (let i = 0; i < 24; i++) parts.push({ x: rand(0, W), y: rand(-5, 20), vx: rand(-10, 10), vy: rand(20, 50), g: 30, life: rand(1, 2), max: 2, c: pick(['#ffe066', '#f3d36a', '#fff4b0']), s: pick([1, 2]) });
        break;
      case 'sample':
        texts.push({ x: d.x != null ? d.x : 60, y: d.y != null ? d.y : 120, t: '+' + d.n + ' ' + d.icon, c: '#9be3ff', life: 1.6, big: true });
        break;
      case 'crit':
        texts.push({ x: d.x + rand(-4, 4), y: d.y - 6, t: 'CRÍTICO!', c: '#ffa040', life: 0.6 });
        break;
      case 'trap':
        for (let i = 0; i < 5; i++) parts.push({ x: d.x, y: d.y - 2, vx: rand(-15, 15), vy: rand(-25, -5), g: 100, life: 0.4, max: 0.4, c: [150, 150, 155], s: 1 });
        break;
      case 'shock':
        for (let i = 0; i < 4; i++) parts.push({ x: d.x - 4, y: d.y + rand(-6, 6), vx: rand(-20, 20), vy: rand(-20, 20), life: 0.2, max: 0.2, c: '#a0e0ff', s: 1, glow: '120,200,255' });
        break;
      // ---- armas e inimigos elite
      case 'gas':
        for (let i = 0; i < 16; i++) parts.push({ x: d.x + rand(-8, 8), y: d.y - rand(2, 16), vx: rand(-10, 10), vy: rand(-10, -2), life: 1.4, max: 1.4, c: [130, 200, 80], s: 3, a: 0.4 });
        if (d.near) texts.push({ x: WALL_X + 10, y: 120, t: '☁️ gás no muro: guardas cansados', c: '#b8e08a', life: 2 });
        break;
      case 'overheat': {
        const g = gunTip();
        texts.push({ x: g.x + 10, y: g.y - 10, t: 'SUPERAQUECEU!', c: '#ff8040', life: 1.4 });
        for (let i = 0; i < 8; i++) parts.push({ x: g.x, y: g.y, vx: rand(-6, 10), vy: rand(-20, -8), life: 1.2, max: 1.2, c: [150, 150, 150], s: 2, a: 0.5 });
        break;
      }
      case 'peakNight':
        banner = { t: '⚠️ NOITE PESADA', sub: `Onda ${d.n}: o dobro de inimigos elite`, c: '#ff8a50', life: 3.2, max: 3.2 };
        break;
      case 'swarm':
        texts.push({ x: W - 70, y: 130, t: `🐀 ENXAME! (${d.n})`, c: '#ffb070', life: 2, big: true });
        break;
      case 'hop':
        dust(d.x, d.y, 4, 3);
        break;
      case 'hopLand':
        dust(d.x, d.y, 6, 5); shake = Math.max(shake, 1.5);
        break;
      // ---- heróis de campo
      case 'hshot':   // ataque básico próprio de cada herói (o Profeta usa o hbolt)
        if (HSHOT[d.k]) hshots.push({ k: d.k, a: { x: CHAMP_POS.x + 8, y: CHAMP_POS.y - 11 }, b: { x: d.x, y: d.y }, t: 0 });
        break;
      case 'champPick': deployFx(d.k); break;
      case 'hbolt': {
        // raio: segmentos tortos entre os pontos da cadeia
        for (let i = 0; i < d.pts.length - 1; i++) {
          const a = d.pts[i], b = d.pts[i + 1];
          let px = a.x, py = a.y;
          for (let s = 1; s <= 4; s++) {
            const nx = a.x + (b.x - a.x) * s / 4 + (s < 4 ? rand(-5, 5) : 0), ny = a.y + (b.y - a.y) * s / 4 + (s < 4 ? rand(-5, 5) : 0);
            tracers.push({ x1: px, y1: py, x2: nx, y2: ny, life: d.sky ? 0.3 : 0.16, c: d.c });
            px = nx; py = ny;
          }
          flashes.push({ x: b.x, y: b.y, r: 14, c: d.c, a: 0.6, life: 0.2, max: 0.2 });
        }
        break;
      }
      case 'laser':
        for (const dy of [-1, 0, 1]) tracers.push({ x1: d.x1, y1: d.y + dy, x2: d.x2, y2: d.y + dy, life: 0.25, c: d.c });
        flashes.push({ x: d.x1, y: d.y, r: 18, c: d.c, a: 0.6, life: 0.25, max: 0.25 });
        break;
      case 'hypno':
        flashes.push({ x: d.x, y: d.y, r: d.r, c: d.c, a: 0.45, life: 0.6, max: 0.6 });
        texts.push({ x: d.x, y: d.y - 14, t: d.t || '💫', c: '#ffe8a0', life: 1.2 });
        break;
      case 'abduct':
        for (let i = 0; i < 3; i++) tracers.push({ x1: d.x + i - 1, y1: 0, x2: d.x + i - 1, y2: d.y, life: 0.4, c: '120,255,140' });
        flashes.push({ x: d.x, y: d.y, r: 16, c: '120,255,140', a: 0.6, life: 0.4, max: 0.4 });
        for (let i = 0; i < 8; i++) parts.push({ x: d.x + rand(-4, 4), y: d.y, vx: rand(-6, 6), vy: rand(-90, -50), life: 0.6, max: 0.6, c: '#a0ffb0', s: 1, glow: '120,255,140' });
        break;
      case 'riff':
        flashes.push({ x: d.x, y: 165, r: d.big ? 90 : 60, c: '255,140,60', a: 0.5, life: 0.5, max: 0.5 });
        for (let i = 0; i < (d.big ? 10 : 5); i++) texts.push({ x: d.x + rand(-30, 40), y: rand(140, 180), t: pick(['♪', '♫', '🤘']), c: '#ffb070', life: 1 });
        break;
      case 'bear':
        texts.push({ x: d.x, y: d.y - 18, t: '🐻', c: '#fff', life: 0.6 });
        break;
      case 'champSup':
        banner = { t: `${d.icon} ${d.nome.toUpperCase()}!`, sub: '', c: `rgb(${d.c})`, life: 2.5, max: 2.5 };
        flashes.push({ x: W / 2, y: H / 2, r: 400, c: d.c, a: 0.35, life: 0.5, max: 0.5 });
        shake = Math.max(shake, 4);
        break;
      case 'champNew':
        banner = { t: '🌟 NOVO HERÓI DE CAMPO', sub: `${CHAMPS[d.k].icon} ${CHAMPS[d.k].nome}`, c: '#ffe066', life: 4, max: 4 };
        break;
      case 'box':
        // caixa de herói caindo onde o chefe morreu: brilho dourado, faíscas e o aviso
        if (d.x != null) {
          flashes.push({ x: d.x, y: d.y, r: 70, c: '255,216,74', a: 0.55, life: 0.6, max: 0.6 });
          for (let i = 0; i < 26; i++) parts.push({ x: d.x, y: d.y, vx: rand(-60, 60), vy: rand(-90, -20), g: 140, life: rand(0.6, 1.1), max: 1.1, c: pick(['#ffd84a', '#fff4b0', '#ffffff']), s: pick([1, 2]), glow: '255,216,74' });
          texts.push({ x: d.x, y: d.y - 24, t: '📦 CAIXA DE HERÓI!', c: '#ffd84a', life: 2.2 });
        }
        break;
      case 'say': {
        const p = speaker(d.name, d.fem, d.look);
        for (const b of bubbles) if (b.name === d.name) b.life = 0;
        bubbles.push({ p, name: d.name, text: d.text, life: 5.5, max: 5.5 });
        break;
      }
      case 'repair': {
        repairFx = { t: 0, dur: REPAIR_DUR, from: d.from, to: d.to, hits: 0 };
        texts.push({ x: WALL_X + 5, y: 150, t: `+${d.amount} 🧱`, c: '#9be35a', life: 1.6 });
        break;
      }
      case 'champLevel':
        texts.push({ x: CHAMP_POS.x, y: CHAMP_POS.y - 28, t: `nível ${d.lvl}!`, c: '#ffe066', life: 1.6 });
        break;
      case 'champActReady':
        texts.push({ x: CHAMP_POS.x + 20, y: CHAMP_POS.y - 30, t: 'ATIVA PRONTA', c: '#9fd0ff', life: 1.4 });
        break;
      case 'champReady':
        texts.push({ x: CHAMP_POS.x + 20, y: CHAMP_POS.y - 30, t: 'SUPREMA PRONTA', c: '#ffe066', life: 1.8 });
        break;
      case 'district':
        banner = { t: '🏴 DISTRITO LIBERTADO', sub: Endgame.DISTRICTS[d.k].nome + ': ' + Endgame.DISTRICTS[d.k].bonus, c: '#6fe39a', life: 3.5, max: 3.5 };
        break;
      case 'hero':
        for (let i = 0; i < 20; i++) parts.push({ x: 120, y: 170, vx: rand(-30, 30), vy: rand(-50, -10), g: 60, life: 1, max: 1, c: pick(['#ffe066', '#fff4b0']), s: pick([1, 2]) });
        break;
      case 'cure':
        banner = { t: '💉 A CURA FOI ENCONTRADA', sub: 'A humanidade tem uma chance!', c: '#6fe39a', life: 6, max: 6 };
        for (let i = 0; i < 80; i++) parts.push({ x: rand(0, W), y: rand(-10, 30), vx: rand(-15, 15), vy: rand(20, 60), g: 20, life: rand(2, 4), max: 4, c: pick(['#6fe39a', '#ffe066', '#9be3ff', '#ff8ac0']), s: 2 });
        break;
      case 'bossSpawn': {
        const Z = ZTYPES[d.type] || ZTYPES.chefe;
        banner = { t: `${Z.icon} ${Z.nome.toUpperCase()}!`, sub: Z.tip, c: BOSSCOLOR[d.type] || '#ff3a3a', life: 4, max: 4 };
        shake = 3;
        break;
      }
      case 'dropPlane':
        planes.push({ x: -40, y: 30, t: 0 });
        banner = { t: '🪂 AIRDROP!', sub: `${AIRDROP.kinds[d.kind].icon} ${AIRDROP.kinds[d.kind].nome} · clique na caixa para mandar alguém buscar`, c: '#ffe066', life: 3.2, max: 3.2 };
        break;
      case 'dropLand':
        shake = Math.max(shake, 1.5);
        for (let i = 0; i < 12; i++) parts.push({ x: d.x + rand(-6, 6), y: d.y - 1, vx: rand(-18, 18), vy: rand(-12, -3), g: 40, life: rand(0.5, 1), max: 1, c: [140, 125, 100], s: 2, a: 0.5 });
        break;
      case 'dropSend':
        texts.push({ x: WALL_X + 14, y: 160, t: `🏃 ${d.name}, vai!`, c: '#9be35a', life: 1.6 });
        break;
      case 'dropGrab':
        texts.push({ x: d.x, y: d.y - 20, t: 'pegou!', c: '#ffe066', life: 1.2 });
        break;
      case 'dropGot':
        texts.push({ x: WALL_X + 20, y: 150, t: '📦 airdrop no abrigo!', c: '#ffe066', life: 2.4, big: true });
        for (let i = 0; i < 18; i++) parts.push({ x: d.x + rand(-4, 4), y: d.y - 12, vx: rand(-25, 25), vy: rand(-40, -15), g: 70, life: rand(0.6, 1.1), max: 1.1, c: pick(['#ffe066', '#9be35a', '#ffffff']), s: 1 });
        break;
      case 'dropCaught':
        redFlash = 0.6; shake = Math.max(shake, 2.5);
        blood(d.x, d.y - 8, 16);
        texts.push({ x: d.x, y: d.y - 26, t: `🦷 pegaram ${d.name}!`, c: '#c070ff', life: 2.4 });
        break;
      case 'dropNone':
        texts.push({ x: WALL_X + 30, y: 150, t: 'ninguém livre para ir!', c: '#ff8a6a', life: 1.6 });
        break;
      case 'expStart':
        for (let i = 0; i < Math.min(d.n, 6); i++) {
          const p = newPerson('ocioso');
          Object.assign(p, { x: FIRE.x + rand(-8, 8), y: FIRE.y - rand(4, 14), carry: true, delay: i * 0.4 });
          p.tx = -16; p.ty = rand(156, 168);
          travelers.push(p);
        }
        break;
      case 'expReturn':
        for (let i = 0; i < Math.min(d.n, 6); i++) {
          const p = newPerson('ocioso');
          Object.assign(p, { x: -12 - i * 8, y: rand(156, 168), carry: true, delay: 0 });
          p.tx = FIRE.x + rand(-10, 10); p.ty = rand(166, 184);
          travelers.push(p);
        }
        if (d.loot) texts.push({ x: 50, y: 140, t: d.loot, c: '#9be35a', life: 2.5 });
        break;
      case 'evacuate':
        people.length = 0; corpses.length = 0; travelers.length = 0; decals.length = 0; pieces.length = 0;
        banner = { t: 'EVACUAÇÃO!', sub: `Cidade ${d.city} · +${d.g} ✨ Esperança`, c: '#f3d36a', life: 4, max: 4 };
        break;
      case 'whip': heroFx.push({ k: 'whip', x: d.x, y: d.y, t: 0, life: 0.7 }); break;
      case 'circus': heroFx.push({ k: 'circus', t: 0, life: d.dur || 8 }); break;
      case 'xmGifts':   // Seu Noel: presentes caindo do céu no pátio
        heroFx.push({ k: 'gifts', t: 0, life: 1.6 });
        later.push({ t: 0.7, fn: () => texts.push({ x: 80, y: 120, t: `🎁 +${d.am} munição · +${d.sc} sucata`, c: '#ffd84a', life: 2 }) });
        break;
      case 'xmFeast':   // Dona Rosa: vapor de comida quente no muro
        heroFx.push({ k: 'feast', t: 0, life: 1.4 });
        texts.push({ x: WALL_X - 20, y: 118, t: `🍽️ muro +${d.wall}${d.heal ? ` · ${d.heal} curado(s)` : ''}`, c: '#ffd27a', life: 2 });
        break;
      case 'xmSleep': heroFx.push({ k: 'sleep', t: 0, life: d.dur || 8 }); break;   // Seu Noel: a horda dorme
      case 'xmPanettone': shake = Math.max(shake, 3); break;
      case 'whisper': heroFx.push({ k: 'whisper', x: d.x, y: d.y, t: 0, life: 1.2 }); break;
      case 'hive': heroFx.push({ k: 'hive', t: 0, life: 1.6 }); break;
      case 'prayer': prayers.push({ x: d.x, y: d.y, ids: d.ids || [], dur: d.dur || 2, t: 0 }); break;
      case 'shieldHit':   // golpe na redoma da Dona Zica: faíscas verdes
        for (let k = 0; k < 6; k++) parts.push({ x: WALL_X + 12 + rand(0, 6), y: d.y - rand(2, 14), vx: rand(10, 40), vy: rand(-30, 10), life: 0.4, max: 0.4, c: [170, 255, 180], s: 1, a: 0.9 });
        break;
      case 'grave': graves.push({ x: d.x, y: d.y, t: 0, delay: d.delay || 0, boss: !!d.boss }); break;
      case 'zdeath': {
        // enterrado pelo Sebastião: já afundou na cova, então não se despedaça nem sangra
        if (d.buried) { texts.push({ x: d.x, y: d.y - 22, t: `+${d.loot} 🔩`, c: '#f0d070', life: 1.2 }); break; }
        if (!ZTYPES[d.type].boss && !ZTYPES[d.type].human) spawnKillFx(d.x, d.y);   // prêmio do Halloween (se escolhido)
        if (d.type === 'explosivo') break;
        if (d.type === 'boitata') {   // a cobra de fogo se apaga numa explosão de brasas
          for (let i = 0; i < 40; i++) parts.push({ x: d.x + rand(-4, 10), y: d.y - rand(2, 12), vx: rand(-50, 50), vy: rand(-80, -10), g: 90, life: rand(0.5, 1.1), max: 1.1, c: pick(['#ffb030', '#ffe080', '#e0401a', '#7a1a08']), s: pick([1, 2]), glow: '255,150,50' });
          flashes.push({ x: d.x, y: d.y - 6, r: 60, c: '255,140,40', a: 0.6, life: 0.4, max: 0.4 });
          for (let i = 0; i < 6; i++) stain(d.x + rand(-6, 10), d.y + rand(-1, 1), rand(3, 6));
          break;
        }
        const z = { id: d.id, type: d.type };
        const zl = zlook(z);
        if (d.scale) zl.scale = d.scale;
        if (BOSSX[d.type]) zl.extra = (R, dy, o) => BOSSX[d.type](R, dy, o, { ph: d.ph, tt: 0 });
        dismember(d, zl);
        { const live = corpses.filter(c => c.life === Infinity && !c.kept); for (let i = 0; i < live.length - MARKS.corpses; i++) retire(live[i]); }
        blood(d.x, d.y - 8, 14, d.y + 1);
        stain(d.x + rand(-3, 3), d.y + rand(-1, 1), rand(4, 9));
        texts.push({ x: d.x, y: d.y - 22, t: `+${d.loot} 🔩`, c: '#f0d070', life: 1.2 });
        break;
      }
      case 'wallHit':
        chips(d.y);
        wallJolt = 0.15;
        shake = Math.max(shake, 1.2);
        break;
      case 'wallDown':
        shake = 5; redFlash = 0.6;
        banner = { t: 'O MURO CAIU!', sub: 'Os sobreviventes lutam pela própria vida!', c: '#ff5a4a', life: 2.5, max: 2.5 };
        break;
      case 'breach': {
        redFlash = 0.8; shake = 4;
        const x = d.x ?? WALL_X - 20, y = d.y ?? 172;
        blood(x, y, 20);
        texts.push({ x: Math.max(30, x - 10), y: y - 22, t: `☠ ${d.name || 'um sobrevivente'} caiu`, c: '#ff6a5a', life: 2 });
        break;
      }
      case 'injured':
        redFlash = Math.max(redFlash, 0.3);
        blood(d.x, d.y - 8, 8);
        texts.push({ x: Math.max(30, d.x - 10), y: d.y - 22, t: `🤕 ${d.name} se feriu`, c: '#f0a070', life: 1.8 });
        break;
      case 'bitten':
        redFlash = 0.6; shake = Math.max(shake, 2);
        blood(d.x, d.y - 8, 12);
        texts.push({ x: Math.max(30, d.x - 10), y: d.y - 22, t: `🦷 mordida em ${d.name}!`, c: '#c070ff', life: 2.2 });
        break;
      case 'dodge':
        texts.push({ x: d.x, y: d.y - 18, t: 'esquivou!', c: '#c8c0a8', life: 0.8 });
        break;
      case 'melee':
        if (d.hit) { hitAt.set(d.id, time); blood(d.x, d.y, 4); }
        else parts.push({ x: d.x - 4, y: d.y, vx: rand(-10, 10), vy: rand(-20, -8), g: 60, life: 0.3, max: 0.3, c: [200, 200, 200], s: 1 });
        break;
      case 'healed':
        texts.push({ x: 80, y: 172, t: '🩹 recuperado!', c: '#9be35a', life: 1.6 });
        break;
      case 'waveStart':
        banner = d.event
          ? { t: `${Endgame.EVENTS[d.event].icon} ${Endgame.EVENTS[d.event].nome.toUpperCase()}`, sub: `Onda ${d.n}: ${Endgame.EVENTS[d.event].short || Endgame.EVENTS[d.event].desc}`, c: '#ff3a8a', life: 4.5, max: 4.5 }
          : { t: `ONDA ${d.n}`, sub: `${d.count} ${d.word || 'zumbis'} estão vindo!`, c: '#ff5a4a', life: 3, max: 3 };
        alert = null;
        break;
      case 'waveEnd': {
        // fim da onda: a maioria some em poucos segundos; 4 ou 5 corpos e algumas manchas, sorteados, ficam
        // marcados até o fim da próxima onda, quando são trocados (se nada morreu nesta onda, as marcas antigas ficam)
        const quick = () => rand(...MARKS.quick);
        const fresh = corpses.filter(c => c.life === Infinity && !c.kept);
        if (fresh.length) {
          for (const c of corpses) if (c.kept) { c.kept = false; retire(c); }
          const keep = new Set(sample(fresh, ri(...MARKS.keep)));
          for (const c of fresh) { if (keep.has(c)) c.kept = true; else c.life = c.t + quick(); }
        }
        const spots = decals.filter(s => !s.c && !s.kept && s.life === Infinity);
        if (spots.length) {
          for (const s of decals) if (s.kept) { s.kept = false; s.life = MARKS.fadeOut; }
          const keep = new Set(sample(spots, ri(...MARKS.keepBlood)));
          for (const s of spots) { if (keep.has(s)) s.kept = true; else s.life = quick(); }
        }
        for (const p of pieces) if (p.life === Infinity) p.life = p.t + quick();
      }
        banner = { t: 'ONDA SOBREVIVIDA', sub: `${d.kills} ${d.humans ? 'saqueadores repelidos' : 'zumbis abatidos'}`, c: '#9be35a', life: 3, max: 3 };
        break;
      case 'gameOver':
        people.length = 0; corpses.length = 0; travelers.length = 0; decals.length = 0; pieces.length = 0;
        banner = { t: 'O ABRIGO CAIU', sub: 'Um novo grupo recomeça...', c: '#ff5a4a', life: 4, max: 4 };
        break;
      case 'built':
        {
          const info = d.perk ? PERKS[d.k] : BUILD[d.k];
          const t = d.lv === 1 && !d.perk ? `${info.cvIcon || info.icon} ${info.nome} construído!` : `${info.cvIcon || info.icon} ${info.nome}: nv. ${d.lv - 1} → ${d.lv}`;
          texts.push({ x: W / 2, y: 60, t, c: d.perk ? '#f3d36a' : '#e8e0c0', life: 2.2 });
        }
        break;
    }
  }

  function drawSky() {
    const wave = S.horde.active, L = look(), st = sceneStyle();
    const top = mix(L.dayTop, L.nightTop, night);
    const ev = Endgame.event() ? S.horde.event : null;
    let bot = mix(L.dayBot, ev === 'sangue' ? [140, 10, 20] : ev === 'acida' ? [40, 70, 30] : wave ? L.wave : L.nightBot, night);
    let top2 = top, mid = null;
    // Halloween: de dia um pôr do sol laranja subindo para o roxo; à noite, roxo fundo com o horizonte avermelhado
    if (seasonK === 'halloween' && ev !== 'sangue' && ev !== 'acida') {
      top2 = mix([58, 30, 86], [12, 8, 26], night); mid = mix([150, 60, 90], [46, 20, 56], night); bot = mix([250, 140, 50], [120, 44, 40], night);
    }
    // Natal: céu de inverno, azul-claro e frio de dia, azul fundo à noite
    if (seasonK === 'natal' && ev !== 'sangue' && ev !== 'acida') {
      top2 = mix([118, 150, 192], [8, 12, 30], night); mid = mix([170, 192, 218], [20, 30, 58], night); bot = mix([222, 228, 238], [44, 56, 88], night);
    }
    const g = ctx.createLinearGradient(0, 0, 0, GY);
    g.addColorStop(0, `rgb(${top2})`); if (mid) g.addColorStop(0.55, `rgb(${mid})`); g.addColorStop(1, `rgb(${bot})`);
    ctx.fillStyle = g; ctx.fillRect(-EX, 0, W + EX, GY);

    if (night < 1) {
      ctx.globalAlpha = 1 - night;
      if (st === 'synth') drawSynthSun(g);
      else if (st === 'terror') {
        // sol pálido atrás da névoa
        const h = ctx.createRadialGradient(390, 44, 0, 390, 44, 40);
        h.addColorStop(0, 'rgba(220,225,200,0.35)'); h.addColorStop(1, 'rgba(220,225,200,0)');
        ctx.fillStyle = h; ctx.fillRect(350, 4, 80, 80);
        ctx.fillStyle = 'rgba(214,218,196,0.75)'; ctx.beginPath(); ctx.arc(390, 44, 8, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,220,160,0.3)'; ctx.beginPath(); ctx.arc(390, 44, 15, 0, 7); ctx.fill();
        ctx.fillStyle = '#f3d9a0'; ctx.beginPath(); ctx.arc(390, 44, 9, 0, 7); ctx.fill();
      }
    }
    if (night > 0) {
      ctx.globalAlpha = night;
      for (const s of city.stars) {
        ctx.fillStyle = Math.sin(time * 2 + s.tw) > 0.6 ? '#ffffff' : '#9aa0c0';
        ctx.fillRect(s.x, s.y, 1, 1);
      }
      if (ev !== 'sangue' && seasonK === 'halloween') {
        // Halloween: lua cheia laranja, maior, com halo quente
        const h = ctx.createRadialGradient(150, 32, 8, 150, 32, 34);
        h.addColorStop(0, 'rgba(255,150,50,0.35)'); h.addColorStop(1, 'rgba(255,150,50,0)');
        ctx.fillStyle = h; ctx.fillRect(116, -2, 68, 68);
        ctx.fillStyle = '#ffa840'; ctx.beginPath(); ctx.arc(150, 32, 12, 0, 7); ctx.fill();
        ctx.fillStyle = '#e88a2a'; ctx.fillRect(145, 27, 3, 3); ctx.fillRect(153, 34, 4, 3); ctx.fillRect(148, 38, 2, 2);
        ctx.fillStyle = '#ffd08a'; ctx.fillRect(152, 25, 3, 2);
      } else if (ev === 'sangue') {
        ctx.fillStyle = 'rgba(255,40,40,0.25)'; ctx.beginPath(); ctx.arc(150, 34, 22, 0, 7); ctx.fill();
        ctx.fillStyle = '#d02a2a'; ctx.beginPath(); ctx.arc(150, 34, 15, 0, 7); ctx.fill();
        ctx.fillStyle = '#a01818'; ctx.fillRect(145, 29, 3, 3); ctx.fillRect(153, 36, 4, 3);
      } else {
        ctx.fillStyle = '#e8e6d8'; ctx.beginPath(); ctx.arc(150, 32, 9, 0, 7); ctx.fill();
        ctx.fillStyle = '#c8c6b8'; ctx.fillRect(147, 29, 2, 2); ctx.fillRect(152, 34, 3, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  // Sol listrado do synthwave: degradê amarelo → rosa, cortado por faixas da cor do céu
  function drawSynthSun(sky) {
    const x = 390, y = 70, r = 28;
    const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2);
    glow.addColorStop(0, 'rgba(255,90,160,0.35)'); glow.addColorStop(1, 'rgba(255,90,160,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    const sg = ctx.createLinearGradient(0, y - r, 0, y + r);
    sg.addColorStop(0, '#ffe46b'); sg.addColorStop(0.55, '#ff8a5c'); sg.addColorStop(1, '#ff3f9a');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    // faixas ficam mais grossas perto do horizonte
    ctx.fillStyle = sky;
    for (let k = 0, by = y - 2; k < 7; k++) { const h = 1 + k * 0.7; ctx.fillRect(x - r - 1, by, r * 2 + 2, h); by += h + 3.2 - k * 0.25; }
  }

  // ---------- Halloween: no lugar dos prédios, colinas com um castelo em ruínas e casas abandonadas ----------
  function deadTree(x, base, h, c) {
    rect(c, x, base - h, 1, h);
    rect(c, x - 3, base - h + 3, 3, 1); rect(c, x - 4, base - h + 2, 1, 1); rect(c, x + 1, base - h + 5, 3, 1); rect(c, x + 4, base - h + 4, 1, 1);
    rect(c, x - 2, base - h + 7, 2, 1); rect(c, x + 1, base - h + 1, 2, 1); rect(c, x + 2, base - h, 1, 1);
  }
  function drawSpookyTown() {
    // silhuetas escuras contra o céu de Halloween (drawSky): colinas mais claras atrás, casas quase pretas na frente
    // o castelo tem a mesma cor das colinas: morro e castelo formam uma silhueta só, atrás das casas
    const far = [34, 20, 40], castle = far, near = [16, 10, 20], dim = [10, 6, 14];
    // colinas ao longe: ondas suaves e um morro alto e largo (as encostas aparecem acima das casas) com o castelo no topo
    const CX = 372, hill = x => GY - 12 - 6 * Math.sin(x / 38) - 4 * Math.sin(x / 17 + 1) - 58 * Math.exp(-(((x - CX) / 46) ** 2));
    ctx.fillStyle = `rgb(${far})`; ctx.beginPath(); ctx.moveTo(0, GY);
    ctx.lineTo(-EX, GY); for (let x = -Math.ceil(EX / 4) * 4; x <= W; x += 4) ctx.lineTo(x, hill(x));
    ctx.lineTo(W, GY); ctx.fill();
    // castelo em ruínas no alto do morro: muralha, torre central e duas torres de cone; janelas acesas à noite
    const cb = Math.round(hill(CX)) + 2;
    // base de rocha descendo pela encosta (mesma cor do morro): o castelo nasce do morro, sem quina sobrando
    ctx.fillStyle = `rgb(${castle})`; ctx.beginPath(); ctx.moveTo(CX - 24, cb); ctx.lineTo(CX - 30, hill(CX - 30) + 1); ctx.lineTo(CX + 30, hill(CX + 30) + 1); ctx.lineTo(CX + 24, cb); ctx.fill();
    rect(castle, CX - 16, cb - 12, 32, 12);
    for (let k = -16; k < 16; k += 3) rect(castle, CX + k, cb - 14, 2, 2);                         // ameias
    rect(castle, CX - 5, cb - 30, 10, 18); for (let k = -5; k < 5; k += 3) rect(castle, CX + k, cb - 32, 2, 2);
    for (const [tx, th] of [[CX - 20, 22], [CX + 15, 26]]) {
      rect(castle, tx, cb - th, 6, th);
      ctx.fillStyle = `rgb(${castle})`; ctx.beginPath(); ctx.moveTo(tx - 2, cb - th); ctx.lineTo(tx + 3, cb - th - 12); ctx.lineTo(tx + 8, cb - th); ctx.fill();
      rect(castle, tx + 3, cb - th - 14, 1, 2);                                                     // bandeira rasgada
      rect(castle, tx + 4, cb - th - 14, 3, 1);
    }
    rect(mix([150, 70, 90], [56, 26, 60], night), CX + 6, cb - 22, 3, 7);                            // rombo na muralha (o céu aparecendo)
    if (night > 0.2) { ctx.fillStyle = `rgba(255,170,60,${night * 0.85})`; for (const [wx, wy] of [[CX - 1, cb - 26], [CX - 18, cb - 16], [CX + 17, cb - 20]]) ctx.fillRect(wx, wy, 1, 2); }
    for (const [tx, th] of [[60, 12], [130, 9], [250, 14], [440, 10]]) deadTree(tx, Math.round(hill(tx)) + 1, th, far);
    // casas abandonadas tortas e torres de bruxa
    city.near.forEach((b, i) => {
      const tower = i % 4 === 2, lean = ((i * 37) % 5) - 2;
      if (tower) {   // torre de bruxa: estreita e alta, telhado de cone com a ponta torta
        const tw = Math.min(14, b.w * 0.6), tx = b.x + (b.w - tw) / 2, th = b.h + 6;
        rect(near, tx, GY - th, tw, th);
        ctx.fillStyle = `rgb(${dim})`; ctx.beginPath(); ctx.moveTo(tx - 3, GY - th); ctx.lineTo(tx + tw / 2 + lean, GY - th - 18); ctx.lineTo(tx + tw + 3, GY - th); ctx.fill();
        rect(dim, tx + tw / 2 + lean + 1, GY - th - 19, 3, 1); rect(dim, tx + tw / 2 + lean + 3, GY - th - 18, 1, 2);
        const glow = night > 0.2 && Math.sin(time * 1.3 + i) > -0.6;
        rect(glow ? [120, 230, 110] : dim, tx + tw / 2 - 1, GY - th + 6, 3, 4);
        if (glow) light(tx + tw / 2, GY - th + 8, 8, '120,230,110', night * 0.2);
        return;
      }
      const bh = Math.max(16, b.h * 0.62), top = GY - bh, roof = Math.min(20, b.w * 0.55);
      rect(near, b.x, top, b.w, bh);
      ctx.fillStyle = `rgb(${dim})`; ctx.beginPath(); ctx.moveTo(b.x - 2, top + 1); ctx.lineTo(b.x + b.w / 2 + lean, top - roof); ctx.lineTo(b.x + b.w + 2, top + 1); ctx.fill();
      rect(dim, b.x + b.w * 0.7 + lean, top - roof * 0.7, 3, roof * 0.55);                     // chaminé
      rect(dim, b.x + b.w * 0.7 + lean - 1, top - roof * 0.7 - 1, 5, 1);
      for (const w of b.win) {
        const wx = b.x + w.x, wy = top + w.y - 4;
        if (wy < top + 2 || wy > GY - 5) continue;
        if (w.lit && night > 0.2 && Math.sin(time * 0.7 + w.f) > -0.8) { ctx.fillStyle = `rgba(255,170,60,${night * 0.85})`; ctx.fillRect(wx, wy, 2, 3); }
        else { rect([18, 14, 22], wx, wy, 2, 3); if ((w.f * 10 | 0) % 3 === 0) rect([60, 46, 30], wx - 1, wy + 1, 4, 1); }   // tábuas pregadas
      }
      if (i % 3 === 1) deadTree(b.x + b.w + 3, GY, 14, near);
    });
  }

  function drawCity() {
    const L = look();
    const neon = L.neon ? `rgba(255,70,200,${0.35 + night * 0.5})` : null;
    if (seasonK === 'halloween') drawSpookyTown();
    else for (const b of city.far) {
      building(b, GY, L.far, L.neon ? `rgba(90,200,255,${0.25 + night * 0.35})` : null);
    }
    const xmas = seasonK === 'natal';
    if (xmas) { for (const b of city.far) snowCap(b, 1); drawBigTree(); }
    if (seasonK !== 'halloween') for (const b of city.near) {
      building(b, GY, L.near, neon);
      if (xmas) snowCap(b, 2);
      for (const w of b.win) {
        const wx = b.x + w.x, wy = GY - b.h + w.y;
        if (wy < GY - b.h + Math.max(...b.jag) + 2) continue;
        // no synthwave as janelas de neon ficam acesas também de dia
        const glow = L.neon ? Math.max(0.45, night) : night;
        if (w.lit && glow > 0.2 && Math.sin(time * 0.7 + w.f) > -0.8) {
          ctx.fillStyle = `rgba(${L.lit[Math.floor(w.f) % L.lit.length]},${glow * 0.9})`; ctx.fillRect(wx, wy, 2, 3);
        } else rect(L.win, wx, wy, 2, 3);
      }
      if (xmas && Math.round(b.x) % 2 === 0) roofLights(b);
    }
    // a horda no horizonte
    if (hordeVis > 0.01) {
      ctx.globalAlpha = hordeVis * 0.85;
      for (const h of city.horde) {
        const x = ((h.x - time * h.sp) % 300 + 300) % 300 + 190, s = h.s;
        const b = Math.round(Math.sin(time * 4 + h.ph));
        ctx.fillStyle = 'rgb(22,18,24)';
        ctx.fillRect(x, h.y - 9 * s + b * 0.5, 3 * s, 6 * s);
        ctx.fillRect(x + 0.5 * s, h.y - 12 * s + b * 0.5, 2.5 * s, 3 * s);
        ctx.fillRect(x - 3 * s, h.y - 8 * s + b * 0.5, 3 * s, 1 * s);
        ctx.fillRect(x + (b > 0 ? 0 : 1.5) * s, h.y - 3 * s, 1.2 * s, 3 * s);
        if (night > 0.5) { ctx.fillStyle = 'rgba(255,60,40,0.9)'; ctx.fillRect(x + 0.5 * s, h.y - 11 * s + b * 0.5, 0.8, 0.8); }
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawFog() {
    const amt = Math.max(night, look().fog || 0);
    if (amt < 0.05) return;
    for (const f of city.fog) {
      const x = ((f.x + time * f.sp) % (W + EX + f.w * 2)) - f.w - EX;
      const g = ctx.createRadialGradient(x, f.y, 0, x, f.y, f.w / 2);
      const fc = seasonK === 'halloween' ? '170,120,210' : '170,180,200';   // Halloween: névoa roxa
      g.addColorStop(0, `rgba(${fc},${(S.horde.event === 'neblina' && S.horde.active ? 0.5 : 0.13) * amt})`); g.addColorStop(1, `rgba(${fc},0)`);
      ctx.fillStyle = g;
      ctx.save(); ctx.translate(x, f.y); ctx.scale(1, 0.25); ctx.translate(-x, -f.y);
      ctx.fillRect(x - f.w / 2, f.y - f.w / 2, f.w, f.w);
      ctx.restore();
    }
  }

  // neblina pesada sobre o campo de batalha e chuva ácida
  function drawWeather() {
    if (!S.horde.active) return;
    if (S.horde.event === 'neblina') {
      const g = ctx.createLinearGradient(WALL_X + 100, 0, W, 0);
      g.addColorStop(0, 'rgba(160,170,185,0)'); g.addColorStop(0.3, 'rgba(160,170,185,0.55)'); g.addColorStop(1, 'rgba(160,170,185,0.8)');
      ctx.fillStyle = g; ctx.fillRect(WALL_X + 100, 60, W, H);
    }
    // Noite das Bruxas (evento de Halloween): névoa roxa rasteira, que ondula devagar
    if (S.horde.event === 'bruxas') {
      const g = ctx.createLinearGradient(0, H - 70, 0, H);
      g.addColorStop(0, 'rgba(140,70,190,0)'); g.addColorStop(1, `rgba(140,70,190,${0.28 + 0.06 * Math.sin(time * 0.8)})`);
      ctx.fillStyle = g; ctx.fillRect(WALL_X, H - 70, W - WALL_X, 70);
    }
    // Noite Feliz (evento de Natal): neve caindo devagar sobre o campo, balançando, e um brilho quente rasteiro
    if (S.horde.event === 'feliz') {
      const g = ctx.createLinearGradient(0, H - 60, 0, H);
      g.addColorStop(0, 'rgba(255,200,120,0)'); g.addColorStop(1, 'rgba(255,200,120,0.12)');
      ctx.fillStyle = g; ctx.fillRect(WALL_X, H - 60, W - WALL_X, 60);
      for (let i = 0; i < 110; i++) {
        const x = (i * 53.7 + time * 9 + Math.sin(time * 0.9 + i) * 6) % (W + EX + 10) - 5 - EX, y = (i * 37.3 + time * (22 + (i % 5) * 4)) % H;
        ctx.fillStyle = `rgba(255,255,255,${0.5 + (i % 3) * 0.2})`; ctx.fillRect(x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
      }
    }
    if (S.horde.event === 'acida') {
      ctx.strokeStyle = 'rgba(160,230,90,0.45)'; ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = (i * 53.7 + time * 70) % (W + EX + 20) - 10 - EX, y = (i * 37.3 + time * 220) % H;
        ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 6);
      }
      ctx.stroke();
    }
  }

  // bandeiras verdes nos distritos libertados, no horizonte
  const FLAG_X = { shopping: 240, fazendas: 280, fabrica: 330, hospital: 370, universidade: 410, baseaerea: 450 };
  function drawFlags() {
    for (const k in FLAG_X) {
      if (!S.districts[k]) continue;
      const x = FLAG_X[k], y = 98 + (x % 3) * 4, wv = Math.round(Math.sin(time * 3 + x));
      rect([60, 60, 60], x, y, 1, 14);
      rect([70, 170, 80], x + 1, y + wv * 0.5, 7, 4);
      rect([230, 230, 230], x + 3, y + 1 + wv * 0.5, 2, 2);
    }
  }

  // ---------- airdrop: caixa caindo de paraquedas, fumaça colorida e quem foi buscar ----------
  let dropP = null, dropLabelT = 0;
  function dropRunner(r) {
    if (!dropP || dropP.who !== r.n) { dropP = newPerson('ocioso'); dropP.who = r.n; dropP.fem = isFemale(r.n); }
    return dropP;
  }
  function dropUpdate(dt) {
    const d = S.horde.active && S.horde.drop;
    if (!d || !d.r) dropP = null;
    if (!d || dt <= 0) return;
    dropLabelT += dt;
    if (d.st === 'ground' && Math.random() < dt * 9) {
      const c = AIRDROP.kinds[d.kind].smoke;
      parts.push({ x: d.x + 3 + rand(-1, 1), y: d.y - 9, vx: rand(-3, 5), vy: rand(-18, -10), life: rand(1.6, 2.6), max: 2.6, c, s: pick([2, 3, 3]), a: 0.6 });
    }
    if (d.r) {
      const p = dropRunner(d.r), r = d.r;
      p.face = r.st === 'back' ? -1 : 1;
      p.pose = r.st === 'grab' ? 'work' : r.has ? 'carry' : 'walk';
      p.phase += dt * (r.st === 'grab' ? 8 : 12);
    }
  }
  function drawCrate(x, y, kind, label) {
    const c = AIRDROP.kinds[kind].smoke;
    rect([92, 74, 44], x - 4, y - 7, 9, 7);
    rect([120, 98, 58], x - 4, y - 7, 9, 1);
    rect([60, 48, 30], x, y - 7, 1, 7);
    rect(c, x - 4, y - 4, 9, 1);
    if (Math.sin(time * 8) > 0) { rect('#fff4b0', x + 3, y - 9, 1, 2); light(x + 3, y - 8, 10, c.join(','), 0.7); }
    if (label) {
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 5);
      ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText('📦 clique: buscar', x + 0.5, y - 14.5);
      ctx.fillStyle = '#ffe066'; ctx.fillText('📦 clique: buscar', x, y - 15);
      ctx.globalAlpha = 1;
    }
  }
  function dropEnts(ents) {
    const d = S.horde.active && S.horde.drop;
    if (!d || d.st === 'wait') return;
    if (d.st === 'fall') {
      const k = Math.min(1, d.t / AIRDROP.fall), yy = d.y - (1 - k) * (d.y - 18), sway = Math.sin(time * 2.4) * 3 * (1 - k);
      ents.push([d.y, () => {
        const x = d.x + sway;
        ctx.strokeStyle = 'rgba(230,230,220,0.7)'; ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.moveTo(x - 7, yy - 18); ctx.lineTo(x - 3, yy - 7); ctx.moveTo(x + 8, yy - 18); ctx.lineTo(x + 4, yy - 7); ctx.stroke();
        rect([210, 70, 60], x - 9, yy - 22, 19, 3); rect([235, 235, 225], x - 6, yy - 23, 13, 2); rect([210, 70, 60], x - 3, yy - 24, 7, 1);
        drawCrate(x, yy, d.kind, false);
      }]);
      return;
    }
    if (!(d.r && d.r.has)) ents.push([d.y, () => drawCrate(d.x, d.y, d.kind, !d.r)]);
    if (d.r) {
      const r = d.r, p = dropRunner(r);
      ents.push([r.y, () => {
        drawHuman(r.x, r.y, p);
        if (r.has) drawCrate(r.x + (p.face > 0 ? 2 : -2), r.y - 13, d.kind, false);
        ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#000'; ctx.fillText(r.n, r.x + 0.5, r.y - (r.has ? 30 : 23) + 0.5);
        ctx.fillStyle = '#9be35a'; ctx.fillText(r.n, r.x, r.y - (r.has ? 30 : 23));
      }]);
    }
  }

  function drawPlanes() {
    for (const p of planes) {
      const c = [70, 76, 70];
      rect(c, p.x - 14, p.y - 1, 24, 3);             // fuselagem
      rect(c, p.x + 10, p.y, 4, 2);                  // nariz
      rect([50, 56, 50], p.x - 4, p.y - 6, 7, 12);   // asas
      rect([50, 56, 50], p.x - 14, p.y - 5, 3, 5);   // cauda
      rect('#ffe066', p.x - 16, p.y, 2, 1);
      light(p.x - 16, p.y, 8, '255,180,80', 0.6);
    }
  }

  function drawToasts() {
    toasts.forEach((t, i) => {
      const a = Math.max(0, Math.min(1, (t.max - t.life) / 0.25, t.life / 0.5));
      const slide = (1 - Math.min(1, (t.max - t.life) / 0.25)) * 20;
      const w = 170, h = 24, x = W - w - 6 + slide, y = 40 + i * 28;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(30,24,6,0.88)'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#c9a929'; ctx.fillRect(x, y, 2, h);
      ctx.strokeStyle = 'rgba(243,211,106,0.6)'; ctx.lineWidth = 0.6; ctx.strokeRect(x, y, w, h);
      ctx.textAlign = 'left';
      ctx.font = 'bold 9px sans-serif'; ctx.fillStyle = '#ffe066'; ctx.fillText(t.t, x + 7, y + 10);
      ctx.font = '7px sans-serif'; ctx.fillStyle = '#e8e0c0'; ctx.fillText(t.sub, x + 7, y + 19);
    });
    ctx.globalAlpha = 1;
  }

  // barra de vida de cada chefe na tela (até 3), com o estado atual (tonto, blindado, subterrâneo...)
  function drawBossBar() {
    const list = S.horde.zs.filter(z => ZTYPES[z.type].boss && !z.dead && !z.fake).slice(0, 3);
    list.forEach((boss, i) => {
      const T_ = ZTYPES[boss.type], col = BOSSCOLOR[boss.type] || '#ff3a3a';
      const w = 180, x = W / 2 - w / 2, y = 24 + i * 15;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 2, y - 2, w + 4, 8);
      ctx.fillStyle = '#3a0c0c'; ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, boss.hp) / (boss.maxHp || T_.hp), 4);
      // marcas das fases do Colosso
      if (T_.phases) for (const P of T_.phases) { ctx.fillStyle = '#000'; ctx.fillRect(x + w * P.at, y, 1, 4); }
      const name = `${T_.icon} ${T_.nome.toUpperCase()}`;
      ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText(name, W / 2 + 0.6, y - 4 + 0.6);
      ctx.fillStyle = col; ctx.fillText(name, W / 2, y - 4);
      ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd0c8'; ctx.fillText(`${pts(boss.hp)} / ${pts(boss.maxHp)}`, x + w, y - 4);
      const st = Bosses.status(boss);
      if (st) {
        ctx.textAlign = 'left';
        ctx.fillStyle = Math.sin(time * 8) > 0 || !/!/.test(st) ? '#ffe066' : '#ff8060';
        ctx.fillText(st, x, y - 4);
      }
    });
  }

  function drawGround() {
    rect([86, 76, 60], -EX, GY, W + EX, H - GY);
    rect([62, 60, 60], -EX, 158, W + EX, 37);
    rect([74, 72, 70], -EX, 158, W + EX, 1);
    if (seasonK === 'natal') snowField();
    const hw = seasonK === 'halloween';
    // Halloween: faixas pintadas de laranja e roxo, no lugar do amarelo
    for (let x = WALL_X + 18, i = 0; x < W; x += 22, i++) rect(hw ? (i % 2 ? [150, 90, 170] : [220, 120, 40]) : [150, 140, 96], x, 176, 10, 1);
    if (hw) roadPaint();
    for (const c of city.cracks) if (c.x > WALL_X) rect([48, 46, 46], c.x, c.y, c.w, 1);
    // terra batida dentro do acampamento
    rect([88, 74, 56], -EX, 158, WALL_X + EX, 37);
    for (const g of camp.gravel) rect(g.c, g.x, g.y, g.w, 1);
    rect([74, 62, 46], -EX, 158, WALL_X + EX, 1);
    rect([70, 62, 48], -EX, 195, W + EX, 5);
    // carro queimado e poste (no Halloween, carroças no lugar dos carros)
    const cx = 300, cy = 157;
    if (hw) drawWagonPumpkins(cx, cy);
    else {
      rect([62, 42, 34], cx, cy - 9, 34, 7); rect([50, 36, 30], cx + 7, cy - 15, 18, 6);
      rect([22, 22, 24], cx + 9, cy - 14, 6, 4); rect([22, 22, 24], cx + 17, cy - 14, 6, 4);
      rect([120, 64, 30], cx + 2, cy - 8, 4, 2); rect([120, 64, 30], cx + 26, cy - 6, 3, 2);
      rect([18, 18, 18], cx + 4, cy - 3, 6, 4); rect([18, 18, 18], cx + 24, cy - 3, 6, 4);
    }
    rect([56, 56, 62], 425, 106, 2, 51); rect([56, 56, 62], 425, 106, 11, 2); rect([80, 80, 70], 433, 108, 4, 2);
    if (hw) drawWagonHay(372, 186); else drawWreck(372, 186);
    if (seasonK === 'natal') snowTops();
  }

  // ---------- Natal (evento): neve na cidade, pisca-pisca e a árvore gigante ----------
  const SNOWC = () => mix([236, 240, 248], [150, 164, 200], night * 0.6);
  const XCOL = [[255, 64, 64], [80, 220, 100], [255, 210, 80], [90, 160, 255]];
  // camada de neve seguindo o topo recortado do prédio
  function snowCap(b, th) {
    const y0 = GY - b.h + th / 2;
    ctx.strokeStyle = `rgb(${SNOWC()})`; ctx.lineWidth = th; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(b.x, y0 + b.jag[0]); ctx.lineTo(b.x + b.w * 0.35, y0 + b.jag[1]); ctx.lineTo(b.x + b.w * 0.6, y0 + b.jag[2]); ctx.lineTo(b.x + b.w, y0 + b.jag[3]); ctx.stroke();
  }
  // pisca-pisca pendurado logo abaixo do telhado
  function roofLights(b) {
    const y0 = GY - b.h, P = [[0, b.jag[0]], [0.35, b.jag[1]], [0.6, b.jag[2]], [1, b.jag[3]]];
    for (let x = b.x + 1, k = 0; x < b.x + b.w - 1; x += 3, k++) {
      const f = (x - b.x) / b.w; let j = 0; while (j < 2 && f > P[j + 1][0]) j++;
      const u = (f - P[j][0]) / (P[j + 1][0] - P[j][0]), y = Math.round(y0 + P[j][1] + (P[j + 1][1] - P[j][1]) * u) + 3;
      const c = XCOL[k % 4], on = Math.floor(time * 2 + k * 0.5) % 3 !== 0;
      rect(on ? c : shade(c, 0.4), x, y, 1, 1);
      if (on && night > 0.3 && k % 4 === 0) light(x, y, 4, c.join(','), 0.2 * night);
    }
  }
  // a árvore de Natal enorme no meio da cidade, com bolas, luzes e a estrela no topo
  function drawBigTree() {
    const x = 268, base = GY, tiers = [[base - 8, 30, 26], [base - 27, 24, 24], [base - 45, 18, 22], [base - 61, 11, 18]];
    const G = mix([44, 110, 64], [20, 52, 38], night * 0.7), G2 = mix([30, 84, 48], [12, 36, 26], night * 0.7);
    rect([70, 48, 30], x - 3, base - 10, 6, 10);
    for (const [by, hw, h] of tiers) {
      ctx.fillStyle = `rgb(${G})`; ctx.beginPath(); ctx.moveTo(x - hw, by); ctx.lineTo(x, by - h); ctx.lineTo(x + hw, by); ctx.fill();
      ctx.fillStyle = `rgb(${G2})`; ctx.beginPath(); ctx.moveTo(x, by - h); ctx.lineTo(x + hw, by); ctx.lineTo(x + hw * 0.3, by); ctx.fill();   // lado na sombra
      rect(SNOWC(), x - hw + 3, by - 1, hw * 2 - 6, 1);   // neve na ponta dos galhos
    }
    for (let k = 0; k < 28; k++) {
      const [by, hw, h] = tiers[k % 4], v = ((k * 53) % 11) / 11, f = ((k * 37) % 17) / 17;
      const yy = by - 3 - v * (h - 9), half = hw * (1 - (by - yy) / h), ox = Math.round(x + (f * 2 - 1) * half * 0.8), oy = Math.round(yy);
      const c = XCOL[k % 4], big = k % 3 === 0, on = night < 0.2 || Math.sin(time * 2.4 + k * 1.3) > -0.4;
      rect(on ? c : shade(c, 0.5), ox, oy, big ? 2 : 1, big ? 2 : 1);
      if (on && big && night > 0.3) light(ox + 1, oy + 1, 5, c.join(','), 0.25 * night);
    }
    const top = base - 81, gold = [255, 214, 90];   // estrela
    rect(gold, x - 1, top - 1, 3, 3); rect(gold, x, top - 3, 1, 7); rect(gold, x - 3, top, 7, 1); rect([255, 250, 220], x, top, 1, 1);
    light(x, top, 14 + Math.sin(time * 2) * 1.5, '255,220,120', 0.25 + 0.4 * night);
  }
  // calçada coberta de neve atrás da rua
  function snowField() {
    const s = SNOWC(), s2 = shade(s, 0.9);
    rect(s, -EX, GY, W + EX, 158 - GY);
    for (let x = -Math.ceil(EX / 7) * 7; x < W; x += 7) rect(s2, x + ((x * 13) % 5), GY + 2 + ((x * 7) % 5), 3, 1);
  }
  // montinhos na beira da rua, manchas no acampamento e neve em cima do carro e do poste
  function snowTops() {
    const s = SNOWC();
    for (let x = -Math.ceil(EX / 5) * 5; x < W; x += 5) { const h = 1 + ((x * 31) % 3); rect(s, x, 158, 4, h); rect(s, x + 1, 195 - h, 4, h); }
    for (let i = 0; i < 14; i++) rect(s, (i * 47) % (WALL_X - 8), 163 + ((i * 29) % 28), 4 + (i % 3) * 2, 1);
    rect(s, 307, 141, 18, 1); rect(s, 300, 147, 34, 1); rect(s, 425, 105, 11, 1);
  }
  // neve no abrigo, guirlanda na porta e pisca-pisca do telhado ao muro
  function drawXmasDeco(top) {
    const s = SNOWC();
    if (seasonK === 'natal') {   // neve só durante o evento; a guirlanda e as luzes também ficam como prêmio
      rect(s, 0, 98, 68, 1); for (let x = 2; x < 66; x += 9) rect(s, x, 97, 4, 1);
      rect(s, 34, 81, 14, 1); if (S.build.lab > 0) rect(s, 5, 83, 24, 1);
      if (S.wallHp > 0) rect(s, WALL_X, top - 5, 10, 1);
    }
    const G = [40, 120, 60];
    for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2; rect(G, Math.round(32 + Math.cos(t) * 4), Math.round(129 + Math.sin(t) * 4), 2, 2); }
    rect([255, 210, 80], 29, 127, 1, 1); rect([230, 50, 50], 36, 130, 1, 1); rect([230, 50, 50], 30, 132, 1, 1);
    rect([210, 40, 40], 32, 133, 3, 2); rect([210, 40, 40], 31, 134, 1, 2); rect([210, 40, 40], 35, 134, 1, 2);   // laço
    for (let x = 66; x < WALL_X; x += 2) {
      const y = 100 + Math.round(Math.sin((x - 66) / (WALL_X - 66) * Math.PI) * 10) + Math.round((top - 104) * (x - 66) / (WALL_X - 66));
      rect([30, 50, 34], x, y, 2, 1);
      if (x % 6 === 0) { const k = x / 6, c = XCOL[k % 4], lit = Math.floor(time * 2.5 + k * 0.7) % 3 !== 0;
        rect(lit ? c : shade(c, 0.4), x, y + 1, 1, 2); if (lit && night > 0.2 && k % 2 === 0) light(x, y + 2, 6, c.join(','), 0.25 * night); }
    }
  }
  // pets enfeite do prêmio do Natal: renazinha no telhado (entre o laboratório e a caixa d'água) e pinguim andando no pátio
  function drawReindeerPet() {
    const x = 27, y = 98, bob = Math.sin(time * 2) > 0.7 ? 1 : 0, B = [140, 96, 58], A = [200, 170, 120];
    rect(B, x, y - 4, 6, 3); rect(B, x, y - 1, 1, 1); rect(B, x + 5, y - 1, 1, 1); rect([210, 180, 140], x + 1, y - 3, 3, 1);
    rect(B, x + 5, y - 7 + bob, 3, 3); rect(A, x + 5, y - 9 + bob, 1, 2); rect(A, x + 7, y - 9 + bob, 1, 2); rect(A, x + 4, y - 10 + bob, 1, 1); rect(A, x + 8, y - 10 + bob, 1, 1);
    rect([20, 20, 20], x + 6, y - 6 + bob, 1, 1);
    const lit = Math.floor(time * 2) % 2 === 0; rect(lit ? [255, 50, 50] : [140, 20, 20], x + 8, y - 5 + bob, 1, 1);
    if (lit && night > 0.2) light(x + 8, y - 5, 5, '255,60,60', 0.35 * night);
  }
  function drawPenguinPet() {
    const span = 46, t = (time * 6) % (span * 2), dir = t < span ? 1 : -1, x = 120 + (t < span ? t : span * 2 - t), y = 192, step = Math.sin(time * 9) > 0 ? 1 : 0;
    rect([24, 24, 30], x, y - 7, 5, 6); rect([240, 240, 240], x + (dir > 0 ? 2 : 0), y - 6, 3, 4);
    rect([240, 150, 40], x + (dir > 0 ? 5 : -1), y - 6, 1, 1); rect([240, 150, 40], x + step, y - 1, 2, 1); rect([240, 150, 40], x + 3 - step, y - 1, 2, 1);
    rect([20, 20, 20], x + (dir > 0 ? 3 : 1), y - 7, 1, 1);
    rect([200, 30, 36], x, y - 9, 5, 2); rect([200, 30, 36], x + (dir > 0 ? -1 : 4), y - 10, 2, 1); rect([246, 246, 246], x - 0, y - 8, 5, 1); rect([246, 246, 246], x + (dir > 0 ? -2 : 5), y - 11, 2, 2);
  }
  // neve fina caindo o tempo todo (na Noite Feliz cai a neve mais forte, do drawWeather)
  function drawSeasonSnow() {
    if (seasonK !== 'natal' || (S.horde.active && (S.horde.event === 'feliz' || S.horde.event === 'acida'))) return;
    for (let i = 0; i < 45; i++) {
      const x = (i * 71.3 + time * 6 + Math.sin(time * 0.7 + i) * 5) % (W + EX + 10) - 5 - EX, y = (i * 43.7 + time * (14 + (i % 4) * 3)) % H;
      ctx.fillStyle = `rgba(255,255,255,${0.45 + (i % 3) * 0.15})`; ctx.fillRect(x, y, 1, 1);
    }
  }

  // Panetone Gigante (Dona Rosa): rola pela faixa escolhida, girando, com farelos e poeira atrás
  function drawPanettone() {
    const P = S.horde.panettone, x = P.x, y = P.y + 2, b = Math.round(Math.abs(Math.sin(time * 16)) * 1.5), sp = time * 12;
    rect([20, 16, 12], x - 9, y, 18, 2);
    rect([138, 90, 42], x - 8, y - 9 - b, 16, 9);                                  // forma de papel
    for (let i = 0; i < 4; i++) rect([110, 70, 32], x - 8 + ((i * 4 + Math.floor(sp)) % 16), y - 9 - b, 1, 9);
    ctx.fillStyle = 'rgb(232,184,96)'; ctx.beginPath(); ctx.ellipse(x, y - 9 - b, 9, 6, 0, Math.PI, 0); ctx.fill();   // a cúpula dourada
    rect([200, 150, 70], x - 8, y - 10 - b, 16, 1);
    for (let i = 0; i < 5; i++) { const a = sp + i * 1.3; rect([90, 40, 26], x + Math.cos(a) * 5, y - 12 - b + Math.sin(a) * 2, 1, 1); }   // uvas-passas girando
    rect([255, 236, 180], x - 3, y - 14 - b, 3, 1);
    if (Math.random() < 0.6) parts.push({ x: x - 9, y: y - rand(0, 6), vx: rand(-40, -15), vy: rand(-20, 0), g: 60, life: 0.5, max: 0.5, c: pick(['#e8b860', '#c8903a', '#8a7a6a']), s: 1 });
  }

  // ---------- Fogos da Virada (Natal: 31/12 e 01/01) ----------
  // chefes derrotados soltam fogos; a primeira horda vencida no dia 01/01 termina com uma queima de fogos sobre o abrigo
  const fireworks = []; let fwT = 0, viradaForce = false;
  const viradaOn = () => {
    if (typeof Season === 'undefined' || Season.current() !== 'natal') return false;
    const d = new Date(), m = d.getMonth() + 1, dd = d.getDate();
    return viradaForce || (m === 12 && dd === 31) || (m === 1 && dd === 1);
  };
  const isNewYear = () => { const d = new Date(); return viradaForce || (d.getMonth() === 0 && d.getDate() === 1); };
  function firework(delay = 0, x) {
    fireworks.push({ x: x ?? rand(WALL_X - 120, W - 30), y: GY, ty: rand(22, 70), vy: -rand(120, 150), t: -delay, c: XCOL[ri(0, 3)], c2: XCOL[ri(0, 3)] });
  }
  function fwBurst(f) {
    const n = 36, ring = Math.random() < 0.4;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, sp = ring ? rand(28, 34) : rand(8, 38);
      parts.push({ x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 18, life: rand(1, 1.6), max: 1.6, c: i % 2 ? f.c : f.c2, s: i % 3 ? 1 : 2, glow: i % 12 === 0 ? f.c.join(',') : null });
    }
    flashes.push({ x: f.x, y: f.y, r: 40, c: f.c.join(','), a: 0.5, life: 0.4, max: 0.4 });
    emit('firework', { k: 'boom', x: f.x });
  }
  function drawFireworks() {
    const dt = Math.max(0, Math.min(0.1, time - fwT)); fwT = time;
    for (const f of fireworks) {
      f.t += dt;
      if (f.t < 0) continue;
      if (!f.up) { f.up = true; emit('firework', { k: 'up', x: f.x }); }
      f.y += f.vy * dt;
      if (Math.random() < 0.7) parts.push({ x: f.x, y: f.y + 2, vx: rand(-4, 4), vy: rand(4, 12), life: 0.5, max: 0.5, c: [255, 210, 150], s: 1, a: 0.7 });
      rect([255, 240, 200], f.x, f.y, 1, 2);
      if (f.y <= f.ty) { f.done = true; fwBurst(f); }
    }
    prune(fireworks, f => !f.done);
  }
  // a queima de fogos do Ano Novo, com o letreiro
  function newYearShow(n = 14) {
    for (let i = 0; i < n; i++) firework(i * 0.3 + rand(0, 0.15));
    banner = { t: 'FELIZ ANO NOVO!', sub: `O abrigo atravessou a virada para ${new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0)}`, c: '#ffd860', life: 5, max: 5 };
  }
  function viradaOnEvent(type, d) {
    if (!viradaOn()) return;
    if (type === 'zdeath' && ZTYPES[d.type] && ZTYPES[d.type].boss) for (let i = 0; i < 3; i++) firework(0.2 + i * 0.35, d.x + rand(-30, 30));
    if (type === 'waveEnd' && isNewYear() && S.meta.season) {
      const id = Season.idOf('natal');
      if (S.meta.season.ny !== id) { S.meta.season.ny = id; later.push({ t: 2.6, fn: () => newYearShow() }); }
    }
  }

  // ---------- Halloween: carroças e a estrada pintada ----------
  // roda de madeira: aro em volta, raios em cruz e o cubo no meio
  function wheel(cx, cy, r) {
    for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2; rect([70, 48, 28], Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r), 1, 1); }
    rect([96, 68, 40], cx - r + 1, cy, r * 2 - 1, 1); rect([96, 68, 40], cx, cy - r + 1, 1, r * 2 - 1); rect([40, 30, 20], cx, cy, 1, 1);
  }
  // carroça quebrada carregada de abóboras: uma roda soltou e está caída no chão
  function drawWagonPumpkins(x, y) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.07);
    rect([20, 18, 18], 2, -1, 34, 2);                                       // sombra
    rect([110, 76, 44], 2, -12, 32, 5); for (let k = 4; k < 34; k += 6) rect([84, 58, 34], k, -12, 1, 5);   // tábuas
    rect([130, 92, 54], 2, -13, 32, 1); rect([84, 58, 34], 2, -8, 32, 1);
    rect([96, 66, 38], 34, -11, 9, 1); rect([96, 66, 38], 42, -10, 1, 9);   // varais caídos no chão
    for (const [px, c] of [[5, 0], [12, 1], [19, 2], [26, 0]]) {             // abóboras na caçamba
      rect(c === 1 ? [240, 236, 224] : [224, 120, 32], px, -17, 6, 5); rect(c === 1 ? [200, 196, 184] : [180, 80, 20], px + 2, -17, 1, 5); rect([60, 110, 50], px + 2, -18, 2, 1);
    }
    wheel(27, -4, 4);
    ctx.restore();
    wheel(x + 4, y - 1, 4);                                                 // a roda solta, encostada no chão
    rect([224, 120, 32], x + 45, y - 4, 5, 4); rect([180, 80, 20], x + 47, y - 4, 1, 4); rect([60, 110, 50], x + 47, y - 5, 1, 1);   // abóbora que rolou
  }
  // carroça de feno com um lampião aceso e teia nas rodas
  function drawWagonHay(x, y) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.04);
    rect([20, 18, 18], 2, -2, 38, 2);
    rect([118, 82, 48], 0, -12, 38, 6); rect([138, 98, 58], 0, -12, 38, 1); for (let k = 3; k < 38; k += 7) rect([90, 62, 36], k, -12, 1, 6);
    rect([214, 184, 96], 1, -20, 36, 8); rect([236, 208, 120], 3, -21, 30, 1);   // feno
    for (let k = 2; k < 36; k += 3) rect([180, 150, 70], k, -18 + (k % 2), 1, 4);
    rect([214, 184, 96], -1, -13, 2, 1); rect([214, 184, 96], 37, -14, 2, 1);
    rect([90, 62, 36], -9, -9, 10, 1);                                     // varal na frente
    wheel(7, -4, 5); wheel(31, -4, 5);
    ctx.fillStyle = 'rgba(220,220,235,0.5)'; for (let i = 0; i < 4; i++) { ctx.fillRect(3 + i, -9 + i, 1, 1); ctx.fillRect(10 - i, -9 + i, 1, 1); }
    rect([60, 56, 50], 36, -30, 1, 18); rect([60, 56, 50], 36, -30, 4, 1);    // poste do lampião
    rect([40, 36, 32], 38, -29, 3, 1); rect([255, 200, 90], 38, -28, 3, 3); rect([255, 240, 170], 39, -27, 1, 1);
    ctx.restore();
    if (night > 0.15) light(x + 40, y - 30, 16 + Math.sin(time * 6) * 0.7, '255,190,90', 0.1 + night * 0.3);
  }
  // pintura no asfalto: uma carranca de abóbora e morcegos, desbotados
  function roadPaint() {
    ctx.globalAlpha = 0.55;
    const px = 258, py = 181;   // carranca de abóbora pintada
    rect([200, 110, 40], px, py, 12, 7); rect([200, 110, 40], px + 1, py - 1, 10, 1); rect([200, 110, 40], px + 1, py + 7, 10, 1); rect([80, 110, 50], px + 5, py - 2, 2, 1);
    rect([62, 60, 60], px + 2, py + 1, 2, 2); rect([62, 60, 60], px + 8, py + 1, 2, 2); rect([62, 60, 60], px + 5, py + 3, 2, 1);
    rect([62, 60, 60], px + 2, py + 5, 8, 1); rect([200, 110, 40], px + 4, py + 5, 1, 1); rect([200, 110, 40], px + 7, py + 5, 1, 1);
    for (const [bx, by] of [[232, 166], [340, 168], [420, 183], [452, 165]]) {   // morcegos pintados
      rect([140, 90, 170], bx, by, 4, 2); rect([140, 90, 170], bx - 3, by - 1, 3, 1); rect([140, 90, 170], bx + 4, by - 1, 3, 1); rect([140, 90, 170], bx - 4, by - 2, 1, 1); rect([140, 90, 170], bx + 7, by - 2, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  // Carro abandonado na rua: lataria amassada, vidros estourados, pneus murchos (inclinado por isso)
  function drawWreck(x, y) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(-0.045);
    rect([20, 20, 22], 2, -2, 36, 2);                                   // sombra
    rect([70, 92, 110], 0, -11, 40, 8);                                 // lataria
    rect([58, 76, 92], 0, -5, 40, 2);
    rect([62, 82, 98], 8, -18, 22, 7);                                  // cabine
    rect([70, 92, 110], 6, -12, 3, 1); rect([70, 92, 110], 29, -12, 3, 1);
    // janelas: uma estourada (buraco escuro com cacos), uma trincada
    rect([18, 20, 26], 10, -17, 8, 5);
    rect([150, 180, 200], 10, -17, 2, 1); rect([150, 180, 200], 16, -13, 2, 1); rect([150, 180, 200], 10, -14, 1, 2);
    rect([110, 140, 160], 20, -17, 8, 5);
    rect([220, 235, 240], 21, -16, 1, 1); rect([220, 235, 240], 22, -15, 2, 1); rect([220, 235, 240], 24, -14, 1, 2); rect([220, 235, 240], 25, -16, 2, 1);
    // porta aberta, ferrugem e amassado
    rect([58, 76, 92], 14, -11, 1, 6); rect([110, 70, 40], 30, -9, 4, 2); rect([110, 70, 40], 4, -8, 2, 1);
    rect([46, 60, 72], 22, -10, 5, 2);
    rect([200, 60, 40], 38, -9, 2, 2); rect([230, 210, 120], 0, -9, 2, 2);   // lanternas quebradas
    // pneus murchos: achatados e largos, aro quase no chão
    for (const wx of [4, 28]) { rect([22, 22, 22], wx - 1, -3, 9, 3); rect([90, 90, 96], wx + 2, -3, 3, 1); rect([22, 22, 22], wx, -4, 7, 1); }
    ctx.restore();
    // cacos de vidro no asfalto brilhando
    for (const g of camp.glass) if (Math.sin(time * 2 + g.p) > 0.3) rect([200, 225, 240], x + g.x, y + g.y, 1, 1); else rect([110, 130, 140], x + g.x, y + g.y, 1, 1);
  }

  // ---------- acampamento: elementos fixos ----------
  const camp = (() => {
    const r = seeded(57);
    const gravel = Array.from({ length: 70 }, () => ({ x: r() * (WALL_X - 4), y: 160 + r() * 34, w: 1 + Math.floor(r() * 3), c: pick([[104, 88, 66], [76, 64, 48], [112, 102, 86]]) }));
    const glass = Array.from({ length: 9 }, () => ({ x: -4 + r() * 48, y: -1 + r() * 6, p: r() * 6 }));
    const bulbs = ['255,200,90', '255,120,80', '140,220,255', '255,230,140', '170,255,140'];
    return { gravel, glass, bulbs };
  })();

  // ---------- ambientação: o cenário começa limpo ----------
  // Sangue e corpos só aparecem com as mortes e vão sendo trocados com o tempo (veja MARKS)
  const scenery = { stains: [], drags: [], bodies: [] };
  let bodyLooks = null;
  function sceneryLooks() {
    if (bodyLooks) return bodyLooks;
    bodyLooks = scenery.bodies.map(b => {
      if (b.zombie) return { ...zlook({ id: 900000 + b.seed, type: 'normal' }), face: b.flip ? 1 : -1 };
      const p = newPerson('ocioso');
      return { skin: p.skin, hair: p.hair, shirt: p.ownShirt, pants: [60, 60, 70], face: b.flip ? 1 : -1 };
    });
    return bodyLooks;
  }

  function drawScenery() {
    if (gore()) {
      for (const s of scenery.stains) {
        ctx.globalAlpha = s.a;
        ctx.fillStyle = T([88, 14, 14]);
        ctx.beginPath(); ctx.ellipse(s.x, s.y, s.w, s.w * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      }
      // rastros de algo sendo arrastado
      for (const d of scenery.drags) { ctx.globalAlpha = d.a; rect([80, 12, 12], d.x, d.y, d.len, 1); rect([80, 12, 12], d.x + 3, d.y + 2, d.len * 0.6, 1); }
      ctx.globalAlpha = 1;
    }
    const looks = sceneryLooks();
    scenery.bodies.forEach((b, i) => {
      if (gore()) { ctx.globalAlpha = 0.55; ctx.fillStyle = T([92, 12, 12]); ctx.beginPath(); ctx.ellipse(b.x + 6, b.y + 1, 8, 2.2, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      drawHuman(b.x, b.y, { ...looks[i], pose: 'zwalk', phase: 0, rot: (b.flip ? -1 : 1) * Math.PI / 2, alpha: 0.9 });
    });
  }

  // ---------- resgate: o helicóptero esperando em cima do abrigo (heli.js) ----------
  const HELI_X = 12, HELI_Y = 60;   // onde ele fica pairando (canto de cima à esquerda do corpo)
  let heliAnim = null;              // { k: 'in' | 'out', t }: chegando ou partindo
  function heliPos() {
    const bob = Math.sin(time * 1.6) * 1.5;
    if (heliAnim && heliAnim.k === 'in') {
      const f = Math.min(1, heliAnim.t / 3), e = 1 - (1 - f) ** 3;
      return { x: -70 + (HELI_X + 70) * e, y: 14 + (HELI_Y - 14) * e + bob, f, ladder: f >= 1 };
    }
    if (heliAnim && heliAnim.k === 'out') {
      const f = Math.min(1, heliAnim.t / 3.5), e = f * f;
      return { x: HELI_X + (W + 60 - HELI_X) * e, y: HELI_Y - 50 * Math.min(1, f * 2) + bob, f, ladder: false };
    }
    return { x: HELI_X, y: HELI_Y + bob, f: 1, ladder: true };
  }
  function drawHeli(dt) {
    if (heliAnim) { heliAnim.t += dt; if ((heliAnim.k === 'in' && heliAnim.t > 3) || (heliAnim.k === 'out' && heliAnim.t > 3.5)) heliAnim = null; }
    const show = Heli.here() || (heliAnim && heliAnim.k === 'out');
    if (!show) return;
    const p = heliPos(), hx = Math.round(p.x), hy = Math.round(p.y), body = [86, 112, 80], dark = [56, 74, 54];
    // facho de luz no telhado (à noite) e a escada de corda
    if (night > 0.3 && p.ladder) {
      ctx.save(); ctx.globalAlpha = 0.08 * night; ctx.fillStyle = '#fff4c8'; ctx.beginPath();
      ctx.moveTo(hx + 8, hy + 8); ctx.lineTo(hx - 8, 99); ctx.lineTo(hx + 30, 99); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    if (p.ladder) {
      const sway = Math.round(Math.sin(time * 1.3) * 1);
      rect([150, 120, 80], hx + 9 + sway, hy + 10, 1, 99 - hy - 12); rect([150, 120, 80], hx + 13 + sway, hy + 10, 1, 99 - hy - 12);
      for (let y = hy + 13; y < 97; y += 4) rect([170, 140, 96], hx + 9 + sway, y, 5, 1);
    }
    // corpo, cabine, cauda e esqui (frente para a esquerda)
    rect(body, hx, hy, 22, 8); rect(body, hx + 2, hy - 1, 16, 1); rect(dark, hx, hy + 6, 22, 2);
    rect([138, 192, 208], hx + 1, hy + 1, 6, 3); rect([200, 230, 240], hx + 2, hy + 1, 2, 1);
    rect(body, hx + 22, hy + 2, 16, 2); rect(body, hx + 36, hy - 2, 2, 5);
    rect([90, 90, 90], hx + 3, hy + 10, 17, 1); rect([90, 90, 90], hx + 6, hy + 8, 1, 2); rect([90, 90, 90], hx + 15, hy + 8, 1, 2);
    rect([230, 230, 220], hx + 10, hy + 3, 7, 2); rect([200, 40, 40], hx + 12, hy + 3, 3, 2);   // faixa com a cruz de resgate
    const rw = 4 + Math.abs(Math.sin(time * 30)) * 18;
    rect([150, 150, 150], hx + 11 - rw, hy - 3, rw * 2, 1); rect([90, 90, 90], hx + 10, hy - 2, 2, 2);
    const tr = Math.abs(Math.sin(time * 40)) * 4;
    rect([150, 150, 150], hx + 37, hy - tr, 1, tr * 2 + 1);
    if (Math.sin(time * 7) > 0.4) { rect('#ff3020', hx + 37, hy - 3, 1, 1); light(hx + 37, hy - 3, 8, '255,60,40', 0.5); }
    if (Math.sin(time * 7 + 2) > 0.4) { rect('#40ff60', hx, hy + 2, 1, 1); }
    light(hx + 11, hy + 4, 18, '255,240,200', 0.12 + night * 0.15);
    // vento da hélice levantando poeira no telhado
    if (p.ladder && Math.random() < 0.3) parts.push({ x: hx + rand(-6, 30), y: 98, vx: rand(-25, 25), vy: rand(-8, -2), life: 0.5, max: 0.5, c: [150, 140, 120], s: 1, a: 0.5 });
    // balão de "embarcar" (só esperando, de dia)
    if (Heli.here() && !heliAnim && !S.horde.active && Math.sin(time * 3) > -0.6) {
      ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText('🚁 EMBARCAR', hx + 19.5, hy - 6.5);
      ctx.fillStyle = '#ffe066'; ctx.fillText('🚁 EMBARCAR', hx + 19, hy - 7);
    }
  }
  const heliHit = (x, y) => { if (!Heli.here() || heliAnim) return false; const p = heliPos(); return x >= p.x - 4 && x <= p.x + 40 && y >= p.y - 10 && y <= 99; };

  function drawShelter() {
    // prédio
    rect([92, 88, 82], 2, 104, 64, 48);
    for (let y = 108; y < 152; y += 6) rect([84, 80, 75], 2, y, 64, 1);
    rect([60, 56, 52], 0, 99, 68, 6);
    rect([70, 72, 70], 22, 124, 22, 28);
    for (let y = 126; y < 152; y += 4) rect([58, 60, 58], 22, y, 22, 1);
    for (const wx of [6, 50]) {
      rect([30, 30, 34], wx, 114, 10, 8);
      if (night > 0.2) { ctx.fillStyle = `rgba(240,180,80,${night * 0.8})`; ctx.fillRect(wx + 1, 115, 8, 6); light(wx + 5, 118, 16, '255,180,80', night * 0.25); }
      rect([110, 80, 50], wx - 1, 116, 12, 1); rect([110, 80, 50], wx + 4, 113, 1, 10);
    }
    rect([40, 36, 34], 14, 106, 40, 9);
    ctx.fillStyle = T([210, 50, 40]); ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center';
    ctx.fillText('ABRIGO', 34, 113);
    // arame farpado na beira do telhado
    for (let x = 1; x < 67; x += 4) { rect([120, 120, 126], x, 97, 3, 1); rect([150, 150, 156], x + 1, 96, 1, 1); }
    // caixa d'água
    rect([70, 74, 80], 36, 88, 1, 11); rect([70, 74, 80], 45, 88, 1, 11); rect([96, 104, 112], 34, 82, 14, 7); rect([120, 128, 136], 34, 82, 14, 1);
    // sacos de areia dos lados da porta e lampião
    for (const [sx, n] of [[13, 3], [45, 3]]) for (let i = 0; i < n; i++) { rect([150, 132, 96], sx + (i % 2) * 2, 146 - i * 3, 8, 3); rect([120, 104, 74], sx + (i % 2) * 2, 148 - i * 3, 8, 1); }
    rect([60, 50, 40], 46, 128, 1, 4); rect([255, 210, 120], 45, 131, 3, 3);
    light(46, 132, 14 + Math.sin(time * 6) * 0.6, '255,200,110', 0.15 + night * 0.35);
    // tambor de água da chuva
    rect([50, 80, 130], 57, 141, 8, 11); rect([40, 66, 110], 57, 144, 8, 1); rect([40, 66, 110], 57, 149, 8, 1);

    // laboratório no telhado
    if (S.build.lab > 0) {
      rect([200, 205, 200], 6, 86, 22, 13); rect([150, 155, 150], 5, 84, 24, 3);
      rect([40, 60, 50], 9, 89, 7, 5);
      ctx.fillStyle = 'rgba(120,255,140,' + (0.5 + Math.sin(time * 3) * 0.3) + ')'; ctx.fillRect(10, 90, 5, 3);
      rect([90, 200, 120], 20, 90, 3, 5); rect([60, 160, 220], 24, 91, 2, 4);
      if (Math.random() < 0.05) parts.push({ x: 21, y: 89, vx: rand(-2, 2), vy: rand(-8, -4), life: 1, max: 1, c: '#9be35a', s: 1, a: 0.7 });
      light(12, 91, 14, '120,255,140', 0.2 + night * 0.2);
    }

    // rádio
    if (S.build.radio > 0) {
      rect([70, 70, 74], 62, 72, 1, 27); rect([70, 70, 74], 59, 78, 7, 1); rect([70, 70, 74], 60, 85, 5, 1);
      if (Math.sin(time * 5) > 0) { rect('#ff3030', 61, 70, 3, 2); light(62, 71, 10, '255,40,40', 0.5); }
    }

    // caixas de sucata
    const crates = Math.min(6, Math.floor(Math.log10(S.res.sucata + 1) * 2));
    for (let i = 0; i < crates; i++) {
      const x = 68 + (i % 3) * 8, y = 157 - Math.floor(i / 3) * 7;
      rect([126, 94, 52], x, y - 7, 7, 7); rect([96, 70, 38], x, y - 4, 7, 1); rect([96, 70, 38], x + 3, y - 7, 1, 7);
    }

    // varal de lâmpadas entre o abrigo e o poste da lona (acende à noite)
    rect([86, 64, 40], 160, 128, 2, 30);
    for (let i = 0; i <= 12; i++) {
      const f = i / 12, lx = 66 + (160 - 66) * f, ly = 107 + (128 - 107) * f + Math.sin(f * Math.PI) * 9;
      if (i < 12) { const f2 = (i + 1) / 12; ctx.strokeStyle = T([40, 36, 32]); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(66 + 94 * f2, 107 + 21 * f2 + Math.sin(f2 * Math.PI) * 9); ctx.stroke(); }
      if (i % 2 === 0 && i > 0 && i < 12) {
        const c = camp.bulbs[(i / 2) % camp.bulbs.length], on = night > 0.15 && Math.sin(time * 1.3 + i * 2) > -0.95;
        ctx.fillStyle = on ? `rgba(${c},1)` : T([70, 66, 60]); ctx.fillRect(lx - 0.5, ly + 0.5, 2, 2);
        if (on) light(lx + 0.5, ly + 1.5, 9, c, 0.18 + night * 0.25);
      }
    }

    // barracas: duas águas, lado na sombra, porta aberta, cordas e luz dentro à noite
    const TENT = [[74, 96, 72], [120, 92, 56], [70, 82, 110]];
    for (let i = 0; i < Math.min(S.build.beliche, 3); i++) {
      const x = 92 + i * 17, base = 156, c = TENT[i];
      ctx.strokeStyle = T([150, 140, 110]); ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.moveTo(x + 8, base - 12); ctx.lineTo(x - 3, base); ctx.moveTo(x + 8, base - 12); ctx.lineTo(x + 19, base); ctx.stroke();
      ctx.fillStyle = T(c);
      ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x + 8, base - 12); ctx.lineTo(x + 16, base); ctx.fill();
      ctx.fillStyle = T(shade(c, 0.72));
      ctx.beginPath(); ctx.moveTo(x + 8, base - 12); ctx.lineTo(x + 16, base); ctx.lineTo(x + 11, base); ctx.fill();
      rect(shade(c, 1.2), x + 7, base - 12, 2, 1);
      ctx.fillStyle = night > 0.3 ? `rgba(255,190,100,${0.5 + night * 0.4})` : T([28, 26, 24]);
      ctx.beginPath(); ctx.moveTo(x + 5, base); ctx.lineTo(x + 8, base - 7); ctx.lineTo(x + 10, base); ctx.fill();
      if (night > 0.3) light(x + 8, base - 3, 10, '255,180,90', night * 0.3);
      rect([60, 52, 40], x - 3, base - 1, 1, 1); rect([60, 52, 40], x + 19, base - 1, 1, 1);
    }

    // lona sobre a bancada
    rect([86, 64, 40], 136, 136, 1, 22);
    ctx.fillStyle = T([64, 104, 140]);
    ctx.beginPath(); ctx.moveTo(133, 138); ctx.lineTo(163, 129); ctx.lineTo(163, 132); ctx.lineTo(133, 141); ctx.fill();
    rect([52, 86, 116], 133, 140, 1, 2); rect([52, 86, 116], 162, 131, 1, 2);
    // bancada com ferramentas
    rect([110, 78, 46], 138, 152, 22, 2); rect([80, 56, 34], 139, 154, 2, 5); rect([80, 56, 34], 157, 154, 2, 5);
    rect([130, 130, 135], 141, 149, 4, 3); rect([160, 50, 40], 147, 150, 5, 2); rect([90, 90, 96], 154, 148, 2, 4);
    // sacos de areia junto do muro
    for (let i = 0; i < 7; i++) { const row = i < 4 ? 0 : 1, k = row ? i - 4 : i; rect([150, 132, 96], 172 + k * 5 + row * 2, 154 - row * 3, 6, 3); rect([120, 104, 74], 172 + k * 5 + row * 2, 156 - row * 3, 6, 1); }

    // varal de roupas
    rect([86, 64, 40], 6, 160, 1, 14); rect([86, 64, 40], 46, 160, 1, 14);
    ctx.strokeStyle = T([150, 140, 120]); ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(6, 161); ctx.quadraticCurveTo(26, 165, 46, 161); ctx.stroke();
    [[10, [150, 60, 60], 5, 6], [19, [70, 90, 140], 6, 5], [29, [200, 190, 160], 4, 7], [37, [90, 110, 70], 5, 5]].forEach(([cx, c, w, h], i) => {
      const sway = Math.round(Math.sin(time * 1.6 + i) * 0.7);
      rect(c, cx + sway, 162 + (i === 1 || i === 2 ? 1 : 0), w, h);
    });

    // horta
    for (let i = 0; i < plotCount(); i++) {
      const x = 4 + i * 14, y = 186;
      rect([70, 48, 30], x, y, 12, 5); rect([92, 64, 38], x, y, 12, 1);
      for (let j = 0; j < 3; j++) {
        const px = x + 2 + j * 4, h = 2 + ((i + j) % 3), sw = Math.round(Math.sin(time * 2 + i + j) * 0.6);
        rect([70, 140, 60], px + sw, y - h, 1, h); rect([90, 170, 70], px - 1 + sw, y - h, 3, 1);
        if (S.build.horta > i) rect([210, 50, 40], px + 1 + sw, y - h + 1, 1, 1);
      }
    }

    // fogueira: troncos para sentar, anel de pedras e panela no tripé
    const f = FIRE;
    rect([96, 66, 40], f.x - 20, f.y - 1, 9, 3); rect([120, 86, 52], f.x - 20, f.y - 1, 9, 1); rect([150, 120, 80], f.x - 20, f.y - 1, 1, 3);
    rect([96, 66, 40], f.x + 12, f.y + 2, 9, 3); rect([120, 86, 52], f.x + 12, f.y + 2, 9, 1); rect([150, 120, 80], f.x + 20, f.y + 2, 1, 3);
    for (const [dx, dy] of [[-7, 0], [-5, 2], [-1, 3], [3, 3], [6, 1], [7, -1], [-6, -2], [5, -2]]) rect([118, 114, 108], f.x + dx, f.y + dy, 2, 1);
    rect([90, 60, 35], f.x - 5, f.y - 1, 10, 2); rect([70, 45, 25], f.x - 3, f.y - 2, 6, 1);
    ctx.strokeStyle = T([70, 58, 46]); ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(f.x - 6, f.y + 1); ctx.lineTo(f.x, f.y - 15); ctx.lineTo(f.x + 6, f.y + 1); ctx.moveTo(f.x, f.y - 15); ctx.lineTo(f.x + 1, f.y + 2); ctx.stroke();
    rect([40, 40, 44], f.x - 3, f.y - 12, 6, 4); rect([60, 60, 66], f.x - 3, f.y - 12, 6, 1);
    if (Math.random() < 0.04) parts.push({ x: f.x + rand(-2, 2), y: f.y - 13, vx: rand(-2, 2), vy: rand(-10, -6), life: 1.2, max: 1.2, c: [200, 200, 205], s: 1, a: 0.35 });
    for (const k of [-2, 0, 2]) {
      const h = 3 + Math.abs(Math.sin(time * 9 + k * 1.7)) * 4;
      ctx.fillStyle = '#ff8a20'; ctx.fillRect(f.x + k - 1, f.y - 2 - h, 2, h);
      ctx.fillStyle = '#ffd040'; ctx.fillRect(f.x + k - 0.5, f.y - 2 - h * 0.6, 1, h * 0.6);
    }
    light(f.x, f.y - 4, 30 + Math.sin(time * 7) * 2, '255,140,40', 0.12 + night * 0.3);

    drawTrophy();
    // líder no telhado (você), com a skin escolhida
    updateAim();
    drawLook(LEADER.x, LEADER.y, Profile.look(), {
      pose: S.horde.active ? 'aim' : 'stand', face: 1, phase: 0, aim: S.horde.active && GOFF ? aimAng : null,
      gun: leaderGun(), gunDy: Math.round(Math.sin(Math.min(1, leaderSwap / 0.22) * Math.PI) * 3),
    });
    if (leaderMuzzle > 0) {
      const t = gunTip(), fire = leaderGun() === 'chamas';
      rect(fire ? '#ff9a30' : '#fff4b0', t.x, t.y - 1, 3, 3);
      light(t.x + 1, t.y, leaderGun() === 'bazuca' ? 22 : 12, fire ? '255,140,40' : '255,220,120', 0.7);
    }
    // herói de campo no telhado, ao lado do líder, com a barra da suprema em cima
    const ck = Champions.cur();
    if (ck) {
      const P = CHAMP_POS, c = S.meta.champ;
      const drop = deployDraw();   // chegando ao telhado: cai do céu
      drawLook(P.x, P.y - drop, Champions.look(ck), { pose: S.horde.active || drop ? 'aim' : 'stand', face: 1, phase: 0 });
      if (champMuzzle > 0) { rect('#fff4b0', P.x + 8, P.y - 12, 2, 2); light(P.x + 9, P.y - 11, 10, CHAMPS[ck].color, 0.7); }
      if (Champions.rank('sup') >= 1) {
        rect([30, 30, 30], P.x - 5, P.y - 25, 10, 2);
        rect(c.charge >= 1 ? '#ffe066' : '#7fb0ff', P.x - 5, P.y - 25, Math.round(10 * Math.min(1, c.charge)), 2);
        if (c.charge >= 1) light(P.x, P.y - 12, 14 + Math.sin(time * 6) * 3, '255,224,102', 0.5);
      }
    }
  }

  // uma torre por tipo (curta colada ao muro, longa mais atrás), com farda de cor diferente
  const TOWER_SHIRT = [[120, 70, 50], [88, 98, 62], [60, 70, 90]];
  function drawTowers() {
    for (const key in TOWERS) {
      if (!S.build[key]) continue;
      const k = TOWERS[key].slot, x = towerX(k), crew = towerStat(key).crew;
      rect([96, 70, 44], x, TOWER_TOP, 2, 36); rect([96, 70, 44], x + 10, TOWER_TOP, 2, 36);
      for (let y = TOWER_TOP + 8; y < 158; y += 10) rect([80, 58, 36], x, y, 12, 1);
      rect([112, 82, 50], x - 2, TOWER_TOP, 16, 3);
      rect([96, 70, 44], x - 2, TOWER_TOP - 5, 1, 5); rect([96, 70, 44], x + 13, TOWER_TOP - 5, 1, 5);
      drawHuman(x + 5, TOWER_TOP, {
        pose: S.horde.active ? 'aim' : 'stand', face: 1, phase: 0, helmet: true,
        skin: SKINS[k % 5], hair: [40, 30, 20], shirt: TOWER_SHIRT[k], pants: [70, 74, 52],
      });
      rect([112, 82, 50], x - 2, TOWER_TOP - 2, 16, 1);
      if (S.horde.tied && S.horde.tied[key] > 0) {   // amarrada pelo Saci
        for (let i = 0; i < 3; i++) rect([196, 160, 96], x - 1, TOWER_TOP - 12 + i * 4, 14, 1);
        rect([196, 160, 96], x + 2, TOWER_TOP - 13, 1, 12); rect([196, 160, 96], x + 9, TOWER_TOP - 13, 1, 12);
        ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#000'; ctx.fillText(`🪢 ${Math.ceil(S.horde.tied[key])}s`, x + 6.5, TOWER_TOP - 27.5);
        ctx.fillStyle = '#ff8a6a'; ctx.fillText(`🪢 ${Math.ceil(S.horde.tied[key])}s`, x + 6, TOWER_TOP - 28);
      }
      if (towerMuzzle[k] > 0) { rect('#fff4b0', x + 14, TOWER_TOP - 12, 3, 3); light(x + 15, TOWER_TOP - 11, 12, '255,220,120', 0.7); }
      if (crew > 1) {
        ctx.fillStyle = '#e8e0c0'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`x${crew}`, x + 6, TOWER_TOP - 22);
      }
    }
  }

  function drawDefenses() {
    const traps = S.meta.tech.armadilhas, elec = S.meta.tech.eletrico;
    if (traps) for (let i = 0; i < 4 + traps * 2; i++) {
      const x = WALL_X + 40 + (i * 37) % 30, y = 162 + (i * 23) % 30;
      rect([120, 120, 125], x, y, 1, 2); rect([120, 120, 125], x + 2, y, 1, 2); rect([90, 90, 95], x - 1, y + 2, 5, 1);
    }
    if (elec) {
      const x = WALL_X + 11;
      for (let y = 158; y < 196; y += 6) rect([70, 70, 80], x, y, 1, 4);
      ctx.strokeStyle = 'rgba(120,200,255,' + (0.4 + Math.random() * 0.4) + ')'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(x, 158);
      for (let y = 158; y < 196; y += 4) ctx.lineTo(x + (Math.random() - 0.5) * 2, y);
      ctx.stroke();
      light(x, 175, 10, '120,200,255', 0.15);
    }
  }

  function drawWall() {
    const jolt = wallJolt > 0 ? Math.round(rand(-1, 1)) : 0;
    const x = WALL_X + jolt, lvl = Math.min(S.build.muro, 6);
    const top = GY - 10 - lvl * 3, bottom = 197;
    const hp = S.wallHp / maxWall(), broken = S.wallHp <= 0;
    const r = seeded(99);

    // o visual muda com o nível do muro (WALL_LOOKS): madeira → reforçado → sacos de areia → concreto → aço
    const tier = wallTier();
    // postes: madeira até o reforçado, vigas de aço depois
    const post = tier >= 3 ? [88, 92, 100] : [70, 50, 32];
    rect(post, x, top - 4, 2, bottom - top + 4);
    rect(post, x + 8, top - 2, 2, bottom - top + 2);
    const sandTop = tier >= 2 ? bottom - 15 : bottom;   // faixa de sacos de areia na base
    for (let y = top, row = 0; y < bottom; y += 5, row++) {
      const miss = r();
      if (broken && y < 178 && miss < 0.8) continue;
      if (!broken && hp < 0.4 && miss < 0.4 - hp) continue;
      if (y >= sandTop) {   // sacos de areia, um pouco mais largos que o muro
        rect(row % 2 ? [176, 156, 112] : [160, 140, 98], x - 3, y, 16, 4);
        rect([120, 104, 72], x + 2 + (row % 2) * 3, y, 1, 4);
        rect([196, 178, 134], x - 2, y, 14, 1);
      } else if (tier >= 4) {   // chapas de aço rebitadas, com uma faixa de alerta no meio
        rect(row % 2 ? [104, 112, 122] : [92, 100, 110], x - 1, y, 12, 4);
        rect([140, 148, 158], x - 1, y, 12, 1);
        rect([60, 64, 72], x, y + 2, 1, 1); rect([60, 64, 72], x + 9, y + 2, 1, 1);
        if (row === 3) for (let k = 0; k < 12; k += 3) rect(k % 6 ? [30, 30, 30] : [230, 190, 40], x - 1 + k, y + 1, 3, 2);
      } else if (tier === 3) {   // blocos de concreto desencontrados
        rect(row % 2 ? [150, 150, 146] : [138, 138, 134], x - 1, y, 12, 4);
        rect([96, 96, 94], x - 1 + (row % 2 ? 3 : 7), y, 1, 4);
        rect([170, 170, 166], x - 1, y, 12, 1);
      } else {   // tábuas de madeira
        rect(row % 2 ? [128, 92, 56] : [112, 80, 48], x - 1, y, 12, 4);
        rect([70, 50, 30], x + 1 + (row % 3) * 3, y + 1, 1, 1);
      }
    }
    if (!broken) {
      // remendos de chapa (reforçado e sacos de areia)
      if (tier === 1 || tier === 2) {
        rect([110, 115, 120], x + 2, top + 6, 6, 10); rect([150, 155, 160], x + 2, top + 6, 6, 1);
        rect([70, 72, 76], x + 3, top + 8, 1, 1); rect([70, 72, 76], x + 6, top + 13, 1, 1);
      }
      if (tier === 2) { rect([100, 104, 110], x + 2, top + 22, 6, 9); rect([140, 144, 150], x + 2, top + 22, 6, 1); }
      // concreto: ferros de vergalhão saindo do topo
      if (tier === 3) for (let k = 1; k < 11; k += 3) rect([120, 70, 50], x - 1 + k, top - 4 + (k % 2), 1, 4);
      // aço: luz de alerta piscando no topo do poste
      if (tier >= 4) {
        const on = Math.sin(time * 4) > 0;
        rect(on ? [255, 70, 50] : [120, 30, 24], x, top - 7, 2, 2);
        if (on) light(x + 1, top - 6, 9, '255,70,50', 0.35);
      }
      // arame no topo: farpado simples até o reforçado, concertina (em espiral) a partir dos sacos de areia
      if (tier >= 2) {
        for (let k = 0; k < 14; k++) rect([175, 175, 180], x - 2 + k, top - 3 + Math.round(Math.sin(k * 1.4) * 1.5), 1, 1);
        for (let k = 0; k < 14; k += 2) rect([120, 120, 126], x - 2 + k, top - 3 + Math.round(Math.cos(k * 1.4) * 1.5), 1, 1);
      } else if (tier === 1) for (let k = 0; k < 12; k += 2) rect([160, 160, 160], x - 1 + k, top - 2 + (k % 4 ? 1 : 0), 1, 1);
    }
    // estacas na frente do muro (sacos de areia em diante)
    if (tier >= 2) for (let i = 0; i < 3; i++) { const sx = x + 15 + i * 5; rect([96, 70, 42], sx, 188 - i % 2, 1, 7); rect([96, 70, 42], sx + 1, 186 - i % 2, 1, 2); }
    else for (let i = 0; i < 4; i++) rect([170, 150, 110], x - 3 + (i % 2) * 7, 188 - Math.floor(i / 2) * 4, 7, 4);
    if (!broken && tier === 0) for (let k = 0; k < 12; k += 2) rect([160, 160, 160], x - 1 + k, top - 2 + (k % 4 ? 1 : 0), 1, 1);
    if (!broken && hp < 0.75) {
      const n = Math.floor((0.75 - hp) * 30);
      for (let i = 0; i < n; i++) rect([40, 28, 18], x + r() * 9, top + r() * (bottom - top), 1, 2 + r() * 3);
    }
    if (broken) for (let i = 0; i < 8; i++) rect([110, 80, 48], x - 6 + r() * 20, 188 + r() * 7, 3, 2);

    rect('#141414', x - 6, top - 10, 22, 3);
    ctx.fillStyle = hp > 0.3 ? '#8fd14f' : '#e05a4f';
    ctx.fillRect(x - 6, top - 10, 22 * Math.max(0, hp), 3);
    if (repairFx) {
      // brilho subindo pelas fileiras (madeira nova) e a barra de vida enchendo com destaque
      const k = Math.min(1, repairFx.t / (repairFx.dur * 0.8)), lineY = bottom - (bottom - top) * k;
      ctx.globalAlpha = 0.45 * (1 - Math.max(0, repairFx.t - repairFx.dur * 0.8) / (repairFx.dur * 0.2));
      for (let y = top; y < bottom; y += 5) if (y >= lineY) rect('#fff1c0', x - 1, y, 12, 1);
      rect('#ffffff', x - 2, Math.round(lineY), 14, 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(x - 6 + 22 * repairFx.from, top - 10, 22 * Math.max(0, hp - repairFx.from), 3);
      // o trabalhador de avental martelando, ao pé do muro
      drawLook(x - 7, 196, { skin: [200, 150, 110], hair: [60, 40, 30], shirt: [80, 92, 112], pants: [50, 50, 58], apron: true, cap: [184, 112, 52] },
        { pose: 'work', crouch: false, face: 1, phase: repairFx.t * 6.2 });
    }
  }

  function drawDecals() {
    for (const d of decals) {
      if (!d.c && !gore()) continue;   // manchas de sangue somem se o sangue for desligado
      // as marcas que ficam de uma onda para a outra ficam mais apagadas que o sangue fresco
      ctx.globalAlpha = Math.min(1, d.life / MARKS.fadeOut) * (d.kept ? 0.5 : 0.75) * (d.max ? 0.35 + 0.65 * d.life / d.max : 1);
      ctx.fillStyle = T(d.c || [110, 16, 16]);
      ctx.beginPath(); ctx.ellipse(d.x, d.y, d.w, d.w * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawZombie(z) {
    const t = ZTYPES[z.type], L = zlook(z), s = zsc(z);
    L.scale = s;
    const atk = z.state === 'attack' || z.state === 'spit' || z.state === 'lob' || z.state === 'howl' || (z.state === 'invade' && z.atk);
    L.pose = L.human ? (atk ? 'work' : 'walk') : atk ? 'zattack' : 'zwalk';
    L.phase = atk ? time * (L.human ? 7 : 4) + z.id : time * z.speed * 0.45 + z.id;
    // fortalecidos por um grito (rastro vermelho) ou por esporos (brilho roxo)
    if (z.haste && Math.random() < 0.3) parts.push({ x: z.x + 4, y: z.y - rand(4, 14), vx: rand(10, 25), vy: 0, life: 0.25, max: 0.25, c: [220, 60, 50], s: 1, a: 0.6 });
    if (z.hard) { ctx.fillStyle = `rgba(170,90,220,${0.12 + 0.06 * z.hard})`; ctx.beginPath(); ctx.ellipse(z.x, z.y - 9 * s, 7 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill(); }
    L.flash = time - (hitAt.get(z.id) ?? -9) < 0.08;
    const lift = z.lift || 0, top = z.y - lift - 19 * s;
    if (BOSSX[z.type]) L.extra = (R, dy, o) => BOSSX[z.type](R, dy, o, z);
    if (L.rig) L.zref = z;   // corpos próprios (Boneco de Neve, Rena) leem a fase e o estado
    // boneco do campo de treino: preso num poste de madeira, com um alvo pintado
    if (z.dummy) {
      rect('#5a3c22', z.x - 1, z.y - 27 * s, 3, 27 * s);
      rect('#6b4a2a', z.x - 7 * s, z.y - 21 * s, 14 * s, 2);
    }
    if (t.boss) {
      // sombra no chão (mais nítida quando ele está no ar) · as cópias do Ilusionista não têm sombra
      if (!z.fake) {
        ctx.fillStyle = `rgba(0,0,0,${lift > 1 ? 0.35 : 0.2})`;
        ctx.beginPath(); ctx.ellipse(z.x, z.y + 0.5, 6 * s * Math.max(0.4, 1 - lift / 90), 1.6 * s, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (drawBossBody(z, t, L, s)) { bossMarks(z, t, s, top); return; }
    }
    // afundando numa cova (Sebastião): desce para dentro do chão, cortado na linha do chão
    if (z.rising > 0) {
      const f = Math.min(1, z.rising / 0.9);
      ctx.save(); ctx.beginPath(); ctx.rect(z.x - 30, 0, 60, z.y + 1); ctx.clip();
      L.pose = 'zattack'; L.phase = time * 12;
      drawHuman(z.x + Math.round(Math.sin(time * 30) * f), z.y + Math.round(f * 19 * s), L);
      ctx.restore();
      rect([70, 56, 40], z.x - 5 * s, z.y - 1, 10 * s, 2);                                   // terra revirada
      if (Math.random() < 0.3) parts.push({ x: z.x + rand(-4, 4), y: z.y - 1, vx: rand(-15, 15), vy: rand(-30, -10), g: 120, life: 0.4, max: 0.4, c: [110, 90, 60], s: 1, floor: z.y + 1 });
      light(z.x, z.y - 4, 10, '110,255,110', 0.4 * f);
      return;
    }
    if (z.sink > 0) {
      const f = Math.min(1, z.sink / 0.9);
      ctx.save(); ctx.beginPath(); ctx.rect(z.x - 30, 0, 60, z.y + 1); ctx.clip();
      drawHuman(z.x + Math.round(Math.sin(time * 30) * f), z.y + Math.round(f * 19 * s), L);
      ctx.restore();
      return;
    }
    if (z.state === 'hopc') { L.sy = 0.72 + Math.sin(time * 40) * 0.03; L.pose = 'zattack'; }   // Saltador menor agachado
    if (z.gold) {   // Marcado: brilho dourado em volta
      ctx.fillStyle = `rgba(255,214,80,${0.18 + 0.08 * Math.sin(time * 5 + z.id)})`;
      ctx.beginPath(); ctx.ellipse(z.x, z.y - lift - 9 * s, 8 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    drawHuman(z.x, z.y - lift, L);
    if (L.goo) gooOverlay(z.x, z.y - lift, s, z.id);
    eliteOverlay(z, t, s, top, lift);
    if (z.conf > 0) confusedFx(z, top);   // confuso pela Imune
    if (t.boss) bossMarks(z, t, s, top);
    else if (z.stun > 0) stars(z.x, top - 1, 3);
    if (z.maxHp > 1.5 && z.hp < z.maxHp) {
      const by = top - 3;
      rect('#141414', z.x - 6, by, 12, 2);
      ctx.fillStyle = '#e05a4f'; ctx.fillRect(z.x - 6, by, 12 * Math.max(0, z.hp) / z.maxHp, 2);
    }
    if (z.dummy) {
      ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText('🎯 BONECO', z.x + 0.5, top - 6.5);
      ctx.fillStyle = '#ffe066'; ctx.fillText('🎯 BONECO', z.x, top - 7);
    }
    if (z.name) {
      ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText(z.name, z.x + 0.5, top - 6.5);
      ctx.fillStyle = '#c9d6a0'; ctx.fillText(z.name, z.x, top - 7);
    }
  }

  // detalhes dos inimigos elite e dos efeitos de arma: escudo, gás, cura, pregos, arpão e o brilho do dourado
  function eliteOverlay(z, t, s, top, lift) {
    const y = z.y - lift;
    if (t.shield) {
      // escudo de choque na frente (os zumbis andam para a esquerda); perto do muro ele baixa
      const up = z.x > WORLD.WALL_X + t.shield, x = Math.round(z.x - 7 * s);
      const h = Math.round((up ? 15 : 8) * s), yy = Math.round(y - (up ? 18 : 9) * s);
      rect([96, 104, 122], x - 1, yy, Math.max(2, Math.round(2.5 * s)), h);
      rect([150, 180, 205], x - 1, yy + Math.round(2 * s), 1, Math.max(1, Math.round(3 * s)));
      rect([60, 66, 80], x - 1, yy + h - 1, Math.max(2, Math.round(2.5 * s)), 1);
    }
    if (t.onDeath === 'gas' && !z.portrait && Math.random() < 0.06)
      parts.push({ x: z.x + 5 * s, y: y - 14 * s, vx: rand(4, 10), vy: rand(-8, -3), life: 0.9, max: 0.9, c: [140, 200, 90], s: 2, a: 0.35 });
    if (z.healing && !z.portrait && Math.random() < 0.3)
      parts.push({ x: z.x + rand(-4, 4) * s, y: y - rand(4, 16) * s, vx: 0, vy: -14, life: 0.5, max: 0.5, c: [120, 255, 140], s: 1, glow: '120,255,140' });
    if (z.slowT > 0) { rect([200, 200, 210], z.x - 2 * s, y - 12 * s, 1, 1); rect([200, 200, 210], z.x + 1 * s, y - 6 * s, 1, 1); }
    if (z.pinned > 0 && !z.portrait) {
      const g = gunTip();
      ctx.strokeStyle = 'rgba(190,170,120,0.9)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.quadraticCurveTo((g.x + z.x) / 2, Math.max(g.y, y - 10 * s) + 8, z.x, y - 10 * s); ctx.stroke();
      rect([210, 210, 220], z.x - 1, y - 11 * s, 2, 2);
    }
    if (z.gold && !z.portrait && Math.random() < 0.12)
      parts.push({ x: z.x + rand(-5, 5) * s, y: y - rand(2, 20) * s, vx: 0, vy: -10, life: 0.6, max: 0.6, c: [255, 230, 120], s: 1, glow: '255,214,80' });
  }

  // Gosma: uma camada de gelatina translúcida por cima do corpo, com bolhas e pingos
  function gooOverlay(x, y, s, id) {
    ctx.fillStyle = 'rgba(120,235,110,0.33)';
    ctx.beginPath(); ctx.ellipse(x, y - 9 * s, 6.5 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(200,255,190,0.55)';
    ctx.fillRect(Math.round(x - 3 * s), Math.round(y - 15 * s), 1, 1);
    ctx.fillRect(Math.round(x + 2 * s), Math.round(y - 8 * s + Math.sin(time * 3 + id) * 1.5), 1, 1);
    const d = (time * 0.9 + (id % 7) * 0.13) % 1;
    ctx.fillStyle = 'rgba(110,220,100,0.7)';
    ctx.fillRect(Math.round(x - 4 * s), Math.round(y - 6 * s + d * 6 * s), 1, 2);
  }

  // retrato de um inimigo para o Bestiário (sil: só a silhueta, para quem você ainda não abateu)
  // t: momento da animação (sem t, o retrato parado de sempre); variando t, o zumbi anda no lugar
  // (ou ataca, com state 'attack'), na velocidade dele
  function zportrait(c, type, sil, t, state = 'walk') {
    const oc = ctx, on = night, ot = time, anim = t != null;
    ctx = c.getContext('2d'); night = 0; time = anim ? t : 0.4;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = false;
    const Z = ZTYPES[type], s = Z.scale || 1;
    const k = Math.min(c.height / (23 * s + 3), c.width / ((Z.wide || 16) * s + 3));   // wide: chefes largos (Trenó Fantasma)
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const z = { id: 4242 + type.length * 31, type, x: c.width / k / 2 - (Z.wideDx || 0) * s, y: c.height / k - 2, state: anim ? state : 'walk', speed: anim ? (Z.speed || 13) : 0, hp: 1, maxHp: 1, t: anim ? t : 0, portrait: true };
    try { drawZombie(z); } catch (e) { /* algum chefe depende do estado da horda */ }
    lookCache.delete(z.id);
    if (sil) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = '#0b0d10'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx = oc; night = on; time = ot;
  }

  // estrelinhas girando sobre quem está atordoado
  function stars(x, y, r) {
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + i * 2.1;
      rect(i % 2 ? '#ffe066' : '#ffffff', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.4, 1, 1);
    }
  }

  // Corpo dos chefes conforme o estado. Devolve true se já desenhou tudo (bola, buraco).
  function drawBossBody(z, t, L, s) {
    const st = z.state, tt = z.tt || 0;
    if (z.type === 'mula' && !z.portrait) {   // fogo da cabeça: luz e brasas subindo (no retrato do Bestiário, só o desenho)
      light(z.x - 7 * s, z.y - (z.lift || 0) - 21 * s, 24, '255,150,50', 0.55 + 0.1 * Math.sin(time * 13));
      if (Math.random() < 0.35) parts.push({ x: z.x - 7 * s + rand(-2, 2), y: z.y - (z.lift || 0) - 24 * s, vx: rand(-6, 10), vy: rand(-30, -14), life: 0.5, max: 0.5, c: pick(['#ffb030', '#ffe080', '#e0401a']), s: 1, glow: '255,150,50' });
    }
    if (z.type === 'bruxa' && !z.portrait) light(z.x - 10 * s, z.y - 6 * s, 14, '120,255,80', z.told ? 0.6 : 0.3);
    if (z.type === 'treno' && !z.portrait) { light(z.x, z.y - (z.lift || 0) - 8 * s, 22, '160,230,255', 0.35); if (z.fly && Math.random() < 0.4) parts.push({ x: z.x + rand(-8, 8) * s, y: z.y - (z.lift || 0), vx: rand(5, 20), vy: rand(-4, 4), life: 0.6, max: 0.6, c: pick([[200, 245, 255], [255, 255, 255]]), s: 1, a: 0.7 }); }
    if (z.type === 'pinheiro' && !z.portrait) light(z.x, z.y - 22 * s, 10, '255,214,90', 0.4);
    if (z.type === 'rainha' && !z.portrait) {
      const a = z.aura ?? 1;
      if (a > 0.05) { light(z.x - 8 * s, z.y - 10 * s, 18 + 16 * a, '150,220,255', 0.1 + 0.16 * a); if (Math.random() < 0.5 * a) parts.push({ x: z.x + rand(-14, 14), y: z.y - rand(0, 26), vx: rand(-6, 6), vy: rand(-10, 4), life: 0.8, max: 0.8, c: pick([[220, 245, 255], [255, 255, 255]]), s: 1, a: 0.8 }); }
      if (a > 0.3 && Math.random() < 0.25 * a) parts.push({ x: WALL_X + rand(-10, 14), y: rand(110, 190), vx: 0, vy: rand(4, 10), life: 1, max: 1, c: [210, 240, 255], s: 1, a: 0.7 });   // geada no muro
    }
    if (z.type === 'rena' && !z.portrait && (z.state === 'curl' ? Math.sin(time * 30) > 0 : Math.sin(time * 4) > 0)) light(z.x - 13 * s, z.y - 16 * s, z.state === 'curl' ? 18 : 9, '255,40,40', 0.6);
    switch (t.ai) {
      case 'leap':
        if (st === 'crouch') { L.sy = 0.72 + Math.sin(time * 40) * 0.03; L.pose = 'zattack'; }
        else if (st === 'air') L.sy = 1.15;
        else if (st === 'stun') L.sy = 0.85;
        break;
      case 'roll':
        if (st === 'curl' || st === 'roll' || st === 'bounce') {
          const k = st === 'curl' ? Math.min(1, tt / t.roll.curl) : 1;
          if (k < 0.6) { L.sy = 1 - 0.5 * k; L.pose = 'zattack'; drawHuman(z.x + rand(-0.5, 0.5), z.y, L); return true; }
          drawBall(z, L, s);
          return true;
        }
        if (st === 'daze') L.lean = Math.round(Math.sin(time * 5) * 2);
        break;
      case 'burrow':
        if (st === 'dig' || st === 'under' || st === 'rise') { drawDig(z, t, L, s); return true; }
        light(z.x - 2 * s, z.y - 19 * s, 14, '255,240,170', 0.35);   // lanterna
        break;
      case 'phases':
        if (z.crawl && z.type !== 'boneco') { L.rot = -1.25; L.pose = 'zattack'; L.phase = time * 9; }
        break;
      case 'bloat':
        if (st === 'fuse') {
          const k = Math.min(1, tt / t.bloat.fuse);
          L.scale = s * (1 + 0.18 * k + Math.sin(time * 30) * 0.02 * k);
          if (Math.sin(time * (8 + 22 * k)) > 0) L.flash = true;
          light(z.x, z.y - 10 * s, 20 + 20 * k, '255,80,40', 0.4 + 0.4 * k);
        }
        break;
      case 'weakspot':
        if (z.open) light(z.x - 1 * s, z.y - 9 * s, 16, '255,120,40', 0.6 + 0.3 * Math.sin(time * 14));
        break;
      case 'artillery':
        if (st === 'lob') { L.lean = z.told ? -2 : 0; light(z.x, z.y - 11 * s, 10, '150,255,80', z.told ? 0.6 : 0.25); }
        break;
      case 'segments': drawBoitata(z, L, s); return true;
      case 'dark':   // a lanterna (a luz que o entrega)
        if (!z.portrait) light(z.x - 7.5 * s, z.y - 9 * s - (z.lift || 0), 30 + Math.sin(time * 9) * 1.5, '255,210,120', 0.7);
        break;
      case 'raise':   // luz verde do orbe (mais forte quando vai lançar)
        if (!z.portrait) {
          light(z.x - 6 * s, z.y - 22 * s, z.told ? 26 : 14, '110,255,110', z.told ? 0.7 : 0.4);
          if (z.told && Math.random() < 0.5) parts.push({ x: z.x - 6 * s + rand(-3, 3), y: z.y - 22 * s + rand(-3, 3), vx: rand(-8, 8), vy: rand(-14, -4), life: 0.5, max: 0.5, c: [150, 255, 140], s: 1, glow: '110,255,110' });
        }
        if (st === 'raise') L.pose = z.told ? 'zattack' : 'stand';
        break;
      case 'illusion':
        if (z.fake) {   // cópia: pisca um brilho roxo de vez em quando
          const blink = Math.sin(time * 4 + z.id * 1.7) > 0.75;
          if (blink) { L.flash = false; L.alpha = 0.75; light(z.x, z.y - 10 * s, 12, '180,90,255', 0.5); }
          if (!z.portrait && Math.random() < 0.06) parts.push({ x: z.x + rand(-4, 4), y: z.y - rand(4, 20), vx: 0, vy: rand(-10, -4), life: 0.5, max: 0.5, c: [190, 120, 255], s: 1, a: 0.8 });
        }
        break;
      case 'saci': {   // redemoinho por cima (chegando ou sumindo); fumaça do cachimbo
        if (z.whirl) {
          const P = t.saci, f = Math.min(1, tt / P.whirl), k = st === 'arrive' ? 1 - f : f;
          L.alpha = 1 - k;
          if (L.alpha > 0.05) drawHuman(z.x, z.y, L);
          drawWhirl(z.x, z.y, s, Math.max(0.35, Math.sin(Math.min(1, f) * Math.PI) + 0.35));
          return true;
        }
        if (!z.portrait && Math.random() < 0.08) parts.push({ x: z.x - 6 * s, y: z.y - 18 * s, vx: rand(-4, 4), vy: rand(-10, -5), life: 0.9, max: 0.9, c: [200, 200, 200], s: 1, a: 0.5 });
        break;
      }
      case 'phantom': {   // flutua; translúcida quando intangível (e pisca pouco antes de voltar)
        const back = z.ghost && (z.pt || 0) >= t.phantom.fade - 0.6;
        L.alpha = z.ghost ? (back && Math.sin(time * 30) > 0 ? 0.6 : 0.22 + 0.06 * Math.sin(time * 5)) : 0.95;
        if (!z.portrait) {
          light(z.x, z.y - 10 * s, 18, '200,210,255', z.ghost ? 0.15 : 0.3);
          if (z.ghost && Math.random() < 0.3) parts.push({ x: z.x + rand(-5, 5), y: z.y - rand(2, 20), vx: rand(5, 15), vy: rand(-6, 2), life: 0.7, max: 0.7, c: [220, 225, 255], s: 1, a: 0.4 });
        }
        break;
      }
      case 'howl':
        if (st === 'howl') {
          L.pose = 'zattack';
          if (z.told) { L.lean = -1; light(z.x, z.y - 14 * s, 30, '200,120,255', 0.35 + 0.25 * Math.sin(time * 20)); }
        }
        light(z.x + 1, z.y - 14 * s, 6, '255,240,120', 0.4);   // olhos acesos
        break;
    }
    if (z.state === 'stun' || z.state === 'daze') { drawHuman(z.x, z.y - (z.lift || 0), L); stars(z.x, z.y - 19 * s - 2, 4); return true; }
    return false;
  }

  // Rolador enrolado: bola de placas girando
  function drawBall(z, L, s) {
    if (z.type === 'rena') {   // a Rena não vira bola: dispara de cabeça baixa, levantando neve
      L.charge = true; L.pose = 'zwalk'; L.phase = time * 9;
      drawHuman(z.x, z.y - (z.lift || 0), L);
      if (!z.portrait) { light(z.x - 13 * s, z.y - 15 * s, 14, '255,40,40', 0.6); if (Math.random() < 0.8) parts.push({ x: z.x + 6 * s, y: z.y - 1, vx: rand(10, 40), vy: rand(-18, -4), g: 60, life: 0.5, max: 0.5, c: pick([[236, 240, 248], [200, 210, 225]]), s: pick([1, 2]), a: 0.8 }); }
      return;
    }
    const r = 4.4 * s, cx = z.x, cy = z.y - r - (z.lift || 0);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-(z.spin || 0));
    circle(L.flash ? '#ffffff' : shade(L.skin, 0.75), 0, 0, r);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      rect(L.flash ? '#ffffff' : i % 2 ? [128, 100, 70] : [96, 74, 52], -r * 0.4, -r, r * 0.8, r * 0.5);
    }
    rect(L.eye, r * 0.2, -1, 1.5, 1.5);
    ctx.restore();
    if (z.state === 'roll' && Math.random() < 0.7) parts.push({ x: cx + r, y: z.y - 1, vx: rand(10, 40), vy: rand(-18, -4), g: 60, life: 0.5, max: 0.5, c: [150, 135, 110], s: pick([1, 2]), a: 0.7 });
  }

  // Escavador entrando e saindo da terra (só o que está acima do chão aparece) e o monte de terra andando
  function drawDig(z, t, L, s) {
    const B = t.burrow, tt = z.tt || 0;
    let sink = 1;
    if (z.state === 'dig') sink = Math.min(1, tt / B.dig);
    else if (z.state === 'rise') sink = 1 - Math.min(1, tt / B.rise);
    const ground = z.y + 0.5;
    if (Math.random() < 0.6) parts.push({ x: z.x + rand(-6, 6) * s / 1.8, y: ground - 1, vx: rand(-25, 25), vy: rand(-40, -10), g: 120, life: 0.6, max: 0.6, c: pick([[110, 90, 60], [90, 72, 48], [130, 110, 80]]), s: pick([1, 2]), floor: ground });
    // monte de terra
    rect([96, 78, 52], z.x - 6 * s / 1.8, ground - 2, 12 * s / 1.8, 2);
    rect([118, 98, 66], z.x - 4 * s / 1.8, ground - 3, 8 * s / 1.8, 1);
    if (sink >= 1) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(z.x - 30, ground - 80, 60, 80); ctx.clip();
    L.pose = 'zattack';
    drawHuman(z.x, z.y + sink * 21 * s, L);
    if (seasonK === 'natal') { rect(SNOWC(), 0, -12, 40, 1); rect(SNOWC(), 8, -19, 22, 1); }   // Natal: neve no capô e no teto
    ctx.restore();
  }

  // "!" piscando antes do ataque especial
  function bossMarks(z, t, s, top) {
    if (!Bosses.warn(z)) return;
    if (Math.sin(time * 16) < -0.2) return;
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#000'; ctx.fillText('!', z.x + 0.7, top - 4.3);
    ctx.fillStyle = '#ff4030'; ctx.fillText('!', z.x, top - 5);
  }

  // poças de ácido da Mãe-Cuspideira no pé do muro
  function drawPools() {
    const pools = S.horde.active && S.horde.pools;
    if (!pools || !pools.length) return;
    for (const p of pools) {
      const a = Math.min(1, p.t / 1.5);
      ctx.globalAlpha = 0.8 * a;
      ctx.fillStyle = T([90, 170, 40]);
      ctx.beginPath(); ctx.ellipse(WALL_X + 13, p.y, 8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
      rect([140, 220, 70], WALL_X + 9, p.y - 22, 1, 20);                    // ácido escorrendo no muro
      rect([110, 200, 50], WALL_X + 6, p.y - 14, 1, 12);
      if (Math.random() < 0.15) parts.push({ x: WALL_X + 9 + rand(-5, 8), y: p.y - 1, vx: rand(-3, 3), vy: rand(-14, -6), life: 0.6, max: 0.6, c: '#b0ff60', s: 1, glow: '150,255,80', a: 0.8 });
      light(WALL_X + 12, p.y - 2, 10, '150,255,80', 0.25 * a);
    }
    ctx.globalAlpha = 1;
  }

  // Boneco com skin (líder, vencedores do Hall da Fama e miniaturas): capa atrás, coroa por cima
  // ---- skins de pódio (regal: 1 ouro, 2 prata, 3 bronze): manto real, capa longa, coroa/tiara/louros, aura e brilhos
  const REGAL = {
    1: { m: [255, 206, 60], md: [170, 112, 16], hi: [255, 248, 200], robe: [128, 20, 36], trim: [255, 206, 60], gem: [230, 30, 70], glow: '255,205,80', sparks: 6, aura: 20 },
    2: { m: [214, 222, 238], md: [118, 128, 150], hi: [255, 255, 255], robe: [36, 52, 120], trim: [214, 222, 238], gem: [70, 160, 255], glow: '190,215,255', sparks: 3, aura: 14 },
    3: { m: [226, 146, 84], md: [128, 70, 32], hi: [255, 210, 160], robe: [28, 74, 52], trim: [226, 146, 84], gem: [60, 200, 120], glow: '235,150,90', sparks: 2, aura: 11 },
  };
  function drawRegal(x, y, look, o) {
    const T = REGAL[look.regal] || REGAL[3], n = look.regal, face = o.face || 1;
    // aura pulsando atrás (o ouro brilha mais e tem um halo no chão)
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
    light(x, y - 9, T.aura + pulse * 3, T.glow, 0.22 + 0.12 * pulse);
    if (n === 1) { ctx.fillStyle = `rgba(${T.glow},${0.18 + 0.1 * pulse})`; ctx.beginPath(); ctx.ellipse(x, y, 8, 2, 0, 0, Math.PI * 2); ctx.fill(); }
    // capa longa até o chão, balançando, com barra de metal na ponta
    const sway = Math.round(Math.sin(time * 1.8) * 1);
    const cx = x - 4 * face - (face < 0 ? 2 : 0);
    rect(T.robe, cx, y - 12, 3, 6);
    rect(T.robe, cx - face * (sway > 0 ? 1 : 0), y - 6, 3, 5);
    rect(shade(T.robe, 0.7), cx + (face > 0 ? 0 : 2), y - 12, 1, 11);
    rect(T.trim, cx - face * (sway > 0 ? 1 : 0), y - 2, 3, 1);
    // manto com detalhes em metal
    const body = (R, dy) => {
      R(T.m, -4, -11 + dy, 2, 2); R(T.m, 2, -11 + dy, 2, 2);            // ombreiras
      R(T.hi, -4, -11 + dy, 1, 1); R(T.hi, 2, -11 + dy, 1, 1);
      R(T.md, -3, -6 + dy, 6, 1); R(T.gem, 0, -6 + dy, 1, 1);            // cinto com fivela de pedra
      R(T.trim, -1, -10 + dy, 1, 4);                                    // faixa no peito
      if (n === 1) {                                                    // ouro: faixa diagonal e um sol no peito
        for (let i = 0; i < 5; i++) R(T.m, -3 + i, -11 + i + dy, 1, 1);
        R(T.hi, 1, -9 + dy, 1, 1); R(T.m, 0, -9 + dy, 1, 1); R(T.m, 2, -9 + dy, 1, 1); R(T.m, 1, -10 + dy, 1, 1); R(T.m, 1, -8 + dy, 1, 1);
      } else if (n === 2) R(T.hi, 1, -9 + dy, 1, 1);
    };
    const head = (R, dy, oo, hx) => {
      if (n === 1) {                                                    // coroa alta com 3 pontas e joias
        R(T.md, hx - 1, -18 + dy, 7, 1); R(T.m, hx - 1, -19 + dy, 7, 1);
        R(T.m, hx - 1, -21 + dy, 1, 2); R(T.m, hx + 2, -22 + dy, 1, 3); R(T.m, hx + 5, -21 + dy, 1, 2);
        R(T.m, hx + 1, -20 + dy, 1, 1); R(T.m, hx + 3, -20 + dy, 1, 1);
        R(T.hi, hx - 1, -22 + dy, 1, 1); R(T.hi, hx + 2, -23 + dy, 1, 1); R(T.hi, hx + 5, -22 + dy, 1, 1);
        R(T.gem, hx + 2, -19 + dy, 1, 1); R([70, 160, 255], hx, -19 + dy, 1, 1); R([70, 200, 120], hx + 4, -19 + dy, 1, 1);
      } else if (n === 2) {                                             // tiara de prata com uma pedra azul
        R(T.m, hx - 1, -18 + dy, 7, 1); R(T.m, hx + 1, -19 + dy, 3, 1); R(T.m, hx + 2, -20 + dy, 1, 1);
        R(T.gem, hx + 2, -19 + dy, 1, 1); R(T.hi, hx + 2, -21 + dy, 1, 1);
      } else {                                                          // coroa de louros de bronze
        for (let i = -1; i <= 5; i++) R(i % 2 ? T.m : T.md, hx + i, -18 + dy - (i === 2 ? 1 : 0), 1, 1);
        R(T.m, hx - 1, -16 + dy, 1, 1); R(T.md, hx - 1, -15 + dy, 1, 1); R(T.hi, hx + 2, -19 + dy, 1, 1);
      }
      if (oo.prevHead) oo.prevHead(R, dy, oo, hx);
    };
    drawHuman(x, y, { skin: [220, 180, 150], ...look, ...o, body, head, prevHead: look.head });
    // brilhos subindo em volta (o ouro também tem estrelas em cruz)
    for (let i = 0; i < T.sparks; i++) {
      const ph = (time * 0.45 + i / T.sparks) % 1, a = Math.sin(ph * Math.PI);
      const sx = Math.round(x + Math.sin(i * 2.3 + time * 0.9) * 7), sy = Math.round(y - 3 - ph * 22);
      ctx.globalAlpha = a;
      rect(T.hi, sx, sy, 1, 1);
      if (n === 1 && a > 0.6) { rect(T.m, sx - 1, sy, 1, 1); rect(T.m, sx + 1, sy, 1, 1); rect(T.m, sx, sy - 1, 1, 1); rect(T.m, sx, sy + 1, 1, 1); }
    }
    ctx.globalAlpha = 1;
  }

  function drawLook(x, y, look, o) {
    const face = o.face || 1;
    if (look.regal) return drawRegal(x, y, look, o);
    if (look.cape) rect(look.cape, x - 4 * face - (face < 0 ? 2 : 0), y - 11, 2, 7);
    drawHuman(x, y, { skin: [220, 180, 150], ...look, ...o });
    if (look.crown) {
      const cx = Math.round(x) + (face > 0 ? -2 : -3), cy = Math.round(y) - 19;
      rect([235, 190, 50], cx, cy, 5, 1);
      for (const dx of [0, 2, 4]) rect([235, 190, 50], cx + dx, cy - 1, 1, 1);
      rect([200, 40, 40], cx + 2, cy, 1, 1);
    }
  }
  const skinOfDiff = d => Object.values(LEADER_SKINS).find(s => s.diff === d) || LEADER_SKINS.padrao;

  // Vencedores (deste navegador e do Hall da Fama do site) passeiam na frente do abrigo com o nome em cima
  const HALL_X = [18, 46, 74], HALL_SPOTS = HALL_X.length, HALL_ROTATE = 30;
  function hallNpcs(ents) {
    const all = Profile.hall();
    if (!all.length) return;
    const start = all.length > HALL_SPOTS ? (Math.floor(time / HALL_ROTATE) * HALL_SPOTS) % all.length : 0;
    for (let i = 0; i < Math.min(HALL_SPOTS, all.length); i++) {
      const w = all[(start + i) % all.length], x = HALL_X[i], y = 165 + (i % 2) * 6;
      ents.push([y, () => {
        const face = Math.sin(time * 0.35 + i * 2.1) > 0 ? 1 : -1;
        // quem está no pódio AGORA aparece com a roupa de ouro, prata ou bronze (a coroa muda com o ranking)
        const pos = Podium.list(w.d).findIndex(e => e === w || (e.n === w.n && (!e.r || !w.r || e.r === w.r))) + 1;
        const regal = pos >= 1 && pos <= 3;
        drawLook(x, y, regal ? LEADER_SKINS['podio' + pos] : skinOfDiff(w.d), { pose: 'stand', face, phase: 0 });
        const gold = w.d === 'apocalipse';
        const ny = regal ? y - 25 : y - 21;
        ctx.font = '5px sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(w.n, x + 0.5, ny + 0.5, 26);
        ctx.fillStyle = regal ? ['#ffd040', '#dfe6f2', '#e8a070'][pos - 1] : gold ? '#ffd040' : '#efe6c0'; ctx.fillText(w.n, x, ny, 26);
      }]);
    }
  }

  // Bandeira de troféu no telhado, na cor da maior dificuldade vencida
  function drawTrophy() {
    const tr = Profile.get().trophy;
    if (tr < 0) return;
    const d = DIFFS[DIFF_ORDER[tr]], wv = Math.round(Math.sin(time * 3));
    rect([60, 60, 60], 6, 84, 1, 15);
    rect(d.color, 7, 84 + wv * 0.5, 8, 5);
    rect([255, 224, 102], 10, 85 + wv * 0.5, 2, 2);
  }

  // Miniatura de uma skin num canvas qualquer (menu e configurações)
  // bust: só cabeça e tronco, maior (retrato dos heróis de campo)
  function portrait(c, look, bust) {
    const oc = ctx, on = night;
    ctx = c.getContext('2d'); night = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = false;
    const k = Math.max(1, Math.floor(c.height / (bust ? 15 : 24)));
    ctx.setTransform(k, 0, 0, k, Math.round((c.width - Math.floor(c.width / k) * k) / 2), bust ? Math.round(c.height - 18 * k) : 0);
    drawLook(Math.floor(c.width / k / 2), 22, look, { pose: 'stand', face: 1, phase: 0 });
    ctx = oc; night = on;
  }

  function drawHero(h, x, y) {
    // capa na cor da classe + visual próprio de cada herói
    drawLook(x, y, Endgame.heroLook(h.key), { pose: S.horde.active ? 'aim' : 'stand', face: 1, phase: 0 });
    const b = Math.sin(time * 3 + h.id) * 0.8;
    ctx.fillStyle = '#ffe066'; ctx.font = '6px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('★', x, y - 19 + b);
  }

  // Corpos e sangue: durante a horda tudo fica no chão. No fim de cada onda a maioria some em poucos segundos
  // e só alguns corpos e manchas, sorteados, ficam marcados no cenário até o fim da onda seguinte,
  // quando dão lugar a outros sorteados dela. Passando do limite na horda, os mais antigos desbotam.
  const MARKS = { corpses: 40, keep: [4, 5], keepBlood: [5, 8], quick: [1.2, 4], blood: 90, fadeOut: 2 };
  const sample = (list, n) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
  const fade = c => Math.max(0, Math.min(1, (c.life - c.t) / MARKS.fadeOut));
  const retire = o => { o.life = Math.min(o.life, o.t + MARKS.fadeOut); };   // começa a desbotar agora
  // mancha de sangue gravada no chão
  function stain(x, y, w) {
    if (!gore()) return;
    decals.push({ x, y, w, life: Infinity });
    const live = decals.filter(d => !d.c && !d.kept && d.life === Infinity);
    for (let i = 0; i < live.length - MARKS.blood; i++) live[i].life = MARKS.fadeOut;
  }
  // faixas do boneco (coordenadas locais, pés em 0): cabeça, tronco, pernas
  const PART = { head: [-19, -11, -15], torso: [-12, -5, -8.5], legs: [-5, 1, -2.5], upper: [-19, -5, -11], body: [-11, 1, -5] };
  const pieces = [], blasts = [];

  // Escolhe como o zumbi morre: cai para trás, cai de cara, perde a cabeça, parte ao meio ou se despedaça
  function dismember(d, look) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const nearBlast = blasts.some(b => time - b.t < 0.25 && Math.abs(b.x - d.x) < b.r && Math.abs(b.y - d.y) < b.r);
    let kind;
    if (!gore()) kind = Math.random() < 0.7 ? 'fall' : 'forward';
    else if (nearBlast || d.src === 'air' || d.src === 'explode') kind = 'gib';
    else if (ZTYPES[d.type].boss) kind = Math.random() < 0.5 ? 'fall' : 'split';
    else {
      const r = Math.random();
      kind = r < 0.35 ? 'fall' : r < 0.5 ? 'forward' : r < 0.7 ? 'headless' : r < 0.87 ? 'split' : 'gib';
    }
    const c = { x: d.x, y: d.y, t: 0, life: Infinity, look, kind, dir, spurt: 0 };
    const s = look.scale || 1, cnt = Settings.get('reduceFx') ? 0.5 : 1;
    const part = (name, vx, vy, vr) => {
      const [a, b, cy] = PART[name];
      pieces.push({ x: d.x, y: d.y + cy * s, cy, clip: [a, b], look, vx, vy, vr, rot: 0, floor: d.y - rand(0, 3) - (b - a) * s * 0.25, t: 0, life: Infinity, rest: false });
      if (pieces.length > 160) pieces.shift();
    };
    if (kind === 'headless') {
      part('head', rand(-15, 45), rand(-75, -40), rand(-14, 14));
      c.spurt = 0.9;
    } else if (kind === 'split') {
      part('upper', dir * rand(10, 30), rand(-45, -25), dir * rand(3, 7));
      c.spurt = 0.7;
    } else if (kind === 'gib') {
      part('head', rand(-50, 50), rand(-110, -60), rand(-16, 16));
      part('torso', rand(-35, 35), rand(-70, -35), rand(-10, 10));
      part('legs', rand(-25, 25), rand(-45, -20), rand(-8, 8));
      for (let i = 0; i < 8 * cnt; i++) pieces.push({ chunk: true, x: d.x + rand(-3, 3), y: d.y - rand(4, 14) * s, vx: rand(-70, 70), vy: rand(-110, -30),
        w: pick([1, 2, 2]), h: pick([1, 1, 2]), c: pick([look.skin, look.shirt, look.pants, [130, 16, 16], [100, 10, 10]]), floor: d.y - rand(-2, 4), t: 0, life: Infinity, rest: false });
      blood(d.x, d.y - 10, 22 * cnt, d.y + 2);
      stain(d.x, d.y + 1, rand(9, 14));
    }
    if (kind !== 'gib') corpses.push(c);
  }

  function drawCorpse(c) {
    const k = Math.min(1, c.t / 0.35), a = fade(c);
    const o = { ...c.look, pose: 'zwalk', phase: 0, alpha: a };
    if (c.kind === 'forward') o.rot = -k * Math.PI / 2 * 0.95;
    else if (c.kind === 'split') {
      // as pernas ficam de pé um instante e depois tombam
      const kl = Math.min(1, Math.max(0, (c.t - 0.45) / 0.3));
      Object.assign(o, { clip: PART.legs.slice(0, 2), rot: kl * Math.PI / 2 * c.dir });
    } else if (c.kind === 'headless') {
      const kh = Math.min(1, Math.max(0, (c.t - 0.25) / 0.4));
      Object.assign(o, { clip: PART.body.slice(0, 2), rot: kh * Math.PI / 2 * c.dir });
    } else o.rot = k * Math.PI / 2;
    drawHuman(c.x, c.y, o);
  }

  function drawPiece(p) {
    const a = fade(p);
    if (p.chunk) { ctx.globalAlpha = a; rect(p.c, p.x, p.y, p.w, p.h); ctx.globalAlpha = 1; return; }
    drawHuman(p.x, p.y, { ...p.look, pose: 'zwalk', phase: 0, rot: p.rot, clip: p.clip, oy: -p.cy, alpha: a });
  }

  // física simples das partes soltas e sangue jorrando dos cortes
  function updateGore(dt) {
    for (const p of pieces) {
      p.t += dt;
      if (p.rest) continue;
      p.vy += 230 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (!p.chunk) p.rot += p.vr * dt;
      if (p.y >= p.floor) {
        p.y = p.floor;
        if (Math.abs(p.vy) > 60 && !p.bounced) { p.vy *= -0.3; p.vx *= 0.5; p.vr = (p.vr || 0) * 0.4; p.bounced = true; }
        else { p.rest = true; if (!p.chunk) p.rot = Math.round(p.rot / (Math.PI / 2)) * (Math.PI / 2) + rand(-0.2, 0.2); }
        if (!p.chunk && p.rest) stain(p.x, p.y + 2, rand(2, 4));
      }
    }
    prune(pieces, p => p.t < p.life);
    for (const c of corpses) {
      if (!(c.spurt > 0)) continue;
      c.spurt -= dt;
      if (!gore() || Math.random() > dt * 30) continue;
      // jorro saindo do pescoço ou da cintura, acompanhando a rotação do corpo
      const s = c.look.scale || 1, ny = (c.kind === 'split' ? -5 : -11) * s;
      const r = c.kind === 'split' ? Math.min(1, Math.max(0, (c.t - 0.45) / 0.3)) * Math.PI / 2 * c.dir : Math.min(1, Math.max(0, (c.t - 0.25) / 0.4)) * Math.PI / 2 * c.dir;
      const nx = c.x - Math.sin(r) * ny, nyw = c.y + Math.cos(r) * ny;
      parts.push({ x: nx, y: nyw, vx: rand(-15, 15) + Math.sin(r) * 30, vy: rand(-55, -25), g: 140, life: 0.6, max: 0.6, c: pick([[150, 20, 20], [110, 10, 10]]), s: 1, floor: c.y + 1 });
    }
  }

  function drawPerson(p) {
    drawHuman(p.x, p.y, p);
    if (p.muzzle > 0 && p.pose === 'aim') { rect('#fff4b0', p.x + 9, p.y - 12, 3, 3); light(p.x + 10, p.y - 11, 12, '255,220,120', 0.7); }
  }

  function drawEffects() {
    for (const t of tracers) {
      const a = Math.min(1, t.life / (t.max || 0.07));
      // traçante grosso (Rifle .50): um halo largo por baixo e o miolo branco
      if (t.w) { ctx.strokeStyle = `rgba(${t.glow || t.c},${0.35 * a})`; ctx.lineWidth = t.w * 2.6; ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke(); }
      ctx.strokeStyle = `rgba(${t.c},${a})`;
      ctx.lineWidth = t.w || 0.7;
      ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke();
    }
    for (const p of parts) {
      ctx.globalAlpha = p.solid ? 1 : Math.max(0, p.life / p.max) * (p.a ?? 1);
      rect(p.c, p.x, p.y, p.s, p.s);
      if (p.glow) light(p.x + 1, p.y + 1, 7, p.glow, 0.5);
    }
    for (const f of flashes) light(f.x, f.y, f.r, f.c, f.a * f.life / f.max);
    ctx.globalAlpha = 1;
    if (typeof WSkins !== 'undefined') WSkins.drawFx(ctx);   // efeitos das skins de arma
  }

  // granada em arco; foguete em linha reta com rastro de fumaça
  function drawProjectiles() {
    for (const p of Weapons.projectiles) {
      const f = Math.min(1, p.t / p.dur);
      const x = p.x0 + (p.x - p.x0) * f;
      const y = p.y0 + (p.y - p.y0) * f - (p.rocket ? 0 : Math.sin(f * Math.PI) * 28);
      if (p.rocket) {
        const lk = typeof WSkins !== 'undefined' ? WSkins.projLook(p.k) : null;   // foguete com skin: cores e rastro próprios
        rect(lk ? lk.look[0] : [200, 200, 190], x - 3, y - 1, 6, 2); rect(lk ? lk.look[1] : [220, 60, 40], x + 3, y - 1, 2, 2);
        light(x - 3, y, 10, '255,160,60', 0.6);
        if (lk) WSkins.trail(p.k, x - 4, y);
        else if (Math.random() < 0.8) parts.push({ x: x - 4, y, vx: rand(-10, 0), vy: rand(-6, 6), life: 0.6, max: 0.6, c: [170, 170, 170], s: 2, a: 0.5 });
      } else {
        const lk = typeof WSkins !== 'undefined' ? WSkins.projLook(p.k) : null;   // granada com skin
        rect(lk ? lk.cols[0] : [60, 70, 50], x - 1.5, y - 1.5, 3, 3);
        if (lk) { rect(lk.cols[1], x - 0.5, y - 1.5, 1, 1); WSkins.trail(p.k, x - 1, y); }
      }
    }
  }

  // mira do jogador durante a horda
  // Celular (sem mouse, a mira só aparece depois do toque): na horda, a linha do alcance e a munição do pente ficam
  // sempre à vista. A área fora do alcance escurece um pouco, e em cima do líder aparecem as balas do pente
  // (ou a barra, em pentes grandes) e o arco azul da recarga.
  function drawMobileAim() {
    if (!S.horde.active || paused || typeof Mobile === 'undefined' || !Mobile.on()) return;
    const k = Weapons.current(), st = Weapons.stat(k), w = LWEAPONS[k], far = Weapons.reach(k), R_ = S.reload, a = Weapons.ammoOf(k);
    ctx.save();
    worldT();
    ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect(far, 138, W - far, 60);
    ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 0.8; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(far, 136); ctx.lineTo(far, 198); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText('alcance', far + 0.5, 133.5);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillText('alcance', far, 133);
    // munição do pente em cima do líder
    const t = gunTip(), cx = t.x - 4, cy = t.y - 15;
    if (w.heat) {
      // metralhadora: barra de calor no lugar das balas
      const hv = S.heatLock > 0 ? 1 : S.heat || 0;
      rect('#000', cx - 12.5, cy - 2, 25, 4); rect('#3a2a22', cx - 12, cy - 1.5, 24, 3); rect(S.heatLock > 0 ? '#ff4030' : hv > 0.7 ? '#ff8040' : '#ffd060', cx - 12, cy - 1.5, Math.round(24 * hv), 3);
      if (S.heatLock > 0) { ctx.fillStyle = 'rgba(255,120,80,1)'; ctx.fillText('superaquecida', cx, cy - 6); }
    } else if (R_) {
      const f = 1 - R_.t / R_.dur;
      ctx.strokeStyle = 'rgba(40,60,90,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(150,190,255,1)'; ctx.beginPath(); ctx.arc(cx, cy, 4.5, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(170,205,255,1)'; ctx.fillText('recarregando', cx, cy - 7);
    } else {
      const mag = st.mag, dry = a < 1;
      if (mag <= 10) {
        const gap = 3, x0 = cx - (mag * gap) / 2;
        for (let i = 0; i < mag; i++) { rect('#000', x0 + i * gap - 0.5, cy - 2.5, 3, 5); rect(i < a ? '#ffd870' : '#4a4436', x0 + i * gap, cy - 2, 2, 4); }
      } else {
        rect('#000', cx - 12.5, cy - 2, 25, 4); rect('#4a4436', cx - 12, cy - 1.5, 24, 3); rect('#ffd870', cx - 12, cy - 1.5, Math.round(24 * a / mag), 3);
      }
      if (dry) { ctx.fillStyle = 'rgba(255,120,100,1)'; ctx.fillText(w.special ? `sem ${SPECIAL_AMMO[w.special].plural}` : 'sem munição', cx, cy - 6); }
    }
    ctx.restore();
  }

  function drawReticle() {
    if (!S.horde.active || !ptr.in || paused) return;
    const k = Weapons.current(), w = LWEAPONS[k], st = Weapons.stat(k);
    const far = Weapons.reach(k), out = ptr.x > far + 4, R_ = S.reload;
    const dry = w.heat ? S.heatLock > 0 || S.res.municao < st.use : Weapons.ammoOf(k) < 1 && !R_;
    const r = Math.max(4, st.spread * 1.2, w.radius ? st.radius * 0.6 : 0);
    const col = dry || out ? '255,90,80' : R_ ? '150,190,255' : S.clickCd > 0 ? '255,220,120' : '255,255,255';
    ctx.save();
    worldT();
    // limite do alcance da arma: linha tracejada no chão
    ctx.strokeStyle = out ? 'rgba(255,90,80,0.55)' : 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.7;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(far, 138); ctx.lineTo(far, 198); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
    if (out) { ctx.fillStyle = 'rgba(255,120,100,0.95)'; ctx.fillText('fora de alcance', ptr.x, ptr.y - r - 5); }
    else if (R_) { ctx.fillStyle = 'rgba(170,205,255,0.95)'; ctx.fillText('recarregando...', ptr.x, ptr.y - r - 9); }
    else if (dry) { ctx.fillStyle = 'rgba(255,120,100,0.95)'; ctx.fillText(w.heat && S.heatLock > 0 ? 'superaquecida' : w.special ? `sem ${SPECIAL_AMMO[w.special].plural}` : w.ammoRes ? `sem ${RES[w.ammoRes].nome.toLowerCase()}` : 'sem munição no abrigo', ptr.x, ptr.y - r - 5); }
    else if (w.heat && S.heat > 0.05) { ctx.fillStyle = `rgba(255,${Math.round(220 - 140 * S.heat)},80,0.95)`; ctx.fillText(`🌡️ ${Math.round(S.heat * 100)}%`, ptr.x, ptr.y - r - 5); }
    ctx.strokeStyle = `rgba(${col},0.9)`; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(ptr.x, ptr.y, r, 0, 7); ctx.stroke();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.beginPath(); ctx.moveTo(ptr.x + dx * (r - 2), ptr.y + dy * (r - 2)); ctx.lineTo(ptr.x + dx * (r + 3), ptr.y + dy * (r + 3)); ctx.stroke();
    }
    ctx.fillStyle = `rgba(${col},1)`; ctx.fillRect(ptr.x - 0.5, ptr.y - 0.5, 1, 1);
    // recarga do pente: arco azul que se completa
    if (R_) {
      ctx.strokeStyle = 'rgba(150,190,255,0.95)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(ptr.x, ptr.y, r + 5, -Math.PI / 2, -Math.PI / 2 + (1 - R_.t / R_.dur) * Math.PI * 2); ctx.stroke();
    } else if (S.clickCd > 0 && st.cd > 0.3) {
      ctx.strokeStyle = 'rgba(255,220,120,0.9)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(ptr.x, ptr.y, r + 4, -Math.PI / 2, -Math.PI / 2 + (1 - S.clickCd / st.cd) * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // Senhor do Breu: a noite escurece de verdade (entra devagar e some na hora em que ele cai)
  let breuK = 0, breuCv = null;
  function drawBreu() {
    const b = S.horde.active && S.horde.zs ? S.horde.zs.find(z => !z.dead && ZTYPES[z.type].ai === 'dark') : null;
    breuK = b ? Math.min(1, breuK + 0.02) : Math.max(0, breuK - 0.08);
    if (breuK <= 0) return;
    if (!breuCv) { breuCv = document.createElement('canvas'); breuCv.width = W; breuCv.height = H; }
    const g = breuCv.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.fillStyle = `rgba(3,3,9,${0.8 * breuK})`; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out';
    const lit = WALL_X + 13 + (b ? ZTYPES[b.type].dark.lit : 45);
    const lg = g.createLinearGradient(lit - 25, 0, lit + 20, 0);                 // o abrigo e a frente do muro (tochas)
    lg.addColorStop(0, 'rgba(0,0,0,1)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.fillRect(0, 0, lit + 20, H);
    if (b) {                                                                     // em volta da lanterna
      const s = zsc(b), lx = b.x - 7.5 * s, ly = b.y - 9 * s - (b.lift || 0), r = 34 + Math.sin(time * 9) * 1.5;
      const rg = g.createRadialGradient(lx, ly, 0, lx, ly, r);
      rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.6, 'rgba(0,0,0,0.8)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(lx - r, ly - r, r * 2, r * 2);
    }
    for (const l of lights) {                                                    // outras luzes (fogo, explosões) abrem um pouco o breu
      if (l.r < 12) continue;
      const rg = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      rg.addColorStop(0, `rgba(0,0,0,${Math.min(1, l.a)})`); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(breuCv, 0, 0);
  }

  function drawLights() {
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      g.addColorStop(0, `rgba(${l.c},${l.a})`); g.addColorStop(1, `rgba(${l.c},0)`);
      ctx.fillStyle = g; ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    lights.length = 0;
  }

  // balão com o nome em cima e a frase quebrada em linhas
  function drawBubbles() {
    for (const b of bubbles) {
      const p = b.p && !b.p.hidden && people.includes(b.p) ? b.p : null;
      const x = p ? p.x : 46, y = p ? p.y - 22 : 128;
      ctx.font = '6px sans-serif';
      const words = b.text.split(' '), lines = [];
      let cur = '';
      for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > 92 && cur) { lines.push(cur); cur = w; } else cur = t; }
      if (cur) lines.push(cur);
      ctx.font = 'bold 6px sans-serif';
      const wName = ctx.measureText(b.name).width;
      ctx.font = '6px sans-serif';
      const w = Math.min(100, Math.max(wName, ...lines.map(l => ctx.measureText(l).width))) + 8, h = 9 + lines.length * 7;
      const bx = Math.round(Math.max(2, Math.min(W - w - 2, x - w / 2))), by = Math.round(Math.max(2, y - h));
      ctx.globalAlpha = Math.min(1, b.life / 0.5, (b.max - b.life) / 0.25);
      ctx.fillStyle = 'rgba(250,246,232,0.95)'; ctx.fillRect(bx, by, w, h);
      ctx.fillStyle = 'rgba(40,34,26,0.9)'; ctx.fillRect(bx, by, w, 1); ctx.fillRect(bx, by + h - 1, w, 1); ctx.fillRect(bx, by, 1, h); ctx.fillRect(bx + w - 1, by, 1, h);
      const tx = Math.round(Math.max(bx + 3, Math.min(bx + w - 5, x)));
      ctx.fillStyle = 'rgba(250,246,232,0.95)'; ctx.fillRect(tx - 1, by + h, 3, 2); ctx.fillRect(tx, by + h + 2, 1, 1);
      ctx.textAlign = 'left';
      ctx.font = 'bold 6px sans-serif'; ctx.fillStyle = '#7a3a1a'; ctx.fillText(b.name, bx + 4, by + 7);
      ctx.font = '6px sans-serif'; ctx.fillStyle = '#2a241c';
      lines.forEach((l, i) => ctx.fillText(l, bx + 4, by + 14 + i * 7));
    }
    ctx.globalAlpha = 1;
  }
  function drawTexts() {
    drawBubbles();
    ctx.textAlign = 'center';
    for (const t of texts) {
      ctx.font = t.big ? 'bold 11px sans-serif' : 'bold 8px sans-serif';
      ctx.globalAlpha = Math.min(1, t.life / 0.4);
      // números e avisos que sobem: o emoji sai quando a palavra já está escrita (fica colado em número)
      const tt = t.pt ?? (t.pt = plainIcons(t.t));
      ctx.fillStyle = '#000'; ctx.fillText(tt, t.x + 0.6, t.y + 0.6);
      ctx.fillStyle = t.c; ctx.fillText(tt, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHUD() {
    const Hd = S.horde;
    ctx.textAlign = 'left';
    // a contagem da horda fica no painel de defesa, embaixo do cenário; aqui só os boosts ativos
    const B = S.meta.boosts;
    let bx = 4;
    for (const [on, label, bg, fg] of [
      [B.prod > 0, `⚡ 2x ${fmtClock(B.prod)}`, 'rgba(90,75,10,0.75)', '#ffe066'],
      [B.furia > 0, `🔥 Fúria ${fmtClock(B.furia)}`, 'rgba(100,30,15,0.75)', '#ff8a5a'],
      [S.mourn > 0, `🕯️ Luto ${fmtClock(S.mourn)}`, 'rgba(40,40,60,0.75)', '#c8c8e0'],
      [hurt() > 0, `🤕 ${hurt()} ferido(s)`, 'rgba(80,25,20,0.75)', '#f0a090'],
    ]) {
      if (!on) continue;
      ctx.font = 'bold 8px sans-serif';
      const bw = ctx.measureText(label).width + 8;
      ctx.fillStyle = bg; ctx.fillRect(bx, 4, bw, 12);
      ctx.fillStyle = fg; ctx.fillText(label, bx + 4, 13);
      bx += bw + 4;
    }

    ctx.textAlign = 'right'; ctx.font = 'bold 8px sans-serif';
    // dica de tiro só nas 2 primeiras ondas do jogador (melhor onda de todas as cidades, não volta ao evacuar)
    if (Hd.active && ((S.meta.stats && S.meta.stats.bestWave) || 0) < 2) {
      ctx.fillStyle = '#ffd070'; ctx.fillText(Mobile.on() ? '🎯 Toque nos zumbis para atirar · armas na coluna ao lado' : '🎯 Mire e clique para atirar · clique numa arma para trocar', W - 6, 14);
    }
  }

  // "⚠ INVESTIDA EM 7s": antes de uma onda perigosa e antes da massa da Investida
  function drawAlert() {
    const Hd = S.horde;
    let label = null, secs = 0;
    if (!Hd.active && S.pending !== undefined && S.waveTimer <= WARN_TIME) {
      const dg = Endgame.danger(S.pending, S.wave);
      if (dg) { label = `${dg.icon} ${dg.nome.toUpperCase()}`; secs = S.waveTimer; }
    } else if (Hd.active && Hd.rush && Hd.rushT <= 8) { label = '⚠️ INVESTIDA'; secs = Hd.rushT; }
    if (!label) return;
    const pulse = 0.65 + 0.35 * Math.abs(Math.sin(time * 6));
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(120,10,10,${0.45 * pulse})`; ctx.fillRect(W / 2 - 110, 26, 220, 26);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillText(`🚨 ${label} EM ${Math.ceil(secs)}s`, W / 2 + 1, 44);
    ctx.fillStyle = `rgba(255,${Math.round(120 + 100 * pulse)},90,1)`; ctx.fillText(`🚨 ${label} EM ${Math.ceil(secs)}s`, W / 2, 43);
  }

  function drawBanner() {
    if (!banner) return;
    const a = Math.max(0, Math.min(1, (banner.max - banner.life) / 0.3, banner.life / 0.6));
    ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.font = 'bold 26px sans-serif';
    // faixas: sem emoji (no cenário apareceria o do sistema, que destoa do pixel), o texto grande já diz tudo
    const bt = banner.pt ?? (banner.pt = plainIcons(banner.t)), bs = banner.ps ?? (banner.ps = plainIcons(banner.sub));
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillText(bt, W / 2 + 1.5, 72 + 1.5);
    ctx.fillStyle = banner.c; ctx.fillText(bt, W / 2, 72);
    ctx.font = 'bold 10px sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillText(bs, W / 2 + 1, 89);
    ctx.fillStyle = '#f2eee0'; ctx.fillText(bs, W / 2, 88);
    ctx.globalAlpha = 1;
  }

  function resize() {
    const r = cv.getBoundingClientRect();
    if (!r.width) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round((r.height || r.width * H / W) * dpr);
    // a altura manda na escala; a largura que passar de 480×200 vira cenário extra à esquerda (EX)
    scale = cv.height / H;
    if (cv.width / scale < W) { scale = cv.width / W; EX = 0; }
    else EX = Math.floor(cv.width / scale - W);
  }

  // o que os pets (js/pets.js) usam da cena
  const petApi = { rect, FIRE, WALL_X, time: () => time, say: (x, y, t, c) => texts.push({ x, y, t, c, life: 1 }) };

  // ---------- passar o mouse num sobrevivente (de dia): nome, função, talento e uma história curta ----------
  const JOBNAME = { forrageiro: 'Forrageiro', coletor: 'Coletor', armeiro: 'Armeiro', guarda: 'Guarda', medico: 'Médico', cientista: 'Cientista', ocioso: 'Sem função', ferido: 'Ferido' };
  let tipEl = null, tipWho = null;
  function personTip(e) {
    if (!tipEl) {
      tipEl = document.createElement('div'); tipEl.className = 'person-tip hidden';
      cv.parentNode.appendChild(tipEl);
    }
    const hide = () => { tipEl.classList.add('hidden'); tipWho = null; cv.classList.remove('over-person'); };
    if (!e || S.horde.active || paused || typeof Honored === 'undefined') return hide();
    assignNames();
    const pet = Pets.at(ptr.x, ptr.y);
    if (pet) {
      cv.classList.add('over-person');
      tipWho = null;
      tipEl.innerHTML = Pets.tipHtml(pet);
      const r = cv.getBoundingClientRect(), pr = cv.parentNode.getBoundingClientRect();
      tipEl.style.left = Math.min(e.clientX - pr.left + 14, pr.width - 250) + 'px';
      tipEl.style.top = Math.min(e.clientY - pr.top + 14, r.bottom - pr.top - 10) + 'px';
      tipEl.classList.remove('hidden');
      return;
    }
    const p = people.filter(q => !q.hidden && q.who && Math.abs(ptr.x - q.x) <= 4 && ptr.y >= q.y - 20 && ptr.y <= q.y + 1).sort((a, b) => b.y - a.y)[0];
    if (!p) return hide();
    cv.classList.add('over-person');
    if (tipWho !== p.who) {
      tipWho = p.who;
      const t = TRAITS[S.traits[p.who]], h = Honored.byName(p.who);
      tipEl.innerHTML = `<b>${h ? '💬 ' : ''}${escHtml(p.who)}</b><small>${JOBNAME[p.job] || ''}${t ? ` · ${t.icon} ${t.nome}` : ''}</small>
        ${h && h.frases && h.frases.length ? `<q>${escHtml(h.frases[0])}</q>` : ''}<p>${Honored.bio(p.who)}</p>`;
    }
    const r = cv.getBoundingClientRect(), pr = cv.parentNode.getBoundingClientRect();
    const left = e.clientX - pr.left + 14, top = e.clientY - pr.top + 14;
    tipEl.style.left = Math.min(left, pr.width - 250) + 'px';
    tipEl.style.top = Math.min(top, r.bottom - pr.top - 10) + 'px';
    tipEl.classList.remove('hidden');
  }

  // quanto de noite deve estar agora: horda ativa = noite; escurece nos últimos 25s antes dela e amanhece nos 10s depois
  // (o relógio pode passar do intervalo: hordas resolvidas offline somam o tempo que sobrou; aí é dia claro, nunca "mais que noite")
  function nightTarget() {
    const wt = S.waveTimer, wi = waveInterval();
    const t = S.horde.active ? 1
      : wt < 25 ? (25 - wt) / 25
      : S.wave > 1 && wt > wi - 10 && wt <= wi ? (wt - (wi - 10)) / 10
      : 0;
    return Math.max(0, Math.min(1, t));
  }
  let inited = false;
  function init(canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
    resize();
    // Continuar (de novo, sem recarregar a página): a cena começa já na luz certa, sem a noite e os efeitos da partida anterior
    { const t0 = nightTarget(); night = Number.isFinite(t0) ? t0 : 0; } breuK = 0; shake = 0; redFlash = 0; banner = null;
    heroFx.length = 0; fireworks.length = 0; parts.length = 0; flashes.length = 0; texts.length = 0; tracers.length = 0; later.length = 0;
    if (inited) return;   // o observador e o ouvinte de eventos só uma vez (antes, cada Continuar duplicava)
    inited = true;
    new ResizeObserver(resize).observe(cv);
    listeners.push(on);

    // Mira: de noite o clique atira no ponto mirado (segurar dispara as armas automáticas).
    // De dia o cenário não faz nada: vasculhar fica no botão.
    const toLocal = e => { const r = cv.getBoundingClientRect(); ptr.x = (e.clientX - r.left) / r.width * (cv.width / scale) - EX; ptr.y = (e.clientY - r.top) / r.height * (cv.height / scale); };
    cv.addEventListener('pointermove', e => { toLocal(e); ptr.in = true; personTip(e); });
    cv.addEventListener('pointerleave', () => personTip(null));
    cv.addEventListener('pointerleave', () => { ptr.in = false; ptr.down = false; });
    cv.addEventListener('pointerup', () => { ptr.down = false; });
    cv.addEventListener('pointercancel', () => { ptr.down = false; });
    cv.addEventListener('pointerdown', e => {
      toLocal(e); ptr.in = true;
      if (paused) return;
      if (S.horde.active && Airdrop.click(ptr.x, ptr.y)) return;   // clique na caixa do airdrop
      if (S.horde.active) { ptr.down = true; Weapons.fire(ptr.x, ptr.y); return; }
      if (Pets.click(ptr.x, ptr.y, petApi)) { personTip(e); return; }   // carinho num pet
      if (heliHit(ptr.x, ptr.y)) { Heli.board(); return; }              // embarcar no helicóptero
      if (!dayHintT) { texts.push({ x: ptr.x, y: ptr.y, t: 'Use o botão 🔍 Vasculhar', c: '#ece6d0', life: 1.2 }); dayHintT = 1.5; }
    });
    cv.addEventListener('wheel', e => {
      if (!S.horde.active) return;
      e.preventDefault();
      Weapons.cycle(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
  }

  // Pequenos acontecimentos aleatórios: vidro quebrando, entulho caindo, metal batendo...
  let ambienceT = 6;
  function ambienceEvent() {
    if (!dtAlive) return;
    const kinds = ['glass', 'glass', 'debris', 'debris', 'metal', 'creak', 'alarm'];
    if (night > 0.4) kinds.push('shot', 'shot');
    const kind = pick(kinds);
    const b = pick(city.near.filter(x => x.x > 60));
    const x = b.x + rand(2, b.w - 2), top = GY - b.h + Math.max(...b.jag) + 2;
    if (kind === 'glass') {
      // cacos brilhando caindo de uma janela
      const y = top + rand(4, Math.max(6, b.h - 14));
      for (let i = 0; i < 6; i++) parts.push({ x, y, vx: rand(-8, 8), vy: rand(-6, 4), g: 120, life: rand(0.5, 0.9), max: 0.9, c: pick(['#cfe8ff', '#ffffff', '#9fc4e0']), s: 1, floor: GY });
    } else if (kind === 'debris') {
      for (let i = 0; i < 7; i++) parts.push({ x: x + rand(-3, 3), y: top, vx: rand(-6, 6), vy: rand(-4, 2), g: 140, life: rand(0.8, 1.3), max: 1.3, c: pick([[110, 100, 90], [80, 76, 70]]), s: pick([1, 1, 2]), floor: GY });
      for (let i = 0; i < 4; i++) parts.push({ x: x + rand(-4, 4), y: GY - 2, vx: rand(-8, 8), vy: rand(-6, -2), life: rand(1, 1.6), max: 1.6, c: [120, 112, 100], s: 2, a: 0.3, delay: 0.6 });
    }
    emit('ambience', { kind, x });
  }
  let dtAlive = false;

  function update(dt) {
    dtAlive = dt > 0;
    time += dt;
    dayHintT = Math.max(0, dayHintT - dt);
    // a mira desenhada só vale na horda, sobre o cenário e sem pausa; no resto, a luva (CSS)
    if (cv) cv.classList.toggle('aiming', S.horde.active && ptr.in && !paused);
    if (ptr.down && S.horde.active && dt > 0 && Weapons.isAuto()) Weapons.fire(ptr.x, ptr.y);
    // zumbis em chamas soltam fogo
    if (S.horde.zs) for (const z of S.horde.zs) if (z.burn > 0 && Math.random() < dt * 14)
      parts.push({ x: z.x + rand(-3, 3), y: z.y - rand(4, 16), vx: rand(-4, 4), vy: rand(-22, -10), life: 0.4, max: 0.4, c: pick(['#ffd040', '#ff8a20']), s: 1, glow: '255,140,40' });
    const Hd = S.horde;
    { const t0 = nightTarget(); if (Number.isFinite(t0)) night += (t0 - night) * Math.min(1, dt * 1.5); if (!Number.isFinite(night)) night = 0; }

    shake = Math.max(0, shake - dt * 12);
    redFlash = Math.max(0, redFlash - dt);
    wallJolt = Math.max(0, wallJolt - dt);
    leaderMuzzle = Math.max(0, leaderMuzzle - dt);
    champMuzzle = Math.max(0, champMuzzle - dt);
    leaderSwap = Math.max(0, leaderSwap - dt);
    for (let k = 0; k < 3; k++) towerMuzzle[k] = Math.max(0, towerMuzzle[k] - dt);
    if (banner && (banner.life -= dt) <= 0) banner = null;
    hordeVis += ((Hd.active && Hd.queue.length ? 1 : 0) - hordeVis) * Math.min(1, dt * 0.8);

    updatePeople(dt);
    if (dt > 0) Pets.sceneUpdate(dt, petApi);

    for (const p of travelers) {
      if (p.delay > 0) { p.delay -= dt; continue; }
      const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy);
      if (dist < 1) { p.done = true; continue; }
      const st = Math.min(dist, p.speed * dt);
      p.x += dx / dist * st; p.y += dy / dist * st;
      p.face = dx > 0 ? 1 : -1; p.pose = 'carry'; p.phase += dt * 9;
    }
    prune(travelers, p => !p.done);
    dropUpdate(dt);
    for (const p of planes) {
      p.t += dt; p.x += 330 * dt;
      if (Math.random() < dt * 30) parts.push({ x: p.x - 10, y: p.y + 1, vx: rand(-20, -5), vy: rand(-3, 3), life: 0.8, max: 0.8, c: [160, 160, 160], s: 2, a: 0.4 });
    }
    prune(planes, p => p.x < W + 80);
    for (const t of toasts) t.life -= dt;
    prune(toasts, t => t.life > 0);
    for (const f of flashes) f.life -= dt;
    prune(flashes, f => f.life > 0);
    for (const l of later) if ((l.t -= dt) <= 0) l.fn();
    prune(later, l => l.t > 0);

    for (const p of parts) {
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.floor && p.y > p.floor) { p.y = p.floor; p.vx *= 0.3; p.vy = 0; }
    }
    prune(parts, p => p.life > 0);
    for (const t of tracers) t.life -= dt;
    prune(tracers, t => t.life > 0);
    for (const t of texts) { t.life -= dt; t.y -= 14 * dt; }
    for (const b of bubbles) b.life -= dt;
    if (repairFx) {
      repairFx.t += dt;
      const hit = Math.floor(repairFx.t / 0.32);
      if (hit > repairFx.hits && repairFx.t < repairFx.dur - 0.2) {
        repairFx.hits = hit;
        const top = GY - 10 - Math.min(S.build.muro, 6) * 3, y = 196 - (196 - top) * Math.min(1, repairFx.t / (repairFx.dur * 0.8)) * 0.9;
        for (let i = 0; i < 6; i++) parts.push({ x: WALL_X - 1, y, vx: rand(-14, 4), vy: rand(-18, 2), g: 70, life: 0.45, max: 0.45, c: pick([[200, 170, 120], [170, 140, 100], [230, 210, 160]]), s: 1 });
        for (let i = 0; i < 2; i++) parts.push({ x: WALL_X - 1, y, vx: rand(-20, -4), vy: rand(-20, -6), life: 0.18, max: 0.18, c: '#fff4b0', s: 1 });
      }
      if (repairFx.t >= repairFx.dur) repairFx = null;
    }
    prune(bubbles, b => b.life > 0);
    prune(texts, t => t.life > 0);
    for (const d of decals) d.life -= dt;
    prune(decals, d => d.life > 0);
    for (const c of corpses) c.t += dt;
    prune(corpses, c => c.t < c.life);
    updateGore(dt);

    const reduce = Settings.get('reduceFx');
    ambienceT -= dt;
    if (ambienceT <= 0) { ambienceT = rand(7, 18); ambienceEvent(); }
    if (Math.random() < dt * (reduce ? 1 : 4)) parts.push({ x: FIRE.x + rand(-1, 1), y: FIRE.y - 8, vx: rand(-2, 3), vy: rand(-12, -7), life: 2, max: 2, c: [130, 130, 130], s: 2, a: 0.35 });
    // efeitos reduzidos: limita partículas e clarões na tela
    if (reduce) {
      if (parts.length > 40) parts.splice(0, parts.length - 40);
      if (flashes.length > 2) flashes.splice(0, flashes.length - 2);
      redFlash = Math.min(redFlash, 0.3);
    }
  }

  // ---------- decoração dos eventos sazonais (season.js) ----------
  let seasonK = null;
  // morcegos cruzando o céu à noite (atrás do abrigo)
  function drawSeasonSky() {
    if (seasonK !== 'halloween' || night < 0.3) return;
    ctx.globalAlpha = Math.min(1, (night - 0.3) * 2);
    for (let i = 0; i < 6; i++) {
      const sp = 14 + i * 3, x = W + 20 - ((time * sp + i * 97) % (W + 60)), y = 22 + i * 9 + Math.sin(time * 1.7 + i * 2) * 6;
      const up = Math.sin(time * (16 + i) + i) > 0;
      rect([22, 16, 24], x - 1, y, 3, 2); rect([22, 16, 24], x - 4, y + (up ? -2 : 1), 3, 1); rect([22, 16, 24], x + 2, y + (up ? -2 : 1), 3, 1);
    }
    ctx.globalAlpha = 1;
  }
  // abóbora entalhada com vela (acende à noite)
  function pumpkin(x, y, k) {
    rect([224, 120, 32], x, y, 6, 5); rect([180, 80, 20], x + 2, y, 1, 5); rect([204, 100, 26], x, y + 4, 6, 1); rect([60, 110, 50], x + 2, y - 1, 2, 1);
    const lit = night > 0.15 && Math.sin(time * 9 + k * 1.7) > -0.7;
    rect(lit ? [255, 220, 90] : [120, 60, 16], x + 1, y + 1, 1, 1); rect(lit ? [255, 220, 90] : [120, 60, 16], x + 4, y + 1, 1, 1); rect(lit ? [255, 200, 70] : [120, 60, 16], x + 1, y + 3, 4, 1);
    if (lit) light(x + 3, y + 2, 11 + Math.sin(time * 7 + k) * 0.8, '255,170,60', 0.12 + night * 0.3);
  }
  // teia num canto: dir 1 = canto esquerdo (abre para a direita), -1 = canto direito
  function web(x, y, dir) {
    ctx.fillStyle = 'rgba(220,220,235,0.55)';
    for (let i = 0; i < 6; i++) { ctx.fillRect(x + dir * i, y + i, 1, 1); ctx.fillRect(x + dir * i * 1.6, y + Math.round(i * 0.5), 1, 1); ctx.fillRect(x + dir * Math.round(i * 0.5), y + i * 1.6, 1, 1); }
    for (const r of [3, 5]) for (let k = 0; k <= r; k++) ctx.fillRect(x + dir * k, y + r - k + (k % 2), 1, 1);
  }
  // prêmio do evento ligado (completou o evento e a opção está ligada nas Configurações)
  let hwDone = false;
  const hwPrize = k => hwDone && Settings.get(k) && (!seasonK || seasonK === 'halloween');
  let xmDone = false;
  const xmPrize = k => xmDone && Settings.get(k) && (!seasonK || seasonK === 'natal');   // prêmio do Natal (fora de outro evento)   // durante outro evento (Natal), a decoração de Halloween fica guardada
  // abóboras no muro, no telhado e na porta; teias nos cantos do abrigo; varal de luzes e morcegos de papel
  // (durante o evento, sempre; depois, como prêmio para quem completou)
  function drawSeasonDeco() {
    const on = seasonK === 'halloween';
    const lvl = Math.min(S.build.muro, 6), top = GY - 10 - lvl * 3;
    if (seasonK === 'natal' || xmPrize('xmGarland')) drawXmasDeco(top);
    if (xmPrize('xmReindeer')) drawReindeerPet();
    if (xmPrize('xmPenguin')) drawPenguinPet();
    if (on || hwPrize('hwPumpkins')) {
      if (S.wallHp > 0) pumpkin(WALL_X + 2, top - 9, 0);
      pumpkin(3, 93, 1); pumpkin(24, 93, 2);
      pumpkin(15, 135, 3); pumpkin(47, 135, 4);
    }
    if (on || hwPrize('hwWebs')) {
      web(3, 106, 1); web(65, 106, -1); web(7, 115, 1); web(59, 115, -1);
      for (const [k, x] of [[0, 14], [1, 34], [2, 58]]) {   // morcegos de papel pendurados na beira do telhado
        const y = 110 + Math.round(Math.sin(time * 2 + k));
        ctx.fillStyle = 'rgba(220,220,235,0.5)'; ctx.fillRect(x + 1, 105, 1, y - 105);
        rect([20, 16, 24], x, y, 3, 1); rect([20, 16, 24], x - 1, y - 1, 1, 1); rect([20, 16, 24], x + 3, y - 1, 1, 1);
      }
    }
    if (on || hwPrize('hwLights')) {   // varal de luzes do telhado até o muro
      for (let x = 66; x < WALL_X; x += 2) {
        const y = 100 + Math.round(Math.sin((x - 66) / (WALL_X - 66) * Math.PI) * 10) + Math.round((top - 104) * (x - 66) / (WALL_X - 66));
        rect([40, 32, 36], x, y, 2, 1);
        if (x % 8 === 0) { const lit = Math.floor(time * 3 + x / 8) % 2 === 0, c = x % 16 ? [255, 140, 40] : [180, 110, 255];
          rect(lit ? c : [60, 46, 50], x, y + 1, 1, 2); if (lit && night > 0.2) light(x, y + 2, 6, c.join(','), 0.25 * night); }
      }
    }
    // pets enfeite (prêmio): morcego voando em volta do telhado e corvo numa lápide no pátio
    if (hwPrize('hwBat')) {
      const bx = LEADER.x + Math.cos(time * 1.6) * 16, by = LEADER.y - 20 + Math.sin(time * 3.2) * 4, up = Math.sin(time * 22) > 0;
      rect([30, 20, 28], bx - 1, by, 3, 2); rect([30, 20, 28], bx - 4, by + (up ? -2 : 1), 3, 1); rect([30, 20, 28], bx + 2, by + (up ? -2 : 1), 3, 1); rect([255, 70, 70], bx, by, 1, 1);
    }
    if (hwPrize('hwCrow')) {
      const lx = 150, ly = 192, hop = Math.sin(time * 2) > 0.9 ? 1 : 0;
      rect([106, 106, 114], lx, ly - 10, 8, 10); rect([122, 122, 132], lx + 1, ly - 11, 6, 1); rect([74, 74, 82], lx + 3, ly - 8, 2, 4); rect([74, 74, 82], lx + 2, ly - 7, 4, 1);
      rect([22, 20, 26], lx + 2, ly - 14 - hop, 4, 3); rect([22, 20, 26], lx + 5, ly - 16 - hop, 2, 2); rect([216, 160, 32], lx + 7, ly - 15 - hop, 1, 1); rect([240, 240, 240], lx + 6, ly - 16 - hop, 1, 1); rect([22, 20, 26], lx + 1, ly - 13 - hop, 1, 2);
    }
  }
  // covas do Sebastião: o buraco abre, o zumbi afunda (drawZombie corta na linha do chão), a terra fecha e sobe uma lápide
  const graves = [];
  const GRAVE_LIFE = 3.2;
  function drawGraves(dt) {
    for (const g of graves) g.t += dt;
    for (let i = graves.length - 1; i >= 0; i--) if (graves[i].t >= GRAVE_LIFE) graves.splice(i, 1);
    for (const g of graves) {
      const t = g.t - g.delay;
      if (t < 0) continue;
      const x = Math.round(g.x), y = Math.round(g.y), open = Math.min(1, t / 0.25), w = Math.round(6 + 6 * open);
      const fade = Math.min(1, (GRAVE_LIFE - g.t) / 0.6);
      ctx.globalAlpha = fade;
      if (t < 1.3) {   // cova aberta: buraco escuro com terra jogada dos lados
        rect([24, 16, 12], x - w, y - 1, w * 2, 3); rect([12, 8, 6], x - w + 2, y, w * 2 - 4, 2);
        rect([110, 84, 54], x - w - 3, y - 2, 4, 2); rect([92, 70, 44], x + w - 1, y - 2, 4, 2); rect([110, 84, 54], x - w - 2, y - 3, 2, 1); rect([92, 70, 44], x + w, y - 3, 2, 1);
        if (t < 0.3) for (let k = 0; k < 4; k++) rect([110, 84, 54], x - 6 + k * 4 + Math.round(Math.sin(k * 3) * 2), y - 3 - Math.round(t * 30 * (1 - k % 2 * 0.4)), 1, 1);   // terra voando
      } else {         // fechada: monte de terra e uma lápide que sobe
        const up = Math.min(1, (t - 1.3) / 0.35);
        rect([96, 74, 48], x - 8, y - 1, 16, 2); rect([110, 86, 56], x - 6, y - 2, 12, 1);
        if (!g.boss) { const h = Math.round(9 * up); rect([116, 116, 124], x - 3, y - 1 - h, 7, h); rect([136, 136, 146], x - 2, y - 2 - h, 5, 1); if (h > 5) { rect([80, 80, 88], x, y - h + 1, 1, 4); rect([80, 80, 88], x - 1, y - h + 2, 3, 1); } }
      }
      ctx.globalAlpha = 1;
    }
  }
  let gravesT = 0;

  // ---------- Dona Zica ----------
  // Reza forte: coluna de luz do céu, terço girando sobre o grupo e folhas de arruda orbitando quem ficou atordoado
  const prayers = [];
  function drawPrayers(dt) {
    for (const p of prayers) p.t += dt;
    for (let i = prayers.length - 1; i >= 0; i--) if (prayers[i].t > prayers[i].dur + 0.5) prayers.splice(i, 1);
    for (const p of prayers) {
      const t = p.t, cx = p.x, cy = p.y - 30;
      if (t < 0.8) {   // luz descendo do céu
        const a = Math.min(1, t / 0.15) * (1 - t / 0.8), g = ctx.createLinearGradient(0, 0, 0, p.y);
        g.addColorStop(0, `rgba(255,240,170,0)`); g.addColorStop(0.6, `rgba(190,255,190,${0.35 * a})`); g.addColorStop(1, `rgba(255,250,200,${0.55 * a})`);
        ctx.fillStyle = g; ctx.fillRect(cx - 16, 0, 32, p.y + 2);
        ctx.fillStyle = `rgba(255,255,230,${0.5 * a})`; ctx.fillRect(cx - 3, 0, 6, p.y + 2);
      }
      if (t < 1.6) {   // terço: contas girando e a cruz pendurada embaixo
        const a = Math.min(1, t / 0.2) * Math.min(1, (1.6 - t) / 0.4), rot = t * 2.2, r = 9 + Math.min(1, t / 0.3) * 4;
        ctx.globalAlpha = a;
        for (let k = 0; k < 12; k++) { const ang = rot + k / 12 * Math.PI * 2; rect(k % 4 ? [230, 220, 190] : [140, 220, 150], cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.45, 1, 1); }
        rect([230, 220, 190], cx, cy + r * 0.45, 1, 4); rect([255, 230, 140], cx, cy + r * 0.45 + 4, 1, 5); rect([255, 230, 140], cx - 2, cy + r * 0.45 + 5, 5, 1);
        ctx.globalAlpha = 1;
      }
      // folhas de arruda girando em volta da cabeça de cada zumbi parado pela reza
      for (const id of p.ids) {
        const z = S.horde.zs.find(o => o.id === id);
        if (!z || z.dead || !(z.stun > 0)) continue;
        const hy = z.y - 19 * (ZTYPES[z.type].scale || 1) - 2;
        for (let k = 0; k < 3; k++) { const ang = time * 4 + k * 2.1 + id; rect(k % 2 ? [90, 190, 80] : [140, 230, 120], z.x + Math.cos(ang) * 6, hy + Math.sin(ang) * 2, 2, 1); }
        if (Math.sin(time * 6 + id) > 0.85) rect([255, 250, 200], z.x + Math.round(Math.sin(time * 3 + id) * 4), hy - 3, 1, 1);
      }
    }
  }
  // Fecha o corpo: redoma verde sobre o muro enquanto durar; os golpes batem nela e soltam faíscas
  function drawShield() {
    const H = S.horde;
    if (!H || !(H.shield > 0)) return;
    const a = Math.min(1, H.shield / 1) * Math.min(1, ((H.shieldMax || H.shield) - H.shield) / 0.3 + 0.2), pulse = 0.5 + 0.5 * Math.sin(time * 4);
    const cx = WALL_X + 6, cy = 168, rx = 22, ry = 74;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = `rgba(120,220,140,${0.08 + 0.05 * pulse})`;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(170,255,180,${0.45 + 0.3 * pulse})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    // cruzinhas brilhando na borda, subindo devagar
    for (let k = 0; k < 6; k++) {
      const ang = -Math.PI / 2 + ((k / 6 + time * 0.05) % 1) * Math.PI, x = cx + Math.cos(ang) * rx, y = cy + Math.sin(ang) * ry;
      rect([230, 255, 220], x, y - 1, 1, 3); rect([230, 255, 220], x - 1, y, 3, 1);
    }
    ctx.restore();
    if (night > 0.2) light(cx + 8, cy - 10, 40, '140,240,160', 0.12 * a);
  }

  let prayersT = 0;

  // ---------- ataque básico de cada herói de campo (o jogo e as prévias usam o mesmo desenho)
  // O Profeta usa o raio em cadeia (hbolt). fly: tempo de voo do projétil (0 = feixe na hora) · dur: quanto o feixe fica
  // na tela · arc: altura do arco do arremesso. O desenho depende só do tempo desde o disparo (age), sem estado.
  const HSHOT = {
    x9: { fly: 0, dur: 0.13 },               // laser vermelho
    waldir: { fly: 0, dur: 0.24 },           // raio ondulado de outro mundo, com anéis correndo por ele
    bilu: { fly: 0.22 },                     // faca de circo girando
    imune: { fly: 0.4, arc: 14 },            // pedra com rastro roxo (a horda "escuta")
    ze: { fly: 0.2 },                        // palheta, notas musicais e ondas de som saindo da guitarra
    zica: { fly: 0.3, arc: 9 },              // ramo de arruda girando e soltando faíscas verdes
    sebastiao: { fly: 0.34, arc: 18 },       // torrão de terra de cemitério jogado com a pá
    noel: { fly: 0.32, arc: 16 },            // presente embrulhado girando, que estoura em confete
    rosa: { fly: 0.3, arc: 12 },             // forminha de panetone quente, soltando vapor
  };
  const hsEnd = k => (HSHOT[k].fly || 0) + (HSHOT[k].dur || 0) + 0.32;
  const hsDir = i => { const a = i * 2.39996; return { x: Math.cos(a), y: Math.sin(a) }; };
  function hsBurst(x, y, u, n, dist, cols, size = 1, grav = 0) {
    ctx.globalAlpha = Math.max(0, 1 - u);
    for (let i = 0; i < n; i++) {
      const d = hsDir(i + n), r = dist * (0.5 + (i % 3) * 0.25) * Math.min(1, u * 2.2);
      rect(cols[i % cols.length], x + d.x * r, y + d.y * r * 0.7 + grav * u * u, size, size);
    }
    ctx.globalAlpha = 1;
  }
  function drawHeroShot(k, a, b, age) {
    const S_ = HSHOT[k];
    if (!S_ || age < 0) return;
    const fly = S_.fly || 0;
    if (k === 'x9' || k === 'waldir') {
      const dur = S_.dur, u = age / dur;
      if (age < dur) {
        const fade = 1 - u;
        if (k === 'x9') {
          const seg = () => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); };
          ctx.strokeStyle = `rgba(255,50,50,${0.3 * fade})`; ctx.lineWidth = 4; seg(); ctx.stroke();
          ctx.strokeStyle = `rgba(255,90,90,${0.85 * fade})`; ctx.lineWidth = 1.6; seg(); ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${0.95 * fade})`; ctx.lineWidth = 0.6; seg(); ctx.stroke();
          rect('#ff5050', a.x - 1, a.y - 1, 3, 2);
        } else {
          // o raio ondula, com três anéis correndo do disco até o alvo
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len, N = 18;
          ctx.strokeStyle = `rgba(120,255,140,${0.8 * fade})`; ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let s = 0; s <= N; s++) {
            const f = s / N, w = Math.sin(f * 14 - age * 70) * 2.2 * Math.sin(f * Math.PI);
            const x = a.x + (b.x - a.x) * f + nx * w, y = a.y + (b.y - a.y) * f + ny * w;
            if (s) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.stroke();
          ctx.strokeStyle = `rgba(200,255,210,${0.9 * fade})`; ctx.lineWidth = 0.8;
          for (let i = 0; i < 3; i++) {
            const f = (u * 1.6 + i / 3) % 1, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
            ctx.beginPath(); ctx.ellipse(x, y, 1.2, 3, Math.atan2(b.y - a.y, b.x - a.x), 0, Math.PI * 2); ctx.stroke();
          }
        }
      }
      // impacto: chamuscado vermelho (X-9) ou um anel verde se abrindo (Waldir)
      const ia = age - 0.02;
      if (ia >= 0 && ia < dur + 0.25) {
        const v = ia / (dur + 0.25);
        if (k === 'x9') { hsBurst(b.x, b.y, v, 7, 7, ['#ff5a5a', '#ffd0c0', '#ff2a2a']); rect('#2a1010', b.x - 1, b.y, 2, 1); }
        else { ctx.strokeStyle = `rgba(120,255,140,${1 - v})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(b.x, b.y, 2 + v * 9, 1 + v * 4, 0, 0, Math.PI * 2); ctx.stroke(); }
      }
      return;
    }
    // arremessos: posição no arco e rotação pelo tempo
    const pos = f => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f - Math.sin(Math.min(1, f) * Math.PI) * (S_.arc || 0) });
    if (k === 'ze' && age < 0.4) {
      // notas e ondas de som saindo da guitarra
      const v = age / 0.4;
      ctx.globalAlpha = 1 - v;
      ctx.strokeStyle = '#ff8c3c'; ctx.lineWidth = 0.8;
      for (const r of [3 + v * 14, 1 + v * 9]) { ctx.beginPath(); ctx.arc(a.x - 2, a.y + 2, r, -0.9, 0.9); ctx.stroke(); }
      for (const [dx, sp] of [[-2, 1], [3, 1.4]]) {
        const nx = a.x + dx + v * 8 * sp, ny = a.y - 4 - v * 16 * sp;
        rect('#ffd27a', nx, ny, 2, 2); rect('#ffd27a', nx + 1, ny - 4, 1, 4); rect('#ffd27a', nx + 2, ny - 4, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    if (age < fly) {
      const f = age / fly, p = pos(f);
      // rastros
      for (let i = 1; i <= 3; i++) {
        const q = pos(Math.max(0, f - i * 0.07));
        ctx.globalAlpha = 0.5 - i * 0.13;
        if (k === 'imune') rect('#b98cff', q.x, q.y, 1, 1);
        else if (k === 'zica') rect(i % 2 ? '#c8ffb0' : '#5ab84a', q.x + (i % 2), q.y - (i % 2), 1, 1);
        else if (k === 'ze') rect('#ff8c3c', q.x, q.y, 1, 1);
        else if (k === 'sebastiao') rect('#6a4a2a', q.x, q.y + i * 1.5, 1, 1);   // farelos caindo
        else if (k === 'bilu') rect('#ffffff', q.x, q.y, 1, 1);
        else if (k === 'noel') rect(i % 2 ? '#ffd84a' : '#ffffff', q.x, q.y, 1, 1);
        else if (k === 'rosa') rect('#f4f0e8', q.x, q.y - i, 1, 1);   // vapor
        ctx.globalAlpha = 1;
      }
      ctx.save(); ctx.translate(p.x, p.y);
      if (k === 'bilu') {
        ctx.rotate(age * 42);
        rect('#e6e8f0', -3, -0.5, 4, 1); rect('#ffffff', 1, -0.5, 1, 1); rect('#8a2a20', -5, -0.5, 2, 1);
      } else if (k === 'imune') {
        ctx.rotate(age * 9);
        rect([128, 120, 108], -1.5, -1.5, 3, 3); rect([90, 84, 76], 0, 0, 1.5, 1.5); rect([170, 160, 145], -1.5, -1.5, 1, 1);
      } else if (k === 'ze') {
        ctx.rotate(age * 30);
        ctx.fillStyle = '#ff8c3c'; ctx.beginPath(); ctx.moveTo(-2, -2); ctx.lineTo(2, -2); ctx.lineTo(0, 2.5); ctx.closePath(); ctx.fill();
        rect('#ffd27a', -1, -1.5, 1, 1);
      } else if (k === 'zica') {
        ctx.rotate(age * 14);
        rect('#3f7a2a', -3, -0.3, 6, 0.8);
        for (const lx of [-2, 0, 2]) { rect('#5ab84a', lx, -1.5, 1, 1); rect('#7fd65a', lx - 0.5, 0.8, 1, 1); }
      } else if (k === 'sebastiao') {
        ctx.rotate(age * 5);
        rect([92, 64, 36], -2, -1.5, 4, 3); rect([120, 86, 50], -2, -1.5, 2, 1); rect([60, 40, 22], 0, 0.5, 2, 1);
      } else if (k === 'noel') {
        ctx.rotate(age * 10);
        rect([200, 36, 44], -2, -2, 4, 4); rect([255, 216, 74], -0.5, -2, 1, 4); rect([255, 216, 74], -2, -0.5, 4, 1); rect([255, 216, 74], -1.5, -3, 1, 1); rect([255, 216, 74], 0.5, -3, 1, 1);
      } else if (k === 'rosa') {
        ctx.rotate(age * 8);
        rect([138, 90, 42], -2, -1, 4, 3); rect([232, 184, 96], -2, -2, 4, 1); rect([90, 40, 26], -1, -2, 1, 1); rect([90, 40, 26], 1, -2, 1, 1);
      }
      ctx.restore();
      return;
    }
    // impacto
    const v = (age - fly) / 0.32;
    if (v >= 1) return;
    if (k === 'bilu') {
      // estrela de "tink" na lâmina
      ctx.globalAlpha = 1 - v;
      const r = 2 + v * 5;
      for (let i = 0; i < 4; i++) rect('#fff6c0', b.x + Math.cos(i * Math.PI / 2) * r, b.y + Math.sin(i * Math.PI / 2) * r, 1, 1);
      rect('#ffffff', b.x, b.y, 1, 1);
      ctx.globalAlpha = 1;
    } else if (k === 'imune') {
      hsBurst(b.x, b.y + 2, v, 6, 6, ['#8a8070', '#a69c88'], 1, 6);
      ctx.strokeStyle = `rgba(185,140,255,${0.8 * (1 - v)})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(b.x, b.y, 2 + v * 8, 1 + v * 3, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (k === 'ze') {
      hsBurst(b.x, b.y, v, 7, 8, ['#ff8c3c', '#ffd27a', '#ffffff']);
    } else if (k === 'zica') {
      hsBurst(b.x, b.y, v, 8, 8, ['#5ab84a', '#7fd65a', '#c8ffb0'], 1, 4);
      ctx.globalAlpha = 1 - v;   // pequena cruz de luz (a benção)
      rect('#ffffff', b.x, b.y - 4 - v * 4, 1, 5); rect('#ffffff', b.x - 2, b.y - 3 - v * 4, 5, 1);
      ctx.globalAlpha = 1;
    } else if (k === 'sebastiao') {
      hsBurst(b.x, b.y, v, 9, 9, ['#5c4026', '#7a5634', '#3c2a18'], 1.5, 14);
    } else if (k === 'noel') {
      hsBurst(b.x, b.y, v, 10, 9, ['#ff4a4a', '#ffd84a', '#5ad86a', '#ffffff'], 1, 8);
    } else if (k === 'rosa') {
      hsBurst(b.x, b.y, v, 8, 7, ['#e8b860', '#c8903a', '#8a5a2a'], 1, 10);
      ctx.globalAlpha = 0.6 * (1 - v);
      for (let i = 0; i < 3; i++) rect('#f4f0e8', b.x - 2 + i * 2, b.y - 4 - v * 10 - i * 2, 2, 2);
      ctx.globalAlpha = 1;
    }
  }
  const hshots = [];
  let hshotT = 0;
  function drawHeroShots() {
    const dt = Math.max(0, Math.min(0.1, time - hshotT)); hshotT = time;
    for (let i = hshots.length - 1; i >= 0; i--) {
      const s = hshots[i];
      s.t += dt;
      if (s.t > hsEnd(s.k)) { hshots.splice(i, 1); continue; }
      drawHeroShot(s.k, s.a, s.b, s.t);
      if (s.t <= 0.1 && (s.k === 'x9' || s.k === 'waldir')) light(s.a.x, s.a.y, 12, CHAMPS[s.k].color, 0.6);
    }
  }

  // ---------- herói chegando ao telhado: cai do céu num facho de luz, estronda no telhado e o nome aparece
  let deploy = null, deployT = 0;
  function deployFx(k) {
    deploy = { k, t: 0 };
    after(0.42, () => {
      const P = CHAMP_POS, c = CHAMPS[k].color;
      shake = Math.max(shake, 7);
      flashes.push({ x: P.x, y: P.y - 8, r: 60, c, a: 0.9, life: 0.5, max: 0.5 });
      dust(P.x, P.y, 14, 10);
      for (let i = 0; i < 26; i++) {
        const ang = Math.PI + (i / 25) * Math.PI;
        parts.push({ x: P.x, y: P.y - 2, vx: Math.cos(ang) * rand(30, 70), vy: Math.sin(ang) * rand(20, 60), g: 90, life: 0.8, max: 0.8, c: i % 3 ? `rgb(${c})` : '#ffffff', s: pick([1, 2]), glow: c });
      }
      banner = { t: `${CHAMPS[k].icon} ${CHAMPS[k].nome.toUpperCase()}`, sub: 'assumiu o posto no telhado!', c: `rgb(${c})`, life: 2.8, max: 2.8 };
    });
  }
  // desenha o facho e devolve quanto o herói ainda está acima do telhado (em pixels)
  function deployDraw() {
    const dt = Math.max(0, Math.min(0.1, time - deployT)); deployT = time;
    if (!deploy) return 0;
    deploy.t += dt;
    const t = deploy.t, P = CHAMP_POS, c = CHAMPS[deploy.k] ? CHAMPS[deploy.k].color : '255,255,255';
    if (t > 1.3) { deploy = null; return 0; }
    const a = t < 0.42 ? 0.15 + t * 1.6 : Math.max(0, 0.8 - (t - 0.42) * 0.9);
    const g = ctx.createLinearGradient(0, 0, 0, P.y);
    g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},${a})`);
    ctx.fillStyle = g; ctx.fillRect(P.x - 7, 0, 14, P.y);
    ctx.fillStyle = `rgba(255,255,255,${a * 0.8})`; ctx.fillRect(P.x - 1.5, 0, 3, P.y);
    light(P.x, P.y - 10, 26, c, a);
    if (t < 0.42) { const u = 1 - t / 0.42; return u * u * 130; }
    return 0;
  }

  // ---------- Seu Bilú e A Imune ----------
  // efeitos de habilidade com duração: whip (chicote), circus (Grande espetáculo), whisper (Sussurro), hive (Chamado da colmeia)
  const heroFx = [];
  const HAND = () => ({ x: CHAMP_POS.x + 8, y: CHAMP_POS.y - 11 });
  function drawHeroFx(dt) {
    for (const f of heroFx) f.t += dt;
    for (let i = heroFx.length - 1; i >= 0; i--) if (heroFx[i].t > heroFx[i].life) heroFx.splice(i, 1);
    for (const f of heroFx) {
      const t = f.t;
      if (f.k === 'whip') {
        // o chicote se estende ondulando (0-0.25s), estala na ponta e recolhe
        const h = HAND(), ext = Math.min(1, t / 0.25), back = t > 0.35 ? Math.min(1, (t - 0.35) / 0.25) : 0, reach = ext * (1 - back);
        const tx = h.x + (f.x - h.x) * reach, ty = h.y + (f.y - 4 - h.y) * reach;
        ctx.strokeStyle = 'rgba(110,70,36,0.95)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(h.x, h.y);
        for (let k = 1; k <= 12; k++) {
          const u = k / 12, wav = Math.sin(u * 9 - t * 40) * 4 * (1 - u) * (1 - ext * 0.6);
          ctx.lineTo(h.x + (tx - h.x) * u, h.y + (ty - h.y) * u - Math.sin(u * Math.PI) * 18 * reach + wav);
        }
        ctx.stroke();
        rect([60, 40, 20], h.x - 1, h.y - 1, 3, 3);   // cabo na mão
        if (t > 0.22 && t < 0.5) {   // estalo: estrela de faíscas e o "ESTALO!"
          const a = 1 - (t - 0.22) / 0.28;
          ctx.globalAlpha = a;
          for (let k = 0; k < 8; k++) { const ang = k / 8 * Math.PI * 2, r = 3 + (t - 0.22) * 40; rect(k % 2 ? [255, 240, 150] : [255, 255, 255], f.x + Math.cos(ang) * r, f.y - 4 + Math.sin(ang) * r * 0.6, 1, 1); }
          ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText('ESTALO!', f.x + 1, f.y - 21); ctx.fillStyle = '#ffe066'; ctx.fillText('ESTALO!', f.x, f.y - 22);
          ctx.globalAlpha = 1;
        }
      } else if (f.k === 'gifts') {
        // cinco presentes caem no pátio, quicam e somem
        for (let i = 0; i < 5; i++) {
          const u = Math.max(0, Math.min(1, (t - i * 0.09) / 0.6)), x = 30 + i * 26, y = -8 + u * u * 190 - (u >= 1 ? Math.max(0, Math.sin((t - i * 0.09 - 0.6) * 14) * 3 * (1.2 - t)) : 0);
          if (t - i * 0.09 < 0) continue;
          ctx.globalAlpha = Math.min(1, (f.life - t) * 2);
          const c = [[200, 36, 44], [40, 140, 70], [60, 110, 200], [200, 36, 44], [230, 190, 60]][i];
          rect(c, x - 2, y - 4, 5, 4); rect([255, 216, 74], x, y - 4, 1, 4); rect([255, 216, 74], x - 2, y - 2, 5, 1); rect([255, 216, 74], x - 1, y - 5, 1, 1); rect([255, 216, 74], x + 1, y - 5, 1, 1);
          ctx.globalAlpha = 1;
        }
      } else if (f.k === 'feast') {
        // vapor subindo do muro e do pátio, com cheiro de comida
        ctx.globalAlpha = Math.max(0, 1 - t / f.life) * 0.6;
        for (let i = 0; i < 8; i++) rect('#f4f0e8', WALL_X - 30 + i * 6 + Math.sin(t * 4 + i) * 2, 160 - t * 30 - (i % 3) * 6, 2, 2);
        ctx.globalAlpha = 1;
      } else if (f.k === 'sleep') {
        // noite azulada sobre o campo e "z" subindo de quem está dormindo
        const a = Math.min(1, t * 2, (f.life - t) * 1.5);
        ctx.fillStyle = `rgba(30,40,100,${0.22 * a})`; ctx.fillRect(WALL_X, 0, W - WALL_X, H);
        ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
        for (const z of S.horde.zs || []) {
          if (z.dead || !(z.sleep > 0)) continue;
          const ph = (time * 0.8 + (z.id % 7) / 7) % 1;
          ctx.globalAlpha = a * (1 - ph); ctx.fillStyle = '#dfe8ff'; ctx.fillText(ph < 0.5 ? 'z' : 'Z', z.x + 3 + ph * 4, z.y - 20 * zsc(z) - ph * 10);
        }
        ctx.globalAlpha = 1;
      } else if (f.k === 'circus') {
        // holofotes de circo varrendo o campo, confete caindo; some no último segundo
        const a = Math.min(1, t / 0.4) * Math.min(1, (f.life - t) / 0.8);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const [sx, col, sp, ph] of [[WALL_X + 20, '255,220,110', 0.9, 0], [W - 10, '255,120,200', 1.1, 2], [W * 0.62, '140,220,255', 0.7, 4]]) {
          const tx = WALL_X + 60 + (W - WALL_X - 90) * (0.5 + 0.5 * Math.sin(time * sp + ph));
          const g = ctx.createLinearGradient(sx, 0, tx, 190);
          g.addColorStop(0, `rgba(${col},${0.25 * a})`); g.addColorStop(1, `rgba(${col},${0.06 * a})`);
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx - 2, 0); ctx.lineTo(sx + 2, 0); ctx.lineTo(tx + 22, 192); ctx.lineTo(tx - 22, 192); ctx.closePath(); ctx.fill();
          ctx.fillStyle = `rgba(${col},${0.18 * a})`; ctx.beginPath(); ctx.ellipse(tx, 186, 24, 6, 0, 0, 7); ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = a;
        for (let k = 0; k < 40; k++) {   // confete (posições fixas por índice, caindo e balançando)
          const x = WALL_X + 10 + ((k * 53.7) % (W - WALL_X - 10)) + Math.sin(time * 3 + k) * 4, y = ((k * 31.3 + t * (30 + k % 5 * 8)) % 200);
          rect(['#ff5a7a', '#ffe066', '#5ad0ff', '#8fd14f', '#d07aff'][k % 5], x, y, 2, 1 + (k % 2));
        }
        ctx.globalAlpha = 1;
      } else if (f.k === 'whisper') {
        // ondas de sussurro roxas saindo da Imune até o grupo
        const h = HAND();
        for (let k = 0; k < 4; k++) {
          const u = ((t * 1.6) - k * 0.22);
          if (u < 0 || u > 1) continue;
          const x = h.x + (f.x - h.x) * u, y = h.y + (f.y - 8 - h.y) * u, a = Math.sin(u * Math.PI);
          ctx.strokeStyle = `rgba(190,140,255,${0.8 * a})`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(x, y, 4 + u * 6, -0.9, 0.9); ctx.stroke();
          ctx.beginPath(); ctx.arc(x - 3, y, 2 + u * 4, -0.9, 0.9); ctx.stroke();
        }
        if (t > 0.55 && t < 1.1) { ctx.globalAlpha = 1 - (t - 0.55) / 0.55; ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#d6b4ff'; ctx.fillText('psssst...', f.x, f.y - 28 - (t - 0.55) * 10); ctx.globalAlpha = 1; }
      } else if (f.k === 'hive') {
        // o chamado: anéis roxos atravessando o campo a partir da Imune
        const h = HAND();
        for (let k = 0; k < 3; k++) {
          const u = t * 0.9 - k * 0.18;
          if (u < 0 || u > 1) continue;
          ctx.strokeStyle = `rgba(190,140,255,${0.55 * (1 - u)})`; ctx.lineWidth = 2 - u;
          ctx.beginPath(); ctx.ellipse(h.x, 170, 20 + u * (W - h.x), 10 + u * 60, 0, -1.4, 1.4); ctx.stroke();
        }
        if (t < 1.2) { ctx.globalAlpha = Math.min(1, t * 4) * (1 - t / 1.2); ctx.fillStyle = 'rgba(150,90,220,0.12)'; ctx.fillRect(WALL_X, 0, W - WALL_X, H); ctx.globalAlpha = 1; }
      }
    }
  }
  let heroFxT = 0;
  // zumbi confuso (A Imune): aura roxa, "?!" de vez em quando e mordidas no vizinho
  function confusedFx(z, top) {
    const s = 0.5 + 0.5 * Math.sin(time * 5 + z.id);
    ctx.fillStyle = `rgba(170,110,230,${0.12 + 0.08 * s})`; ctx.beginPath(); ctx.ellipse(z.x, z.y - 9, 7, 11, 0, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 2; k++) { const ang = time * 3 + k * Math.PI + z.id; rect([200, 160, 255], z.x + Math.cos(ang) * 5, top + 2 + Math.sin(ang) * 2, 1, 1); }
    if (Math.sin(time * 2 + z.id * 1.7) > 0.7) { ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e0c8ff'; ctx.fillText('?!', z.x, top - 3); }
    if (Math.sin(time * 9 + z.id * 3) > 0.92) for (let k = 0; k < 3; k++) rect([220, 60, 80], z.x + 4 + k, z.y - 12 - k, 1, 1);   // mordida
  }

  // efeito de abate (prêmio): morcegos ou um fantasminha saindo do zumbi comum
  const killFx = [];
  function spawnKillFx(x, y) {
    const k = Settings.get('killFx'), K = typeof KILL_FX !== 'undefined' && KILL_FX[k];
    if (!K || k === 'none' || Settings.get('reduceFx') || (K.season && !Season.completed(K.season))) return;
    if (k === 'neve') { for (let i = 0; i < 9; i++) killFx.push({ k: 'flake', x: x + rand(-5, 5), y: y - rand(4, 16), vx: rand(-10, 10), vy: rand(-14, 6), life: rand(0.9, 1.6), ph: rand(0, 6) }); return; }
    if (k === 'morcegos') for (let i = 0; i < 5; i++) killFx.push({ k: 'bat', x: x + rand(-3, 3), y: y - rand(6, 14), vx: rand(-14, 14), vy: rand(-26, -14), life: rand(0.9, 1.4), ph: rand(0, 6) });
    else killFx.push({ k: 'ghost', x: x - 1, y: y - 16, vx: 0, vy: -10, life: 1.5, ph: rand(0, 6) });
  }
  let killFxT = 0;
  function drawKillFx() {
    const dt = Math.max(0, Math.min(0.1, time - killFxT)); killFxT = time;
    if (!killFx.length) return;
    for (const f of killFx) { f.life -= dt; f.x += (f.vx + Math.sin(time * 6 + f.ph) * (f.k === 'ghost' ? 10 : 6)) * dt; f.y += f.vy * dt; if (f.k === 'flake') { f.vy += 18 * dt; f.vx *= 0.96; } }
    for (let i = killFx.length - 1; i >= 0; i--) if (killFx[i].life <= 0) killFx.splice(i, 1);
    for (const f of killFx) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      if (f.k === 'flake') { rect([246, 250, 255], f.x, f.y, 1, 1); if (f.ph > 3) { rect([210, 226, 246], f.x - 1, f.y, 1, 1); rect([210, 226, 246], f.x + 1, f.y, 1, 1); rect([210, 226, 246], f.x, f.y - 1, 1, 1); rect([210, 226, 246], f.x, f.y + 1, 1, 1); } }
      else if (f.k === 'bat') { const up = Math.sin(time * 28 + f.ph) > 0; rect([26, 18, 28], f.x - 1, f.y, 3, 1); rect([26, 18, 28], f.x - 2, f.y + (up ? -1 : 1), 1, 1); rect([26, 18, 28], f.x + 2, f.y + (up ? -1 : 1), 1, 1); }
      else { rect([240, 240, 246], f.x, f.y, 4, 4); rect([240, 240, 246], f.x, f.y + 4, 1, 1); rect([240, 240, 246], f.x + 2, f.y + 4, 1, 1); rect([20, 20, 24], f.x + 1, f.y + 1, 1, 1); rect([20, 20, 24], f.x + 3, f.y + 1, 1, 1); }
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    if (!ctx) return;
    worldT();
    ctx.save();
    if (shake > 0 && !Settings.get('noShake')) ctx.translate(rand(-shake, shake), rand(-shake, shake));
    seasonK = typeof Season !== 'undefined' ? Season.current() : null;
    hwDone = typeof Season !== 'undefined' && Season.completed('halloween');
    xmDone = typeof Season !== 'undefined' && Season.completed('natal');

    drawSky();
    drawCity();
    drawSeasonSky();
    drawFlags();
    drawGround();
    drawScenery();
    drawShelter();
    drawHeli(Math.max(0, Math.min(0.1, time - heliT))); heliT = time;
    drawTowers();
    drawWall();
    drawSeasonDeco();
    { const dt = Math.max(0, Math.min(0.1, time - gravesT)); gravesT = time; if (graves.length) drawGraves(dt); }
    drawDefenses();
    drawDecals();
    drawPools();

    const ents = [];
    for (const p of people) if (!p.hidden) ents.push([p.y, () => drawPerson(p)]);
    for (const p of travelers) ents.push([p.y, () => drawHuman(p.x, p.y, p)]);
    Pets.sceneEnts(ents, petApi);
    S.meta.heroes.filter(h => S.meta.active.includes(h.id)).forEach((h, i) => {
      const x = 118 + i * 11, y = 186;
      ents.push([y, () => drawHero(h, x, y)]);
    });
    hallNpcs(ents);
    for (const c of corpses) ents.push([c.y - 0.5, () => drawCorpse(c)]);
    for (const p of pieces) ents.push([p.rest ? p.floor - 0.4 : p.y, () => drawPiece(p)]);
    for (const z of S.horde.zs || []) ents.push([z.y, () => drawZombie(z)]);
    dropEnts(ents);
    ents.sort((a, b) => a[0] - b[0]);
    for (const e of ents) e[1]();

    if (S.horde.panettone) drawPanettone();
    drawWeather();
    drawSeasonSnow();
    drawFog();
    drawPlanes();
    drawProjectiles();
    if (fireworks.length) drawFireworks();
    drawEffects();
    drawKillFx();
    { const dt = Math.max(0, Math.min(0.1, time - prayersT)); prayersT = time; if (prayers.length) drawPrayers(dt); }
    { const dt = Math.max(0, Math.min(0.1, time - heroFxT)); heroFxT = time; if (heroFx.length) drawHeroFx(dt); }
    drawHeroShots();
    drawShield();
    drawBreu();
    drawLights();
    drawTexts();
    ctx.restore();

    drawHUD();
    drawMobileAim();   // celular: alcance e munição sempre à vista na horda
    drawReticle();
    drawBossBar();
    drawToasts();
    drawBanner();
    drawAlert();
    if (redFlash > 0) { ctx.fillStyle = `rgba(200,20,20,${redFlash * 0.35})`; ctx.fillRect(-EX, 0, W + EX, H); }
    if (typeof VFilter !== 'undefined') VFilter.overlay(ctx, scale);   // filtro visual: linhas, vinheta, chuvisco
  }

  // Texto flutuante saindo do líder no telhado (usado pelo botão Vasculhar)
  function float(t) {
    texts.push({ x: LEADER.x + rand(-6, 6), y: LEADER.y - 22, t, c: '#ece6d0', life: 1.3 });
    for (let i = 0; i < 5; i++) parts.push({ x: LEADER.x, y: LEADER.y - 4, vx: rand(-20, 20), vy: rand(-25, -5), g: 60, life: 0.5, max: 0.5, c: [180, 170, 140], s: 1 });
  }


  // ---------- prévias animadas (popup ao passar o mouse em armas, loja e pesquisa) ----------
  // Cada prévia é uma cena curta em loop, calculada só a partir do tempo t (sem estado):
  // zs: zumbis { x0, v (px/s), y, hp, type } · ev: eventos ordenados no instante do impacto
  // ev.k: bullet | pellets | pierce | grenade | rocket | flame | burn | bomb | trap | shock | text
  // ev.z: índices dos zumbis atingidos · ev.d: dano em pontos (número ou lista por zumbi)
  const DW = 200, DH = 90, DWALL = 52, DLX = 30, DLY = 58, DSTOP = DWALL + 9;
  const every = (a, b, step, f) => { const out = []; for (let t = a; t <= b + 1e-9; t += step) out.push(f(+t.toFixed(3), out.length)); return out; };
  const DEMOS = {
    'lw:pistola': { gun: 'pistola', zs: [{ x0: 214, v: 60, y: 80, hp: 16 }],
      ev: [0.9, 1.2, 1.5, 1.8].map(t => ({ t, k: 'bullet', z: [0], d: 4 })), reload: [1.85, 3.35], note: '5 tiros e recarga' },
    'lw:espingarda': { gun: 'espingarda', zs: [{ x0: 160, v: 80, y: 77, hp: 14 }, { x0: 172, v: 80, y: 83, hp: 14 }, { x0: 190, v: 80, y: 79, hp: 20 }],
      ev: [{ t: 1.7, k: 'pellets', z: [0, 1, 2], d: [15, 15, 8] }, { t: 2.3, k: 'pellets', z: [2], d: 15 }], reload: [2.35, 3.4], note: 'devastadora de perto' },
    'lw:rifle': { gun: 'rifle', zs: [{ x0: 150, v: 22, y: 80, hp: 16 }, { x0: 168, v: 22, y: 80, hp: 16 }, { x0: 186, v: 22, y: 80, hp: 24 }],
      ev: [{ t: 1.1, k: 'pierce', z: [0, 1, 2], d: [18, 18, 14] }, { t: 2.3, k: 'bullet', z: [2], d: 18 }], note: 'atravessa a fila' },
    'lw:smg': { gun: 'smg', zs: [{ x0: 150, v: 40, y: 78, hp: 16 }, { x0: 175, v: 40, y: 83, hp: 16 }],
      ev: every(0.9, 2.3, 0.1, (t, i) => ({ t, k: 'bullet', z: [i % 2], d: 2.2, quiet: true })), note: 'segure para atirar' },
    'lw:granadas': { gun: 'granadas', zs: [{ x0: 140, v: 70, y: 78, hp: 16 }, { x0: 152, v: 70, y: 83, hp: 16 }, { x0: 160, v: 70, y: 76, hp: 16 }, { x0: 175, v: 70, y: 81, hp: 40, type: 'tanque' }],
      ev: [{ t: 1.45, k: 'grenade', fly: 0.45, z: [0, 1, 2, 3], d: [10, 10, 9, 8] }, { t: 2.05, k: 'grenade', fly: 0.45, z: [0, 1, 2, 3], d: [10, 9, 10, 8] }],
      reload: [2.1, 3.4], note: '2 granadas, raras' },
    'lw:chamas': { gun: 'chamas', reload: [2.2, 3.4], zs: [{ x0: 110, v: 50, y: 78, hp: 16 }, { x0: 122, v: 50, y: 83, hp: 16 }, { x0: 135, v: 50, y: 80, hp: 16 }],
      ev: [{ t: 1.2, k: 'flame', dur: 0.9, x: 72, z: [0, 1, 2], d: 2 }, ...every(1.4, 2.9, 0.25, t => ({ t, k: 'burn', z: [0, 1, 2], d: 2.4 }))], note: 'combustível raro' },
    'lw:bazuca': { gun: 'bazuca', zs: [0, 1, 2, 3, 4].map(i => ({ x0: 150 + i * 9, v: 55, y: 76 + (i * 3) % 9, hp: 20, type: i === 2 ? 'tanque' : 'normal' })),
      ev: [{ t: 1.4, k: 'rocket', fly: 0.3, z: [0, 1, 2, 3, 4], d: 999, big: true }], reload: [1.5, 3.4], note: '1 foguete, recarga lenta' },
    'lw:revolver': { gun: 'revolver', zs: [{ x0: 200, v: 50, y: 80, hp: 16 }, { x0: 230, v: 50, y: 78, hp: 16 }],
      ev: [{ t: 0.9, k: 'bullet', z: [0], d: 16 }, { t: 1.5, k: 'bullet', z: [1], d: 8 }, { t: 2, k: 'bullet', z: [1], d: 8 }], note: 'tiro na cabeça ×2,5' },
    'lw:pregadeira': { gun: 'pregadeira', zs: [{ x0: 150, v: 30, y: 78, hp: 16 }, { x0: 170, v: 30, y: 83, hp: 16 }],
      ev: every(0.9, 2.5, 0.2, (t, i) => ({ t, k: 'bullet', z: [i % 2], d: 2.5, quiet: i % 2 === 1 })), note: 'gasta sucata, deixa lento' },
    'lw:besta': { gun: 'besta', zs: [{ x0: 170, v: 25, y: 80, hp: 24, type: 'blindado' }],
      ev: [{ t: 1, k: 'bullet', z: [0], d: 12 }, { t: 2.6, k: 'bullet', z: [0], d: 12 }], note: 'fura armadura e escudo' },
    'lw:arpao': { gun: 'arpao', zs: [{ x0: 170, v: 30, y: 80, hp: 40, type: 'tanque' }],
      ev: [{ t: 1, k: 'bullet', z: [0], d: 6 }], note: 'prende no lugar' },
    'lw:escopeta': { gun: 'escopeta', zs: [{ x0: 150, v: 70, y: 77, hp: 14 }, { x0: 160, v: 70, y: 83, hp: 14 }, { x0: 175, v: 70, y: 79, hp: 14 }],
      ev: [{ t: 1.5, k: 'pellets', z: [0, 1, 2], d: [10, 10, 10] }, { t: 1.95, k: 'pellets', z: [0, 1, 2], d: [8, 8, 8] }], note: '8 tiros por tambor' },
    'lw:fuzil': { gun: 'fuzil', zs: [{ x0: 170, v: 35, y: 80, hp: 20 }, { x0: 195, v: 35, y: 78, hp: 20 }],
      ev: [0.9, 0.97, 1.04, 1.6, 1.67, 1.74].map((t, i) => ({ t, k: 'bullet', z: [i < 3 ? 0 : 1], d: 7, quiet: i % 3 > 0 })), note: 'rajadas de 3' },
    'lw:metralhadora': { gun: 'metralhadora', zs: [{ x0: 150, v: 35, y: 78, hp: 16 }, { x0: 170, v: 35, y: 83, hp: 16 }, { x0: 190, v: 35, y: 80, hp: 16 }],
      ev: every(0.9, 2.6, 0.08, (t, i) => ({ t, k: 'bullet', z: [i % 3], d: 1.2, quiet: i % 2 === 1 })), note: 'esquenta e trava' },
    'lw:rifle50': { gun: 'rifle50', zs: [0, 1, 2, 3].map(i => ({ x0: 130 + i * 22, v: 20, y: 80, hp: 24, type: i === 2 ? 'blindado' : 'normal' })),
      ev: [{ t: 1.2, k: 'pierce', z: [0, 1, 2, 3], d: [30, 30, 30, 30] }], note: 'atravessa a fila inteira' },
    'shop:aereo': { shooter: 'guard', zs: [0, 1, 2, 3, 4, 5].map(i => ({ x0: 120 + i * 16, v: 25, y: 76 + (i * 5) % 9, hp: 20, type: i === 3 ? 'tanque' : 'normal' })),
      planes: [0.6, 1.7], ev: [0, 1, 2, 3, 4, 5].map(i => ({ t: 1.25 + i * 0.07, k: 'bomb', z: [i], d: 999 })), note: 'todos os zumbis na tela' },
    'shop:furia': { shooter: 'guard', fury: true, zs: [{ x0: 170, v: 45, y: 78, hp: 20 }, { x0: 195, v: 45, y: 83, hp: 20 }],
      ev: every(0.7, 2.2, 0.3, (t, i) => ({ t, k: 'bullet', z: [i < 3 ? 0 : 1], d: 8, col: '255,110,50' })), note: '2x mais rápido, 2x dano' },
    'shop:muro': { zs: [], wall: [0.2, 1.3], ev: [{ t: 1.3, k: 'text', x: DWALL + 3, y: 40, text: 'MURO RESTAURADO', c: '#ffe066' }], note: 'muro inteiro na hora' },
    'tech:perfuracao': { shooter: 'guard', zs: [{ x0: 150, v: 25, y: 80, hp: 20 }, { x0: 168, v: 25, y: 80, hp: 20 }],
      ev: [{ t: 1, k: 'pierce', z: [0, 1], d: [10, 6] }, { t: 1.9, k: 'pierce', z: [0, 1], d: [10, 6] }, { t: 2.8, k: 'bullet', z: [1], d: 10 }], note: 'o 2º leva 60% do dano' },
    'tech:pontaoca': { shooter: 'guard', zs: [{ x0: 170, v: 35, y: 80, hp: 30 }],
      ev: [{ t: 1, k: 'bullet', z: [0], d: 10 }, { t: 1.7, k: 'bullet', z: [0], d: 20, crit: true }], note: 'dano dobrado' },
    'tech:armadilhas': { zs: [{ x0: 150, v: 45, y: 79, hp: 16 }, { x0: 175, v: 45, y: 83, hp: 16 }, { x0: 200, v: 45, y: 77, hp: 16 }], traps: [92, 74],
      ev: [0, 1, 2].flatMap(i => [92, 74].map(x => ({ t: +((150 + i * 25 - x) / 45).toFixed(2), k: 'trap', x, z: [i], d: 5 }))).sort((a, b) => a.t - b.t), note: 'dano ao se aproximar' },
    'tech:eletrico': { zs: [{ x0: 110, v: 60, y: 78, hp: 16 }, { x0: 125, v: 60, y: 83, hp: 16 }], fence: true,
      ev: every(1.2, 3.0, 0.3, t => ({ t, k: 'shock', z: [0, 1], d: 3 })), note: 'choque em quem ataca o muro' },
  };
  Object.assign(DEMOS, champDemos());
  for (const s of Object.values(DEMOS)) s.ev.sort((a, b) => a.t - b.t);

  // Prévias dos heróis de campo (chave ch:herói:basic|act|sup). Eventos próprios:
  // hbolt (raio em cadeia) · sky (raios do céu) · beam (laser/raio reto; far: atravessa a tela) · proj (faca, pedra, palheta)
  // orbital (feixe do céu + explosão) · abduct (disco voador) · tractor (ergue e derruba) · banner (nome da habilidade)
  // stun / hypno / riff / confuse (hold: o zumbi fica parado por dur) · tick (dano da confusão, sem número)
  function champDemos() {
    const out = {}, Z = (x0, v, y, hp, type) => ({ x0, v, y, hp, type });
    const add = (k, slot, spec) => { out[`ch:${k}:${slot}`] = { hero: k, col: CHAMPS[k].color, ...spec }; };
    const ban = (t, k, slot) => ({ t, k: 'banner', text: `${CHAMPS[k].skills[slot].icon} ${CHAMPS[k].skills[slot].nome.toUpperCase()}` });
    const six = (x0, v) => [0, 1, 2, 3, 4, 5].map(i => Z(x0 + i * 17, v, 76 + (i * 5) % 10, i === 3 ? 30 : 16, i === 3 ? 'tanque' : 'normal'));
    const all6 = [0, 1, 2, 3, 4, 5];

    add('profeta', 'basic', { zs: [Z(150, 30, 78, 20), Z(164, 30, 84, 20), Z(180, 30, 80, 20)],
      ev: [{ t: 1, k: 'hbolt', z: [0, 1], d: [12, 8] }, { t: 2.5, k: 'hbolt', z: [0, 1], d: [12, 8] }], note: 'raio que salta entre zumbis' });
    add('profeta', 'act', { zs: [Z(140, 25, 80, 60, 'tanque'), Z(156, 25, 76, 16), Z(166, 25, 84, 16), Z(178, 25, 79, 16)],
      ev: [{ t: 1.3, k: 'hbolt', z: [0, 1, 2, 3], d: [40, 25, 25, 25], cast: true }, ban(1.3, 'profeta', 'act')], note: 'o mais resistente leva ×4' });
    add('profeta', 'sup', { dur: 3.8, zs: six(110, 22),
      ev: [{ t: 1.4, k: 'sky', z: all6, d: 999, cast: true }, ban(1.2, 'profeta', 'sup')], note: 'todos os comuns da tela' });

    add('x9', 'basic', { zs: [Z(170, 28, 80, 30)], ev: [0.8, 1.9, 3].map(t => ({ t, k: 'hshot', hero: 'x9', z: [0], d: 10 })), note: 'laser' });
    add('x9', 'act', { zs: [Z(120, 30, 80, 16), Z(138, 30, 80, 16), Z(158, 30, 80, 16), Z(180, 30, 80, 30, 'tanque')],
      ev: [{ t: 1.3, k: 'beam', z: [0, 1, 2, 3], d: 48, c: '255,90,90', w: 3, far: true, dur: 0.35, cast: true }, ban(1.3, 'x9', 'act')], note: 'atravessa a faixa inteira' });
    add('x9', 'sup', { dur: 3.8, zs: six(110, 18),
      ev: [[0, 1], [2], [3, 4], [5]].map((z, i) => ({ t: 1.4 + i * 0.35, k: 'orbital', z, d: 999, cast: i === 0 })).concat([ban(1.1, 'x9', 'sup')]), note: 'explosões varrem o campo' });

    add('bilu', 'basic', { zs: [Z(165, 30, 80, 16)], ev: [0.8, 1.7, 2.6].map(t => ({ t, k: 'hshot', hero: 'bilu', z: [0], d: 6, fly: HSHOT.bilu.fly })), note: 'facas de circo' });
    add('bilu', 'act', { zs: [Z(105, 40, 78, 16), Z(115, 40, 84, 16), Z(125, 40, 80, 16), Z(200, 30, 80, 16)],
      ev: [{ t: 1.3, k: 'stun', hold: true, z: [0, 1, 2], dur: 1.8, cast: true }, ban(1.3, 'bilu', 'act')], note: 'atordoa quem está no muro' });
    add('bilu', 'sup', { dur: 3.8, zs: six(115, 28),
      ev: [{ t: 1.1, k: 'hypno', hold: true, z: all6, dur: 2.4, cast: true }, { t: 1.1, k: 'circus', dur: 2.6 }, ban(1.1, 'bilu', 'sup')], note: 'holofotes e confete: a horda inteira parada' });

    add('imune', 'basic', { zs: [Z(170, 28, 80, 20)], ev: [1, 2.4].map(t => ({ t, k: 'hshot', hero: 'imune', z: [0], d: 8, fly: HSHOT.imune.fly })), note: 'pedradas' });
    add('imune', 'act', { zs: [Z(130, 30, 78, 16), Z(140, 30, 84, 16), Z(150, 30, 80, 16), Z(195, 30, 80, 16)],
      ev: [{ t: 1, k: 'confuse', hold: true, z: [0, 1, 2], dur: 2.2, cast: true }, ban(1, 'imune', 'act'),
        ...every(1.3, 3.0, 0.35, t => ({ t, k: 'tick', z: [0, 1, 2], d: 2.6, quiet: true }))], note: 'o grupo se ataca' });
    add('imune', 'sup', { dur: 3.8, zs: six(115, 26),
      ev: [{ t: 1, k: 'confuse', hold: true, z: all6, dur: 2.5, cast: true }, ban(1, 'imune', 'sup'),
        ...every(1.3, 3.3, 0.35, t => ({ t, k: 'tick', z: all6, d: 2.6, quiet: true }))], note: 'todos os comuns lutam entre si' });

    add('waldir', 'basic', { zs: [Z(170, 28, 80, 24)], ev: [0.9, 2.3].map(t => ({ t, k: 'hshot', hero: 'waldir', z: [0], d: 12 })), note: 'raio de outro mundo' });
    add('waldir', 'act', { zs: [Z(130, 22, 80, 40, 'tanque'), Z(150, 25, 76, 16), Z(165, 25, 84, 16)],
      ev: [{ t: 1.9, k: 'tractor', hold: true, pre: 0.8, z: [0], d: 999, cast: true }, ban(1.1, 'waldir', 'act')], note: 'ergue e derruba o mais forte' });
    // o disco passa da esquerda para a direita (x = 4 + 70t) e abduz cada zumbi (x0 - 12t) quando está sobre ele
    const wz = [110, 130, 150, 170, 190];
    add('waldir', 'sup', { dur: 3.6, ufo: { t0: 0.5, t1: 3.1, x0: 4, v: 70 }, zs: wz.map((x, i) => Z(x, 12, 76 + (i * 5) % 10, 16)),
      ev: wz.map((x, i) => ({ t: +((x - 4) / 82).toFixed(2), k: 'abduct', z: [i], d: 999, cast: i === 0 })).concat([ban(0.8, 'waldir', 'sup')]), note: 'abduz os zumbis comuns' });

    add('ze', 'basic', { zs: [Z(165, 30, 80, 16)], ev: every(0.8, 3.2, 0.8, t => ({ t, k: 'hshot', hero: 'ze', z: [0], d: 4, fly: HSHOT.ze.fly })), note: 'palhetas' });
    add('ze', 'act', { zs: [Z(100, 40, 78, 16), Z(110, 40, 84, 16), Z(122, 40, 80, 16), Z(200, 30, 80, 16)],
      ev: [{ t: 1.2, k: 'riff', hold: true, z: [0, 1, 2], dur: 1.8, cast: true }, ban(1.2, 'ze', 'act')], note: 'atordoa quem está no muro' });
    add('ze', 'sup', { zs: [Z(95, 40, 78, 16), Z(105, 40, 84, 16), Z(115, 40, 80, 30, 'tanque'), Z(175, 30, 77, 16), Z(195, 30, 83, 16)],
      ev: [{ t: 1.3, k: 'riff', big: true, z: [0, 1, 2], d: 999, cast: true }, ban(1.3, 'ze', 'sup')], note: 'derruba quem está no muro' });

    // heróis do evento de Halloween
    add('zica', 'basic', { zs: [Z(165, 30, 80, 16)], ev: [0.8, 1.7, 2.6].map(t => ({ t, k: 'hshot', hero: 'zica', z: [0], d: 6, fly: HSHOT.zica.fly })), note: 'ramos de arruda' });
    add('zica', 'act', { zs: [Z(105, 40, 78, 16), Z(115, 40, 84, 16), Z(125, 40, 80, 16), Z(200, 30, 80, 16)],
      ev: [{ t: 1.3, k: 'prayer', hold: true, z: [0, 1, 2], dur: 1.9, cast: true }, ban(1.3, 'zica', 'act')], note: 'luz do céu e terço: o grupo fica parado' });
    add('zica', 'sup', { dur: 3.8, zs: [Z(80, 40, 78, 30, 'tanque'), Z(90, 40, 84, 16), Z(100, 40, 80, 16), Z(150, 30, 77, 16)],
      ev: [{ t: 0.9, k: 'shield', dur: 2.8, cast: true }, { t: 1.6, k: 'text', x: DWALL + 20, y: 34, text: 'sem dano', c: '#aaffb4' }, ban(0.9, 'zica', 'sup')], note: 'redoma: o muro não leva dano' });

    add('sebastiao', 'basic', { zs: [Z(110, 40, 80, 24)], ev: [1.2, 2.7].map(t => ({ t, k: 'hshot', hero: 'sebastiao', z: [0], d: 12, fly: HSHOT.sebastiao.fly })), note: 'terra do cemitério' });
    add('sebastiao', 'act', { zs: [Z(130, 22, 80, 40, 'tanque'), Z(150, 25, 76, 16), Z(165, 25, 84, 16)],
      ev: [{ t: 1.5, k: 'grave', z: [0], d: 999, cast: true }, { t: 2.3, k: 'text', x: 136, y: 50, text: '⚰️ AFUNDOU!', c: '#c8aa6e' }, ban(1.2, 'sebastiao', 'act')], note: 'o mais forte afunda numa cova' });
    add('sebastiao', 'sup', { dur: 3.8, zs: [Z(95, 40, 78, 16), Z(105, 40, 84, 16), Z(115, 40, 80, 30, 'tanque'), Z(175, 30, 77, 16), Z(195, 30, 83, 16)],
      ev: [0, 1, 2].map(i => ({ t: 1.3 + i * 0.18, k: 'grave', z: [i], d: 999, cast: i === 0 }))
        .concat([{ t: 1.4, k: 'text', x: DWALL + 10, y: 40, text: '🪦 DESCANSE EM PAZ', c: '#c8aa6e' }, { t: 2.2, k: 'hypno', hold: true, z: [3, 4], dur: 1.4 }, ban(1.2, 'sebastiao', 'sup')]),
      note: 'enterra quem está no muro; lápides seguram o resto' });

    add('noel', 'basic', { zs: [Z(160, 30, 80, 16)], ev: [0.8, 1.9, 3].map(t => ({ t, k: 'hshot', hero: 'noel', z: [0], d: 8, fly: HSHOT.noel.fly })), note: 'presentes que estouram em confete' });
    add('noel', 'act', { zs: [Z(170, 25, 80, 16)], ev: [{ t: 1.2, k: 'text', x: 60, y: 40, text: '🎁 +munição +sucata', c: '#ffd84a', cast: true }, ban(1.2, 'noel', 'act')], note: 'presentes caem no abrigo' });
    add('noel', 'sup', { dur: 3.8, zs: six(110, 20), ev: [{ t: 1.3, k: 'hypno', hold: true, z: all6, dur: 2.2, cast: true }, { t: 1.4, k: 'text', x: 150, y: 40, text: '💤 NOITE FELIZ', c: '#dfe8ff' }, ban(1.2, 'noel', 'sup')], note: 'a horda inteira dorme' });
    add('rosa', 'basic', { zs: [Z(160, 30, 80, 16)], ev: [0.8, 1.8, 2.8].map(t => ({ t, k: 'hshot', hero: 'rosa', z: [0], d: 7, fly: HSHOT.rosa.fly })), note: 'forminhas quentes' });
    add('rosa', 'act', { zs: [Z(170, 25, 80, 16)], ev: [{ t: 1.2, k: 'text', x: DWALL + 10, y: 40, text: '🍽️ muro + feridos curados', c: '#ffd27a', cast: true }, ban(1.2, 'rosa', 'act')], note: 'repara o muro e cura' });
    add('rosa', 'sup', { dur: 3.6, zs: [Z(110, 30, 80, 16), Z(135, 30, 80, 16), Z(160, 30, 80, 30, 'tanque'), Z(185, 30, 80, 16), Z(150, 30, 70, 16)],
      ev: [{ t: 1.3, k: 'beam', z: [0, 1, 2, 3], d: 999, c: '232,184,96', w: 7, far: true, dur: 0.5, cast: true }, ban(1.2, 'rosa', 'sup')], note: 'esmaga a faixa mais cheia' });
    return out;
  }

  const demoT = spec => spec.dur || 3.4;
  // vida, morte e posição de cada zumbi no instante t
  function demoState(spec, t) {
    return spec.zs.map((z, i) => {
      let hp = z.hp, dead = null, hit = -9, burn = false, dmg = [], by = null;
      // janelas em que o zumbi fica parado (atordoado, hipnotizado, confuso, erguido pelo raio trator)
      const holds = spec.ev.filter(e => e.hold && e.z && e.z.includes(i)).map(e => [e.t - (e.pre || 0), e.t + (e.dur || 0), e.k]);
      for (const e of spec.ev) {
        if (e.t > t) break;
        const j = e.z ? e.z.indexOf(i) : -1;
        if (j < 0 || dead !== null) continue;
        const d = Array.isArray(e.d) ? e.d[j] : e.d;
        if (!d) continue;
        hp -= d; hit = e.t;
        if (e.k === 'flame' || e.k === 'burn') burn = true;
        if (e.k !== 'burn' && e.k !== 'flame' && !e.quiet && d < 900) dmg.push({ t: e.t, d, crit: e.crit });
        if (hp <= 0) { dead = e.t; by = e.k; }
      }
      const tt = dead !== null ? dead : t;
      const still = holds.reduce((a, [h0, h1]) => a + Math.max(0, Math.min(h1, tt) - Math.max(h0, 0)), 0);
      const x = Math.max(DSTOP + (i % 3) * 5, z.x0 - z.v * (tt - still));
      const held = dead === null ? holds.find(([h0, h1]) => t >= h0 && t < h1) : null;
      return { ...z, i, hp: Math.max(0, hp), dead, by, hit, burn, dmg, x, atWall: x <= DSTOP + (i % 3) * 5 + 0.01,
        held: held ? held[2] : null, heldAge: held ? t - held[0] : 0 };
    });
  }
  // ponto onde caem a granada, o foguete e as bombas: centro dos atingidos no instante do impacto
  function demoAim(spec, e) {
    if (e.x != null) return { x: e.x, y: e.y ?? 74 };
    const zs = demoState(spec, e.t - 0.001).filter((z, i) => e.z.includes(i));
    return { x: zs.reduce((a, z) => a + z.x, 0) / zs.length, y: zs.reduce((a, z) => a + z.y, 0) / zs.length - 6 };
  }

  function demoBackground() {
    for (let y = 0; y < 66; y += 6) rect(mix([40, 30, 70], [150, 80, 110], y / 66), 0, y, DW, 6);
    for (let i = 0; i < 9; i++) rect([46, 36, 72], i * 24 + 6, 30 + (i * 7) % 18, 18, 40);
    rect([66, 62, 70], 0, 66, DW, 24);
    for (let x = 60; x < DW; x += 22) rect([150, 140, 110], x, 86, 10, 1);
  }
  function demoWall(spec, t) {
    let hpFrac = 1;
    if (spec.wall) hpFrac = t < spec.wall[1] ? 0.2 : 1;
    rect([110, 80, 50], DWALL, 46, 7, 40);
    for (let y = 48; y < 86; y += 4) rect([90, 64, 40], DWALL, y, 7, 1);
    if (hpFrac < 1) {   // muro rachado
      rect([40, 30, 26], DWALL + 2, 52, 1, 8); rect([40, 30, 26], DWALL + 3, 60, 1, 6); rect([40, 30, 26], DWALL + 1, 70, 2, 1);
    }
    if (spec.fence) {
      ctx.strokeStyle = 'rgba(200,200,210,0.8)'; ctx.lineWidth = 0.6;
      for (const y of [56, 64, 72]) { ctx.beginPath(); ctx.moveTo(DWALL + 7, y); ctx.lineTo(DWALL + 11, y); ctx.stroke(); }
      rect([120, 120, 130], DWALL + 11, 52, 1, 30);
    }
    if (spec.wall) {
      const shown = t < spec.wall[1] ? 0.2 : Math.min(1, 0.2 + (t - spec.wall[1]) * 3);
      rect('#141414', DWALL - 8, 40, 23, 3);
      ctx.fillStyle = shown < 0.4 ? '#e05a4f' : '#7cc96b'; ctx.fillRect(DWALL - 8, 40, 23 * shown, 3);
      if (t > spec.wall[1] && t < spec.wall[1] + 0.8)
        for (let k = 0; k < 10; k++) rect('#ffe066', DWALL + ((k * 37 + Math.floor(t * 20) * 13) % 9) - 1, 48 + (k * 11 + Math.floor(t * 20) * 7) % 36, 1, 1);
    }
  }
  function demoShooter(spec, t) {
    rect([122, 90, 48], DLX - 8, DLY, 16, 28); rect([90, 64, 32], DLX - 8, DLY, 16, 2);   // caixotes
    const fired = spec.ev.some(e => e.t - (e.fly || 0) <= t && t - (e.t - (e.fly || 0)) < 0.06 && ['bullet', 'pellets', 'pierce', 'grenade', 'rocket', 'proj', 'beam', 'hbolt', 'hshot'].includes(e.k));
    if (spec.hero) {
      // brilho na cor do herói ao usar a habilidade
      const cast = spec.ev.find(e => e.cast && t >= e.t - (e.pre || 0) - 0.4 && t < e.t + 0.3);
      if (cast) { ctx.fillStyle = `rgba(${spec.col},0.3)`; ctx.beginPath(); ctx.arc(DLX, DLY - 10, 13, 0, 7); ctx.fill(); }
      drawLook(DLX, DLY, CHAMPS[spec.hero].look, { pose: 'aim', face: 1, phase: 0 });
    } else if (spec.shooter === 'guard') {
      drawHuman(DLX, DLY, { pose: 'aim', face: 1, phase: 0, skin: [200, 150, 110], hair: [40, 30, 20], ...JOBLOOK.guarda });
      if (spec.fury) { ctx.fillStyle = 'rgba(255,90,40,0.25)'; ctx.beginPath(); ctx.arc(DLX, DLY - 9, 11, 0, 7); ctx.fill(); }
    } else drawLook(DLX, DLY, Profile.look(), { pose: 'aim', face: 1, phase: 0, gun: spec.gun });
    const tip = demoTip(spec);
    if (fired) { rect('#fff4b0', tip.x, tip.y - 1, 3, 3); }
    if (spec.reload && t >= spec.reload[0] && t <= spec.reload[1]) {
      const f = (t - spec.reload[0]) / (spec.reload[1] - spec.reload[0]);
      ctx.strokeStyle = 'rgba(150,190,255,0.95)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(DLX, DLY - 24, 4, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
      ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#aaccff'; ctx.fillText('recarregando', DLX + 7, DLY - 22);
    }
  }
  // raio em zigue-zague entre dois pontos
  function zig(x1, y1, x2, y2, col) {
    ctx.strokeStyle = `rgba(${col},0.95)`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    for (let s = 1; s < 5; s++) ctx.lineTo(x1 + (x2 - x1) * s / 5 + (s % 2 ? 2 : -2), y1 + (y2 - y1) * s / 5 + (s % 2 ? -2 : 2));
    ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.4; ctx.stroke();
  }
  const ufoAt = (spec, t) => ({ x: spec.ufo.x0 + spec.ufo.v * t, y: 14 + Math.sin(t * 5) * 1.5 });
  const demoTip = spec => {
    const g = spec.gun && GUNS[spec.gun] ? GUNS[spec.gun].tip : [9, -11];
    return { x: DLX + g[0], y: DLY + g[1] };
  };
  function demoZombie(z, t) {
    const L = zlook({ id: 9000 + z.i * 7, type: z.type || 'normal' });
    if (z.dead !== null && z.by === 'abduct') {   // sobe para o disco voador, encolhendo
      const age = t - z.dead;
      if (age > 0.7) return;
      drawHuman(z.x, z.y - age * 55, { ...L, alpha: 1 - age / 0.7, scale: (L.scale || 1) * (1 - age * 0.6), pose: 'zwalk', phase: z.i });
      return;
    }
    if (z.dead !== null && z.by === 'grave') {   // Sebastião: a cova abre, o zumbi afunda, a terra fecha e sobe uma lápide
      const age = t - z.dead, x = Math.round(z.x), y = Math.round(z.y);
      if (age > 2.4) return;
      ctx.globalAlpha = Math.min(1, (2.4 - age) / 0.5);
      if (age < 1.1) {
        const w = Math.round(6 + 6 * Math.min(1, age / 0.25));
        rect([24, 16, 12], x - w, y - 1, w * 2, 3); rect([12, 8, 6], x - w + 2, y, w * 2 - 4, 2);
        rect([110, 84, 54], x - w - 3, y - 2, 4, 2); rect([92, 70, 44], x + w - 1, y - 2, 4, 2);
        const f = Math.min(1, age / 0.9);
        ctx.save(); ctx.beginPath(); ctx.rect(x - 30, 0, 60, y + 1); ctx.clip();
        drawHuman(x + Math.round(Math.sin(age * 30) * f), y + Math.round(f * 19 * (L.scale || 1)), { ...L, pose: 'zwalk', phase: z.i });
        ctx.restore();
      } else {
        const h = Math.round(9 * Math.min(1, (age - 1.1) / 0.35));
        rect([96, 74, 48], x - 8, y - 1, 16, 2); rect([110, 86, 56], x - 6, y - 2, 12, 1);
        rect([116, 116, 124], x - 3, y - 1 - h, 7, h); rect([136, 136, 146], x - 2, y - 2 - h, 5, 1);
        if (h > 5) { rect([80, 80, 88], x, y - h + 1, 1, 4); rect([80, 80, 88], x - 1, y - h + 2, 3, 1); }
      }
      ctx.globalAlpha = 1;
      return;
    }
    if (z.dead !== null) {
      const age = t - z.dead, a = age > 1.2 ? Math.max(0, 1 - (age - 1.2) / 0.6) : 1;
      if (a <= 0) return;
      drawHuman(z.x, z.y, { ...L, rot: Math.PI / 2 * 0.95, alpha: a, pose: 'stand' });
      return;
    }
    const frozen = z.held && z.held !== 'confuse';   // confusos continuam se mexendo (atacando uns aos outros)
    L.pose = frozen ? 'zwalk' : z.atWall || z.held ? 'zattack' : 'zwalk';
    L.phase = frozen ? z.i : t * (z.atWall || z.held ? 4 : z.v * 0.3) + z.i;
    L.flash = t - z.hit < 0.08;
    const lift = z.held === 'tractor' ? Math.min(14, z.heldAge * 22) : 0;
    drawHuman(z.x, z.y - lift, L);
    const top = z.y - lift - 19 * (L.scale || 1);
    if (z.held === 'stun' || z.held === 'hypno' || z.held === 'riff') stars(z.x, top - 2, 4);
    if (z.held === 'confuse') {   // aura roxa e mordidas no vizinho
      ctx.fillStyle = `rgba(170,110,230,${0.14 + 0.08 * Math.sin(t * 5 + z.i)})`; ctx.beginPath(); ctx.ellipse(z.x, z.y - 9, 7, 11, 0, 0, Math.PI * 2); ctx.fill();
      demoText(z.x, top - 1, '?!', '#d0a0ff', 0.1, 1);
      if (Math.sin(t * 9 + z.i * 3) > 0.8) for (let k = 0; k < 3; k++) rect([220, 60, 80], z.x + 4 + k, z.y - 12 - k, 1, 1);
    }
    if (z.held === 'prayer') for (let k = 0; k < 3; k++) { const ang = t * 4 + k * 2.1 + z.i; rect(k % 2 ? [90, 190, 80] : [140, 230, 120], z.x + Math.cos(ang) * 6, top - 2 + Math.sin(ang) * 2, 2, 1); }   // folhas de arruda
    if (z.burn) for (let k = 0; k < 3; k++) rect(pick(['#ffd040', '#ff8a20', '#ff5020']), z.x - 3 + Math.random() * 6, z.y - 6 - Math.random() * 12, 1, 2);
    if (z.hp < z.hp0) {
      const by = z.y - 19 * (L.scale || 1) - 3;
      rect('#141414', z.x - 6, by, 12, 2);
      ctx.fillStyle = '#e05a4f'; ctx.fillRect(z.x - 6, by, 12 * z.hp / z.hp0, 2);
    }
  }
  function demoBoom(x, y, age, big) {
    if (age < 0 || age > 0.5) return;
    const r = (big ? 26 : 16) * Math.min(1, age / 0.15), a = 1 - age / 0.5;
    ctx.fillStyle = `rgba(255,180,60,${0.6 * a})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(255,240,180,${0.8 * a})`; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, 7); ctx.fill();
  }
  function demoText(x, y, s, c, age, dur = 0.7) {
    if (age < 0 || age > dur) return;
    ctx.globalAlpha = 1 - age / dur;
    ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#000'; ctx.fillText(s, x + 0.5, y - age * 10 + 0.5);
    ctx.fillStyle = c; ctx.fillText(s, x, y - age * 10);
    ctx.globalAlpha = 1;
  }
  function demoEffects(spec, zs, t) {
    const tip = spec.shooter === 'guard' ? { x: DLX + 9, y: DLY - 11 } : demoTip(spec);
    const at = i => zs[i];
    for (const e of spec.ev) {
      const age = t - e.t;
      // efeitos que começam antes do impacto: projétil em voo, raio trator, feixe do disco, feixe orbital e as notas
      const lead = e.fly || e.pre || { abduct: 0.4, orbital: 0.3, riff: 0.2 }[e.k] || 0;
      if (age < -lead - 0.01 || age > 1.4) continue;
      const col = e.col || '255,250,200';
      const line = (x, y) => { ctx.strokeStyle = `rgba(${col},0.9)`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(x, y); ctx.stroke(); };
      switch (e.k) {
        case 'bullet': if (age >= 0 && age < 0.06) { const z = at(e.z[0]); line(z.x, z.y - 10); } break;
        case 'pellets': if (age >= 0 && age < 0.07) { for (const i of e.z) line(at(i).x, at(i).y - 9); line(at(e.z[0]).x + 14, 70); line(at(e.z[0]).x + 10, 88); } break;
        case 'pierce': if (age >= 0 && age < 0.09) { const far = at(e.z[e.z.length - 1]); line(far.x + 8, far.y - 10); } break;
        case 'grenade': case 'rocket': {
          const p = demoAim(spec, e);
          if (age < 0) {
            const f = 1 + age / e.fly, x = tip.x + (p.x - tip.x) * f;
            const y = tip.y + (p.y - tip.y) * f - (e.k === 'grenade' ? Math.sin(f * Math.PI) * 18 : 0);
            rect(e.k === 'rocket' ? [200, 200, 190] : [60, 70, 40], x - 1, y - 1, 3, 2);
            if (e.k === 'rocket') rect('#ff9a30', x - 4, y - 1, 3, 2);
          } else demoBoom(p.x, p.y, age, e.big);
          break;
        }
        case 'flame':
          if (age >= 0 && age <= e.dur) for (let k = 0; k < 14; k++) {
            const f = ((k * 0.13 + t * 3) % 1), x = tip.x + (e.x + 12 - tip.x) * f, y = tip.y + (82 - tip.y) * f + Math.sin(k * 7 + t * 20) * 4 * f;
            rect(pick(['#ffd040', '#ff8a20', '#ff5020']), x, y, 2, 2);
          }
          break;
        case 'bomb': { const z = at(e.z[0]); demoBoom(z.x, z.y - 6, age, false); break; }
        case 'trap': if (age >= 0 && age < 0.3) for (let k = 0; k < 4; k++) rect('#ffd060', e.x - 2 + k, 84 - k % 2 * 3, 1, 1); break;
        case 'shock':
          if (age >= 0 && age < 0.12) for (const i of e.z) {
            const z = at(i); if (z.dead !== null && z.dead < e.t) continue;
            ctx.strokeStyle = 'rgba(160,220,255,0.95)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(DWALL + 11, z.y - 12);
            for (let s = 1; s <= 4; s++) ctx.lineTo(DWALL + 11 + (z.x - DWALL - 11) * s / 4, z.y - 12 + (s % 2 ? -3 : 3));
            ctx.stroke();
          }
          break;
        case 'text': demoText(e.x, e.y, e.text, e.c, age, 1.2); break;
        // ---- heróis de campo
        case 'hbolt':
          if (age >= 0 && age < 0.2) { let p = tip; for (const i of e.z) { const z = at(i); zig(p.x, p.y, z.x, z.y - 10, spec.col); p = { x: z.x, y: z.y - 10 }; } }
          break;
        case 'sky':
          if (age >= 0 && age < 0.25) for (const i of e.z) { const z = at(i); zig(z.x + ((i * 13) % 20) - 10, 0, z.x, z.y - 10, spec.col); }
          break;
        case 'hshot': { const z = at(e.z[0]); drawHeroShot(e.hero, tip, { x: z.x, y: z.y - 10 }, age + (e.fly || 0)); break; }
        case 'beam': {
          const dur = e.dur || 0.08;
          if (age < 0 || age > dur) break;
          // far: desce até o primeiro zumbi e segue reto pela faixa até o fim da tela
          const z = at(e.z[0]), a = 1 - age / dur, zy0 = z.y - 10;
          const path = () => { ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(z.x, zy0); if (e.far) ctx.lineTo(DW, zy0); };
          ctx.strokeStyle = `rgba(${e.c},${0.35 * a})`; ctx.lineWidth = e.w * 3; path(); ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${0.9 * a})`; ctx.lineWidth = Math.max(0.6, e.w * 0.6); path(); ctx.stroke();
          break;
        }
        case 'proj': {
          if (age >= 0 || age < -e.fly) break;
          const z = at(e.z[0]), f = 1 + age / e.fly;
          const x = tip.x + (z.x - tip.x) * f, y = tip.y + (z.y - 10 - tip.y) * f - (e.arc ? Math.sin(f * Math.PI) * e.arc : 0);
          rect(e.c, x - 1, y - 1, 3, 2);
          break;
        }
        case 'orbital': {
          const z = at(e.z[0]);
          if (age >= -0.3 && age < 0) { ctx.fillStyle = `rgba(${spec.col},${0.5 + (age + 0.3)})`; ctx.fillRect(z.x - 1, 0, 2, z.y - 4); }
          demoBoom(z.x, z.y - 6, age, true);
          break;
        }
        case 'abduct': {
          const z = at(e.z[0]), u = ufoAt(spec, e.t);
          if (age >= -0.4 && age < 0.5) {
            ctx.fillStyle = `rgba(${spec.col},0.28)`;
            ctx.beginPath(); ctx.moveTo(u.x - 3, u.y + 3); ctx.lineTo(u.x + 3, u.y + 3); ctx.lineTo(z.x + 9, z.y + 2); ctx.lineTo(z.x - 9, z.y + 2); ctx.closePath(); ctx.fill();
          }
          break;
        }
        case 'tractor': {
          const z = at(e.z[0]);
          if (age >= -e.pre && age < 0) {
            ctx.strokeStyle = `rgba(${spec.col},0.6)`; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(z.x, z.y - 12 - Math.min(14, (age + e.pre) * 22)); ctx.stroke();
          }
          if (age >= 0 && age < 0.3) demoBoom(z.x, z.y - 2, age, false);
          break;
        }
        case 'stun': {   // chicote do domador: estende ondulando, estala no grupo e recolhe
          const z = at(e.z[1] ?? e.z[0]), u = age + 0.25;
          if (u >= 0 && u < 0.6) {
            const ext = Math.min(1, u / 0.25), back = u > 0.35 ? Math.min(1, (u - 0.35) / 0.25) : 0, reach = ext * (1 - back);
            const tx = tip.x + (z.x - tip.x) * reach, ty = tip.y + (z.y - 12 - tip.y) * reach;
            ctx.strokeStyle = 'rgba(110,70,36,0.95)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
            for (let k = 1; k <= 12; k++) { const p = k / 12; ctx.lineTo(tip.x + (tx - tip.x) * p, tip.y + (ty - tip.y) * p - Math.sin(p * Math.PI) * 16 * reach + Math.sin(p * 9 - u * 40) * 3 * (1 - p) * (1 - ext * 0.6)); }
            ctx.stroke();
          }
          if (age >= -0.03 && age < 0.25) for (let k = 0; k < 8; k++) { const ang = k / 8 * Math.PI * 2, r = 3 + Math.max(0, age) * 40; rect(k % 2 ? '#fff096' : '#ffffff', z.x + Math.cos(ang) * r, z.y - 12 + Math.sin(ang) * r * 0.6, 1, 1); }
          if (age >= 0) demoText(at(e.z[0]).x + 6, 46, 'ESTALO!', '#ffe066', age, 0.7);
          break;
        }
        case 'circus': {   // Grande espetáculo: holofotes varrendo e confete
          if (age < 0 || age > e.dur) break;
          const a = Math.min(1, age / 0.3) * Math.min(1, (e.dur - age) / 0.5);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (const [sx, col, sp, ph] of [[DWALL + 30, '255,220,110', 1.6, 0], [DW - 6, '255,120,200', 2, 2]]) {
            const tx = DWALL + 40 + (DW - DWALL - 60) * (0.5 + 0.5 * Math.sin(age * sp + ph));
            ctx.fillStyle = `rgba(${col},${0.22 * a})`; ctx.beginPath(); ctx.moveTo(sx - 1, 0); ctx.lineTo(sx + 1, 0); ctx.lineTo(tx + 14, 90); ctx.lineTo(tx - 14, 90); ctx.closePath(); ctx.fill();
          }
          ctx.restore();
          ctx.globalAlpha = a;
          for (let k = 0; k < 24; k++) rect(['#ff5a7a', '#ffe066', '#5ad0ff', '#8fd14f', '#d07aff'][k % 5], DWALL + 6 + ((k * 37.3) % (DW - DWALL - 8)) + Math.sin(age * 3 + k) * 3, (k * 19.7 + age * (22 + k % 4 * 6)) % 90, 2, 1);
          ctx.globalAlpha = 1;
          break;
        }
        case 'confuse':   // A Imune: ondas de sussurro saindo dela até o grupo (ou atravessando o campo, no Chamado)
          if (age >= -0.5 && age < 0.3) for (let k = 0; k < 3; k++) {
            const u = (age + 0.5) / 0.8 * 1.3 - k * 0.15;
            if (u < 0 || u > 1) continue;
            const cx = e.z.reduce((a, i) => a + at(i).x, 0) / e.z.length, x = tip.x + (cx - tip.x) * u, y = tip.y + (66 - tip.y) * u, al = Math.sin(u * Math.PI);
            ctx.strokeStyle = `rgba(190,140,255,${0.8 * al})`; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(x, y, (e.z.length > 4 ? 8 : 4) + u * 6, -0.9, 0.9); ctx.stroke();
          }
          if (e.z.length > 4 && age >= 0 && age < 0.9) {   // o Chamado: anéis roxos atravessando o campo
            ctx.strokeStyle = `rgba(190,140,255,${0.5 * (1 - age / 0.9)})`; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.ellipse(tip.x, 74, 10 + age * 170, 6 + age * 30, 0, -1.4, 1.4); ctx.stroke();
          }
          break;
        case 'hypno':
          if (age >= 0 && age < 0.8) {
            ctx.strokeStyle = `rgba(${spec.col},${0.8 * (1 - age / 0.8)})`; ctx.lineWidth = 1;
            const cx = e.z.reduce((a, i) => a + at(i).x, 0) / e.z.length;
            for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.ellipse(cx, 74, age * 90 + r * 10, age * 30 + r * 4, 0, 0, 7); ctx.stroke(); }
          }
          break;
        case 'riff':
          if (age >= -0.2 && age < 0.9) for (let n = 0; n < (e.big ? 10 : 6); n++) {
            const f = ((age + 0.2) * 1.1 + n * 0.13) % 1;
            demoText(tip.x + f * (e.big ? 90 : 60), tip.y - 4 + Math.sin(n * 2 + f * 9) * 6, n % 2 ? '♪' : '♫', `rgb(${spec.col})`, 0.05, 1);
          }
          if (age >= 0 && age < 0.4) {
            ctx.strokeStyle = `rgba(${spec.col},${0.8 * (1 - age / 0.4)})`; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(DWALL + 4, 70, 8 + age * (e.big ? 120 : 70), -1.2, 1.2); ctx.stroke();
          }
          break;
        case 'prayer': {   // Dona Zica: luz do céu e o terço girando sobre o grupo
          if (age < 0 || age > 1.6) break;
          const cx = e.z.reduce((a, i) => a + at(i).x, 0) / e.z.length, gy = at(e.z[0]).y, cy = gy - 32;
          if (age < 0.8) {
            const a = Math.min(1, age / 0.15) * (1 - age / 0.8), g = ctx.createLinearGradient(0, 0, 0, gy);
            g.addColorStop(0, 'rgba(255,240,170,0)'); g.addColorStop(0.6, `rgba(190,255,190,${0.35 * a})`); g.addColorStop(1, `rgba(255,250,200,${0.55 * a})`);
            ctx.fillStyle = g; ctx.fillRect(cx - 16, 0, 32, gy + 2);
          }
          ctx.globalAlpha = Math.min(1, age / 0.2) * Math.min(1, (1.6 - age) / 0.4);
          const r = 9 + Math.min(1, age / 0.3) * 4;
          for (let k = 0; k < 12; k++) { const ang = age * 2.2 + k / 12 * Math.PI * 2; rect(k % 4 ? [230, 220, 190] : [140, 220, 150], cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.45, 1, 1); }
          rect([230, 220, 190], cx, cy + r * 0.45, 1, 4); rect([255, 230, 140], cx, cy + r * 0.45 + 4, 1, 5); rect([255, 230, 140], cx - 2, cy + r * 0.45 + 5, 5, 1);
          ctx.globalAlpha = 1;
          break;
        }
        case 'shield': {   // Dona Zica: redoma verde sobre o muro, com faíscas quando os zumbis batem
          if (age < 0 || age > e.dur) break;
          const a = Math.min(1, age / 0.3) * Math.min(1, (e.dur - age) / 0.5), pulse = 0.5 + 0.5 * Math.sin(age * 8), cx = DWALL + 4, cy = 62;
          ctx.globalAlpha = a;
          ctx.fillStyle = `rgba(120,220,140,${0.1 + 0.06 * pulse})`; ctx.beginPath(); ctx.ellipse(cx, cy, 16, 40, 0, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = `rgba(170,255,180,${0.5 + 0.3 * pulse})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy, 16, 40, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
          for (let k = 0; k < 5; k++) { const ang = -Math.PI / 2 + ((k / 5 + age * 0.1) % 1) * Math.PI, x = cx + Math.cos(ang) * 16, y = cy + Math.sin(ang) * 40; rect([230, 255, 220], x, y - 1, 1, 3); rect([230, 255, 220], x - 1, y, 3, 1); }
          if ((age * 4) % 1 < 0.35) for (let k = 0; k < 4; k++) rect([170, 255, 180], cx + 15 + ((age * 37 + k * 5) % 7), 70 + ((k * 13 + age * 29) % 14) - 8, 1, 1);   // faíscas dos golpes
          ctx.globalAlpha = 1;
          break;
        }
        case 'banner':
          if (age >= 0 && age < 1.4) {
            ctx.globalAlpha = Math.min(1, (1.4 - age) * 3);
            ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(DW / 2 - 64, 14, 128, 13);
            ctx.fillStyle = `rgb(${spec.col})`; ctx.fillText(e.text, DW / 2, 24);
            ctx.globalAlpha = 1;
          }
          break;
      }
    }
    if (spec.ufo && t >= spec.ufo.t0 && t < spec.ufo.t1) {   // disco voador do Seu Waldir
      const u = ufoAt(spec, t);
      ctx.fillStyle = '#9aa6b0'; ctx.beginPath(); ctx.ellipse(u.x, u.y, 11, 3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(${spec.col},0.85)`; ctx.beginPath(); ctx.ellipse(u.x, u.y - 2, 5, 3, 0, Math.PI, 0); ctx.fill();
      for (let k = -1; k <= 1; k++) rect((Math.floor(t * 8) + k) % 2 ? '#ffe066' : '#ffffff', u.x + k * 6, u.y + 1, 1, 1);
    }
    // números de dano
    for (const z of zs) for (const h of z.dmg) {
      const age = t - h.t;
      demoText(z.x + 4, z.y - 22 - (z.i % 3) * 7, h.crit ? `-${h.d} CRÍTICO!` : `-${h.d}`, h.crit ? '#ffa040' : '#ffe9a0', age, 0.6);
    }
    if (spec.traps) for (const x of spec.traps) { rect([110, 110, 120], x - 3, 84, 7, 1); for (let k = 0; k < 3; k++) rect([170, 170, 180], x - 2 + k * 2, 82, 1, 2); }
    if (spec.planes && t > spec.planes[0] && t < spec.planes[1]) {
      const f = (t - spec.planes[0]) / (spec.planes[1] - spec.planes[0]);
      for (const [dx, y] of [[0, 14], [-24, 22]]) {
        const x = -30 + (DW + 60) * f + dx;
        rect([70, 76, 70], x - 9, y, 18, 3); rect([60, 66, 60], x - 3, y - 3, 6, 9); rect([60, 66, 60], x - 9, y - 2, 3, 3);
      }
    }
  }

  // Desenha a prévia `key` no canvas c, no instante t (em loop)
  function demo(c, key, t) {
    const spec = DEMOS[key];
    if (!spec) return false;
    t %= demoT(spec);
    const oc = ctx, on = night;
    ctx = c.getContext('2d'); night = 0;
    const k = c.width / DW;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.imageSmoothingEnabled = false;
    demoBackground();
    demoWall(spec, t);
    const zs = demoState(spec, t).map((z, i) => ({ ...z, hp0: spec.zs[i].hp }));
    demoShooter(spec, t);
    for (const z of [...zs].sort((a, b) => a.y - b.y)) demoZombie(z, t);
    demoEffects(spec, zs, t);
    if (spec.note) {
      ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(DW - ctx.measureText(spec.note).width - 8, 2, ctx.measureText(spec.note).width + 6, 9);
      ctx.fillStyle = '#efe6c0'; ctx.fillText(spec.note, DW - 5, 9);
    }
    ctx = oc; night = on;
    return true;
  }
  const hasDemo = key => !!DEMOS[key];

  // contagem das marcas no chão (usada nos testes e no debug)
  const marks = () => ({ corpses: corpses.length, kept: corpses.filter(c => c.kept).length, blood: decals.filter(d => !d.c).length, keptBlood: decals.filter(d => d.kept).length, pieces: pieces.length });
  // debug: testar os Fogos da Virada fora da data
  const virada = { show: () => newYearShow(), boss: () => { for (let i = 0; i < 3; i++) firework(i * 0.35, 380 + rand(-30, 30)); }, force: v => { viradaForce = !!v; }, forced: () => viradaForce, count: () => fireworks.length };
  // ponto do mundo (x, y) → fração da largura e da altura do canvas (conta o cenário extra à esquerda)
  const frac = (x, y) => { const vw = cv && scale ? cv.width / scale : W; return { fx: (x + EX) / vw, fy: y / H }; };
  return { init, update, draw, float, gunTip, portrait, zportrait, demo, hasDemo, marks, restyle, virada, frac };
})();
