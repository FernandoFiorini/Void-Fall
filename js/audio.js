'use strict';

// Música e efeitos sonoros gerados na hora com a Web Audio API (sem arquivos de áudio).
const Sound = (() => {
  const P = k => Settings.get(k);

  let ac = null, master, musicBus, sfxBus, musicVerb, sfxVerb, noiseBuf;
  const moodGain = {};
  const MOODS = ['menu', 'day', 'tension', 'night', 'boss'];   // momentos com música própria
  let mood = 'day', step = 0, nextTime = 0, bar = 0;
  let voices = 0;
  const last = {};
  let ambientT = 0, groanT = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const panOf = x => x == null ? 0 : Math.max(-0.8, Math.min(0.8, (x / 480) * 1.6 - 0.8));

  function impulse(sec, decay) {
    const len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  function init() {
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();

    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ac.createGain(); master.gain.value = P('vol');
    comp.connect(master); master.connect(ac.destination);

    musicBus = ac.createGain(); musicBus.gain.value = P('music') ? 0.5 * P('musicVol') : 0; musicBus.connect(comp);
    sfxBus = ac.createGain(); sfxBus.gain.value = P('sfx') ? P('sfxVol') : 0; sfxBus.connect(comp);

    musicVerb = ac.createConvolver(); musicVerb.buffer = impulse(3, 2.5);
    const mv = ac.createGain(); mv.gain.value = 0.4; musicVerb.connect(mv); mv.connect(musicBus);
    sfxVerb = ac.createConvolver(); sfxVerb.buffer = impulse(1.6, 3);
    const sv = ac.createGain(); sv.gain.value = 0.3; sfxVerb.connect(sv); sv.connect(sfxBus);

    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    for (const m of MOODS) moodGain[m] = moodBus(0);
    mood = currentMood();
    moodGain[mood].gain.value = 1; moodGain[mood]._verb.gain.value = 1;
    nextTime = ac.currentTime + 0.1;
    setInterval(scheduler, 25);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ac.suspend(); else ac.resume();
    });
  }

  function out(node, bus, pan, send, verb) {
    let n = node;
    if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
    n.connect(bus);
    // música: o eco passa pela "porta" do canal do momento, para sumir junto com ele (troca de momento ou de estilo)
    if (send) { const s = ac.createGain(); s.gain.value = send; n.connect(s); s.connect(bus && bus._verb ? bus._verb : verb); }
  }
  // canal de um momento da música (menu, dia, noite...): volume próprio e a porta do eco, que andam juntos
  function moodBus(v) {
    const g = ac.createGain(), gv = ac.createGain();
    g.gain.value = v; gv.gain.value = v;
    g.connect(musicBus); gv.connect(musicVerb);
    g._verb = gv;
    return g;
  }
  function rampBus(g, to, t, dur) {
    for (const p of [g.gain, g._verb.gain]) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(to, t + dur); }
  }

  function tone(o) {
    const t = o.t ?? ac.currentTime, a = o.a ?? 0.005, d = o.d ?? 0.2, vol = o.vol ?? 0.2;
    const osc = ac.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + a + d);
    if (o.detune) osc.detune.value = o.detune;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    if (o.hold) g.gain.setValueAtTime(vol, t + a + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + (o.hold || 0) + d);
    let n = osc;
    if (o.filter) {
      const f = ac.createBiquadFilter();
      f.type = o.filter.type || 'lowpass'; f.frequency.value = o.filter.f; f.Q.value = o.filter.q || 0.8;
      osc.connect(f); n = f;
    }
    n.connect(g);
    const music = o.bus === 'music';
    out(g, music ? (o.mood ? moodGain[o.mood] : musicBus) : sfxBus, o.pan, o.send, music ? musicVerb : sfxVerb);
    osc.start(t);
    osc.stop(t + a + (o.hold || 0) + d + 0.05);
    if (!music) { voices++; osc.onended = () => voices--; }
  }

  function noise(o) {
    const t = o.t ?? ac.currentTime, a = o.a ?? 0.002, d = o.d ?? 0.1, vol = o.vol ?? 0.2;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); f.Q.value = o.q || 0.8;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + a + d);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    src.connect(f); f.connect(g);
    const music = o.bus === 'music';
    out(g, music ? (o.mood ? moodGain[o.mood] : musicBus) : sfxBus, o.pan, o.send, music ? musicVerb : sfxVerb);
    src.start(t, Math.random() * 1.5);
    src.stop(t + a + d + 0.05);
    if (!music) { voices++; src.onended = () => voices--; }
  }

  // ---------- ferramentas dos sons das armas ----------
  const curves = {};
  function curve(k) {   // distorção suave: quanto maior k, mais rasgado
    if (curves[k]) return curves[k];
    const n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return (curves[k] = c);
  }
  // ruído com distorção (drive): o estalo rasgado de um tiro de verdade
  function dnoise(o) {
    const t = o.t ?? ac.currentTime, a = o.a ?? 0.002, d = o.d ?? 0.1, vol = o.vol ?? 0.2;
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); f.Q.value = o.q || 0.8;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + a + d);
    const sh = ac.createWaveShaper(); sh.curve = curve(o.drive || 8);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    src.connect(f); f.connect(sh); sh.connect(g); out(g, sfxBus, o.pan, o.send, sfxVerb);
    src.start(t, Math.random() * 1.5); src.stop(t + a + d + 0.05);
    voices++; src.onended = () => voices--;
  }
  // golpe de bumbo: o tom cai rápido (drop) e o grave fica soando (o soco do tiro)
  function thump(o) {
    const t = o.t ?? ac.currentTime, d = o.d ?? 0.2, vol = o.vol ?? 0.3;
    const osc = ac.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t); osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.drop || 0.03));
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g); out(g, sfxBus, o.pan, o.send, sfxVerb); osc.start(t); osc.stop(t + d + 0.05);
    voices++; osc.onended = () => voices--;
  }
  // ressonância metálica: parciais fora da escala, como metal batendo (ferrolho, cápsula, ricochete)
  function ring(o) {
    const t = o.t ?? ac.currentTime, d = o.d ?? 0.1, vol = o.vol ?? 0.05;
    [1, 1.47, 2.09, 2.56, 3.3].forEach((r, i) => tone({ type: 'sine', f: o.f * r, d: d / (1 + i * 0.6), vol: vol / (1 + i * 0.8), t, pan: o.pan, send: o.send }));
  }
  // estalos aleatórios dentro de d segundos (fogo, corrente, destroços)
  function crackle(o) {
    const t = o.t ?? ac.currentTime;
    for (let i = 0; i < o.n; i++) noise({ type: 'highpass', f: o.f || 3500, d: rand(0.004, 0.014), vol: (o.vol || 0.05) * rand(0.4, 1), t: t + rand(0, o.d || 0.2), pan: (o.pan || 0) + rand(-0.2, 0.2) });
  }
  // a maior explosão do jogo (foguete da bazuca): trovão longo, onda de pressão e vidros quebrando em volta
  function boomRocket(P) {
    const b = ac.currentTime;
    dnoise({ type: 'lowpass', f: 3000, drive: 25, d: 0.15, vol: 0.55, pan: P, t: b });
    thump({ f: 90, f2: 18, drop: 0.1, d: 2, vol: 0.85, pan: P, t: b });
    let tt = b + 0.1;
    for (let i = 0; i < 10; i++) { thump({ f: rand(40, 65), f2: 22, drop: 0.06, d: 0.5, vol: 0.28 * (1 - i / 11), pan: P + rand(-0.4, 0.4), t: tt }); tt += rand(0.08, 0.18); }
    noise({ type: 'lowpass', f: 200, a: 0.05, d: 1, vol: 0.4, pan: P, t: b });
    for (let i = 0; i < 12; i++) ring({ f: rand(3000, 6000), d: 0.15, vol: 0.015, pan: P + rand(-0.6, 0.6), t: b + 0.15 + rand(0, 0.6) });
    crackle({ n: 30, d: 1.6, f: 3000, vol: 0.05, pan: P, t: b + 0.2 });
    noise({ type: 'lowpass', f: 900, f2: 60, d: 3, vol: 0.3, pan: P, send: 0.9, t: b });
  }
  // explosão: estalo rasgado, soco grave, o trovão rolando em vários golpes, onda de pressão e destroços caindo
  function boomNew(pan, big) {
    const t = ac.currentTime, k = big ? 1.4 : 1;
    dnoise({ type: 'bandpass', f: 1500, q: 0.4, drive: 15, d: 0.08 * k, vol: 0.45, pan, t });
    thump({ f: 140, f2: 30, drop: 0.06, d: 0.9 * k, vol: big ? 0.75 : 0.6, pan, t });
    let tt = t + 0.08;
    for (let i = 0; i < (big ? 8 : 5); i++) { thump({ f: rand(45, 70), f2: 25, drop: 0.05, d: 0.4, vol: 0.25 * (1 - i / (big ? 9 : 6)), pan: pan + rand(-0.3, 0.3), t: tt }); tt += rand(0.07, 0.16); }
    noise({ type: 'lowpass', f: 300, a: 0.03, d: 0.7 * k, vol: 0.3, pan, t });
    crackle({ n: big ? 25 : 12, d: big ? 1.4 : 0.9, f: 3500, vol: 0.05, pan, t: t + 0.2 });
    for (let i = 0; i < (big ? 4 : 2); i++) ring({ f: rand(2000, 4000), d: 0.08, vol: 0.02, pan: pan + rand(-0.4, 0.4), t: t + rand(0.3, 1.1) });
    noise({ type: 'lowpass', f: 1200, f2: 80, d: big ? 2.2 : 1.5, vol: 0.25, pan, send: 0.7, t });
  }

  // Som de cada arma do líder
  function weaponSound(w, pan) {
    const t = ac.currentTime;
    switch (w) {
      case 'pistola':
        // estalo seco com soco, o slide voltando (clac-clac) e a cápsula quicando no telhado
        thump({ f: 900, f2: 120, drop: 0.015, d: 0.12, vol: 0.45, pan, t });
        dnoise({ type: 'highpass', f: 1500, drive: 6, d: 0.06, vol: 0.25, pan, t });
        noise({ type: 'lowpass', f: 3000, f2: 400, d: 0.2, vol: 0.12, pan, send: 0.5, t });
        ring({ f: 2400, d: 0.05, vol: 0.05, pan, t: t + 0.08 }); ring({ f: 1900, d: 0.06, vol: 0.05, pan, t: t + 0.13 });
        ring({ f: 5200, d: 0.12, vol: 0.02, pan: pan + 0.2, t: t + 0.35 }); ring({ f: 5600, d: 0.1, vol: 0.015, pan: pan + 0.25, t: t + 0.45 });
        break;
      case 'espingarda':
        // estrondo grave e o pump completo: vai, volta e o cartucho caindo
        noise({ type: 'highpass', f: 2500, d: 0.05, vol: 0.4, pan });
        noise({ type: 'lowpass', f: 1600, f2: 120, d: 0.5, vol: 0.55, pan, send: 0.4 });
        tone({ type: 'sine', f: 70, f2: 30, d: 0.45, vol: 0.6, pan });
        tone({ type: 'triangle', f: 130, f2: 50, d: 0.2, vol: 0.3, pan });
        noise({ type: 'bandpass', f: 1100, q: 3, d: 0.07, vol: 0.18, t: t + 0.42, pan });
        noise({ type: 'bandpass', f: 1700, q: 3, d: 0.06, vol: 0.2, t: t + 0.55, pan });
        tone({ type: 'triangle', f: 600, d: 0.04, vol: 0.03, t: t + 0.72, pan: pan + 0.2 });
        break;
      case 'rifle':
        // o estalo supersônico chega antes, o estrondo vem atrás (distância), o ferrolho de metal e a cápsula
        dnoise({ type: 'highpass', f: 4000, drive: 20, d: 0.012, vol: 0.5, pan, t });
        thump({ f: 160, f2: 40, drop: 0.03, d: 0.4, vol: 0.45, pan, t: t + 0.02 });
        noise({ type: 'lowpass', f: 700, f2: 90, a: 0.05, d: 1.2, vol: 0.3, pan: 0.3, send: 1, t: t + 0.18 });
        ring({ f: 1500, d: 0.04, vol: 0.07, pan, t: t + 0.6 }); ring({ f: 1150, d: 0.05, vol: 0.07, pan, t: t + 0.78 });
        ring({ f: 4800, d: 0.1, vol: 0.02, pan: pan + 0.2, t: t + 0.9 });
        break;
      case 'smg':
        // cada bala com estalo e corpo: a rajada vira um "trrrr" cheio
        noise({ type: 'bandpass', f: 3200, f2: 1000, q: 0.9, d: 0.05, vol: 0.2, pan });
        tone({ type: 'triangle', f: 220, f2: 80, d: 0.05, vol: 0.16, pan });
        noise({ type: 'highpass', f: 6000, d: 0.015, vol: 0.08, pan });
        break;
      case 'granadas':
        // "plop" oco do tubo (a explosão vem no explode)
        tone({ type: 'sine', f: 240, f2: 110, d: 0.12, vol: 0.35, pan, t });
        noise({ type: 'bandpass', f: 400, q: 4, d: 0.1, vol: 0.15, pan, t });
        ring({ f: 700, d: 0.06, vol: 0.03, pan, t });
        break;
      case 'chamas':
        // fogo de verdade: o "fuuum" grave e cheio, o rugido tremulando, brasas estalando e o chiado do gás
        noise({ type: 'lowpass', f: 900, q: 0.3, a: 0.05, d: 0.3, vol: 0.22, pan, t });
        dnoise({ type: 'bandpass', f: 250, q: 0.6, drive: 3, a: 0.04, d: 0.28, vol: 0.16, pan, t });
        for (let i = 0; i < 3; i++) noise({ type: 'lowpass', f: 1500, d: rand(0.04, 0.08), vol: rand(0.04, 0.09), t: t + rand(0, 0.2), pan: pan + rand(-0.1, 0.3) });
        for (let i = 0; i < 2; i++) noise({ type: 'bandpass', f: rand(800, 1600), q: 2, d: 0.02, vol: 0.06, t: t + rand(0.02, 0.22), pan: pan + 0.3 });
        noise({ type: 'highpass', f: 4000, d: 0.2, vol: 0.015, pan, t });
        break;
      case 'bazuca':
        // o tranco de saída e o motor do foguete crepitando e assobiando (a explosão vem no explode)
        dnoise({ type: 'lowpass', f: 1800, drive: 10, d: 0.2, vol: 0.45, pan, t });
        thump({ f: 110, f2: 35, drop: 0.05, d: 0.5, vol: 0.6, pan, t });
        dnoise({ type: 'bandpass', f: 500, f2: 300, q: 0.8, drive: 6, a: 0.03, d: 0.9, vol: 0.18, pan: 0, t });
        crackle({ n: 14, d: 0.8, f: 2000, vol: 0.05, pan: 0, t });
        tone({ type: 'sine', f: 1800, f2: 900, d: 0.6, vol: 0.02, pan: 0, t: t + 0.2 });
        break;
      case 'revolver':
        // Magnum: estouro grosso e rasgado, soco que treme, eco de sala grande, o tambor tinindo e o cão engatilhando
        dnoise({ type: 'lowpass', f: 3000, drive: 20, d: 0.12, vol: 0.45, pan, t });
        thump({ f: 220, f2: 40, drop: 0.05, d: 0.5, vol: 0.7, pan, t });
        noise({ type: 'lowpass', f: 900, f2: 100, d: 1.2, vol: 0.2, pan, send: 1, t });
        ring({ f: 3100, d: 0.2, vol: 0.03, pan, t: t + 0.15 });
        ring({ f: 1800, d: 0.03, vol: 0.06, pan, t: t + 0.55 }); ring({ f: 2300, d: 0.03, vol: 0.06, pan, t: t + 0.62 });
        break;
      case 'pregadeira':
        // estalo pneumático, sopro de ar e o prego cravando
        noise({ type: 'highpass', f: 4000, d: 0.03, vol: 0.18, pan });
        tone({ type: 'square', f: 520, f2: 240, d: 0.05, vol: 0.07, pan, filter: { f: 2000 } });
        noise({ type: 'bandpass', f: 2500, f2: 6000, q: 2, d: 0.09, vol: 0.05, pan });
        tone({ type: 'sine', f: 2800, d: 0.03, vol: 0.025, t: t + 0.04, pan: 0.3 });
        break;
      case 'besta':
        // corda soltando com zumbido, o virote assobiando, o "tchoc" cravando e a manivela armando
        tone({ type: 'triangle', f: 180, f2: 90, d: 0.25, vol: 0.2, pan });
        tone({ type: 'sawtooth', f: 360, f2: 180, d: 0.12, vol: 0.04, pan, filter: { f: 1500 } });
        noise({ type: 'bandpass', f: 3000, f2: 1500, q: 3, d: 0.25, vol: 0.08, pan });
        tone({ f: 140, f2: 70, d: 0.08, vol: 0.15, t: t + 0.3, pan: 0.3 }); noise({ type: 'lowpass', f: 800, d: 0.06, vol: 0.08, t: t + 0.3, pan: 0.3 });
        for (let i = 0; i < 3; i++) tone({ type: 'square', f: 700, d: 0.02, vol: 0.03, t: t + 0.6 + i * 0.08, pan, filter: { f: 2200 } });
        break;
      case 'arpao':
        // ar comprimido, a corda correndo e a farpa cravando com estalo metálico
        noise({ type: 'lowpass', f: 1500, f2: 300, d: 0.18, vol: 0.3, pan });
        tone({ type: 'sine', f: 120, f2: 50, d: 0.2, vol: 0.3, pan });
        tone({ type: 'sawtooth', f: 1200, f2: 300, d: 0.4, vol: 0.03, pan, filter: { type: 'bandpass', f: 1500, q: 3 } });
        tone({ type: 'triangle', f: 900, f2: 600, d: 0.08, vol: 0.06, t: t + 0.35, pan: 0.3 }); noise({ type: 'bandpass', f: 2000, q: 4, d: 0.05, vol: 0.1, t: t + 0.35, pan: 0.3 });
        break;
      case 'escopeta':
        // BUUM rasgado e o tambor girando ("rrrrt") com a trava
        dnoise({ type: 'lowpass', f: 2500, f2: 200, drive: 8, d: 0.45, vol: 0.45, pan, send: 0.4, t });
        thump({ f: 200, f2: 35, drop: 0.05, d: 0.5, vol: 0.65, pan, t });
        crackle({ n: 6, d: 0.12, f: 3000, vol: 0.06, pan, t: t + 0.25 });
        ring({ f: 900, d: 0.05, vol: 0.04, pan, t: t + 0.4 });
        break;
      case 'fuzil':
        // rajada de 3 com o eco batendo de volta do outro lado e o metal do mecanismo
        for (let i = 0; i < 3; i++) {
          const tt = t + i * 0.075;
          thump({ f: 600, f2: 90, drop: 0.012, d: 0.07, vol: 0.3, pan, t: tt });
          dnoise({ type: 'bandpass', f: 2200, q: 0.7, drive: 10, d: 0.05, vol: 0.2, pan, t: tt });
          ring({ f: 6000, d: 0.02, vol: 0.015, pan, t: tt + 0.02 });
          noise({ type: 'lowpass', f: 1500, d: 0.06, vol: 0.08, pan: -pan, t: tt + 0.11 });
        }
        noise({ type: 'lowpass', f: 900, f2: 150, d: 0.7, vol: 0.08, pan, send: 0.8, t: t + 0.2 });
        break;
      case 'metralhadora':
        // "dud" grave e pesado com a corrente de elos chacoalhando
        thump({ f: 180, f2: 45, drop: 0.025, d: 0.12, vol: 0.42, pan, t });
        dnoise({ type: 'bandpass', f: 900, q: 0.8, drive: 5, d: 0.06, vol: 0.2, pan, t });
        crackle({ n: 2, d: 0.04, f: 5000, vol: 0.02, pan: pan + 0.2, t: t + 0.02 });
        if (Math.random() < 0.3) ring({ f: 2600, d: 0.03, vol: 0.015, pan: pan + 0.2, t: t + 0.04 });
        break;
      case 'rifle50':
        // canhão: estalo que estilhaça, grave que treme, onda de pressão, ecos nos prédios, cápsula grande e ferrolho pesado
        dnoise({ type: 'highpass', f: 2000, drive: 25, d: 0.03, vol: 0.55, pan, t });
        thump({ f: 120, f2: 22, drop: 0.08, d: 1.4, vol: 0.8, pan, t });
        noise({ type: 'lowpass', f: 400, a: 0.04, d: 0.6, vol: 0.35, pan, t });
        noise({ type: 'lowpass', f: 1500, f2: 60, d: 2, vol: 0.4, pan, send: 1, t });
        noise({ type: 'lowpass', f: 800, a: 0.02, d: 0.5, vol: 0.14, pan: 0.7, t: t + 0.45 }); noise({ type: 'lowpass', f: 600, d: 0.6, vol: 0.09, pan: -0.3, t: t + 0.95 });
        ring({ f: 1400, d: 0.3, vol: 0.035, pan: pan + 0.2, t: t + 1 }); ring({ f: 1550, d: 0.25, vol: 0.025, pan: pan + 0.25, t: t + 1.15 });
        ring({ f: 900, d: 0.06, vol: 0.08, pan, t: t + 1.3 }); ring({ f: 700, d: 0.07, vol: 0.08, pan, t: t + 1.5 });
        break;
    }
  }

  // vozes dos chefes do evento de Halloween
  function neigh(pan, t) {   // relincho: sobe rápido e treme descendo
    tone({ type: 'sawtooth', f: 500, f2: 1400, a: 0.03, d: 0.25, vol: 0.07, filter: { type: 'bandpass', f: 1500, q: 4 }, pan, send: 0.5, t });
    for (let i = 0; i < 6; i++) tone({ type: 'sawtooth', f: 1300 - i * 120, f2: 1150 - i * 120, d: 0.09, vol: 0.06, filter: { type: 'bandpass', f: 1400, q: 4 }, pan, send: 0.5, t: t + 0.22 + i * 0.08 });
  }
  function fireWhoosh(pan, t) {   // labareda
    noise({ type: 'bandpass', f: 600, f2: 1800, q: 0.8, a: 0.05, d: 0.6, vol: 0.14, pan, send: 0.3, t });
    for (let i = 0; i < 6; i++) noise({ type: 'highpass', f: 3000, d: 0.02, vol: 0.06, t: t + rand(0, 0.5), pan });
  }
  function cackleSfx(pan, t) {   // risada de bruxa: "he-he-he-he" agudo e anasalado
    for (let i = 0; i < 7; i++) {
      const tt = t + i * 0.12, f = 1180 - i * 70 + (i % 2 ? 40 : 0);
      tone({ type: 'sawtooth', f, f2: f * 0.86, a: 0.01, d: 0.08, vol: 0.06, filter: { type: 'bandpass', f: 1600, q: 3 }, send: 0.6, pan, t: tt });
      noise({ type: 'bandpass', f: 2600, q: 2, a: 0.005, d: 0.05, vol: 0.03, pan, t: tt });
    }
  }
  function wolfHowl(pan, t, vol) {   // uivo de lobo: sobe, segura e cai, com uma segunda voz
    tone({ type: 'sine', f: 290, f2: 640, a: 0.25, d: 0.6, vol, send: 0.9, pan, t });
    tone({ type: 'sine', f: 640, f2: 400, a: 0.05, hold: 0.5, d: 1.2, vol, send: 0.9, pan, t: t + 0.82 });
    tone({ type: 'triangle', f: 296, f2: 652, a: 0.25, d: 0.6, vol: vol * 0.4, detune: 14, send: 0.9, pan, t });
    tone({ type: 'triangle', f: 652, f2: 404, a: 0.05, hold: 0.5, d: 1.2, vol: vol * 0.4, detune: 14, send: 0.9, pan, t: t + 0.82 });
  }

  function hiss(pan, t, vol) { noise({ type: 'highpass', f: 3500, a: 0.1, hold: 0.3, d: 0.9, vol, pan, send: 0.4, t }); }   // chiado de cobra
  function saciWhistle(pan, t, vol) {   // assobio do Saci: sobe e desce rápido
    tone({ type: 'sine', f: 1500, f2: 2600, a: 0.02, d: 0.25, vol, send: 0.6, pan, t });
    tone({ type: 'sine', f: 2600, f2: 1800, a: 0.01, d: 0.3, vol, send: 0.6, pan, t: t + 0.25 });
  }
  function saciLaugh(pan, t) {   // "hi-hi-hi" curtinho
    for (let i = 0; i < 4; i++) tone({ type: 'square', f: 1500 - i * 60, f2: 1300 - i * 60, a: 0.01, d: 0.07, vol: 0.03, filter: { type: 'bandpass', f: 1800, q: 3 }, pan, t: t + i * 0.1 });
  }
  function ghostScream(pan, t) {   // grito da Dama de Branco: agudo, com vibrato e eco longo
    for (let i = 0; i < 2; i++) tone({ type: i ? 'triangle' : 'sawtooth', f: 1100 + i * 7, f2: 1700, a: 0.04, hold: 0.3, d: 0.8, vol: i ? 0.05 : 0.04, filter: { type: 'bandpass', f: 1800, q: 3 }, send: 0.95, pan, t, detune: i * 12 });
    noise({ type: 'highpass', f: 2500, a: 0.02, d: 0.6, vol: 0.05, pan, send: 0.8, t });
  }
  function ghostWail(pan, t, vol) {   // lamento: "uuuuh" subindo e descendo
    tone({ type: 'sine', f: 420, f2: 620, a: 0.4, d: 0.8, vol, send: 0.95, pan, t });
    tone({ type: 'sine', f: 620, f2: 380, a: 0.05, hold: 0.3, d: 1.2, vol, send: 0.95, pan, t: t + 0.8 });
    tone({ type: 'triangle', f: 425, f2: 628, a: 0.4, d: 0.8, vol: vol * 0.4, detune: 10, send: 0.95, pan, t });
  }

  // Morte de cada chefe: um grito final com a "voz" dele e a queda
  function bossDeath(type, pan, t) {
    if (type === 'mula') { neigh(pan, t); fireWhoosh(pan, t + 0.4); type = 'saltador'; }
    else if (type === 'bruxa') { cackleSfx(pan, t); for (let i = 0; i < 8; i++) tone({ f: rand(250, 500), f2: rand(600, 900), d: 0.07, vol: 0.05, t: t + 0.3 + i * 0.1, pan }); type = 'cuspideira'; }
    else if (type === 'breu') { noise({ type: 'lowpass', f: 300, f2: 1200, a: 0.3, d: 1.2, vol: 0.12, pan, send: 0.6 }); tone({ type: 'sawtooth', f: 50, f2: 30, a: 0.2, d: 1.2, vol: 0.12, filter: { f: 300, q: 4 }, pan, send: 0.6 }); return; }
    else if (type === 'necromante') { [57, 55, 52, 45].forEach((m, i) => tone({ type: 'sawtooth', f: mtof(m), a: 0.05, d: 0.7, vol: 0.05, filter: { f: 900, q: 3 }, t: t + i * 0.18, pan, send: 0.8 })); type = 'carcaca'; }
    else if (type === 'ilusionista') { [62, 61, 60, 59].forEach((m, i) => tone({ type: 'sawtooth', f: mtof(m), f2: mtof(m) * (i === 3 ? 0.9 : 1), d: i === 3 ? 0.9 : 0.35, vol: 0.06, filter: { f: 900, q: 2 }, t: t + i * 0.4, pan, send: 0.4 })); return; }   // "uá-uá-uá-uááá"
    else if (type === 'boitata') { fireWhoosh(pan, t); hiss(pan, t, 0.08); tone({ f: 70, f2: 25, d: 0.8, vol: 0.4, t: t + 0.2, pan }); return; }
    else if (type === 'saci') { saciLaugh(pan, t); tone({ type: 'sine', f: 2200, f2: 500, d: 0.6, vol: 0.05, t: t + 0.4, pan }); type = 'saltador'; }
    else if (type === 'dama') { ghostScream(pan, t); ghostWail(pan, t + 0.6, 0.06); return; }
    else if (type === 'treno') { ghostWail(pan, t, 0.06); for (let i = 0; i < 8; i++) noise({ type: 'highpass', f: 7000, d: 0.05, vol: 0.04, t: t + 0.4 + i * 0.12, pan, send: 0.9 }); return; }
    else if (type === 'pinheiro') { for (let i = 0; i < 8; i++) noise({ type: 'highpass', f: 2500, d: 0.03, vol: 0.12, t: t + i * 0.06, pan }); tone({ f: 70, f2: 30, d: 0.7, vol: 0.4, t: t + 0.5, pan }); noise({ type: 'lowpass', f: 500, d: 0.8, vol: 0.25, t: t + 0.5, pan }); return; }
    else if (type === 'rainha') { for (let i = 0; i < 10; i++) tone({ type: 'triangle', f: rand(2400, 4200), d: 0.1, vol: 0.05, t: t + i * 0.04, pan }); noise({ type: 'highpass', f: 3000, d: 0.5, vol: 0.12, t, pan, send: 0.6 }); return; }
    else if (type === 'saco') { noise({ type: 'lowpass', f: 400, d: 0.5, vol: 0.3, pan }); for (let i = 0; i < 8; i++) tone({ type: 'triangle', f: rand(1800, 3000), d: 0.05, vol: 0.05, t: t + 0.2 + i * 0.06, pan }); return; }
    else if (type === 'boneco') { noise({ type: 'lowpass', f: 1400, f2: 200, a: 0.02, d: 1.2, vol: 0.3, pan, send: 0.5 }); type = 'colosso'; }   // desmorona em neve
    else if (type === 'rena') { for (let i = 0; i < 8; i++) noise({ type: 'highpass', f: 7000, d: 0.06, vol: 0.06, t: t + i * 0.09, pan }); type = 'rolador'; }
    else if (type === 'krampus') { for (let i = 0; i < 10; i++) tone({ type: 'triangle', f: rand(1800, 3000), d: 0.05, vol: 0.05, t: t + i * 0.06, pan }); type = 'saltador'; }
    else if (type === 'noelmau') { [62, 58, 55].forEach((m, i) => tone({ type: 'sawtooth', f: mtof(m - 12), d: 0.4, vol: 0.06, filter: { f: 700, q: 3 }, t: t + i * 0.25, pan, send: 0.5 })); type = 'chefao'; }
    else if (type === 'lobisomem') {
      wolfHowl(pan, t, 0.1);
      tone({ f: 60, f2: 25, d: 0.6, vol: 0.4, t: t + 1.6, pan }); noise({ type: 'lowpass', f: 400, d: 1, vol: 0.25, t: t + 1.6, pan, send: 0.4 });
      return;
    }
    const V = {
      saltador:   { w: 'sawtooth', f: 900, f2: 120, q: 4, cut: 1600 },
      rolador:    { w: 'square', f: 160, f2: 40, q: 6, cut: 600 },
      matriarca:  { w: 'sawtooth', f: 1400, f2: 300, q: 6, cut: 2400 },
      colosso:    { w: 'sawtooth', f: 70, f2: 20, q: 8, cut: 350 },
      escavador:  { w: 'sawtooth', f: 200, f2: 50, q: 5, cut: 700 },
      colossal:   { w: 'sawtooth', f: 120, f2: 60, q: 3, cut: 500 },
      carcaca:    { w: 'square', f: 300, f2: 60, q: 7, cut: 900 },
      cuspideira: { w: 'sawtooth', f: 260, f2: 60, q: 9, cut: 700 },
      reiuivador: { w: 'sawtooth', f: 700, f2: 90, q: 3, cut: 1800 },
      gigante:    { w: 'sawtooth', f: 150, f2: 40, q: 7, cut: 600 },
      chefao:     { w: 'triangle', f: 400, f2: 150, q: 2, cut: 1500 },
    }[type] || { w: 'sawtooth', f: 90, f2: 25, q: 6, cut: 500 };
    tone({ type: V.w, f: V.f, f2: V.f2, a: 0.05, d: 1.6, vol: 0.18, filter: { type: 'bandpass', f: V.cut, q: V.q }, pan, send: 0.6 });
    tone({ f: 60, f2: 25, d: 0.6, vol: 0.4, t: t + 0.9, pan });
    noise({ type: 'lowpass', f: 400, d: 1, vol: 0.25, t: t + 0.9, pan, send: 0.4 });
    if (type === 'carcaca') for (let i = 0; i < 10; i++) noise({ type: 'highpass', f: 2500, d: 0.03, vol: 0.1, t: t + 0.9 + i * 0.05, pan });
    if (type === 'colosso') for (let i = 0; i < 6; i++) tone({ f: rand(60, 120), f2: 30, d: 0.3, vol: 0.15, t: t + 0.95 + i * 0.09, pan });
  }

  // Evita sobrecarga quando muitos sons acontecem juntos
  function allow(name, gap) {
    if (!ac || ac.state !== 'running' || !P('sfx') || voices > 48) return false;
    const now = ac.currentTime;
    if (last[name] && now - last[name] < gap) return false;
    last[name] = now;
    return true;
  }

  const SFX = {
    shot(d) {
      const pan = panOf(d.src === 'player' ? 60 : 180);
      if (d.quiet) return;
      // skin da arma: camadas de som a mais (e, em algumas, sem o som padrão)
      if (d.src === 'player' && d.w && typeof WSkins !== 'undefined') {
        const L = WSkins.shotSnd(d.w);
        if (L && L.length) layers(L, pan);
        if (WSkins.skipBase(d.w)) return;
      }
      if (d.src === 'player' && d.w) { weaponSound(d.w, pan); return; }
      if (d.src === 'rock') {
        noise({ type: 'highpass', f: 2500, d: 0.08, vol: 0.05, pan });
        return;
      }
      const big = d.src === 'player', tw = d.src === 'tower';
      noise({ type: 'bandpass', f: tw ? 1800 : 2600, f2: 500, q: 0.7, d: big ? 0.12 : 0.08, vol: big ? 0.32 : 0.16, pan });
      tone({ f: big ? 170 : 140, f2: 50, d: 0.09, vol: big ? 0.3 : 0.14, pan });
      if (big) noise({ type: 'lowpass', f: 700, d: 0.35, vol: 0.05, pan, send: 0.4 });
      if (d.miss && Math.random() < 0.5) {
        // ricochete (só em metade dos erros, para não poluir)
        const t = ac.currentTime + 0.05, f = rand(2200, 3200);
        tone({ type: 'sine', f, f2: f * 0.45, a: 0.003, d: 0.22, vol: 0.035, t, pan: pan + 0.2, send: 0.4 });
      }
    },
    // sons leves e distantes que dão vida à cidade em ruínas
    ambience(d) {
      const t = ac.currentTime, pan = Math.max(-0.9, Math.min(0.9, panOf(d.x) * 1.1));
      switch (d.kind) {
        case 'glass':
          noise({ type: 'highpass', f: 5000, d: 0.12, vol: 0.03, pan, send: 0.6 });
          for (let i = 0; i < 6; i++) tone({ type: 'sine', f: rand(2600, 5200), d: rand(0.05, 0.2), vol: 0.012, t: t + 0.02 + i * rand(0.015, 0.05), pan, send: 0.6 });
          break;
        case 'debris':
          noise({ type: 'lowpass', f: 900, f2: 200, a: 0.05, d: 0.9, vol: 0.05, pan, send: 0.7 });
          for (let i = 0; i < 3; i++) tone({ f: rand(70, 110), f2: 45, d: 0.12, vol: 0.05, t: t + 0.12 + i * rand(0.12, 0.2), pan, send: 0.6 });
          for (let i = 0; i < 4; i++) noise({ type: 'bandpass', f: rand(1500, 2600), q: 3, d: 0.02, vol: 0.02, t: t + 0.5 + i * 0.07, pan });
          break;
        case 'metal': {
          const f0 = rand(280, 480);
          for (const m of [1, 2.76, 5.4]) tone({ type: 'sine', f: f0 * m, d: 1.3, vol: 0.016 / m, pan, send: 0.8 });
          break;
        }
        case 'creak':
          tone({ type: 'sawtooth', f: rand(80, 110), f2: rand(55, 70), a: 0.3, d: 0.9, vol: 0.016, filter: { type: 'bandpass', f: 800, q: 8 }, pan, send: 0.6 });
          break;
        case 'alarm':
          // alarme de carro ao longe, que logo para
          for (let i = 0; i < 6; i++) tone({ type: 'square', f: i % 2 ? 700 : 920, d: 0.16, vol: 0.006, t: t + i * 0.2, filter: { f: 1800 }, pan, send: 0.9 });
          break;
        case 'shot':
          noise({ type: 'lowpass', f: 700, d: 0.25, vol: 0.05, pan, send: 0.95 });
          if (Math.random() < 0.5) noise({ type: 'lowpass', f: 650, d: 0.22, vol: 0.035, t: t + rand(0.3, 0.6), pan, send: 0.95 });
          break;
      }
    },
    noAmmo() { tone({ type: 'square', f: 1400, d: 0.03, vol: 0.04, filter: { f: 3000 } }); },
    weaponSwap() {
      const t = ac.currentTime;
      noise({ type: 'bandpass', f: 2200, q: 3, d: 0.04, vol: 0.08 });
      noise({ type: 'bandpass', f: 1500, q: 3, d: 0.05, vol: 0.08, t: t + 0.08 });
    },
    lwAmmo() { tone({ type: 'triangle', f: 990, f2: 1480, d: 0.1, vol: 0.05 }); },
    // recarga: pente saindo e entrando (a espingarda engatilha)
    reload(d) {
      const t = ac.currentTime;
      if (d.phase === 'start') {
        noise({ type: 'bandpass', f: 1400, q: 3, d: 0.05, vol: 0.1 });
        tone({ type: 'square', f: 500, f2: 350, d: 0.04, vol: 0.03, filter: { f: 1800 } });
      } else {
        noise({ type: 'bandpass', f: 2000, q: 3, d: 0.04, vol: 0.12 });
        noise({ type: 'bandpass', f: 2600, q: 4, d: 0.04, vol: 0.12, t: t + 0.09 });
        if (d.k === 'espingarda' || d.k === 'rifle') noise({ type: 'bandpass', f: 1600, q: 3, d: 0.06, vol: 0.12, t: t + 0.2 });
      }
    },
    outOfRange() { tone({ type: 'square', f: 300, d: 0.05, vol: 0.025, filter: { f: 1200 } }); },
    hit(d) {
      noise({ type: 'lowpass', f: 900, d: 0.06, vol: 0.1, pan: panOf(d.x) });
      tone({ f: 110, f2: 60, d: 0.05, vol: 0.06, pan: panOf(d.x) });
    },
    zdeath(d) {
      const pan = panOf(d.x), t = ac.currentTime;
      if (d.type === 'chefe') {
        tone({ type: 'sawtooth', f: 90, f2: 25, a: 0.05, d: 2, vol: 0.3, filter: { f: 500, q: 6 }, pan, send: 0.5 });
        noise({ type: 'lowpass', f: 300, d: 1.5, vol: 0.3, t: t + 0.4, pan });
        return;
      }
      if (ZTYPES[d.type] && ZTYPES[d.type].boss) { bossDeath(d.type, pan, t); return; }
      if (d.type === 'cria') { tone({ type: 'square', f: 2200, f2: 900, d: 0.08, vol: 0.025, filter: { f: 4000 }, pan }); return; }
      if (d.type === 'explosivo') return; // o som é o da explosão
      tone({ type: 'sawtooth', f: rand(85, 140), f2: rand(40, 55), a: 0.03, d: rand(0.35, 0.6), vol: 0.06, filter: { f: 650, q: 5 }, pan });
      tone({ f: 75, f2: 38, d: 0.16, vol: 0.14, t: t + 0.28, pan });
      noise({ type: 'lowpass', f: 500, d: 0.1, vol: 0.06, t: t + 0.28, pan });
    },
    wallHit() {
      tone({ f: 95, f2: 48, d: 0.18, vol: 0.22, pan: -0.2 });
      noise({ type: 'bandpass', f: 420, q: 2, d: 0.08, vol: 0.14, pan: -0.2 });
    },
    wallDown() {
      noise({ type: 'lowpass', f: 1600, f2: 150, d: 1.1, vol: 0.4, pan: -0.2, send: 0.4 });
      tone({ f: 60, f2: 30, d: 0.9, vol: 0.35 });
    },
    breach() {
      const t = ac.currentTime;
      for (let i = 0; i < 2; i++) {
        tone({ type: 'square', f: 880, d: 0.12, vol: 0.04, t: t + i * 0.28, filter: { f: 2200 } });
        tone({ type: 'square', f: 660, d: 0.12, vol: 0.04, t: t + i * 0.28 + 0.14, filter: { f: 2200 } });
      }
      tone({ type: 'sawtooth', f: 520, f2: 260, a: 0.02, d: 0.5, vol: 0.05, filter: { f: 1500, q: 3 }, t: t + 0.05 });
    },
    // golpe corpo a corpo (pá, cano, taco) dentro do abrigo
    melee(d) {
      const pan = panOf(d.x);
      if (d.hit) {
        tone({ f: 140, f2: 60, d: 0.1, vol: 0.12, pan });
        noise({ type: 'bandpass', f: 700, q: 1.5, d: 0.07, vol: 0.1, pan });
      } else noise({ type: 'highpass', f: 2500, d: 0.08, vol: 0.03, pan });
    },
    injured(d) {
      const pan = panOf(d.x);
      tone({ type: 'triangle', f: 330, f2: 220, a: 0.01, d: 0.25, vol: 0.06, pan });
      noise({ type: 'lowpass', f: 900, d: 0.12, vol: 0.08, pan });
    },
    bitten(d) {
      const pan = panOf(d.x), t = ac.currentTime;
      noise({ type: 'bandpass', f: 1800, q: 4, d: 0.08, vol: 0.12, pan });
      tone({ type: 'sawtooth', f: 520, f2: 760, a: 0.02, d: 0.45, vol: 0.06, filter: { f: 2400, q: 2 }, pan, t: t + 0.05 });
      tone({ f: 70, f2: 40, d: 0.3, vol: 0.12, t: t + 0.05 });
    },
    // airdrop: ronco do avião, baque da caixa, apito de "vai!", fanfarra da entrega e o grito de quando pegam
    dropPlane() {
      const t = ac.currentTime;
      noise({ type: 'lowpass', f: 300, f2: 900, d: 2.2, vol: 0.09, pan: -0.8 });
      tone({ type: 'sawtooth', f: 62, f2: 74, d: 2.2, vol: 0.05, filter: { f: 400 } });
      [76, 81].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.25, vol: 0.06, t: t + 0.6 + i * 0.18 }));
    },
    dropLand(d) {
      const pan = panOf(d.x);
      tone({ f: 90, f2: 40, d: 0.3, vol: 0.18, pan });
      noise({ type: 'lowpass', f: 900, f2: 200, d: 0.35, vol: 0.12, pan });
      noise({ type: 'bandpass', f: 2200, q: 3, d: 0.08, vol: 0.05, pan, t: ac.currentTime + 0.05 });
    },
    dropSend() {
      const t = ac.currentTime;
      tone({ type: 'square', f: 1500, f2: 2100, d: 0.12, vol: 0.04, filter: { f: 3500 } });
      tone({ type: 'square', f: 1500, f2: 2300, d: 0.18, vol: 0.04, filter: { f: 3500 }, t: t + 0.16 });
    },
    dropGrab(d) { noise({ type: 'bandpass', f: 1200, q: 2, d: 0.12, vol: 0.07, pan: panOf(d.x) }); tone({ type: 'triangle', f: 660, f2: 990, d: 0.1, vol: 0.05 }); },
    dropGot() {
      const t = ac.currentTime;
      [67, 72, 76, 79, 84].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.35, vol: 0.07, t: t + i * 0.08, send: 0.5 }));
    },
    dropCaught(d) {
      const pan = panOf(d.x), t = ac.currentTime;
      tone({ type: 'sawtooth', f: 700, f2: 300, a: 0.01, d: 0.6, vol: 0.07, filter: { f: 2000, q: 3 }, pan });
      noise({ type: 'bandpass', f: 1600, q: 4, d: 0.12, vol: 0.12, pan, t: t + 0.1 });
      tone({ f: 60, f2: 35, d: 0.6, vol: 0.14, t: t + 0.1 });
    },
    dropNone() { tone({ type: 'square', f: 220, f2: 180, d: 0.15, vol: 0.04, filter: { f: 900 } }); },
    biteChoice(d) {
      if (d.kill) { tone({ f: 120, f2: 50, d: 0.35, vol: 0.2 }); noise({ type: 'lowpass', f: 1200, f2: 200, d: 0.3, vol: 0.12 }); }
      else noise({ type: 'lowpass', f: 600, f2: 300, d: 0.8, vol: 0.06, send: 0.4 });
    },
    healed() {
      const t = ac.currentTime;
      tone({ type: 'triangle', f: 523, d: 0.12, vol: 0.06, t });
      tone({ type: 'triangle', f: 784, d: 0.18, vol: 0.06, t: t + 0.1 });
    },
    explode(d) {
      const pan = panOf(d.x);
      const sk = typeof WSkins !== 'undefined' ? WSkins.boomSnd(d.w) : null;
      if (sk) layers(sk, pan);
      if (d.w === 'granadas') { boomNew(pan, false); return; }   // granada: o trovão que rola, com destroços
      if (d.w === 'bazuca') { boomRocket(pan); return; }          // foguete: a maior explosão, com vidros quebrando
      noise({ type: 'lowpass', f: 2200, f2: 90, d: 1.2, vol: 0.55, pan, send: 0.4 });
      tone({ f: 85, f2: 28, d: 0.9, vol: 0.5, pan });
    },
    spit(d) {
      const pan = panOf(d.x), t = ac.currentTime;
      if (d.proj === 'rock') {   // pedra arremessada: zunido e pancada no muro
        noise({ type: 'bandpass', f: 600, q: 1, d: 0.25, vol: 0.05, pan });
        tone({ f: 120, f2: 60, d: 0.12, vol: 0.12, t: t + 0.6, pan: -0.2 });
        return;
      }
      if (d.proj === 'grenade') {   // granada do Chefe Saqueador: assobio e explosão no muro
        tone({ type: 'sine', f: 1800, f2: 900, d: 0.55, vol: 0.03, pan });
        tone({ f: 80, f2: 30, d: 0.5, vol: 0.35, t: t + 0.6, pan: -0.2 });
        noise({ type: 'lowpass', f: 1800, f2: 120, d: 0.6, vol: 0.3, t: t + 0.6, pan: -0.2, send: 0.4 });
        return;
      }
      if (d.proj === 'gift' || d.proj === 'giftbig') {   // presente-bomba: guizos no ar e o estouro com papel rasgando
        for (let i = 0; i < 5; i++) noise({ type: 'highpass', f: 7000, d: 0.05, vol: 0.04, t: t + i * 0.1, pan });
        noise({ type: 'bandpass', f: 1500, q: 1, d: 0.15, vol: 0.12, t: t + 0.6, pan: -0.2 });
        if (d.proj === 'giftbig') { tone({ f: 80, f2: 30, d: 0.5, vol: 0.35, t: t + 0.6, pan: -0.2 }); noise({ type: 'lowpass', f: 1800, f2: 120, d: 0.6, vol: 0.3, t: t + 0.6, pan: -0.2, send: 0.4 }); }
        else tone({ f: 140, f2: 60, d: 0.2, vol: 0.18, t: t + 0.6, pan: -0.2 });
        return;
      }
      if (d.proj === 'molotov') {   // garrafa quebrando e fogo
        noise({ type: 'highpass', f: 5000, d: 0.12, vol: 0.08, t: t + 0.6, pan: -0.2 });
        noise({ type: 'lowpass', f: 900, a: 0.05, d: 0.7, vol: 0.12, t: t + 0.62, pan: -0.2 });
        return;
      }
      tone({ f: 280, f2: 900, d: 0.12, vol: 0.06, pan });
      noise({ type: 'bandpass', f: 1300, q: 3, d: 0.12, vol: 0.05, pan });
      noise({ type: 'highpass', f: 4000, d: 0.45, vol: 0.04, t: t + 0.6, pan: -0.2 });
    },
    // sirene de alerta antes de uma onda perigosa
    dangerWarn() {
      const t = ac.currentTime;
      for (let i = 0; i < 3; i++) {
        tone({ type: 'sawtooth', f: 520, f2: 1040, a: 0.05, d: 0.6, vol: 0.05, t: t + i * 1.2, filter: { f: 2400 }, send: 0.5 });
        tone({ type: 'sawtooth', f: 1040, f2: 520, a: 0.05, d: 0.6, vol: 0.05, t: t + i * 1.2 + 0.6, filter: { f: 2400 }, send: 0.5 });
      }
    },
    countdown(d) {
      const last = d.n === 1;
      tone({ type: 'square', f: last ? 1320 : 880, d: last ? 0.35 : 0.12, vol: 0.06, filter: { f: 3000 } });
    },
    rush() {
      const t = ac.currentTime;
      tone({ type: 'sawtooth', f: 98, a: 0.05, hold: 0.8, d: 1, vol: 0.15, filter: { f: 700, q: 3 }, send: 0.5 });
      tone({ type: 'sawtooth', f: 147, a: 0.05, hold: 0.8, d: 1, vol: 0.1, filter: { f: 700, q: 3 }, send: 0.5 });
      for (let i = 0; i < 6; i++) {
        const f = rand(70, 140);
        tone({ type: 'sawtooth', f, f2: f * 0.6, a: 0.1, d: rand(0.6, 1.2), vol: 0.05, t: t + rand(0, 0.6), filter: { f: 600, q: 5 }, pan: rand(0.2, 0.9) });
      }
    },
    zbuff(d) {
      const pan = panOf(d.x), t = ac.currentTime;
      if (d.kind === 'haste') {   // grito agudo
        tone({ type: 'sawtooth', f: 380, f2: 1100, a: 0.02, d: 0.5, vol: 0.06, filter: { type: 'bandpass', f: 1400, q: 3 }, pan, send: 0.5 });
        tone({ type: 'sawtooth', f: 1100, f2: 500, d: 0.4, vol: 0.04, t: t + 0.45, filter: { type: 'bandpass', f: 1200, q: 3 }, pan });
      } else {   // estouro úmido de esporos
        noise({ type: 'lowpass', f: 700, f2: 200, d: 0.5, vol: 0.12, pan });
        tone({ f: 160, f2: 70, d: 0.25, vol: 0.08, pan });
      }
    },
    armor(d) {
      const pan = panOf(d.x), f = rand(2400, 3200);
      tone({ type: 'triangle', f, f2: f * 0.8, d: 0.12, vol: 0.04, pan });
      tone({ type: 'sine', f: f * 1.5, d: 0.08, vol: 0.02, pan });
    },
    // descoberta no glossário: um "plim" de página virando
    discover() {
      const t = ac.currentTime;
      noise({ type: 'highpass', f: 3000, d: 0.12, vol: 0.04 });
      [79, 83, 86, 91].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.3, vol: 0.06, t: t + 0.05 + i * 0.07, send: 0.6 }));
    },
    acidBurst(d) {
      const pan = panOf(d.x);
      noise({ type: 'bandpass', f: 1400, f2: 500, q: 2, d: 0.35, vol: 0.12, pan });
      tone({ f: 140, f2: 60, d: 0.25, vol: 0.1, pan });
    },
    headshot(d) {
      const pan = panOf(d.x);
      noise({ type: 'bandpass', f: 3000, q: 2, d: 0.05, vol: 0.1, pan });
      tone({ f: 200, f2: 60, d: 0.08, vol: 0.12, pan });
    },
    waveStart(d) {
      const t = ac.currentTime;
      tone({ type: 'sawtooth', f: 110, a: 0.35, hold: 0.8, d: 0.9, vol: 0.12, filter: { f: 900 }, send: 0.5 });
      tone({ type: 'sawtooth', f: 165, a: 0.35, hold: 0.8, d: 0.9, vol: 0.08, filter: { f: 900 }, send: 0.5, detune: 8 });
      tone({ f: 120, f2: 40, d: 0.5, vol: 0.5, t });
      tone({ f: 120, f2: 40, d: 0.5, vol: 0.5, t: t + 0.5 });
      if (d && d.boss) tone({ type: 'sawtooth', f: 55, a: 0.5, hold: 1, d: 1, vol: 0.12, filter: { f: 400, q: 4 } });
      if (d && d.event) {
        // acorde sinistro para noites especiais
        [38, 41, 44, 47].forEach((m, i) => tone({ type: 'sawtooth', f: mtof(m), a: 0.6, hold: 1.2, d: 1.5, vol: 0.05, t: t + 0.8 + i * 0.05, filter: { f: 700, q: 2 }, send: 0.7 }));
        noise({ type: 'lowpass', f: 300, a: 0.5, d: 2, vol: 0.15, t: t + 0.8 });
      }
    },
    // cada chefe chega com um rugido próprio
    bossSpawn(d) {
      const t = ac.currentTime, pan = 0.6;
      switch (d.type) {
        case 'mula':       // galope e relincho em chamas
          for (let i = 0; i < 8; i++) tone({ f: 140, f2: 70, d: 0.06, vol: 0.12, t: t + i * 0.13 + (i % 2) * 0.04, pan });
          neigh(pan, t + 1.1); fireWhoosh(pan, t + 1.1);
          break;
        case 'bruxa':      // caldeirão borbulhando e a risada
          for (let i = 0; i < 10; i++) tone({ f: rand(150, 300), f2: rand(400, 600), a: 0.02, d: 0.1, vol: 0.06, t: t + i * 0.09, pan });
          cackleSfx(pan, t + 0.7);
          break;
        case 'breu':          // vento frio, as luzes se apagando e um zumbido grave
          noise({ type: 'bandpass', f: 500, f2: 200, q: 1, a: 0.5, d: 2.2, vol: 0.12, pan, send: 0.7 });
          for (let i = 0; i < 3; i++) noise({ type: 'highpass', f: 3000, d: 0.08, vol: 0.06, t: t + 0.4 + i * 0.35, pan });   // "fuup" das chamas
          tone({ type: 'sawtooth', f: 41, a: 0.8, hold: 0.8, d: 1.6, vol: 0.12, filter: { f: 220, q: 6 }, pan, send: 0.6 });
          break;
        case 'necromante':    // coro grave e sino
          [33, 40, 45].forEach(m => tone({ type: 'sawtooth', f: mtof(m), a: 0.6, hold: 0.6, d: 1.2, vol: 0.05, filter: { f: 600, q: 3 }, pan, send: 0.8 }));
          tone({ type: 'sine', f: 196, d: 2, vol: 0.12, t: t + 0.8, pan, send: 0.9 }); tone({ type: 'sine', f: 392 * 1.01, d: 1.5, vol: 0.04, t: t + 0.8, pan, send: 0.9 });
          break;
        case 'ilusionista':   // rufar de tambor e "tchã-ram!"
          for (let i = 0; i < 16; i++) noise({ type: 'bandpass', f: 300, q: 1, d: 0.05, vol: 0.06 + i * 0.004, t: t + i * 0.06, pan });
          [60, 64, 67, 72].forEach(m => tone({ type: 'triangle', f: mtof(m), d: 0.6, vol: 0.05, t: t + 1.05, pan, send: 0.6 }));
          noise({ type: 'highpass', f: 5000, d: 0.5, vol: 0.06, t: t + 1.05, pan, send: 0.5 });
          break;
        case 'boitata':    // chiado de cobra e fogo crepitando
          hiss(pan, t, 0.09); fireWhoosh(pan, t + 0.3);
          for (let i = 0; i < 10; i++) noise({ type: 'highpass', f: 2500, d: 0.02, vol: 0.07, t: t + 0.4 + i * rand(0.05, 0.12), pan });
          tone({ type: 'sawtooth', f: 60, f2: 45, a: 0.3, d: 1.3, vol: 0.12, filter: { f: 350, q: 5 }, pan, send: 0.5, t: t + 0.6 });
          break;
        case 'saci':       // redemoinho e assobio
          noise({ type: 'bandpass', f: 300, f2: 1800, q: 1.5, a: 0.3, d: 1.2, vol: 0.12, pan, send: 0.4 });
          saciWhistle(pan, t + 0.9, 0.07); saciLaugh(pan, t + 1.5);
          break;
        case 'dama':       // lamento fantasma
          ghostWail(pan, t, 0.07); ghostWail(pan, t + 1.3, 0.05);
          break;
        case 'treno':      // guizos fantasmas ao longe e um lamento no vento
          for (let i = 0; i < 14; i++) noise({ type: 'highpass', f: 7000, d: 0.05, vol: 0.04, t: t + i * 0.09, pan, send: 0.9 });
          ghostWail(pan, t + 0.6, 0.05);
          break;
        case 'pinheiro':   // madeira rangendo, galhos estalando e pisca-pisca zumbindo
          tone({ type: 'sawtooth', f: 120, f2: 70, a: 0.2, d: 1, vol: 0.08, filter: { type: 'bandpass', f: 400, q: 8 }, pan, send: 0.5 });
          for (let i = 0; i < 6; i++) noise({ type: 'highpass', f: 3000, d: 0.03, vol: 0.08, t: t + 0.3 + i * 0.12, pan });
          tone({ type: 'square', f: 120, a: 0.1, hold: 0.6, d: 0.3, vol: 0.02, t: t + 1, filter: { f: 600 }, pan });
          break;
        case 'rainha':     // cristais tilintando e um vento gelado
          [96, 91, 88, 84, 79].forEach((m, i) => tone({ type: 'sine', f: mtof(m), d: 0.9, vol: 0.04, t: t + i * 0.12, pan, send: 0.9 }));
          noise({ type: 'bandpass', f: 800, f2: 2200, q: 2, a: 0.5, d: 1.4, vol: 0.06, t, pan, send: 0.8 });
          break;
        case 'saco':       // correntes, um saco arrastando e uma risada grave
          for (let i = 0; i < 10; i++) tone({ type: 'triangle', f: rand(1800, 3000), d: 0.05, vol: 0.04, t: t + i * 0.07, pan });
          noise({ type: 'lowpass', f: 600, a: 0.1, d: 0.8, vol: 0.12, t: t + 0.3, pan });
          [0, 0.18, 0.36].forEach(dt => tone({ type: 'sawtooth', f: 110, f2: 90, d: 0.14, vol: 0.06, t: t + 1 + dt, filter: { type: 'bandpass', f: 500, q: 4 }, pan }));
          break;
        case 'boneco':     // vento gelado, passos rangendo na neve e um "ho" grave
          noise({ type: 'bandpass', f: 600, f2: 1400, q: 2, a: 0.4, d: 1.4, vol: 0.06, pan, send: 0.8 });
          for (let i = 0; i < 3; i++) noise({ type: 'lowpass', f: 1600, f2: 500, d: 0.25, vol: 0.18, t: t + 0.3 + i * 0.5, pan });
          tone({ type: 'sawtooth', f: 60, f2: 45, a: 0.2, hold: 0.4, d: 0.8, vol: 0.12, filter: { f: 350, q: 5 }, t: t + 1.6, pan, send: 0.6 });
          break;
        case 'rena':       // cascos galopando, guizos e um bufo
          for (let i = 0; i < 8; i++) tone({ f: 160, f2: 80, d: 0.05, vol: 0.12, t: t + i * 0.12 + (i % 2) * 0.04, pan });
          for (let i = 0; i < 10; i++) noise({ type: 'highpass', f: 7000, d: 0.05, vol: 0.05, t: t + i * 0.1, pan });
          noise({ type: 'bandpass', f: 500, f2: 200, q: 2, a: 0.05, d: 0.5, vol: 0.15, t: t + 1.1, pan });
          break;
        case 'krampus':    // correntes arrastando, sinos de vaca e um rosnado
          for (let i = 0; i < 12; i++) tone({ type: 'triangle', f: rand(1800, 3000), d: 0.05, vol: 0.04, t: t + i * 0.07, pan });
          [0.2, 0.7].forEach(dt => tone({ type: 'square', f: 520, d: 0.5, vol: 0.03, t: t + dt, filter: { f: 1500 }, pan, send: 0.6 }));
          tone({ type: 'sawtooth', f: 80, f2: 110, a: 0.2, d: 1, vol: 0.13, filter: { f: 500, q: 6 }, t: t + 0.9, pan });
          break;
        case 'noelmau':    // "ho-ho-ho" distorcido e o apito da gangue
          [0, 0.3, 0.6].forEach(dt => tone({ type: 'sawtooth', f: 90, f2: 70, a: 0.02, d: 0.22, vol: 0.09, t: t + dt, filter: { type: 'bandpass', f: 500, q: 4 }, pan, send: 0.6 }));
          tone({ type: 'square', f: 2200, d: 0.4, vol: 0.04, t: t + 1.1, filter: { f: 4000 }, pan, send: 0.5 });
          break;
        case 'lobisomem':  // rosnado e uivo para a lua
          tone({ type: 'sawtooth', f: 70, f2: 95, a: 0.3, d: 0.9, vol: 0.12, filter: { f: 500, q: 6 }, pan });
          wolfHowl(pan, t + 0.8, 0.11);
          break;
        case 'saltador':   // guincho agudo e respiração ofegante
          tone({ type: 'sawtooth', f: 300, f2: 1300, a: 0.05, d: 0.6, vol: 0.09, filter: { type: 'bandpass', f: 1500, q: 4 }, pan, send: 0.6 });
          for (let i = 0; i < 4; i++) noise({ type: 'bandpass', f: 900, q: 2, a: 0.04, d: 0.14, vol: 0.08, t: t + 0.7 + i * 0.22, pan });
          break;
        case 'rolador':    // placas rangendo e um ronco grave
          for (let i = 0; i < 5; i++) tone({ type: 'square', f: rand(160, 260), f2: rand(90, 140), d: 0.12, vol: 0.04, t: t + i * 0.1, filter: { f: 900, q: 6 }, pan });
          tone({ type: 'sawtooth', f: 70, f2: 45, a: 0.1, d: 1.3, vol: 0.2, filter: { f: 400, q: 6 }, t: t + 0.4, pan, send: 0.5 });
          break;
        case 'matriarca':  // chiado de inseto com muitos estalos
          noise({ type: 'bandpass', f: 4200, q: 6, a: 0.2, d: 1.2, vol: 0.06, pan, send: 0.5 });
          for (let i = 0; i < 12; i++) noise({ type: 'bandpass', f: rand(2000, 3500), q: 5, d: 0.02, vol: 0.06, t: t + i * 0.07, pan });
          tone({ type: 'sawtooth', f: 140, f2: 90, a: 0.2, d: 1, vol: 0.1, filter: { f: 700, q: 8 }, t: t + 0.3, pan });
          break;
        case 'colosso':    // passos de pedra pesadíssimos
          for (let i = 0; i < 3; i++) { tone({ f: 55, f2: 28, d: 0.5, vol: 0.45, t: t + i * 0.55, pan }); noise({ type: 'lowpass', f: 500, d: 0.4, vol: 0.2, t: t + i * 0.55, pan, send: 0.5 }); }
          tone({ type: 'sawtooth', f: 48, a: 0.3, hold: 0.6, d: 1, vol: 0.15, filter: { f: 300, q: 5 }, t: t + 1.6, pan, send: 0.6 });
          break;
        case 'escavador':  // terra sendo revirada e uma picareta
          noise({ type: 'lowpass', f: 700, f2: 200, a: 0.1, d: 1.2, vol: 0.2, pan, send: 0.4 });
          for (let i = 0; i < 3; i++) tone({ type: 'triangle', f: 1400, d: 0.25, vol: 0.05, t: t + 0.3 + i * 0.35, pan, send: 0.6 });
          break;
        case 'colossal':   // borbulhar enorme
          for (let i = 0; i < 10; i++) tone({ f: rand(80, 200), f2: rand(250, 400), a: 0.02, d: 0.12, vol: 0.08, t: t + i * rand(0.07, 0.14), pan });
          tone({ type: 'sawtooth', f: 60, f2: 40, a: 0.3, d: 1.4, vol: 0.15, filter: { f: 350, q: 6 }, pan, send: 0.5 });
          break;
        case 'carcaca':    // ossos estalando
          for (let i = 0; i < 8; i++) noise({ type: 'highpass', f: 2500, d: 0.03, vol: 0.12, t: t + i * rand(0.06, 0.13), pan, send: 0.4 });
          tone({ type: 'sawtooth', f: 90, f2: 50, a: 0.1, d: 1.4, vol: 0.18, filter: { f: 500, q: 8 }, t: t + 0.5, pan, send: 0.6 });
          break;
        case 'cuspideira': // gorgolejo ácido
          tone({ type: 'sawtooth', f: 180, f2: 70, a: 0.1, d: 1.1, vol: 0.12, filter: { type: 'bandpass', f: 600, q: 9 }, pan, send: 0.5 });
          for (let i = 0; i < 8; i++) tone({ f: rand(300, 600), f2: rand(700, 1000), d: 0.07, vol: 0.05, t: t + 0.2 + i * 0.1, pan });
          break;
        case 'reiuivador': // uivo longo e majestoso
          tone({ type: 'sawtooth', f: 220, f2: 660, a: 0.4, hold: 0.4, d: 1.2, vol: 0.08, filter: { type: 'bandpass', f: 900, q: 3 }, pan, send: 0.8 });
          tone({ type: 'sawtooth', f: 330, f2: 990, a: 0.4, hold: 0.4, d: 1.2, vol: 0.05, filter: { type: 'bandpass', f: 1300, q: 3 }, pan, send: 0.8 });
          break;
        case 'gigante':    // estouro úmido de esporos
          for (let i = 0; i < 6; i++) noise({ type: 'lowpass', f: 800, f2: 200, d: 0.25, vol: 0.12, t: t + i * 0.18, pan });
          tone({ type: 'sawtooth', f: 85, f2: 45, a: 0.2, d: 1.5, vol: 0.18, filter: { f: 450, q: 7 }, pan, send: 0.6 });
          break;
        case 'chefao':     // grito de guerra e apito
          tone({ type: 'square', f: 2200, d: 0.5, vol: 0.04, filter: { f: 4000 }, pan, send: 0.5 });
          tone({ type: 'square', f: 2200, d: 0.25, vol: 0.04, t: t + 0.6, filter: { f: 4000 }, pan, send: 0.5 });
          tone({ type: 'sawtooth', f: 160, f2: 240, a: 0.05, d: 0.6, vol: 0.08, filter: { type: 'bandpass', f: 800, q: 3 }, t: t + 0.9, pan, send: 0.5 });
          break;
        default:           // Abominação
          tone({ type: 'sawtooth', f: 75, f2: 38, a: 0.1, d: 1.9, vol: 0.3, filter: { f: 480, q: 7 }, pan, send: 0.6 });
          tone({ type: 'sawtooth', f: 112, f2: 50, a: 0.1, d: 1.7, vol: 0.15, filter: { f: 600, q: 5 }, pan });
          noise({ type: 'lowpass', f: 420, d: 1.6, vol: 0.25, pan });
      }
    },
    // ações especiais dos chefes
    boss(d) {
      const pan = panOf(d.x), t = ac.currentTime;
      // chefes do evento: alguns golpes trocam de som (relincho, risada, uivo de lobo)
      const zt = d.id != null && S.horde ? (S.horde.zs.find(o => o.id === d.id) || {}).type : null;
      if (zt === 'mula' && d.k === 'leap') { neigh(pan, t); fireWhoosh(pan, t); return; }
      if (zt === 'mula' && d.k === 'land') fireWhoosh(-0.2, t);
      if (zt === 'bruxa' && d.k === 'lobTell') { cackleSfx(pan, t); return; }
      if (zt === 'bruxa' && d.k === 'acid') {
        tone({ f: 300, f2: 800, d: 0.15, vol: 0.06, pan });
        for (let i = 0; i < 3; i++) tone({ type: 'triangle', f: rand(2400, 3400), d: 0.08, vol: 0.05, t: t + 0.85 + i * 0.04, pan: -0.2 });   // vidro quebrando
        noise({ type: 'highpass', f: 3000, d: 0.08, vol: 0.12, t: t + 0.85, pan: -0.2 });
        for (let i = 0; i < 6; i++) tone({ f: rand(250, 500), f2: rand(600, 900), d: 0.07, vol: 0.05, t: t + 0.9 + i * 0.09, pan: -0.2 });   // borbulhando no muro
        return;
      }
      if (zt === 'lobisomem' && d.k === 'howlTell') { tone({ type: 'sawtooth', f: 70, f2: 95, a: 0.3, d: 0.9, vol: 0.12, filter: { f: 500, q: 6 }, pan }); noise({ type: 'lowpass', f: 300, a: 0.3, d: 0.8, vol: 0.08, pan }); return; }
      if (zt === 'lobisomem' && d.k === 'howl') { wolfHowl(pan, t, 0.11); return; }
      // chefes do Natal
      if (d.k === 'sleighDrop') { for (let i = 0; i < 4; i++) noise({ type: 'highpass', f: 7000, d: 0.05, vol: 0.04, t: t + i * 0.08, pan }); tone({ type: 'sine', f: 1600, f2: 700, d: 0.6, vol: 0.03, pan }); tone({ f: 80, f2: 30, d: 0.4, vol: 0.3, t: t + 0.7, pan: -0.2 }); noise({ type: 'bandpass', f: 1500, q: 1, d: 0.15, vol: 0.12, t: t + 0.7, pan: -0.2 }); return; }
      if (d.k === 'sleighCrash') { noise({ type: 'lowpass', f: 1200, f2: 200, d: 0.5, vol: 0.3, pan }); tone({ f: 90, f2: 35, d: 0.5, vol: 0.4, pan }); for (let i = 0; i < 6; i++) noise({ type: 'highpass', f: 6000, d: 0.04, vol: 0.05, t: t + 0.1 + i * 0.05, pan }); return; }
      if (d.k === 'sleighRise' || d.k === 'harpoonDown') { noise({ type: 'bandpass', f: 400, f2: 1600, q: 1.5, a: 0.2, d: 0.6, vol: 0.08, pan }); return; }
      if (d.k === 'treeRoot') { tone({ type: 'sawtooth', f: 90, f2: 60, a: 0.1, d: 0.8, vol: 0.08, filter: { type: 'bandpass', f: 350, q: 8 }, pan }); noise({ type: 'lowpass', f: 700, f2: 150, d: 0.7, vol: 0.2, pan }); return; }
      if (d.k === 'ornTell') { [2637, 3136].forEach((f, i) => tone({ type: 'sine', f, d: 0.2, vol: 0.03, t: t + i * 0.1, pan })); return; }
      if (d.k === 'ornament') { tone({ type: 'sine', f: 900, f2: 1600, d: 0.6, vol: 0.02, pan }); for (let i = 0; i < 4; i++) tone({ type: 'triangle', f: rand(2600, 3600), d: 0.08, vol: 0.05, t: t + 0.82 + i * 0.03, pan: -0.2 }); tone({ f: 100, f2: 40, d: 0.3, vol: 0.25, t: t + 0.8, pan: -0.2 }); return; }
      if (d.k === 'shock') { for (let i = 0; i < 6; i++) noise({ type: 'highpass', f: rand(3000, 6000), d: 0.03, vol: 0.08, t: t + i * 0.025, pan: -0.6 }); tone({ type: 'square', f: 120, f2: 80, d: 0.25, vol: 0.05, filter: { f: 1200 }, pan: -0.6 }); return; }
      if (d.k === 'melt') { noise({ type: 'highpass', f: 3500, f2: 2000, a: 0.02, d: 0.4, vol: 0.05, pan }); return; }
      if (d.k === 'grabTell') { tone({ type: 'sawtooth', f: 80, f2: 110, a: 0.2, d: 0.7, vol: 0.1, filter: { f: 500, q: 6 }, pan }); return; }
      if (d.k === 'grab') { tone({ type: 'sawtooth', f: 500, f2: 800, a: 0.02, d: 0.4, vol: 0.05, filter: { type: 'bandpass', f: 1200, q: 3 }, pan: -0.5 }); noise({ type: 'lowpass', f: 500, d: 0.3, vol: 0.2, t: t + 0.3, pan: -0.5 }); return; }
      if (d.k === 'rescue') { [72, 76, 79, 84].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.25, vol: 0.05, t: t + i * 0.08 })); return; }
      if (d.k === 'sackEscape') { [0, 0.18, 0.36].forEach(dt => tone({ type: 'sawtooth', f: 100, f2: 85, d: 0.14, vol: 0.06, t: t + dt, filter: { type: 'bandpass', f: 500, q: 4 }, pan: 0.8 })); return; }
      if (d.k === 'fade') { tone({ type: 'sine', f: 900, f2: 300, a: 0.2, d: 0.9, vol: 0.05, send: 0.9, pan }); noise({ type: 'bandpass', f: 1500, f2: 500, q: 2, a: 0.2, d: 0.8, vol: 0.04, pan, send: 0.7 }); return; }
      if (d.k === 'appear') { ghostScream(pan, t); return; }
      if (d.k === 'dawn') { [60, 64, 67, 72, 76].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 1.2, vol: 0.05, t: t + i * 0.08, send: 0.7 })); return; }   // a luz volta
      if (d.k === 'raiseTell') { tone({ type: 'sawtooth', f: 90, f2: 180, a: 0.6, d: 0.5, vol: 0.06, filter: { type: 'bandpass', f: 500, q: 6 }, pan, send: 0.7 }); return; }
      if (d.k === 'raise') {   // feitiço: acorde menor com eco e terra se abrindo
        [45, 48, 52].forEach((m, i) => tone({ type: 'sawtooth', f: mtof(m), a: 0.05, d: 0.9, vol: 0.05, filter: { f: 1100, q: 2 }, t: t + i * 0.04, pan, send: 0.8 }));
        if (d.pts.length) noise({ type: 'lowpass', f: 600, f2: 150, a: 0.1, d: 0.8, vol: 0.18, t: t + 0.2, pan: -0.1, send: 0.3 });
        return;
      }
      if (d.k === 'mirror') {   // truque de mágica: arpejo brilhante e um "puf"
        [84, 88, 91, 96].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.25, vol: 0.05, t: t + i * 0.05, pan, send: 0.7 }));
        noise({ type: 'bandpass', f: 1200, q: 1, d: 0.3, vol: 0.12, t: t + 0.2, pan, send: 0.4 });
        return;
      }
      if (d.k === 'poof') { noise({ type: 'bandpass', f: 1800, q: 1.5, d: 0.12, vol: 0.08, pan }); tone({ type: 'sine', f: 1400, f2: 2400, d: 0.1, vol: 0.03, pan }); return; }
      if (d.k === 'segment') {   // segmento estourando em brasas
        noise({ type: 'bandpass', f: 900, f2: 300, q: 1, d: 0.4, vol: 0.18, pan, send: 0.4 });
        tone({ f: 160, f2: 60, d: 0.25, vol: 0.2, pan });
        if (!d.n) tone({ type: 'sawtooth', f: 200, f2: 500, a: 0.05, d: 0.6, vol: 0.08, filter: { type: 'bandpass', f: 900, q: 4 }, pan, send: 0.6 });
        return;
      }
      if (d.k === 'whirl') { noise({ type: 'bandpass', f: 400, f2: 1600, q: 1.5, a: 0.15, d: 0.8, vol: 0.12, pan, send: 0.4 }); return; }
      if (d.k === 'trickTell') { saciLaugh(pan, t); return; }
      if (d.k === 'prank') { saciWhistle(pan, t, 0.06); noise({ type: 'highpass', f: 2000, d: 0.15, vol: 0.06, t: t + 0.3, pan: -0.3 }); return; }
      if (d.k === 'untie') { tone({ type: 'triangle', f: 600, f2: 900, d: 0.15, vol: 0.04 }); return; }
      if (d.k === 'escape') { saciWhistle(pan, t, 0.07); saciWhistle(pan, t + 0.5, 0.05); return; }
      if (d.k === 'stash') { [72, 76, 79].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.2, vol: 0.06, t: t + i * 0.07 })); return; }
      switch (d.k) {
        case 'crouch': tone({ type: 'sawtooth', f: 90, f2: 160, a: 0.3, d: 0.9, vol: 0.08, filter: { f: 600, q: 6 }, pan }); break;   // tensão subindo
        case 'leap': noise({ type: 'bandpass', f: 400, f2: 2000, q: 1, d: 0.5, vol: 0.12, pan }); tone({ type: 'sawtooth', f: 500, f2: 1400, d: 0.3, vol: 0.05, filter: { type: 'bandpass', f: 1200, q: 3 }, pan }); break;
        case 'land':
          tone({ f: 60, f2: 22, d: 0.8, vol: 0.6, pan: -0.2 });
          noise({ type: 'lowpass', f: 1500, f2: 120, d: 0.9, vol: 0.45, pan: -0.2, send: 0.5 });
          noise({ type: 'bandpass', f: 400, q: 2, d: 0.2, vol: 0.2, t: t + 0.05, pan: -0.2 });
          break;
        case 'interrupt': tone({ type: 'triangle', f: 880, f2: 440, d: 0.3, vol: 0.08, pan }); tone({ type: 'sawtooth', f: 200, f2: 90, d: 0.4, vol: 0.08, filter: { f: 900 }, pan }); break;
        case 'curl': for (let i = 0; i < 4; i++) tone({ type: 'square', f: rand(200, 320), f2: 120, d: 0.06, vol: 0.04, t: t + i * 0.12, filter: { f: 1000, q: 4 }, pan }); break;
        case 'roll': noise({ type: 'lowpass', f: 300, a: 0.1, d: 1.2, vol: 0.25, pan }); tone({ type: 'sawtooth', f: 40, f2: 70, a: 0.2, d: 1, vol: 0.1, filter: { f: 300 }, pan }); break;
        case 'impact':
          tone({ f: 70, f2: 25, d: 0.7, vol: 0.6, pan: -0.2 });
          noise({ type: 'lowpass', f: 2500, f2: 150, d: 0.7, vol: 0.45, pan: -0.2, send: 0.4 });
          for (let i = 0; i < 3; i++) tone({ type: 'square', f: rand(300, 600), d: 0.08, vol: 0.03, t: t + 0.1 + i * 0.07, filter: { f: 1500 }, pan: -0.2 });
          break;
        case 'daze': for (let i = 0; i < 3; i++) tone({ type: 'sine', f: 1200 + i * 300, f2: 900 + i * 300, d: 0.15, vol: 0.04, t: t + i * 0.12, pan }); break;   // "piu piu"
        case 'brood': for (let i = 0; i < d.n; i++) { noise({ type: 'lowpass', f: 900, f2: 300, d: 0.15, vol: 0.1, t: t + i * 0.15, pan }); tone({ type: 'square', f: 1800, f2: 2600, d: 0.06, vol: 0.02, t: t + i * 0.15 + 0.08, filter: { f: 4000 }, pan }); } break;
        case 'shell':
          noise({ type: 'highpass', f: 1200, d: 0.5, vol: 0.3, pan, send: 0.4 });
          for (let i = 0; i < 8; i++) tone({ f: rand(80, 200), f2: 40, d: 0.15, vol: 0.12, t: t + i * 0.05, pan });
          tone({ type: 'sawtooth', f: 100, f2: 300, a: 0.1, d: 0.8, vol: 0.12, filter: { f: 900, q: 5 }, t: t + 0.3, pan, send: 0.5 });
          break;
        case 'dig': case 'rise':
          noise({ type: 'lowpass', f: 600, f2: 150, a: 0.05, d: d.k === 'rise' ? 0.8 : 1, vol: 0.3, pan, send: 0.3 });
          if (d.k === 'rise') tone({ f: 80, f2: 35, d: 0.4, vol: 0.35, pan });
          break;
        case 'fuse':   // chiado de pavio acelerando
          noise({ type: 'highpass', f: 4000, a: 0.05, d: 2, vol: 0.06, pan: -0.2 });
          for (let i = 0; i < 10; i++) tone({ type: 'square', f: 1000, d: 0.04, vol: 0.04, t: t + 2 * (1 - Math.pow(1 - i / 10, 0.6)), filter: { f: 3000 }, pan: -0.2 });
          break;
        case 'wallBoom': tone({ f: 45, f2: 18, d: 1.6, vol: 0.7 }); noise({ type: 'lowpass', f: 1200, f2: 60, d: 2, vol: 0.5, send: 0.6 }); break;
        case 'farBoom': [72, 76, 79].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.25, vol: 0.06, t: t + 0.4 + i * 0.08 })); break;
        case 'nearBoom': tone({ type: 'sawtooth', f: 300, f2: 120, d: 0.6, vol: 0.06, filter: { f: 900 }, t: t + 0.3 }); break;
        case 'open': tone({ type: 'sawtooth', f: 120, f2: 60, a: 0.05, d: 0.5, vol: 0.12, filter: { f: 700, q: 8 }, pan }); noise({ type: 'lowpass', f: 900, f2: 300, d: 0.3, vol: 0.1, pan }); tone({ type: 'triangle', f: 660, d: 0.2, vol: 0.05, t: t + 0.1, pan }); break;
        case 'close': for (let i = 0; i < 2; i++) noise({ type: 'highpass', f: 2500, d: 0.04, vol: 0.12, t: t + i * 0.08, pan }); break;
        case 'lobTell': tone({ type: 'sawtooth', f: 120, f2: 260, a: 0.2, d: 0.5, vol: 0.06, filter: { type: 'bandpass', f: 500, q: 8 }, pan }); break;
        case 'acid':
          tone({ f: 200, f2: 700, d: 0.2, vol: 0.08, pan }); noise({ type: 'bandpass', f: 900, q: 3, d: 0.2, vol: 0.08, pan });
          noise({ type: 'highpass', f: 3500, a: 0.02, d: 0.9, vol: 0.08, t: t + 0.85, pan: -0.2 });   // chiado do ácido no muro
          tone({ f: 90, f2: 50, d: 0.15, vol: 0.12, t: t + 0.85, pan: -0.2 });
          break;
        case 'howlTell': tone({ type: 'sawtooth', f: 110, f2: 220, a: 1, d: 0.3, vol: 0.05, filter: { f: 800, q: 4 }, pan }); break;
        case 'howl':
          tone({ type: 'sawtooth', f: 260, f2: 820, a: 0.05, hold: 0.3, d: 0.9, vol: 0.09, filter: { type: 'bandpass', f: 1100, q: 3 }, pan, send: 0.8 });
          tone({ type: 'sawtooth', f: 390, f2: 1230, a: 0.05, hold: 0.3, d: 0.9, vol: 0.06, filter: { type: 'bandpass', f: 1500, q: 3 }, pan, send: 0.8 });
          tone({ type: 'sawtooth', f: 130, f2: 400, a: 0.05, hold: 0.3, d: 0.9, vol: 0.06, filter: { f: 700, q: 3 }, pan, send: 0.8 });
          break;
        case 'stunAll': tone({ type: 'sine', f: 2400, f2: 600, d: 1.2, vol: 0.07, send: 0.8 }); noise({ type: 'lowpass', f: 400, d: 1, vol: 0.15 }); break;
        case 'split':
          noise({ type: 'lowpass', f: 1200, f2: 250, d: 0.4, vol: d.big ? 0.3 : 0.15, pan });
          tone({ f: 180, f2: 60, d: 0.3, vol: d.big ? 0.2 : 0.1, pan });
          break;
        case 'smash':
          if (d.type === 'chefe') break;
          tone({ f: 75, f2: 35, d: 0.3, vol: 0.3, pan: -0.2 }); noise({ type: 'lowpass', f: 900, d: 0.2, vol: 0.18, pan: -0.2 });
          break;
      }
    },
    waveEnd() {
      const t = ac.currentTime;
      [72, 76, 79, 84].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.8, vol: 0.08, t: t + i * 0.11, send: 0.6 }));
    },
    scavenge() {
      noise({ type: 'bandpass', f: rand(2500, 3500), q: 1.5, d: 0.07, vol: 0.06 });
      tone({ type: 'triangle', f: rand(700, 900), f2: rand(1100, 1300), d: 0.07, vol: 0.05 });
    },
    harvest(d) {
      const pan = panOf(d.x);
      noise({ type: 'highpass', f: 2500, d: 0.14, vol: 0.035, pan });
      tone({ f: 520, f2: 820, d: 0.06, vol: 0.035, pan, t: ac.currentTime + 0.08 });
    },
    recruit() {
      // passos chegando, porta rangendo e um "olá" musical
      const t = ac.currentTime;
      for (let i = 0; i < 3; i++) noise({ type: 'lowpass', f: 600, d: 0.06, vol: 0.08, t: t + i * 0.16, pan: -0.6 + i * 0.15 });
      tone({ type: 'sawtooth', f: 180, f2: 260, a: 0.05, d: 0.3, vol: 0.025, filter: { f: 900, q: 8 }, t: t + 0.45, pan: -0.4 });
      [67, 71, 74, 79].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.35, vol: 0.07, t: t + 0.6 + i * 0.09, send: 0.5 }));
    },
    assign(d) {
      const t = ac.currentTime;
      switch (d.k) {
        case 'forrageiro': // pá cavando terra e folhas
          noise({ type: 'lowpass', f: 900, f2: 300, d: 0.18, vol: 0.12, t });
          noise({ type: 'highpass', f: 3000, d: 0.15, vol: 0.04, t: t + 0.15 });
          tone({ type: 'triangle', f: mtof(72), d: 0.25, vol: 0.05, t: t + 0.2, send: 0.3 });
          tone({ type: 'triangle', f: mtof(79), d: 0.3, vol: 0.05, t: t + 0.3, send: 0.3 });
          break;
        case 'coletor': // sucata metálica batendo
          for (let i = 0; i < 3; i++) {
            tone({ type: 'square', f: rand(700, 1400), d: 0.1, vol: 0.025, t: t + i * 0.09, filter: { type: 'bandpass', f: 1800, q: 6 } });
            noise({ type: 'bandpass', f: 3500, q: 4, d: 0.06, vol: 0.05, t: t + i * 0.09 });
          }
          break;
        case 'armeiro': // martelo na bigorna
          tone({ type: 'triangle', f: 1760, d: 0.6, vol: 0.06, t, send: 0.4 });
          tone({ type: 'sine', f: 2637, d: 0.4, vol: 0.03, t });
          noise({ type: 'bandpass', f: 2500, d: 0.03, vol: 0.12, t });
          tone({ type: 'triangle', f: 1760, d: 0.5, vol: 0.05, t: t + 0.22, send: 0.4 });
          noise({ type: 'bandpass', f: 2500, d: 0.03, vol: 0.1, t: t + 0.22 });
          break;
        case 'guarda': // engatilhando a arma
          noise({ type: 'bandpass', f: 2200, q: 3, d: 0.04, vol: 0.18, t });
          tone({ type: 'square', f: 900, d: 0.02, vol: 0.04, t, filter: { f: 3000 } });
          noise({ type: 'bandpass', f: 1600, q: 3, d: 0.05, vol: 0.2, t: t + 0.14 });
          tone({ type: 'square', f: 600, d: 0.03, vol: 0.05, t: t + 0.14, filter: { f: 3000 } });
          break;
        case 'medico': // bipe de monitor cardíaco
          tone({ type: 'sine', f: 1046, d: 0.12, vol: 0.06, t });
          tone({ type: 'sine', f: 1046, d: 0.12, vol: 0.06, t: t + 0.25 });
          tone({ type: 'sine', f: 60, f2: 40, d: 0.12, vol: 0.15, t: t + 0.05 });
          break;
      }
    },
    cash() {
      // "cha-ching" de caixa registradora
      const t = ac.currentTime;
      noise({ type: 'bandpass', f: 3000, q: 2, d: 0.05, vol: 0.12, t });
      tone({ type: 'square', f: 1568, d: 0.12, vol: 0.04, t: t + 0.05, filter: { f: 5000 } });
      tone({ type: 'square', f: 2093, d: 0.5, vol: 0.05, t: t + 0.13, filter: { f: 5000 }, send: 0.5 });
      tone({ type: 'sine', f: 4186, d: 0.4, vol: 0.02, t: t + 0.13 });
    },
    shop(d) {
      const t = ac.currentTime;
      SFX.cash();
      if (d.k === 'aereo') {
        // jatos passando
        noise({ type: 'bandpass', f: 400, f2: 2500, q: 1.2, a: 0.6, d: 1.4, vol: 0.3, t, pan: -0.6 });
        noise({ type: 'lowpass', f: 300, a: 0.5, d: 1.5, vol: 0.25, t, pan: 0.2 });
      } else if (d.k === 'prod2x' || d.k === 'furia') {
        [60, 64, 67, 72, 76, 79].forEach((m, i) => tone({ type: 'sawtooth', f: mtof(m + (d.k === 'furia' ? -3 : 0)), d: 0.3, vol: 0.035, t: t + 0.2 + i * 0.05, filter: { f: 2500 }, send: 0.4 }));
      } else if (d.k.startsWith('tempo')) {
        tone({ f: 300, f2: 1800, a: 0.02, d: 0.6, vol: 0.06, t: t + 0.15, send: 0.5 });
        noise({ type: 'bandpass', f: 1500, f2: 6000, d: 0.6, vol: 0.05, t: t + 0.15 });
      }
    },
    sample() {
      // tilintar de tubo de ensaio
      const t = ac.currentTime;
      tone({ type: 'sine', f: 2637, d: 0.25, vol: 0.04, t, send: 0.5 });
      tone({ type: 'sine', f: 3520, d: 0.2, vol: 0.03, t: t + 0.06, send: 0.5 });
      tone({ type: 'sine', f: 400, f2: 900, d: 0.1, vol: 0.03, t: t + 0.12 });
    },
    research() {
      // borbulhar do laboratório e um acorde de descoberta
      const t = ac.currentTime;
      for (let i = 0; i < 5; i++) tone({ type: 'sine', f: rand(500, 900), f2: rand(1000, 1600), d: 0.06, vol: 0.03, t: t + i * 0.07 });
      [69, 73, 76, 81].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.6, vol: 0.05, t: t + 0.35 + i * 0.06, send: 0.6 }));
    },
    crit() {
      noise({ type: 'bandpass', f: 4000, q: 2, d: 0.05, vol: 0.08 });
    },
    trap() {
      tone({ type: 'square', f: 200, f2: 80, d: 0.06, vol: 0.05, filter: { f: 1500 } });
      noise({ type: 'bandpass', f: 2500, d: 0.04, vol: 0.06 });
    },
    shock() {
      tone({ type: 'sawtooth', f: rand(120, 180), d: 0.12, vol: 0.04, filter: { type: 'highpass', f: 800 } });
      noise({ type: 'highpass', f: 5000, d: 0.08, vol: 0.05 });
    },
    hero() {
      const t = ac.currentTime;
      [60, 64, 67, 72, 67, 72, 76].forEach((m, i) => tone({ type: 'square', f: mtof(m), d: 0.2, vol: 0.03, t: t + i * 0.1, filter: { f: 2500 }, send: 0.4 }));
      tone({ type: 'triangle', f: mtof(84), a: 0.02, d: 1.5, vol: 0.05, t: t + 0.7, send: 0.8 });
    },
    heroLevel() {
      const t = ac.currentTime;
      [72, 76, 79, 84].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.25, vol: 0.05, t: t + i * 0.05, send: 0.5 }));
    },
    weapon(d) {
      // lâmina sendo desembainhada; armas raras brilham mais
      const t = ac.currentTime;
      noise({ type: 'bandpass', f: 3000, f2: 7000, q: 3, d: 0.35, vol: 0.06, t });
      tone({ type: 'sine', f: 1800 + (d.rar || 0) * 400, d: 0.6, vol: 0.03 + (d.rar || 0) * 0.01, t: t + 0.1, send: 0.6 });
    },
    // ---- caixas de herói
    // a caixa sendo sacudida: batidas de madeira e coisas chacoalhando dentro (mais rápido a cada estrela)
    boxShake(d) {
      const t = ac.currentTime, n = d.n || 1, hits = 5 + n * 2, gap = 0.62 / hits;
      for (let i = 0; i < hits; i++) {
        const tt = t + i * gap + rand(0, 0.015), pan = i % 2 ? 0.25 : -0.25;
        tone({ type: 'triangle', f: rand(140, 210) + n * 20, f2: 80, d: 0.06, vol: 0.09, t: tt, pan });
        noise({ type: 'bandpass', f: rand(1800, 3200), q: 3, d: 0.035, vol: 0.06, t: tt + 0.01, pan: -pan });
      }
      noise({ type: 'lowpass', f: 500, a: 0.1, d: 0.5, vol: 0.05, t });
    },
    // subida de estrela: arpejo crescente, mais alto e mais longo a cada nível (★ é só um brilho de leve)
    boxStar(d) {
      const t = ac.currentTime, n = d.n || 1;
      if (n <= 1) { tone({ type: 'sine', f: mtof(84), d: 0.4, vol: 0.03, t, send: 0.6 }); return; }
      const notes = n >= 3 ? [72, 76, 79, 84, 88, 91, 96] : [67, 72, 76, 79];
      notes.forEach((m, i) => {
        tone({ type: 'square', f: mtof(m), d: 0.16, vol: 0.025 + n * 0.008, t: t + i * 0.055, filter: { f: 3500 } });
        tone({ type: 'triangle', f: mtof(m + 12), d: 0.3, vol: 0.03, t: t + i * 0.055, send: 0.6 });
      });
      const end = t + notes.length * 0.055;
      tone({ type: 'triangle', f: mtof(notes[notes.length - 1]), a: 0.02, d: n >= 3 ? 1.6 : 0.9, vol: 0.06, t: end, send: 0.8 });
      noise({ type: 'highpass', f: 6000, d: n >= 3 ? 1.2 : 0.6, vol: 0.03 + n * 0.01, t: end });
      tone({ f: 90, f2: 40, d: 0.35, vol: 0.12 + n * 0.06, t });   // pancada grave junto com o tremor
      if (n >= 3) for (let i = 0; i < 8; i++) tone({ type: 'sine', f: pick([2637, 3136, 3520, 4186]), d: 0.2, vol: 0.02, t: end + 0.1 + i * 0.08, pan: rand(-0.7, 0.7), send: 0.6 });
    },
    // não subiu: "uóó-uó" descendo e a caixa caindo de volta
    boxFail() {
      const t = ac.currentTime;
      tone({ type: 'triangle', f: mtof(64), f2: mtof(62), d: 0.18, vol: 0.06, t });
      tone({ type: 'triangle', f: mtof(60), f2: mtof(55), d: 0.4, vol: 0.06, t: t + 0.18 });
      tone({ f: 110, f2: 55, d: 0.12, vol: 0.12, t: t + 0.02 });
      noise({ type: 'lowpass', f: 700, d: 0.08, vol: 0.06, t: t + 0.02 });
    },
    // a caixa abre: fanfarra, bem maior no ★★★
    boxOpen(d) {
      const t = ac.currentTime, n = d.n || 1;
      noise({ type: 'bandpass', f: 400, f2: 3000, q: 0.8, d: 0.35, vol: 0.12, t });   // tampa estourando
      tone({ f: 120, f2: 45, d: 0.3, vol: 0.25, t });
      if (n <= 1) {
        [72, 76, 79].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.4, vol: 0.06, t: t + 0.1 + i * 0.09, send: 0.5 }));
        return;
      }
      if (n === 2) {
        [[67, 0], [72, 0.12], [76, 0.24], [79, 0.36]].forEach(([m, dt]) => {
          tone({ type: 'square', f: mtof(m), d: 0.18, vol: 0.035, t: t + 0.1 + dt, filter: { f: 3000 } });
          tone({ type: 'triangle', f: mtof(m + 12), d: 0.25, vol: 0.03, t: t + 0.1 + dt, send: 0.4 });
        });
        [72, 76, 79, 84].forEach(m => tone({ type: 'triangle', f: mtof(m), a: 0.02, d: 1.2, vol: 0.04, t: t + 0.6, send: 0.7 }));
        return;
      }
      // ★★★: fanfarra de metais, acorde longo, rufar e chuva de brilhos
      for (let i = 0; i < 10; i++) noise({ type: 'bandpass', f: 250, q: 1, d: 0.06, vol: 0.12, t: t + i * 0.045 });
      [[60, 0.45], [64, 0.6], [67, 0.75], [72, 0.9], [67, 1.1], [72, 1.25]].forEach(([m, dt]) => {
        tone({ type: 'sawtooth', f: mtof(m), d: 0.2, vol: 0.04, t: t + dt, filter: { f: 2600 }, send: 0.4 });
        tone({ type: 'square', f: mtof(m + 12), d: 0.18, vol: 0.025, t: t + dt, filter: { f: 3500 } });
      });
      [60, 64, 67, 72, 76, 84].forEach(m => tone({ type: 'sawtooth', f: mtof(m), a: 0.05, hold: 0.6, d: 1.8, vol: 0.03, t: t + 1.45, filter: { f: 2200 }, send: 0.8 }));
      tone({ f: 70, f2: 30, d: 1.2, vol: 0.4, t: t + 1.45 });
      noise({ type: 'lowpass', f: 1500, f2: 100, d: 1.2, vol: 0.2, t: t + 1.45, send: 0.5 });
      for (let i = 0; i < 14; i++) tone({ type: 'sine', f: pick([2093, 2637, 3136, 3520, 4186]), d: 0.25, vol: 0.02, t: t + 1.5 + i * 0.09, pan: rand(-0.8, 0.8), send: 0.7 });
    },
    // cada carta de prêmio virando: um "flip" de papel e um brilho, mais alto e mais rico quanto mais raro
    boxItem(d) {
      const t = ac.currentTime, r = d.rare || 0;
      noise({ type: 'bandpass', f: 2600, f2: 1200, q: 1.5, d: 0.07, vol: 0.06, t });
      const notes = [[79], [79, 84], [79, 83, 86], [72, 76, 79, 84, 88]][r];
      notes.forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.25 + r * 0.15, vol: 0.035 + r * 0.01, t: t + 0.05 + i * 0.05, send: 0.3 + r * 0.15 }));
      if (r >= 3) noise({ type: 'highpass', f: 6000, d: 0.8, vol: 0.04, t: t + 0.1 });
    },
    // a caixa cai no palco da abertura: baque surdo e um quique (a abóbora soa mais macia)
    boxLand(d) {
      const t = ac.currentTime, soft = d.kind === 'abobora' || d.kind === 'natal';
      tone({ f: soft ? 90 : 120, f2: 45, d: 0.28, vol: 0.32, t });
      noise({ type: 'lowpass', f: soft ? 500 : 1100, f2: 150, d: 0.22, vol: 0.18, t });
      tone({ type: 'triangle', f: soft ? 120 : 180, f2: 90, d: 0.07, vol: 0.1, t: t + 0.16 });
      if (!soft) noise({ type: 'bandpass', f: 2400, q: 4, d: 0.04, vol: 0.05, t: t + 0.01 });   // estalo da madeira
    },
    // suspense antes de virar uma carta rara: um zumbido subindo (mais longo e alto no herói)
    boxTell(d) {
      const t = ac.currentTime, r = d.rare || 2, dur = r >= 3 ? 1.05 : 0.5;
      tone({ type: 'sawtooth', f: r >= 3 ? 180 : 260, f2: r >= 3 ? 720 : 620, a: dur * 0.85, d: 0.15, vol: 0.025 + (r - 2) * 0.015, t, filter: { f: 1800 } });
      noise({ type: 'bandpass', f: 1200, f2: 5000, q: 2, a: dur * 0.85, d: 0.15, vol: 0.03, t });
      if (r >= 3) for (let i = 0; i < 6; i++) noise({ type: 'bandpass', f: 220, q: 1, d: 0.05, vol: 0.07 + i * 0.012, t: t + 0.35 + i * 0.11 });   // rufar
    },
    // caixa de herói caindo: baque de madeira no chão e um "plim" dourado chamando atenção
    box() {
      const t = ac.currentTime;
      tone({ f: 110, f2: 50, d: 0.25, vol: 0.3, t });
      noise({ type: 'lowpass', f: 900, f2: 200, d: 0.2, vol: 0.2, t });
      tone({ type: 'triangle', f: 160, f2: 90, d: 0.08, vol: 0.12, t: t + 0.12 });   // quique
      [84, 88, 91, 96].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.4, vol: 0.045, t: t + 0.25 + i * 0.07, send: 0.6 }));
      noise({ type: 'highpass', f: 6000, d: 0.6, vol: 0.035, t: t + 0.3 });
    },
    // grau de habilidade aprendido: "tchin" metálico subindo, mais cheio a cada grau
    skillUp(d) {
      const t = ac.currentTime, r = d.r || 1;
      noise({ type: 'bandpass', f: 3000, q: 3, d: 0.05, vol: 0.06, t });
      [72, 76, 79, 84].slice(0, r + 1).forEach((m, i) => tone({ type: 'triangle', f: mtof(m + 2 * r), d: 0.3, vol: 0.05, t: t + i * 0.06, send: 0.5 }));
      tone({ type: 'sine', f: mtof(96 + 2 * r), d: 0.5, vol: 0.02, t: t + 0.2, send: 0.7 });
    },
    // reparo do muro: marteladas na madeira, a tábua encaixando e um acorde curto de "pronto"
    repair() {
      const t = ac.currentTime;
      for (let i = 0; i < 4; i++) {
        const tt = t + i * 0.32;
        tone({ type: 'triangle', f: 220 - i * 8, f2: 120, d: 0.07, vol: 0.12, t: tt });
        noise({ type: 'bandpass', f: 1800 + i * 120, q: 3, d: 0.05, vol: 0.12, t: tt });
        noise({ type: 'lowpass', f: 500, d: 0.08, vol: 0.06, t: tt + 0.01 });
      }
      noise({ type: 'bandpass', f: 700, f2: 1400, q: 2, d: 0.25, vol: 0.06, t: t + 1.32 });   // tábua deslizando
      tone({ type: 'triangle', f: 160, f2: 110, d: 0.1, vol: 0.12, t: t + 1.55 });             // encaixe
      [72, 76, 79].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.35, vol: 0.035, t: t + 1.62 + i * 0.06, send: 0.4 }));
    },
    // ---- invocação de herói
    // cada fragmento encaixando: um "tlin" de cristal, subindo de tom
    summonShard(d) {
      const t = ac.currentTime, m = [72, 74, 76, 79, 81, 84][d.i || 0];
      noise({ type: 'bandpass', f: 4000, q: 4, d: 0.04, vol: 0.05, t });
      tone({ type: 'triangle', f: mtof(m), d: 0.35, vol: 0.05, t, send: 0.5 });
      tone({ type: 'sine', f: mtof(m + 19), d: 0.25, vol: 0.02, t: t + 0.01, send: 0.6 });
    },
    // carregando: zumbido que sobe até estourar
    summonCharge() {
      const t = ac.currentTime;
      tone({ type: 'sawtooth', f: 110, f2: 880, a: 0.9, d: 0.15, vol: 0.05, t, filter: { f: 1800 }, send: 0.4 });
      tone({ type: 'sine', f: 220, f2: 1760, a: 0.9, d: 0.1, vol: 0.04, t });
      noise({ type: 'bandpass', f: 300, f2: 5000, q: 1.5, a: 0.9, d: 0.1, vol: 0.06, t });
    },
    // o herói aparece: estouro grave e brilho
    summonBoom() {
      const t = ac.currentTime;
      tone({ f: 80, f2: 30, d: 0.9, vol: 0.4, t });
      noise({ type: 'lowpass', f: 2500, f2: 120, d: 0.9, vol: 0.25, t, send: 0.6 });
      [72, 76, 79, 84].forEach(m => tone({ type: 'triangle', f: mtof(m), a: 0.02, d: 1.6, vol: 0.035, t: t + 0.05, send: 0.8 }));
      noise({ type: 'highpass', f: 6000, d: 1.2, vol: 0.04, t: t + 0.05 });
    },
    // som característico de cada herói, quando ele aparece
    champCry(d) {
      const t = ac.currentTime + 0.25;
      switch (d.k) {
        case 'profeta':   // trovão estalando e rolando, com um coro grave
          noise({ type: 'highpass', f: 2500, d: 0.08, vol: 0.4, t });
          noise({ type: 'lowpass', f: 1800, f2: 90, d: 1.8, vol: 0.45, t: t + 0.03, send: 0.8 });
          tone({ f: 60, f2: 32, d: 1.4, vol: 0.35, t });
          [45, 52, 57, 64].forEach(m => tone({ type: 'sawtooth', f: mtof(m), a: 0.3, hold: 0.6, d: 1.2, vol: 0.025, t: t + 0.4, filter: { f: 900 }, send: 0.9 }));
          break;
        case 'x9':        // robô ligando: servo subindo, bipes e o "clunk" de pronto
          tone({ type: 'sawtooth', f: 180, f2: 900, a: 0.02, d: 0.5, vol: 0.05, t, filter: { f: 2200, q: 4 } });
          [[1200, 0.6], [1600, 0.72], [2400, 0.84]].forEach(([f, dt]) => tone({ type: 'square', f, d: 0.07, vol: 0.035, t: t + dt, filter: { f: 4000 } }));
          tone({ type: 'square', f: 110, f2: 55, d: 0.25, vol: 0.12, t: t + 1.0, filter: { f: 700 } });
          noise({ type: 'bandpass', f: 1200, q: 3, d: 0.06, vol: 0.12, t: t + 1.0 });
          tone({ type: 'sine', f: 60, a: 0.1, hold: 0.4, d: 0.5, vol: 0.12, t: t + 1.05 });
          break;
        case 'bilu':      // "tcharã!" de circo e o urso rugindo
          [[72, 0, 0.12], [76, 0.12, 0.12], [79, 0.24, 0.12], [84, 0.38, 0.6]].forEach(([m, dt, dd]) => {
            tone({ type: 'square', f: mtof(m), d: dd, vol: 0.04, t: t + dt, filter: { f: 3000 } });
            tone({ type: 'triangle', f: mtof(m - 12), d: dd, vol: 0.04, t: t + dt });
          });
          noise({ type: 'highpass', f: 5000, d: 0.5, vol: 0.05, t: t + 0.38 });   // prato
          tone({ type: 'sawtooth', f: 85, f2: 60, a: 0.12, hold: 0.3, d: 0.5, vol: 0.12, t: t + 1.0, filter: { f: 500, q: 3 } });
          noise({ type: 'lowpass', f: 380, a: 0.12, d: 0.8, vol: 0.2, t: t + 1.0 });
          break;
        case 'imune':     // batidas de coração, sussurros e um acorde dissonante
          [0, 0.22, 0.9, 1.12].forEach(dt => tone({ f: 70, f2: 40, d: 0.18, vol: 0.3, t: t + dt }));
          noise({ type: 'bandpass', f: 1800, f2: 3500, q: 6, a: 0.4, d: 1.4, vol: 0.06, t, pan: -0.6, send: 0.8 });
          noise({ type: 'bandpass', f: 2600, f2: 1400, q: 6, a: 0.5, d: 1.2, vol: 0.05, t: t + 0.4, pan: 0.6, send: 0.8 });
          [[440, 0], [466, 6], [659, -4]].forEach(([f, det]) => tone({ type: 'sine', f, detune: det, a: 0.7, hold: 0.5, d: 1.2, vol: 0.03, t: t + 0.2, send: 0.9 }));
          break;
        case 'waldir':    // disco voador: teremim ondulando e o zumbido do motor
          for (let i = 0; i < 10; i++) tone({ type: 'sine', f: 700 + i * 40, f2: i % 2 ? 620 + i * 40 : 900 + i * 40, d: 0.12, vol: 0.05, t: t + i * 0.12, send: 0.6 });
          tone({ type: 'sawtooth', f: 55, a: 0.3, hold: 0.8, d: 0.6, vol: 0.05, t, filter: { f: 300 } });
          tone({ type: 'sine', f: 1800, f2: 300, d: 0.5, vol: 0.04, t: t + 1.2, send: 0.6 });   // "piuuu"
          break;
        case 'ze':        // power chord distorcido e a batida da bateria
          [41.2, 82.4, 123.5, 164.8].forEach(f => {
            tone({ type: 'sawtooth', f, a: 0.01, hold: 0.7, d: 1.0, vol: 0.06, t, filter: { f: 1600, q: 2 }, send: 0.5 });
            tone({ type: 'square', f: f * 1.005, a: 0.01, hold: 0.7, d: 1.0, vol: 0.025, t, filter: { f: 1200 } });
          });
          tone({ f: 90, f2: 45, d: 0.3, vol: 0.4, t });
          noise({ type: 'bandpass', f: 1800, q: 1, d: 0.15, vol: 0.12, t: t + 0.01 });
          noise({ type: 'highpass', f: 5000, d: 1.4, vol: 0.06, t, send: 0.6 });
          break;
        case 'zica':      // reza sussurrada, folhas de arruda sacudindo e um sino pequeno
          noise({ type: 'bandpass', f: 1400, f2: 2600, q: 5, a: 0.3, d: 1.2, vol: 0.05, t, pan: -0.4, send: 0.8 });
          for (let i = 0; i < 6; i++) noise({ type: 'highpass', f: 4000, d: 0.05, vol: 0.05, t: t + 0.15 + i * 0.09, pan: 0.3 });
          [[76, 0.5], [83, 0.75], [88, 1.0]].forEach(([m, dt]) => tone({ type: 'sine', f: mtof(m), a: 0.003, d: 1.1, vol: 0.04, t: t + dt, send: 0.9 }));
          break;
        case 'noel':      // "ho-ho-ho" grave e os guizos do trenó
          [0, 0.28, 0.56].forEach(dt => { tone({ type: 'sawtooth', f: 110, f2: 92, a: 0.02, d: 0.2, vol: 0.06, t: t + dt, filter: { type: 'bandpass', f: 600, q: 3 }, send: 0.5 }); tone({ type: 'sine', f: 110, f2: 90, d: 0.2, vol: 0.08, t: t + dt }); });
          for (let i = 0; i < 10; i++) noise({ type: 'highpass', f: 7000, d: 0.05, vol: 0.05, t: t + 0.9 + i * 0.07, pan: rand(-0.4, 0.4) });
          break;
        case 'rosa':      // o "plim" do forno e a massa borbulhando
          tone({ type: 'sine', f: 2093, d: 1.2, vol: 0.06, t, send: 0.8 }); tone({ type: 'sine', f: 4186, d: 0.6, vol: 0.02, t, send: 0.8 });
          for (let i = 0; i < 6; i++) tone({ type: 'sine', f: rand(300, 600), f2: rand(700, 1100), d: 0.06, vol: 0.03, t: t + 0.4 + i * 0.1, send: 0.4 });
          break;
        case 'sebastiao': // pá cavando a terra, o sino do cemitério e o rangido do portão
          [0, 0.3].forEach(dt => { noise({ type: 'lowpass', f: 900, f2: 200, a: 0.01, d: 0.25, vol: 0.18, t: t + dt }); tone({ type: 'triangle', f: 160, f2: 90, d: 0.12, vol: 0.06, t: t + dt }); });
          tone({ type: 'sine', f: 196, f2: 194, a: 0.005, d: 2.2, vol: 0.09, t: t + 0.6, send: 0.9 }); tone({ type: 'sine', f: 392, d: 1.4, vol: 0.04, t: t + 0.6, send: 0.9 });
          tone({ type: 'sawtooth', f: 140, f2: 220, a: 0.05, d: 0.5, vol: 0.03, t: t + 1.2, filter: { type: 'bandpass', f: 900, q: 6 } });
          break;
      }
    },
    // herói repetido virando Tampinhas: um "fuuu" descendo e moedinhas tilintando
    capsConvert() {
      const t = ac.currentTime;
      noise({ type: 'bandpass', f: 3000, f2: 600, q: 2, d: 0.35, vol: 0.06, t });
      for (let i = 0; i < 7; i++) tone({ type: 'triangle', f: pick([1760, 2093, 2349, 2637]), d: 0.12, vol: 0.035, t: t + 0.3 + i * 0.06, pan: rand(-0.5, 0.5), send: 0.4 });
      tone({ type: 'sine', f: mtof(84), d: 0.5, vol: 0.03, t: t + 0.75, send: 0.6 });
    },
    // a ativa do herói voltou: dois "tins" curtos subindo
    champActReady() {
      const t = ac.currentTime;
      tone({ type: 'triangle', f: mtof(79), d: 0.18, vol: 0.045, t, send: 0.4 });
      tone({ type: 'triangle', f: mtof(86), d: 0.3, vol: 0.045, t: t + 0.07, send: 0.5 });
    },
    // suprema carregada: acorde brilhante crescendo e um brilho por cima
    champReady() {
      const t = ac.currentTime;
      [72, 76, 79, 84].forEach((m, i) => tone({ type: 'square', f: mtof(m), d: 0.14, vol: 0.03, t: t + i * 0.05, filter: { f: 3500 } }));
      [72, 79, 84, 88].forEach(m => tone({ type: 'triangle', f: mtof(m), a: 0.04, d: 1.0, vol: 0.035, t: t + 0.2, send: 0.7 }));
      tone({ type: 'sawtooth', f: 110, f2: 440, a: 0.2, d: 0.1, vol: 0.03, t, filter: { f: 1500 } });
      noise({ type: 'highpass', f: 6000, d: 0.8, vol: 0.03, t: t + 0.2 });
    },
    // metralhadora superaquecida: chiado de vapor e um "tlec" de trava
    overheat() {
      const t = ac.currentTime;
      noise({ type: 'highpass', f: 2500, f2: 6000, a: 0.02, d: 0.8, vol: 0.08, t });
      tone({ type: 'square', f: 600, f2: 300, d: 0.06, vol: 0.05, t, filter: { f: 1500 } });
    },
    // Seu Noel: presentes caindo no abrigo (guizos e baques de papel)
    xmGifts() {
      const t = ac.currentTime;
      for (let i = 0; i < 12; i++) noise({ type: 'highpass', f: 7000, d: 0.05, vol: 0.04, t: t + i * 0.06, pan: rand(-0.6, -0.2) });
      for (let i = 0; i < 5; i++) { noise({ type: 'bandpass', f: 1200, q: 1, d: 0.06, vol: 0.06, t: t + 0.5 + i * 0.12, pan: -0.5 }); tone({ f: 160, f2: 90, d: 0.06, vol: 0.06, t: t + 0.5 + i * 0.12, pan: -0.5 }); }
    },
    // Seu Noel: canção de ninar na caixinha de música (original), descendo devagar
    xmSleep() {
      const t = ac.currentTime;
      [[84, 0], [81, 0.4], [79, 0.8], [76, 1.2], [79, 1.6], [77, 2.0], [76, 2.4], [72, 2.9]].forEach(([m, dt]) => { tone({ type: 'sine', f: mtof(m), d: 1.2, vol: 0.05, t: t + dt, send: 0.9 }); tone({ type: 'sine', f: mtof(m) * 2.76, d: 0.4, vol: 0.015, t: t + dt, send: 0.9 }); });
      noise({ type: 'lowpass', f: 600, a: 0.8, d: 2.5, vol: 0.05, t, send: 0.6 });
    },
    // Dona Rosa: pratos tilintando e o vapor da comida quente
    xmFeast() {
      const t = ac.currentTime;
      [0, 0.12, 0.3].forEach((dt, i) => tone({ type: 'sine', f: [2637, 3136, 2349][i], d: 0.4, vol: 0.04, t: t + dt, pan: -0.4, send: 0.6 }));
      noise({ type: 'highpass', f: 3000, f2: 6000, a: 0.2, d: 0.9, vol: 0.04, t: t + 0.2, pan: -0.4 });
    },
    // Dona Rosa: o panetone gigante rolando (ronco grave) e os baques de quem é esmagado
    xmPanettone() {
      const t = ac.currentTime;
      tone({ type: 'sawtooth', f: 45, f2: 60, a: 0.1, hold: 0.8, d: 0.4, vol: 0.09, t, filter: { f: 200 } });
      noise({ type: 'lowpass', f: 400, a: 0.1, d: 1.2, vol: 0.18, t });
      for (let i = 0; i < 6; i++) tone({ f: 120, f2: 50, d: 0.12, vol: 0.12, t: t + 0.2 + i * 0.15, pan: -0.4 + i * 0.16 });
    },
    // Fogos da Virada (Natal): o assobio subindo e o estouro com estalinhos que se espalham
    firework(d) {
      const t = ac.currentTime, pan = panOf(d.x);
      if (d.k === 'up') { tone({ type: 'sine', f: 900, f2: 2600, a: 0.05, d: 0.8, vol: 0.02, t, pan, send: 0.4 }); noise({ type: 'highpass', f: 3000, d: 0.6, vol: 0.015, t, pan }); return; }
      thump({ f: 120, f2: 40, drop: 0.08, d: 0.6, vol: 0.2, pan, t });
      noise({ type: 'lowpass', f: 1400, f2: 300, d: 0.5, vol: 0.1, t, pan, send: 0.7 });
      crackle({ n: 18, f: 4000, d: 0.9, vol: 0.045, pan, t: t + 0.25 });
    },
    // nuvem de gás do Portador: um sopro grave e chiado
    gas(d) {
      const t = ac.currentTime, pan = panOf(d.x);
      noise({ type: 'lowpass', f: 900, f2: 300, a: 0.05, d: 0.9, vol: d.near ? 0.16 : 0.07, t, pan, send: 0.5 });
      noise({ type: 'highpass', f: 4000, d: 0.5, vol: 0.03, t: t + 0.05, pan });
    },
    // enxame chegando: muitos passinhos e chiados
    swarm() {
      const t = ac.currentTime;
      for (let i = 0; i < 14; i++) noise({ type: 'bandpass', f: rand(2500, 4500), q: 5, d: 0.03, vol: 0.03, t: t + i * 0.05 + rand(0, 0.02), pan: rand(0.2, 0.9) });
    },
    // arpão cravado: um "tchac" metálico
    harpoon() {
      const t = ac.currentTime + 0.12;
      noise({ type: 'bandpass', f: 1800, q: 3, d: 0.06, vol: 0.1, t });
      tone({ type: 'triangle', f: 500, f2: 300, d: 0.1, vol: 0.06, t });
    },
    // ataque básico de cada herói de campo: o disparo e, nos arremessos, o impacto quando chega (fly)
    hshot(d) {
      const t = ac.currentTime, pan = panOf(70);
      switch (d.k) {
        case 'x9':        // "piu" de laser
          tone({ type: 'square', f: 1900, f2: 380, d: 0.12, vol: 0.035, t, pan, filter: { f: 3200 } });
          tone({ type: 'sine', f: 2600, f2: 900, d: 0.1, vol: 0.03, t, pan });
          noise({ type: 'bandpass', f: 4000, q: 3, d: 0.04, vol: 0.03, t: t + 0.02, pan: pan + 0.3 });
          break;
        case 'waldir': {  // teremim curtinho "uí-ô" com vibrato
          for (let i = 0; i < 4; i++) tone({ type: 'sine', f: 900 + i * 60, f2: i % 2 ? 760 : 1180, d: 0.06, vol: 0.035, t: t + i * 0.05, pan, send: 0.5 });
          tone({ type: 'sawtooth', f: 70, d: 0.18, vol: 0.03, t, filter: { f: 300 } });
          break;
        }
        case 'bilu':      // assobio da faca girando e o "tim" ao cravar
          noise({ type: 'bandpass', f: 1800, f2: 4200, q: 4, d: 0.2, vol: 0.04, t, pan });
          tone({ type: 'triangle', f: 2900, d: 0.12, vol: 0.035, t: t + 0.22, pan: pan + 0.3, send: 0.4 });
          noise({ type: 'highpass', f: 5000, d: 0.03, vol: 0.04, t: t + 0.22, pan: pan + 0.3 });
          break;
        case 'imune':     // pedra zunindo e o baque surdo, com um sussurro
          noise({ type: 'bandpass', f: 700, f2: 1400, q: 2, d: 0.35, vol: 0.03, t, pan });
          tone({ f: 120, f2: 60, d: 0.1, vol: 0.12, t: t + 0.4, pan: pan + 0.3 });
          noise({ type: 'lowpass', f: 900, d: 0.08, vol: 0.06, t: t + 0.4, pan: pan + 0.3 });
          noise({ type: 'bandpass', f: 2400, f2: 1600, q: 7, a: 0.05, d: 0.25, vol: 0.015, t: t + 0.05, pan: -pan, send: 0.8 });
          break;
        case 'ze': {      // uma nota de guitarra distorcida (sempre da escala) e a palheta batendo
          const m = pick([52, 55, 57, 59, 62, 64]), f = mtof(m);
          tone({ type: 'sawtooth', f, a: 0.003, d: 0.28, vol: 0.04, t, pan, filter: { f: 1800, q: 2 }, send: 0.3 });
          tone({ type: 'square', f: f * 2.003, a: 0.003, d: 0.2, vol: 0.015, t, pan, filter: { f: 1400 } });
          noise({ type: 'highpass', f: 3500, d: 0.03, vol: 0.04, t: t + 0.2, pan: pan + 0.3 });
          break;
        }
        case 'zica':      // folhas farfalhando e um sininho de reza ao acertar
          noise({ type: 'highpass', f: 3500, d: 0.18, vol: 0.035, t, pan });
          tone({ type: 'sine', f: mtof(pick([88, 91, 93])), d: 0.45, vol: 0.03, t: t + 0.3, pan: pan + 0.3, send: 0.8 });
          break;
        case 'noel':      // o presente voando com guizos e o "puf" de papel ao acertar
          noise({ type: 'highpass', f: 7000, d: 0.12, vol: 0.03, t, pan });
          tone({ type: 'sine', f: mtof(pick([84, 88, 91])), d: 0.3, vol: 0.025, t: t + 0.05, pan, send: 0.6 });
          noise({ type: 'bandpass', f: 1500, q: 1, d: 0.08, vol: 0.06, t: t + 0.33, pan: pan + 0.3 });
          tone({ f: 140, f2: 80, d: 0.08, vol: 0.08, t: t + 0.33, pan: pan + 0.3 });
          break;
        case 'rosa':      // a forminha zunindo e o chiado de coisa quente ao acertar
          noise({ type: 'bandpass', f: 900, f2: 1800, q: 2, d: 0.25, vol: 0.03, t, pan });
          noise({ type: 'highpass', f: 4000, f2: 2500, a: 0.01, d: 0.3, vol: 0.05, t: t + 0.3, pan: pan + 0.3 });
          tone({ f: 120, f2: 70, d: 0.08, vol: 0.06, t: t + 0.3, pan: pan + 0.3 });
          break;
        case 'sebastiao': // pá cavando e o torrão de terra se esfarelando
          noise({ type: 'lowpass', f: 1100, f2: 300, a: 0.01, d: 0.16, vol: 0.1, t, pan });
          tone({ type: 'triangle', f: 180, f2: 110, d: 0.06, vol: 0.05, t, pan });
          noise({ type: 'lowpass', f: 700, f2: 150, d: 0.22, vol: 0.12, t: t + 0.34, pan: pan + 0.3 });
          tone({ f: 90, f2: 50, d: 0.1, vol: 0.1, t: t + 0.34, pan: pan + 0.3 });
          break;
      }
    },
    // raio do Profeta (ataque básico e habilidades): estalo elétrico e um trovão curtinho
    hbolt(d) {
      const t = ac.currentTime, pan = panOf(110), big = d.sky || (d.pts && d.pts.length > 3);
      for (let i = 0; i < 5; i++) noise({ type: 'highpass', f: rand(3000, 6000), d: 0.025, vol: 0.06, t: t + i * 0.018 + rand(0, 0.01), pan });
      tone({ type: 'sawtooth', f: 120, f2: 60, d: 0.12, vol: 0.04, t, pan, filter: { f: 900 } });
      noise({ type: 'lowpass', f: 900, f2: 120, d: big ? 0.9 : 0.35, vol: big ? 0.16 : 0.07, t: t + 0.03, pan, send: 0.6 });
    },
    // herói chegando ao telhado: zunido subindo, o estrondo da queda e o eco pelo campo (o tema dele toca logo depois)
    champDeploy() {
      const t = ac.currentTime;
      tone({ type: 'sawtooth', f: 80, f2: 900, a: 0.38, d: 0.04, vol: 0.05, t, filter: { f: 2400, q: 3 } });
      noise({ type: 'bandpass', f: 400, f2: 6000, q: 1.2, a: 0.38, d: 0.05, vol: 0.12, t });
      const hit = t + 0.42;
      tone({ f: 70, f2: 28, d: 1.3, vol: 0.18, t: hit });
      tone({ f: 140, f2: 55, d: 0.4, vol: 0.1, t: hit });
      noise({ type: 'lowpass', f: 2200, f2: 90, d: 1.6, vol: 0.13, t: hit, send: 0.9 });
      noise({ type: 'highpass', f: 2500, d: 0.12, vol: 0.06, t: hit });
      [36, 43, 48].forEach(m => tone({ type: 'sawtooth', f: mtof(m), a: 0.02, hold: 0.25, d: 1.2, vol: 0.035, t: hit, filter: { f: 900 }, send: 0.9 }));
    },
    // jingle curto de cada herói ao assumir o posto no telhado (começa depois do estrondo da chegada)
    champPick(d) {
      SFX.champDeploy();
      const t = ac.currentTime + 0.55;
      switch (d.k) {
        case 'profeta': {  // hino de órgão em ré menor fechando num trovão
          const organ = (ms, at, dur) => ms.forEach(m => {
            tone({ type: 'sawtooth', f: mtof(m), a: 0.04, hold: dur * 0.6, d: dur * 0.6, vol: 0.018, t: at, filter: { f: 1400 }, send: 0.7 });
            tone({ type: 'sine', f: mtof(m - 12), a: 0.04, hold: dur * 0.6, d: dur * 0.6, vol: 0.03, t: at, send: 0.7 });
          });
          organ([62, 65, 69], t, 0.3);
          organ([58, 62, 65], t + 0.32, 0.3);
          organ([57, 61, 64, 69], t + 0.64, 0.9);
          noise({ type: 'highpass', f: 3000, d: 0.06, vol: 0.18, t: t + 0.62 });
          noise({ type: 'lowpass', f: 1200, f2: 80, d: 1.4, vol: 0.22, t: t + 0.64, send: 0.8 });
          break;
        }
        case 'x9':         // chiptune: arpejo de bipes, "beep-boop" de confirmação e o servo travando
          [72, 76, 79, 84, 79, 88].forEach((m, i) => tone({ type: 'square', f: mtof(m), d: 0.06, vol: 0.035, t: t + i * 0.065, filter: { f: 4500 } }));
          tone({ type: 'square', f: mtof(91), d: 0.08, vol: 0.03, t: t + 0.48, filter: { f: 5000 } });
          tone({ type: 'square', f: mtof(84), d: 0.16, vol: 0.03, t: t + 0.58, filter: { f: 5000 } });
          tone({ type: 'sawtooth', f: 300, f2: 120, d: 0.18, vol: 0.05, t: t + 0.78, filter: { f: 1200, q: 4 } });
          noise({ type: 'bandpass', f: 1400, q: 3, d: 0.05, vol: 0.1, t: t + 0.95 });
          break;
        case 'bilu':       // "oom-pah" de picadeiro, melodia saltitante e prato
          [[48, 0], [55, 0.15], [48, 0.3], [55, 0.45]].forEach(([m, dt]) => tone({ type: 'triangle', f: mtof(m), d: 0.12, vol: 0.08, t: t + dt }));
          [[79, 0, 0.08], [78, 0.08, 0.08], [79, 0.16, 0.14], [84, 0.3, 0.14], [83, 0.45, 0.08], [84, 0.53, 0.08], [88, 0.62, 0.5]].forEach(([m, dt, dd]) =>
            tone({ type: 'square', f: mtof(m), d: dd, vol: 0.03, t: t + dt, filter: { f: 3200 }, send: 0.3 }));
          tone({ type: 'triangle', f: mtof(48), d: 0.5, vol: 0.09, t: t + 0.62 });
          noise({ type: 'highpass', f: 5500, d: 0.6, vol: 0.06, t: t + 0.62, send: 0.4 });
          break;
        case 'imune':      // caixinha de música desafinada descendo em lá menor e o coração batendo
          [[81, 0], [77, 0.2], [76, 0.4], [72, 0.6], [69, 0.85]].forEach(([m, dt], i) => {
            tone({ type: 'sine', f: mtof(m), detune: i % 2 ? 18 : -12, d: 0.7, vol: 0.04, t: t + dt, send: 0.8 });
            tone({ type: 'sine', f: mtof(m + 24), d: 0.25, vol: 0.012, t: t + dt, send: 0.8 });
          });
          [0.9, 1.08].forEach(dt => tone({ f: 65, f2: 40, d: 0.16, vol: 0.28, t: t + dt }));
          break;
        case 'waldir':     // teremim deslizando por uma escala de tons inteiros, zumbido do disco e "piuuu"
          [[72, 78], [78, 74], [74, 80], [80, 70]].forEach(([a, b], i) =>
            tone({ type: 'sine', f: mtof(a), f2: mtof(b), a: 0.03, d: 0.24, vol: 0.05, t: t + i * 0.24, send: 0.7 }));
          tone({ type: 'sawtooth', f: 55, a: 0.2, hold: 0.6, d: 0.4, vol: 0.04, t, filter: { f: 260 } });
          tone({ type: 'sine', f: 2200, f2: 400, d: 0.4, vol: 0.035, t: t + 1.0, send: 0.6 });
          break;
        case 'ze': {       // riff de power chords (Mi, Mi, Sol, Lá) com bumbo e caixa
          const chord = (root, at, dur) => [root, root + 7, root + 12].forEach(m => {
            tone({ type: 'sawtooth', f: mtof(m), a: 0.005, hold: dur * 0.5, d: dur * 0.6, vol: 0.04, t: at, filter: { f: 1500, q: 2 }, send: 0.3 });
            tone({ type: 'square', f: mtof(m) * 1.006, a: 0.005, hold: dur * 0.5, d: dur * 0.6, vol: 0.015, t: at, filter: { f: 1100 } });
          });
          [[40, 0, 0.12], [40, 0.16, 0.12], [43, 0.32, 0.16], [45, 0.52, 0.8]].forEach(([m, dt, dd]) => chord(m, t + dt, dd));
          [0, 0.32, 0.52].forEach(dt => tone({ f: 90, f2: 45, d: 0.2, vol: 0.3, t: t + dt }));
          noise({ type: 'bandpass', f: 1800, q: 1, d: 0.12, vol: 0.12, t: t + 0.16 });
          noise({ type: 'highpass', f: 5000, d: 1.0, vol: 0.05, t: t + 0.52, send: 0.5 });
          break;
        }
        case 'zica':       // cantiga de reza em modo menor, com sininho
          [[69, 0], [72, 0.22], [71, 0.44], [69, 0.66], [64, 0.9]].forEach(([m, dt]) => tone({ type: 'triangle', f: mtof(m), a: 0.02, d: 0.35, vol: 0.045, t: t + dt, send: 0.7 }));
          tone({ type: 'sine', f: mtof(88), a: 0.003, d: 1.0, vol: 0.03, t: t + 1.1, send: 0.9 });
          break;
        case 'noel':       // sininhos tocando um motivo alegre (original) e os guizos do trenó
          [[76, 0], [76, 0.16], [76, 0.32], [79, 0.56], [72, 0.72], [74, 0.88], [76, 1.1]].forEach(([m, dt]) => { tone({ type: 'sine', f: mtof(m + 12), d: 0.5, vol: 0.04, t: t + dt, send: 0.8 }); tone({ type: 'sine', f: mtof(m + 12) * 2.4, d: 0.2, vol: 0.01, t: t + dt, send: 0.8 }); });
          for (let i = 0; i < 8; i++) noise({ type: 'highpass', f: 7000, d: 0.05, vol: 0.03, t: t + i * 0.16, pan: i % 2 ? 0.4 : -0.4 });
          break;
        case 'rosa':       // valsinha de cozinha no triângulo e o "plim" do forno
          [[67, 0], [72, 0.25], [76, 0.5], [74, 0.75], [72, 1.0], [67, 1.25]].forEach(([m, dt]) => tone({ type: 'triangle', f: mtof(m), a: 0.01, d: 0.3, vol: 0.045, t: t + dt, send: 0.6 }));
          tone({ type: 'sine', f: 2093, d: 1.0, vol: 0.04, t: t + 1.5, send: 0.8 });
          break;
        case 'sebastiao':  // duas pazadas e o sino grave do cemitério
          [0, 0.25].forEach(dt => noise({ type: 'lowpass', f: 900, f2: 200, a: 0.01, d: 0.2, vol: 0.16, t: t + dt }));
          tone({ type: 'sine', f: 147, f2: 146, a: 0.005, d: 2.0, vol: 0.09, t: t + 0.55, send: 0.9 });
          break;
      }
    },
    district() {
      const t = ac.currentTime;
      tone({ type: 'sawtooth', f: mtof(55), a: 0.2, hold: 0.4, d: 0.8, vol: 0.08, filter: { f: 1200 }, send: 0.5 });
      [67, 72, 76, 79].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.5, vol: 0.06, t: t + 0.3 + i * 0.12, send: 0.5 }));
    },
    cure() {
      const t = ac.currentTime;
      [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((ch, i) =>
        ch.forEach(m => tone({ type: 'triangle', f: mtof(m), a: 0.05, d: i === 3 ? 3 : 0.6, vol: 0.05, t: t + i * 0.5, send: 0.8 })));
      noise({ type: 'highpass', f: 6000, d: 2.5, vol: 0.04, t: t + 1.5 });
    },
    achievement() {
      // fanfarra de conquista
      const t = ac.currentTime;
      [[67, 0], [72, 0.12], [76, 0.24], [79, 0.36]].forEach(([m, dt]) => {
        tone({ type: 'square', f: mtof(m), d: 0.18, vol: 0.035, t: t + dt, filter: { f: 3000 } });
        tone({ type: 'triangle', f: mtof(m + 12), d: 0.25, vol: 0.03, t: t + dt, send: 0.4 });
      });
      [72, 76, 79, 84].forEach(m => tone({ type: 'triangle', f: mtof(m), a: 0.02, d: 1.2, vol: 0.04, t: t + 0.5, send: 0.7 }));
      noise({ type: 'highpass', f: 6000, d: 0.8, vol: 0.03, t: t + 0.5 });
    },
    boostEnd() {
      tone({ type: 'triangle', f: mtof(72), f2: mtof(60), d: 0.5, vol: 0.05 });
    },
    unassign() {
      tone({ type: 'triangle', f: mtof(64), f2: mtof(60), d: 0.15, vol: 0.05 });
    },
    expStart() {
      const t = ac.currentTime;
      for (let i = 0; i < 5; i++) noise({ type: 'lowpass', f: 650, d: 0.06, vol: 0.09, t: t + i * 0.2, pan: -0.5 + i * -0.05 });
      noise({ type: 'bandpass', f: 3000, f2: 5000, q: 4, d: 0.2, vol: 0.03, t });
      tone({ f: 900, d: 0.15, vol: 0.035, t: t + 0.3, send: 0.3 });
      tone({ f: 700, d: 0.25, vol: 0.035, t: t + 0.48, send: 0.3 });
    },
    expReturn() {
      const t = ac.currentTime;
      [60, 64, 67, 72].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 0.4, vol: 0.07, t: t + i * 0.1, send: 0.5 }));
      for (let i = 0; i < 3; i++) tone({ f: pick([2093, 2637, 3136]), d: 0.15, vol: 0.025, t: t + 0.45 + i * 0.07 });
    },
    built(d) {
      const t = ac.currentTime;
      if (d && d.perk) {
        [84, 88, 91, 96, 100].forEach((m, i) => tone({ f: mtof(m), d: 0.6, vol: 0.04, t: t + i * 0.06, send: 0.8 }));
        return;
      }
      for (let i = 0; i < 3; i++) {
        tone({ type: 'square', f: 320, f2: 180, d: 0.05, vol: 0.06, t: t + i * 0.13, filter: { f: 1400 } });
        noise({ type: 'bandpass', f: 2200, d: 0.04, vol: 0.08, t: t + i * 0.13 });
      }
      tone({ type: 'triangle', f: mtof(81), d: 0.4, vol: 0.06, t: t + 0.42, send: 0.5 });
      tone({ type: 'triangle', f: mtof(88), d: 0.5, vol: 0.06, t: t + 0.5, send: 0.5 });
    },
    gameOver() {
      const t = ac.currentTime;
      [57, 55, 53, 50].forEach((m, i) => tone({ type: 'sawtooth', f: mtof(m), a: 0.05, d: 0.9, vol: 0.06, t: t + i * 0.5, filter: { f: 900 }, send: 0.6 }));
    },
    // resgate: hélice chegando ou partindo (heli.js); na última onda, um bipe de rádio
    heli(d) {
      if (d.k === 'arrive' || d.k === 'leave') { rotor(d.k === 'arrive' ? 3.2 : 3.6); return; }
      if (d.k === 'last') { const t = ac.currentTime; for (let i = 0; i < 3; i++) tone({ type: 'square', f: 1200, d: 0.08, vol: 0.04, t: t + i * 0.16, filter: { f: 2500 } }); }
    },
    // X2: sons de interface, curtinhos e em onda quadrada (8 bits), no volume dos efeitos e baixos para não cansar
    uiClick() {
      const t = ac.currentTime;
      tone({ type: 'square', f: 880, f2: 660, d: 0.035, vol: 0.035, t, filter: { f: 3200 } });
    },
    uiTab() {
      const t = ac.currentTime;
      tone({ type: 'square', f: 523, d: 0.03, vol: 0.03, t, filter: { f: 3000 } });
      tone({ type: 'square', f: 784, d: 0.04, vol: 0.03, t: t + 0.035, filter: { f: 3000 } });
    },
    uiOpen() {
      const t = ac.currentTime;
      [392, 523, 659].forEach((f, i) => tone({ type: 'square', f, d: 0.035, vol: 0.028, t: t + i * 0.035, filter: { f: 2800 } }));
    },
    uiClose() {
      const t = ac.currentTime;
      [659, 523, 392].forEach((f, i) => tone({ type: 'square', f, d: 0.03, vol: 0.024, t: t + i * 0.03, filter: { f: 2400 } }));
    },
    evacuate() {
      // hélice do helicóptero
      const t = ac.currentTime, src = ac.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
      const g = ac.createGain(); g.gain.value = 0;
      const lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = 13; lg.gain.value = 0.25;
      lfo.connect(lg); lg.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(sfxBus);
      const env = ac.createGain();
      g.disconnect(); g.connect(env); env.connect(sfxBus);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(1, t + 0.8);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
      src.start(t); lfo.start(t); src.stop(t + 3.6); lfo.stop(t + 3.6);
      [60, 64, 67, 72, 76].forEach((m, i) => tone({ type: 'triangle', f: mtof(m), d: 1.2, vol: 0.06, t: t + 0.5 + i * 0.15, send: 0.6 }));
    },
  };
  // hélice: ruído grave pulsando, entra e sai em `dur` segundos
  function rotor(dur) {
    const t = ac.currentTime, src = ac.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = ac.createGain(); g.gain.value = 0;
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 13; lg.gain.value = 0.2;
    lfo.connect(lg); lg.connect(g.gain);
    const env = ac.createGain();
    src.connect(f); f.connect(g); g.connect(env); env.connect(sfxBus);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.8, t + dur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.start(t); lfo.start(t); src.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
  }
  const GAPS = { uiClick: 0.04, uiTab: 0.06, uiOpen: 0.12, uiClose: 0.12, champPick: 0.4, outOfRange: 0.15, armor: 0.07, headshot: 0.05, zbuff: 0.15, sample: 0.1, crit: 0.08, trap: 0.06, shock: 0.1, research: 0.2, weapon: 0.3, assign: 0.06, unassign: 0.06, shot: 0.035, hit: 0.04, zdeath: 0.07, wallHit: 0.09, spit: 0.15, melee: 0.06, injured: 0.15, bitten: 0.3, harvest: 1.2, scavenge: 0.03 };

  function on(type, d) {
    // morte de chefe e cada ação de chefe têm o próprio limite (não somem no meio de outros sons)
    const key = type === 'zdeath' && d && ZTYPES[d.type] && ZTYPES[d.type].boss ? 'bossDeath' : type === 'boss' && d ? 'boss_' + d.k : type;
    if (!SFX[type] || !allow(key, GAPS[type] ?? 0.05)) return;
    SFX[type](d || {});
  }

  function ambient(dt) {
    if (!ac || ac.state !== 'running' || !P('sfx') || typeof S === 'undefined' || !S || mood === 'menu') return;
    const H = S.horde;
    ambientT -= dt;
    if (ambientT <= 0) {
      ambientT = rand(3, 8);
      const nightish = H.active || S.waveTimer < 20;
      const t = ac.currentTime;
      if (!nightish) {
        const n = Math.floor(rand(2, 5)), base = rand(2400, 3400), pan = rand(-0.8, 0.8);
        for (let i = 0; i < n; i++) tone({ f: base, f2: base * rand(1.2, 1.5), d: 0.06, vol: 0.018, t: t + i * 0.11, pan });
      } else if (!H.active) {
        for (let i = 0; i < 6; i++) tone({ f: 4600, d: 0.025, vol: 0.008, t: t + i * 0.06, pan: rand(-0.6, 0.6) });
      }
    }
    // gemidos da horda
    if (H.active && H.zs.length) {
      groanT -= dt;
      if (groanT <= 0) {
        groanT = rand(0.8, 2.5) / Math.min(3, 1 + H.zs.length / 10);
        const f = rand(70, 140), pan = rand(0.1, 0.8);
        tone({ type: 'sawtooth', f, f2: f * rand(0.6, 0.8), a: 0.15, d: rand(0.6, 1.1), vol: 0.035, filter: { f: rand(450, 750), q: 6 }, pan, send: 0.3 });
        tone({ type: 'sawtooth', f: f * 1.01, f2: f * 0.7, a: 0.15, d: 0.8, vol: 0.02, filter: { f: 500, q: 4 }, pan });
      }
    }
    // estalos da fogueira
    if (Math.random() < dt * 1.5) noise({ type: 'highpass', f: 3000, d: 0.015, vol: 0.02, pan: -0.5 });
  }

  // ======================= MÚSICA =======================
  // Cada estilo tem uma trilha de dia e uma de noite, tocadas em passos de semicolcheia.
  // v(o) toca uma nota no barramento do clima atual; o eco é feito repetindo a nota mais baixa.
  const mv = (m, t) => o => tone({ bus: 'music', mood: m, t, ...o });
  const mn = (m, t) => o => noise({ bus: 'music', mood: m, t, ...o });

  // ---------- Clássica (a trilha original) ----------
  const CL_DAY = { bpm: 76, chords: [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]], bass: [45, 41, 48, 43], penta: [69, 72, 74, 76, 79, 81] };
  const CL_NIGHT = { bpm: 132, chords: [[62, 65, 69], [62, 65, 69], [58, 62, 65], [57, 61, 64]], bass: [38, 38, 34, 33] };

  function classicDay(s, t) {
    const D = CL_DAY, i = bar % 4, chord = D.chords[i], barLen = stepDur() * 16, v = mv('day', t);
    if (s === 0) {
      for (const n of chord) {
        v({ type: 'triangle', f: mtof(n), a: 1.2, hold: barLen - 1.2, d: 1.5, vol: 0.022, filter: { f: 1300 }, send: 0.6 });
        v({ type: 'sine', f: mtof(n), a: 1.2, hold: barLen - 1.2, d: 1.5, vol: 0.02, detune: 7, send: 0.6 });
      }
    }
    if (s === 0 || s === 8) v({ type: 'sine', f: mtof(D.bass[i]), a: 0.03, d: 1.3, vol: 0.11 });
    if ([0, 3, 6, 8, 11, 14].includes(s) && Math.random() < 0.75) {
      const note = Math.random() < 0.7 ? pick(chord) + 12 : pick(D.penta);
      v({ type: 'triangle', f: mtof(note), a: 0.005, d: 0.9, vol: 0.045, send: 0.6, pan: rand(-0.4, 0.4) });
      if (Math.random() < 0.12) v({ type: 'sine', f: mtof(note + 12), a: 0.005, d: 1.4, vol: 0.02, send: 0.8 });
    }
  }

  function classicNight(s, t) {
    const N = CL_NIGHT, i = bar % 4, chord = N.chords[i], root = N.bass[i], barLen = stepDur() * 16, v = mv('night', t), nz = mn('night', t);
    if (s === 0) {
      for (const n of chord) v({ type: 'sawtooth', f: mtof(n - 12), a: 0.4, hold: barLen - 0.4, d: 0.6, vol: 0.016, filter: { f: 750 }, send: 0.3 });
      if (bar % 4 === 0) nz({ type: 'highpass', f: 5000, d: 1.3, vol: 0.05 });
    }
    if (s % 2 === 0 || (s >= 14 && Math.random() < 0.5))
      v({ type: 'sawtooth', f: mtof(root), a: 0.005, d: 0.14, vol: s === 0 ? 0.11 : 0.075, filter: { f: 380, q: 3 } });
    if ([0, 6, 8, 11].includes(s)) v({ type: 'sine', f: 125, f2: 42, a: 0.002, d: 0.24, vol: 0.4 });
    if (s === 4 || s === 12) {
      nz({ type: 'bandpass', f: 1800, d: 0.15, vol: 0.14, send: 0.2 });
      v({ type: 'triangle', f: 190, f2: 120, d: 0.08, vol: 0.08 });
    }
    nz({ type: 'highpass', f: 7500, d: 0.035, vol: s % 2 ? 0.02 : 0.035 });
    if (bossOnScreen() && (s === 2 || s === 10 || s === 14)) v({ type: 'sine', f: 95, f2: 55, a: 0.003, d: 0.35, vol: 0.3, send: 0.4 });
    if ([0, 3, 6, 8, 11, 14].includes(s)) {
      const n = chord[(s / 2 | 0) % 3] + 12;
      v({ type: 'sawtooth', f: mtof(n), a: 0.005, d: 0.13, vol: 0.026, filter: { f: 2400 }, pan: s % 2 ? 0.3 : -0.3 });
    }
  }

  // ---------- Synthwave ----------
  // Dia: synthwave calmo (Am9 – Fmaj7 – Cadd9 – G6), com pads de serra desafinados,
  // baixo pulsando em oitavas, arpejo com eco e bateria eletrônica suave
  const SW_DAY = {
    bpm: 84,
    chords: [[57, 60, 64, 71], [53, 57, 60, 64], [55, 60, 62, 64], [55, 59, 62, 64]],
    bass: [33, 29, 36, 31],
    arp: [[69, 72, 76, 79], [65, 69, 72, 76], [67, 72, 74, 76], [67, 71, 74, 79]],
    penta: [76, 79, 81, 84, 86, 88],
  };
  // Noite: darksynth em Ré menor (Dm – Dm – B♭ – A), baixo em semicolcheias,
  // bumbo nos 4 tempos, arpejo rápido e lead de serra
  const SW_NIGHT = {
    bpm: 116,
    chords: [[62, 65, 69, 74], [62, 65, 69, 72], [58, 62, 65, 69], [57, 61, 64, 69]],
    bass: [38, 38, 34, 33],
    arp: [[62, 65, 69, 74], [62, 65, 69, 72], [58, 62, 65, 70], [57, 61, 64, 69]],
    lead: [[74, 72, 69, 72], [74, 77, 76, 72], [70, 69, 65, 69], [69, 68, 69, 73]],
  };

  function synthDay(s, t) {
    const D = SW_DAY, i = bar % 4, chord = D.chords[i], barLen = stepDur() * 16, sd = stepDur(), v = mv('day', t), nz = mn('day', t);
    // 16 compassos: entrada só com pad, depois arpejo, baixo e bateria; os 2 últimos respiram sem bateria
    const sec = bar % 16, drums = bar >= 4 && sec < 14, lead = bar >= 8 && sec >= 4 && sec < 12;
    if (s === 0) {
      for (const n of chord) {
        v({ type: 'sawtooth', f: mtof(n), a: 1.4, hold: barLen - 1.2, d: 1.6, vol: 0.016, detune: -11, filter: { f: 1100, q: 0.5 }, send: 0.8, pan: -0.35 });
        v({ type: 'sawtooth', f: mtof(n), a: 1.4, hold: barLen - 1.2, d: 1.6, vol: 0.016, detune: 11, filter: { f: 1100, q: 0.5 }, send: 0.8, pan: 0.35 });
      }
      v({ type: 'sine', f: mtof(chord[0] - 12), a: 1.5, hold: barLen - 1.2, d: 1.6, vol: 0.03, send: 0.5 });
    }
    if (bar < 2) return;
    const arp = D.arp[i];
    const note = arp[[0, 1, 2, 3, 2, 1, 2, 3][s % 8]] + (s >= 8 && bar % 2 ? 12 : 0);
    const pan = s % 2 ? 0.3 : -0.3;
    v({ type: 'square', f: mtof(note), a: 0.004, d: 0.18, vol: 0.022, filter: { f: 2200, q: 2 }, send: 0.5, pan });
    v({ type: 'square', f: mtof(note), a: 0.004, d: 0.18, vol: 0.009, filter: { f: 1600, q: 2 }, send: 0.7, pan: -pan, t: t + sd * 3 });
    if (bar < 4) return;
    if (s % 2 === 0) {
      const root = D.bass[i] + (s % 4 === 2 ? 12 : 0);
      v({ type: 'sawtooth', f: mtof(root), a: 0.005, d: sd * 1.6, vol: s % 4 ? 0.05 : 0.07, filter: { f: 420, q: 4 } });
    }
    if (drums) {
      if (s === 0 || s === 8) v({ type: 'sine', f: 110, f2: 40, a: 0.002, d: 0.3, vol: 0.22 });
      if (s === 4 || s === 12) {
        nz({ type: 'bandpass', f: 1700, q: 0.7, d: 0.22, vol: 0.07, send: 1 });
        v({ type: 'triangle', f: 200, f2: 150, d: 0.1, vol: 0.05, send: 0.6 });
      }
      if (s % 4 === 2) nz({ type: 'highpass', f: 8000, d: 0.04, vol: 0.022, pan: 0.2 });
    }
    if (lead && [0, 6, 10].includes(s) && Math.random() < 0.7) {
      const n = Math.random() < 0.6 ? pick(chord) + 24 : pick(D.penta);
      if (n < 92) {
        v({ type: 'sawtooth', f: mtof(n), a: 0.06, hold: sd * 3, d: 1.2, vol: 0.014, detune: 6, filter: { f: 2600, q: 1 }, send: 0.9 });
        v({ type: 'triangle', f: mtof(n), a: 0.06, hold: sd * 3, d: 1.2, vol: 0.02, send: 0.9 });
      }
    }
  }

  function synthNight(s, t) {
    const N = SW_NIGHT, i = bar % 4, chord = N.chords[i], root = N.bass[i], barLen = stepDur() * 16, sd = stepDur(), v = mv('night', t), nz = mn('night', t);
    // a horda chega de uma vez: baixo e bumbo desde o início; arpejo a partir do 2º compasso, lead a partir do 5º
    const sec = bar % 16, leadOn = bar >= 4 && sec >= 4 && sec < 12, fill = sec === 15;
    if (s === 0) {
      for (const n of chord) {
        v({ type: 'sawtooth', f: mtof(n - 12), a: 0.5, hold: barLen - 0.5, d: 0.7, vol: 0.013, detune: -12, filter: { f: 750, q: 0.7 }, send: 0.5, pan: -0.4 });
        v({ type: 'sawtooth', f: mtof(n - 12), a: 0.5, hold: barLen - 0.5, d: 0.7, vol: 0.013, detune: 12, filter: { f: 750, q: 0.7 }, send: 0.5, pan: 0.4 });
      }
      if (bar % 4 === 3) nz({ type: 'bandpass', f: 400, f2: 6000, q: 1.5, a: barLen * 0.8, d: 0.2, vol: 0.05, send: 0.4 });
    }
    const oct = [0, 0, 12, 0, 0, 12, 0, 12][s % 8];
    v({ type: 'sawtooth', f: mtof(root + oct), a: 0.003, d: sd * 0.9, vol: s % 4 === 0 ? 0.085 : 0.06, filter: { f: 520, q: 5 } });
    if (s % 4 === 0) v({ type: 'sine', f: mtof(root - 12), a: 0.003, d: sd * 3, vol: 0.09 });
    if (s % 4 === 0) v({ type: 'sine', f: 140, f2: 42, a: 0.002, d: 0.22, vol: 0.38 });
    if (s === 4 || s === 12 || (fill && s >= 12)) {
      nz({ type: 'bandpass', f: 1600, q: 0.7, d: 0.2, vol: fill && s > 12 ? 0.08 : 0.13, send: 0.9 });
      v({ type: 'triangle', f: 210, f2: 150, d: 0.09, vol: 0.08, send: 0.5 });
    }
    nz({ type: 'highpass', f: 8000, d: s % 4 === 2 ? 0.06 : 0.03, vol: s % 4 === 2 ? 0.035 : 0.018, pan: 0.25 });
    if (bar >= 1) {
      const arp = N.arp[i];
      const n = arp[[0, 1, 2, 3, 2, 1, 2, 3][s % 8]] + (bar % 2 ? 12 : 0);
      const pan = s % 2 ? 0.35 : -0.35;
      v({ type: 'square', f: mtof(n), a: 0.003, d: 0.11, vol: 0.02, filter: { f: 2600, q: 3 }, send: 0.3, pan });
      v({ type: 'square', f: mtof(n), a: 0.003, d: 0.11, vol: 0.008, filter: { f: 1800, q: 2 }, send: 0.5, pan: -pan, t: t + sd * 3 });
    }
    if (leadOn && [0, 3, 6, 10].includes(s)) {
      const n = N.lead[i][[0, 3, 6, 10].indexOf(s)];
      v({ type: 'sawtooth', f: mtof(n), a: 0.01, hold: sd * 1.5, d: 0.35, vol: 0.022, detune: -7, filter: { f: 2400, q: 2 }, send: 0.6 });
      v({ type: 'sawtooth', f: mtof(n), a: 0.01, hold: sd * 1.5, d: 0.35, vol: 0.022, detune: 7, filter: { f: 2400, q: 2 }, send: 0.6 });
    }
    if (bossOnScreen() && (s === 0 || s === 8)) {
      v({ type: 'sawtooth', f: mtof(root - 12), a: 0.05, hold: sd * 4, d: 0.6, vol: 0.06, filter: { f: 380, q: 6 }, send: 0.5 });
      v({ type: 'sawtooth', f: mtof(root - 5), a: 0.05, hold: sd * 4, d: 0.6, vol: 0.04, filter: { f: 380, q: 6 }, send: 0.5 });
    }
  }

  // ---------- Terror ----------
  // Dia: drone grave, vento e uma caixinha de música desafinada com notas cromáticas.
  // Noite: batidas industriais, coração acelerado, cordas em trêmulo com segundas menores e metais graves.
  const TR_DAY = {
    bpm: 66,
    drone: [33, 33, 32, 33],                           // Lá grave, com um Sol# que incomoda
    box: [[81, 84, 83, 80, 81, 76, 77, 75], [81, 84, 83, 80, 81, 76, 72, 71],
          [77, 80, 79, 76, 77, 72, 73, 71], [76, 80, 81, 83, 84, 83, 80, 76]],
  };
  const TR_NIGHT = {
    bpm: 100,
    root: [38, 38, 37, 39],                            // Ré, Ré, Dó#, Ré#: a tonalidade não se firma
    trem: [[74, 75], [74, 75], [73, 74], [75, 76]],    // segundas menores em trêmulo
  };

  // som de caixinha de música: fundamental + um parcial metálico, com cauda longa
  function musicBox(v, f, vol, detune = 0, pan = 0, at) {
    const when = at ? { t: at } : {};
    v({ type: 'sine', f, a: 0.002, d: 1.6, vol, detune, send: 0.9, pan, ...when });
    v({ type: 'sine', f: f * 2.76, a: 0.002, d: 0.5, vol: vol * 0.35, detune, send: 0.9, pan, ...when });
  }

  function terrorDay(s, t) {
    const D = TR_DAY, i = bar % 4, barLen = stepDur() * 16, sd = stepDur(), v = mv('day', t), nz = mn('day', t);
    // drone que muda devagar, a cada compasso
    if (s === 0) {
      const r = D.drone[i];
      v({ type: 'sine', f: mtof(r), a: 1.8, hold: barLen - 1.4, d: 1.8, vol: 0.06, send: 0.4 });
      v({ type: 'sine', f: mtof(r + 7), a: 2, hold: barLen - 1.6, d: 1.8, vol: 0.025, detune: 9, send: 0.6 });
      v({ type: 'sawtooth', f: mtof(r + 12), a: 2, hold: barLen - 1.6, d: 2, vol: 0.008, filter: { f: 320, q: 2 }, send: 0.7 });
      // vento
      if (bar % 2 === 0) nz({ type: 'lowpass', f: 700, f2: 250, q: 3, a: 2, d: barLen, vol: 0.035, pan: rand(-0.5, 0.5), send: 0.5 });
      // estrondo distante a cada 4 compassos
      if (bar >= 4 && bar % 4 === 0) v({ type: 'sine', f: 60, f2: 28, a: 0.01, d: 2.2, vol: 0.14, send: 0.9 });
    }
    // caixinha de música em colcheias, sempre um pouco desafinada; às vezes pula notas
    if (bar >= 2 && s % 2 === 0 && Math.random() < 0.85) {
      const n = D.box[i][s / 2];
      const wobble = Math.sin(bar * 1.7 + s) * 18;  // a "corda" da caixinha perdendo afinação
      musicBox(v, mtof(n), 0.035, wobble, rand(-0.3, 0.3));
      // eco fantasma, uma oitava abaixo
      if (Math.random() < 0.25) musicBox(v, mtof(n - 12), 0.012, wobble - 30, rand(-0.6, 0.6), t + sd * 3);
    }
  }

  function terrorNight(s, t) {
    const N = TR_NIGHT, i = bar % 4, root = N.root[i], sd = stepDur(), v = mv('night', t), nz = mn('night', t);
    // coração acelerado: "tum-tum" duas vezes por compasso
    if (s === 0 || s === 8) v({ type: 'sine', f: 75, f2: 38, a: 0.003, d: 0.2, vol: 0.4 });
    if (s === 3 || s === 11) v({ type: 'sine', f: 68, f2: 36, a: 0.003, d: 0.18, vol: 0.28 });
    // pancadas metálicas industriais no 2 e no 4
    if (s === 4 || s === 12) {
      nz({ type: 'bandpass', f: 3200, q: 9, d: 0.35, vol: 0.12, send: 0.8 });
      v({ type: 'square', f: 420, f2: 260, d: 0.1, vol: 0.025, filter: { f: 1500, q: 3 } });
      nz({ type: 'lowpass', f: 900, d: 0.12, vol: 0.08 });
    }
    // engrenagem: estalos secos nas semicolcheias ímpares
    if (s % 2) nz({ type: 'highpass', f: 6000, d: 0.02, vol: 0.014, pan: s % 4 === 1 ? -0.4 : 0.4 });
    // cordas em trêmulo alternando um semitom
    if (bar >= 1) {
      const [a, b] = N.trem[i];
      v({ type: 'sawtooth', f: mtof(s % 2 ? b : a), a: 0.01, d: sd * 0.9, vol: 0.014, filter: { f: 1900, q: 1.5 }, send: 0.5, pan: s % 2 ? 0.3 : -0.3 });
    }
    // metais graves com trítono a cada 2 compassos
    if (s === 0 && bar % 2 === 0) {
      v({ type: 'sawtooth', f: mtof(root - 12), a: 0.08, hold: sd * 8, d: 1, vol: 0.05, filter: { f: 420, q: 6 }, send: 0.6 });
      v({ type: 'sawtooth', f: mtof(root - 6), a: 0.08, hold: sd * 8, d: 1, vol: 0.035, filter: { f: 420, q: 6 }, send: 0.6 });
    }
    // a caixinha de música do dia volta, distorcida, por cima do caos
    if (bar >= 4 && (s === 2 || s === 10) && Math.random() < 0.6)
      musicBox(v, mtof(pick(TR_DAY.box[i]) + (Math.random() < 0.5 ? 0 : -12)), 0.022, -45, rand(-0.5, 0.5));
    if (bossOnScreen() && (s === 2 || s === 6 || s === 10 || s === 14)) v({ type: 'sine', f: 95, f2: 50, a: 0.003, d: 0.35, vol: 0.28, send: 0.4 });
  }

  // ---------- Momentos especiais (valem para os 3 estilos, com o timbre de cada um) ----------
  // flavor: 'classic' (cordas e madeiras), 'synth' (serras desafinadas) ou 'terror' (caixinha de música e metal)
  const flavor = () => (STYLES[P('musicStyle')] ? P('musicStyle') : 'synth');
  const TENSION_TIME = 20;   // segundos antes da horda em que a música de tensão entra
  const MN = { bpm: 68, chords: [[52, 55, 59, 66], [48, 52, 55, 59], [55, 59, 62, 66], [54, 57, 62, 69]], arp: [[64, 67, 71, 74], [60, 64, 67, 71], [62, 67, 71, 74], [62, 66, 69, 74]] };
  const TN = { bpm: 96 };
  const BS = { bpm: 144, root: [38, 38, 39, 36], lead: [[74, 75, 74, 72], [74, 77, 75, 74], [75, 74, 72, 70], [72, 74, 75, 77]] };

  // Menu principal: tema calmo e melancólico (Em9, Cmaj7, G6, D/F#), arpejo lento e vento
  function menuStep(s, t) {
    const i = bar % 4, chord = MN.chords[i], barLen = stepDur() * 16, sd = stepDur(), v = mv('menu', t), nz = mn('menu', t), f = flavor();
    if (s === 0) {
      for (const n of chord) {
        if (f === 'synth') {
          v({ type: 'sawtooth', f: mtof(n), a: 1.6, hold: barLen - 1.4, d: 1.8, vol: 0.012, detune: -9, filter: { f: 900 }, send: 0.9, pan: -0.3 });
          v({ type: 'sawtooth', f: mtof(n), a: 1.6, hold: barLen - 1.4, d: 1.8, vol: 0.012, detune: 9, filter: { f: 900 }, send: 0.9, pan: 0.3 });
        } else v({ type: f === 'terror' ? 'sine' : 'triangle', f: mtof(n), a: 1.6, hold: barLen - 1.4, d: 1.8, vol: 0.02, detune: f === 'terror' ? -15 : 0, filter: { f: 1100 }, send: 0.8 });
      }
      v({ type: 'sine', f: mtof(chord[0] - 12), a: 1, hold: barLen - 1, d: 1.6, vol: 0.05, send: 0.5 });
      if (bar % 2 === 0) nz({ type: 'lowpass', f: 600, f2: 250, q: 2, a: 2, d: barLen, vol: 0.025, pan: rand(-0.5, 0.5), send: 0.5 });
    }
    if (bar >= 1 && s % 2 === 0 && Math.random() < 0.9) {
      const n = MN.arp[i][[0, 1, 2, 3, 2, 1, 3, 2][s / 2]];
      if (f === 'terror') musicBox(v, mtof(n + 12), 0.028, Math.sin(bar + s) * 14, rand(-0.3, 0.3));
      else v({ type: 'triangle', f: mtof(n + (f === 'synth' ? 12 : 0)), a: 0.005, d: 1.1, vol: 0.035, send: 0.7, pan: rand(-0.3, 0.3) });
      if (f === 'synth') v({ type: 'square', f: mtof(n + 12), a: 0.005, d: 0.3, vol: 0.006, filter: { f: 1800 }, send: 0.8, t: t + sd * 3 });
    }
  }

  // ---------- Evento de Halloween (season.js) ----------
  const hwOn = () => typeof Season !== 'undefined' && Season.current() === 'halloween';
  // Caixinha Assombrada: valsa de caixinha de música que vai desafinando, com um teremim gemendo por cima (8 colcheias por compasso)
  const HW_BOX = { bpm: 96, mel: [76, 79, 83, 81, 79, 76, 75, 76, 78, 79, 78, 76, 74, 76, 71, null, 72, 76, 79, 78, 76, 72, 71, 72, 74, 72, 71, 69, 68, 69, 71, null], bass: [52, 48, 47, 45] };
  // Órgão do Conde: órgão de igreja em tom menor, lento, com sino grave
  const HW_ORGAN = { bpm: 70, mel: [69, null, 72, 71, 69, null, 68, 69, 64, null, null, null, 65, null, 64, 62, 64, null, 60, 62, 57, null, null, null],
    bass: [45, 45, 41, 41, 40, 40, 38, 38, 40, 40, 33, 33] };
  // uivo de lobo ao longe: sobe, segura e cai, com uma segunda voz desafinada
  function howl(v, t) {
    v({ type: 'sine', f: 290, f2: 640, a: 0.25, d: 0.6, vol: 0.05, send: 0.95, pan: -0.5, t });
    v({ type: 'sine', f: 640, f2: 400, a: 0.05, hold: 0.4, d: 1.1, vol: 0.045, send: 0.95, pan: -0.5, t: t + 0.82 });
    v({ type: 'triangle', f: 296, f2: 652, a: 0.25, d: 0.6, vol: 0.015, detune: 14, send: 0.95, pan: -0.4, t });
    v({ type: 'triangle', f: 652, f2: 404, a: 0.05, hold: 0.4, d: 1.1, vol: 0.014, detune: 14, send: 0.95, pan: -0.4, t: t + 0.82 });
  }
  // risada de bruxa: "he-he-he-he" descendo, aguda e anasalada
  function cackle(v, nz, t) {
    for (let i = 0; i < 7; i++) {
      const tt = t + i * 0.12, f = 1180 - i * 70 + (i % 2 ? 40 : 0);
      v({ type: 'sawtooth', f, f2: f * 0.86, a: 0.01, d: 0.08, vol: 0.022, filter: { type: 'bandpass', f: 1600, q: 3 }, send: 0.8, pan: 0.55, t: tt });
      nz({ type: 'bandpass', f: 2600, q: 2, a: 0.005, d: 0.05, vol: 0.012, pan: 0.55, t: tt });
    }
  }
  function boxStep(mood) {
    return (s, t) => {
      const sd = stepDur(), v = mv(mood, t), i = bar % 4;
      if (s === 0) v({ type: 'sine', f: mtof(HW_BOX.bass[i] - 12), a: 0.6, hold: sd * 12, d: 1.4, vol: 0.05, send: 0.6 });
      if (s % 2 === 0) {
        const n = HW_BOX.mel[(bar % 4) * 8 + s / 2];
        if (n != null) musicBox(v, mtof(n), 0.032, Math.min(40, (bar % 16) * 3 + (s % 7) * 2), rand(-0.25, 0.25));   // desafina aos poucos
      }
      if (s === 8 && bar % 4 === 2) v({ type: 'sine', f: mtof(81), f2: mtof(76), a: 0.4, d: sd * 10, vol: 0.02, send: 0.9, pan: 0.3 });   // teremim
    };
  }
  function organStep(mood) {
    return (s, t) => {
      const sd = stepDur(), v = mv(mood, t), k = (bar * 8 + s / 2) % HW_ORGAN.mel.length;
      if (s % 2 === 0) {
        const n = HW_ORGAN.mel[k];
        if (n != null) {
          v({ type: 'square', f: mtof(n), a: 0.03, hold: sd * 3, d: 0.4, vol: 0.016, filter: { f: 1800 }, send: 0.85 });
          v({ type: 'sine', f: mtof(n + 12), a: 0.03, hold: sd * 3, d: 0.4, vol: 0.014, send: 0.85 });
          v({ type: 'triangle', f: mtof(n - 12), a: 0.03, hold: sd * 3, d: 0.5, vol: 0.022, send: 0.7 });
        }
      }
      if (s % 8 === 0) v({ type: 'sawtooth', f: mtof(HW_ORGAN.bass[(bar * 2 + s / 8) % HW_ORGAN.bass.length]), a: 0.1, hold: sd * 6, d: 0.6, vol: 0.014, filter: { f: 600 }, send: 0.6 });
      if (s === 0 && bar % 2 === 0) v({ type: 'sine', f: mtof(HW_ORGAN.bass[0]), a: 0.005, d: 2.6, vol: 0.06, send: 0.9 });   // sino grave
      if (bossOnScreen() && s % 4 === 0) v({ type: 'sine', f: 90, f2: 46, a: 0.003, d: 0.3, vol: 0.22 });
    };
  }
  const hwMenuBox = boxStep('menu');
  // tema do menu durante o Halloween: a Caixinha Assombrada, com uivos e risadas de bruxa de vez em quando
  function hwMenuStep(s, t) {
    hwMenuBox(s, t);
    const v = mv('menu', t), nz = mn('menu', t);
    if (s === 0 && bar % 8 === 3) howl(v, t);
    if (s === 4 && bar % 8 === 6) cackle(v, nz, t);
    if (s === 0 && bar % 2 === 0) nz({ type: 'lowpass', f: 600, f2: 250, q: 2, a: 2, d: stepDur() * 16, vol: 0.022, pan: rand(-0.5, 0.5), send: 0.5 });
  }
  const hwNightOrgan = organStep('night');
  const nightOverride = () => hwOn() && typeof S !== 'undefined' && S && S.horde && S.horde.active && S.horde.event === 'bruxas';

  // ---------- Evento de Natal: Noite Feliz (season.js) ----------
  // "Noite Feliz" (Franz Gruber, 1818, domínio público) numa caixinha de música, em 6/8, com sininhos de trenó e baixo suave.
  // [nota, duração em semicolcheias]; cada compasso de 6/8 = 12 semicolcheias
  const XM_MEL = [[67,3],[69,1],[67,2],[64,6], [67,3],[69,1],[67,2],[64,6], [74,4],[74,2],[71,6], [72,4],[72,2],[67,6],
    [69,4],[69,2],[72,3],[71,1],[69,2], [67,3],[69,1],[67,2],[64,6], [69,4],[69,2],[72,3],[71,1],[69,2], [67,3],[69,1],[67,2],[64,6],
    [74,4],[74,2],[77,3],[74,1],[71,2], [72,6],[76,6], [72,3],[67,1],[64,2],[67,3],[65,1],[62,2], [60,12], [null,12]];
  const XM_BASS = [48, 48, 43, 48, 53, 48, 53, 48, 43, 48, 43, 48, null];
  const XM = { bpm: 75, on: [], len: 0 };
  for (const [n, d] of XM_MEL) { XM.on[XM.len] = n; XM.len += d; }
  // Sinos do Abrigo (original): sinos de igreja em dó maior, pad suave e guizos de trenó; à noite, com bumbo e baixo pulsando
  const XM_BELLS = { bpm: 96, mel: [76, null, 79, 81, 79, null, 76, 74, 72, null, 74, 76, 77, 76, 74, null, 74, null, 77, 79, 77, null, 74, 72, 71, 72, 74, 79, 76, null, 72, null],
    bass: [48, 53, 55, 48], chord: [[60, 64, 67], [60, 65, 69], [59, 62, 67], [60, 64, 67]] };
  const XM_BELLS_N = { ...XM_BELLS, bpm: 112 };
  // sino: parciais de sino (fundamental, terça menor alta, quinta, oitava e meia) com caudas diferentes
  function bell(v, f, vol, pan = 0) {
    v({ type: 'sine', f, a: 0.003, d: 1.8, vol, send: 0.8, pan });
    v({ type: 'sine', f: f * 2.4, a: 0.002, d: 0.9, vol: vol * 0.35, send: 0.8, pan });
    v({ type: 'sine', f: f * 3, a: 0.002, d: 0.6, vol: vol * 0.25, send: 0.8, pan });
    v({ type: 'sine', f: f * 4.2, a: 0.002, d: 0.3, vol: vol * 0.15, send: 0.8, pan });
  }
  function bellsStep(mood, drive) {
    return (s, t) => {
      const sd = stepDur(), v = mv(mood, t), nz = mn(mood, t), i = bar % 4;
      if (s % 2 === 0) { const n = XM_BELLS.mel[i * 8 + s / 2]; if (n != null) bell(v, mtof(n), 0.03, rand(-0.2, 0.2)); }
      if (s === 0) {
        v({ type: 'sine', f: mtof(XM_BELLS.bass[i] - 12), a: 0.1, hold: sd * 12, d: 1, vol: 0.05, send: 0.5 });
        for (const n of XM_BELLS.chord[i]) v({ type: 'triangle', f: mtof(n), a: 0.5, hold: sd * 10, d: 1.2, vol: 0.008, send: 0.9 });
      }
      if (s % 2 === 0) nz({ type: 'highpass', f: 7500, a: 0.002, d: 0.06, vol: s % 4 ? 0.006 : 0.012, pan: s % 4 ? 0.4 : -0.4, send: 0.4 });   // guizos
      if (drive) {
        if (s % 4 === 0) v({ type: 'sine', f: 120, f2: 45, a: 0.002, d: 0.18, vol: 0.22 });
        if (s % 2 === 1) v({ type: 'triangle', f: mtof(XM_BELLS.bass[i] - 12), a: 0.005, d: sd * 0.8, vol: 0.04, filter: { f: 500 } });
        if (s === 4 || s === 12) nz({ type: 'bandpass', f: 1800, q: 0.8, d: 0.12, vol: 0.05, send: 0.5 });
        if (bossOnScreen() && s % 4 === 0) v({ type: 'sine', f: 90, f2: 46, a: 0.003, d: 0.3, vol: 0.22 });
      }
      if (s === 0 && bar % 8 === 7 && mood === 'menu') for (let k = 0; k < 4; k++) bell(v, mtof([84, 79, 76, 72][k]), 0.02, -0.5 + k * 0.3);   // badaladas no fim da frase
    };
  }
  const xmMenuStep = bellsStep('menu', false);
  const xmNight = () => typeof Season !== 'undefined' && Season.current() === 'natal' && typeof S !== 'undefined' && S && S.horde && S.horde.active && S.horde.event === 'feliz';
  function xmNightStep(s, t) {
    const sd = stepDur(), v = mv('night', t), nz = mn('night', t), k = (bar * 16 + s) % XM.len, n = XM.on[k];
    if (n != null) musicBox(v, mtof(n + 12), 0.036, rand(-4, 4), rand(-0.2, 0.2));
    if (k % 12 === 0) {
      const b = XM_BASS[k / 12];
      if (b != null) { v({ type: 'sine', f: mtof(b - 12), a: 0.05, hold: sd * 8, d: 1.2, vol: 0.05, send: 0.6 }); v({ type: 'triangle', f: mtof(b + 7), a: 0.3, hold: sd * 6, d: 0.8, vol: 0.012, send: 0.8 }); }
    }
    if (k % 6 === 0 && XM_BASS[Math.floor(k / 12)] != null) nz({ type: 'highpass', f: 7500, a: 0.002, d: 0.08, vol: 0.016, pan: k % 12 ? 0.4 : -0.4, send: 0.5 });   // sininhos de trenó
    if (bossOnScreen() && s % 4 === 0) v({ type: 'sine', f: 90, f2: 46, a: 0.003, d: 0.3, vol: 0.22 });
  }

  // Tensão (últimos segundos antes da horda): relógio e coração que aceleram, drone subindo, acordes dissonantes
  function tensionStep(s, t) {
    const sd = stepDur(), barLen = sd * 16, v = mv('tension', t), nz = mn('tension', t), f = flavor();
    const left = typeof S !== 'undefined' ? S.waveTimer : TENSION_TIME, u = Math.max(0, Math.min(1, 1 - left / TENSION_TIME));
    // relógio: tique nas semínimas, depois nas colcheias, e nas semicolcheias nos últimos segundos
    const every = u > 0.8 ? 1 : u > 0.45 ? 2 : 4;
    if (s % every === 0) {
      nz({ type: 'highpass', f: s % 8 === 0 ? 4500 : 6500, d: 0.02, vol: 0.03 + u * 0.02, pan: s % 8 < 4 ? -0.3 : 0.3 });
      if (f === 'terror') v({ type: 'square', f: s % 8 === 0 ? 1400 : 1900, d: 0.015, vol: 0.006, filter: { f: 3000 } });
    }
    // coração
    if (s === 0 || s === 8) v({ type: 'sine', f: 70, f2: 36, a: 0.003, d: 0.2, vol: 0.22 + u * 0.15 });
    if (s === 3 || s === 11) v({ type: 'sine', f: 64, f2: 34, a: 0.003, d: 0.16, vol: 0.14 + u * 0.12 });
    if (s === 0) {
      // drone grave com segunda menor e filtro abrindo conforme a horda se aproxima
      const r = 38, ff = 260 + u * 1100;
      const type = f === 'classic' ? 'triangle' : 'sawtooth';
      v({ type, f: mtof(r), a: 0.8, hold: barLen - 0.6, d: 0.8, vol: f === 'classic' ? 0.05 : 0.03, detune: f === 'synth' ? -10 : 0, filter: { f: ff, q: 3 }, send: 0.5 });
      v({ type, f: mtof(r + 1), a: 1.2, hold: barLen - 1, d: 0.8, vol: 0.012 + u * 0.018, detune: f === 'synth' ? 10 : -20, filter: { f: ff, q: 3 }, send: 0.6 });
      // acorde dissonante a cada 2 compassos
      if (bar % 2 === 1) for (const n of [62, 65, 68]) v({ type: f === 'synth' ? 'sawtooth' : 'triangle', f: mtof(n), a: 0.01, d: 0.9, vol: 0.016, filter: { f: 1600 }, send: 0.8 });
      if (f === 'terror' && bar % 2 === 0) musicBox(v, mtof(pick([81, 80, 77, 76])), 0.02, -40, rand(-0.5, 0.5));
    }
    // subida final: ruído crescendo nos últimos segundos
    if (s === 0 && left <= 4.5 && left > 0) nz({ type: 'bandpass', f: 300, f2: 5000, q: 1.2, a: barLen * 0.9, d: 0.15, vol: 0.06, send: 0.6 });
  }

  // Chefe: trilha própria, rápida e pesada (frígio: Ré e Mi bemol), bumbo duplo, ostinato, power chords, coro e tambores
  function bossStep(s, t) {
    const i = bar % 4, root = BS.root[i], sd = stepDur(), barLen = sd * 16, v = mv('boss', t), nz = mn('boss', t), f = flavor();
    // bumbo duplo e caixa
    if (s % 4 === 0 || s === 2 || s === 10 || (bar % 4 === 3 && s >= 12)) v({ type: 'sine', f: 150, f2: 40, a: 0.002, d: 0.2, vol: 0.4 });
    if (s === 4 || s === 12) { nz({ type: 'bandpass', f: 1500, q: 0.8, d: 0.2, vol: 0.15, send: 0.6 }); v({ type: 'triangle', f: 220, f2: 140, d: 0.09, vol: 0.09 }); }
    nz({ type: 'highpass', f: 8000, d: 0.025, vol: s % 2 ? 0.015 : 0.03 });
    // ostinato no grave com a segunda menor
    const o = [0, 0, 12, 0, 1, 0, 12, 0][s % 8];
    v({ type: f === 'classic' ? 'triangle' : 'sawtooth', f: mtof(root + o), a: 0.003, d: sd * 0.9, vol: f === 'classic' ? 0.11 : 0.07, filter: { f: 600, q: 4 } });
    // power chords
    if ([0, 6, 10].includes(s)) {
      const type = f === 'terror' ? 'square' : 'sawtooth', ff = f === 'classic' ? 900 : 1500;
      for (const [n, dt] of [[root + 12, -8], [root + 19, 8], [root + 24, 0]])
        v({ type, f: mtof(n), a: 0.01, hold: sd * (s === 0 ? 4 : 2), d: 0.3, vol: 0.022, detune: dt, filter: { f: ff, q: 2 }, send: 0.4 });
    }
    // coro sustentado
    if (s === 0) for (const n of [root + 24, root + 27, root + 31]) v({ type: 'sine', f: mtof(n), a: 0.6, hold: barLen - 0.6, d: 0.8, vol: 0.02, detune: rand(-8, 8), send: 0.9 });
    // tambores graves no fim de cada 4 compassos
    if (bar % 4 === 3 && s >= 8 && s % 2 === 0) v({ type: 'sine', f: 110 - (s - 8) * 6, f2: 55, a: 0.002, d: 0.3, vol: 0.3, send: 0.5 });
    // melodia a partir do 5o compasso
    if (bar >= 4 && [0, 4, 8, 12].includes(s)) {
      const n = BS.lead[i][s / 4];
      if (f === 'terror') musicBox(v, mtof(n), 0.03, -30, 0);
      else {
        v({ type: 'sawtooth', f: mtof(n), a: 0.01, hold: sd * 2.5, d: 0.3, vol: 0.02, detune: -6, filter: { f: f === 'classic' ? 1400 : 2600, q: 2 }, send: 0.6 });
        v({ type: f === 'classic' ? 'triangle' : 'sawtooth', f: mtof(n), a: 0.01, hold: sd * 2.5, d: 0.3, vol: 0.02, detune: 6, filter: { f: 2400 }, send: 0.6 });
      }
    }
  }

  const STYLES = {
    classic: { day: CL_DAY, night: CL_NIGHT, dayStep: classicDay, nightStep: classicNight },
    synth:   { day: SW_DAY, night: SW_NIGHT, dayStep: synthDay, nightStep: synthNight },
    terror:  { day: TR_DAY, night: TR_NIGHT, dayStep: terrorDay, nightStep: terrorNight },
    // prêmio do evento de Halloween (liberado ao completar as metas): Caixinha Assombrada de dia, Órgão do Conde à noite
    bruxas:  { day: HW_BOX, night: HW_ORGAN, dayStep: boxStep('day'), nightStep: organStep('night') },
    // prêmio do evento de Natal: Sinos do Abrigo de dia e a versão com bumbo à noite (só sinos, bem diferente da caixinha do Halloween)
    natal:   { day: XM_BELLS, night: XM_BELLS_N, dayStep: bellsStep('day', false), nightStep: bellsStep('night', true) },
  };
  let styleKey = null;
  const style = () => STYLES[P('musicStyle')] || STYLES.synth;
  const bossOnScreen = () => typeof S !== 'undefined' && S && S.horde && S.horde.zs && S.horde.zs.some(z => ZTYPES[z.type].boss);

  // qual música toca agora: menu principal, dia, tensão (últimos segundos antes da horda), horda, chefe na tela
  function currentMood() {
    const menu = document.getElementById('main-menu');
    if (menu && !menu.classList.contains('hidden')) return 'menu';
    if (typeof S === 'undefined' || !S || !S.horde) return 'menu';
    if (S.horde.active) return bossOnScreen() ? 'boss' : 'night';
    return S.waveTimer <= TENSION_TIME ? 'tension' : 'day';
  }
  // tema do menu: o do estilo escolhido nas Configurações (os estilos de prêmio têm tema próprio; os outros, o tema de sempre)
  const menuKind = () => { const m = P('musicStyle'); return m === 'bruxas' || m === 'natal' ? m : null; };
  const BPM = { menu: () => (menuKind() === 'bruxas' ? HW_BOX.bpm : menuKind() === 'natal' ? XM_BELLS.bpm : MN.bpm), day: () => style().day.bpm, tension: () => TN.bpm, night: () => (nightOverride() ? HW_ORGAN.bpm : xmNight() ? XM.bpm : style().night.bpm), boss: () => BS.bpm };
  const stepDur = () => 60 / BPM[mood]() / 4;
  const FADE = { menu: 2, day: 3, tension: 2, night: 1.2, boss: 0.8 };

  function setMood(m) {
    if (m === mood) return;
    const t = ac.currentTime;
    for (const k in moodGain) rampBus(moodGain[k], k === m ? 1 : 0, t, FADE[m]);
    mood = m; step = 0; bar = 0;
    nextTime = t + 0.05;
  }

  function scheduler() {
    if (!ac || ac.state !== 'running') return;
    setMood(currentMood());
    // trocar de estilo recomeça a trilha do começo
    if (styleKey !== P('musicStyle')) {
      // a música do estilo anterior some rápido (notas já agendadas e caudas de sino) antes de a nova entrar: nunca as duas juntas
      const first = styleKey == null, t = ac.currentTime;
      styleKey = P('musicStyle'); step = 0; bar = 0; nextTime = t + (first ? 0.3 : 0.35);
      // canais novos: as notas do estilo anterior ficam nos canais velhos, que somem em 0,25s e são desligados
      if (!first) for (const k in moodGain) {
        const old = moodGain[k], fresh = moodBus(0);
        if (k === mood) for (const p of [fresh.gain, fresh._verb.gain]) { p.setValueAtTime(0, t + 0.3); p.linearRampToValueAtTime(1, t + 0.4); }
        rampBus(old, 0, t, 0.25);
        setTimeout(() => { try { old.disconnect(); old._verb.disconnect(); } catch (e) { /* já desligado */ } }, 600);
        moodGain[k] = fresh;
      }
    }
    ambient(0.025);
    if (nextTime < ac.currentTime - 0.5) nextTime = ac.currentTime + 0.05;
    const st = style();
    while (nextTime < ac.currentTime + 0.15) {
      const sx = step % 16;
      if (mood === 'day') st.dayStep(sx, nextTime);   // o estilo das Configurações (o evento não troca a música)
      else if (mood === 'night') (nightOverride() ? hwNightOrgan : xmNight() ? xmNightStep : st.nightStep)(sx, nextTime);   // Noite das Bruxas: Órgão do Conde
      else if (mood === 'tension') tensionStep(sx, nextTime);
      else if (mood === 'boss') bossStep(sx, nextTime);
      else (menuKind() === 'bruxas' ? hwMenuStep : menuKind() === 'natal' ? xmMenuStep : menuStep)(sx, nextTime);   // Natal: Sinos do Abrigo   // Halloween: Caixinha Assombrada com uivos e risadas
      nextTime += stepDur();
      step++;
      if (step % 16 === 0) bar++;
    }
  }

  function applyPrefs() {
    if (ac) {
      const t = ac.currentTime;
      master.gain.setTargetAtTime(P('vol'), t, 0.05);
      musicBus.gain.setTargetAtTime(P('music') ? 0.5 * P('musicVol') : 0, t, 0.1);
      sfxBus.gain.setTargetAtTime(P('sfx') ? P('sfxVol') : 0, t, 0.05);
    }
    const mb = document.getElementById('snd-music'), sb = document.getElementById('snd-sfx');
    if (mb) { mb.classList.toggle('off', !P('music')); mb.title = P('music') ? 'Desligar música' : 'Ligar música'; }
    if (sb) { sb.classList.toggle('off', !P('sfx')); sb.textContent = P('sfx') ? '🔊' : '🔇'; sb.title = P('sfx') ? 'Desligar efeitos' : 'Ligar efeitos'; }
  }

  // chamado ao abrir a página (para o menu principal já ter música) e de novo ao entrar no jogo: só arma uma vez
  let armed = false;
  function setup() {
    if (armed) { applyPrefs(); return; }
    armed = true;
    listeners.push(on);
    const start = () => init();
    document.addEventListener('pointerdown', start);
    document.addEventListener('keydown', start);
    // X2: clique nos botões de interface. Os botões de ação do jogo (vasculhar, recrutar, construir, comprar, funções...)
    // já têm som próprio e ficam de fora, para não tocar dois sons juntos.
    const ACT_IDS = new Set(['btn-scavenge', 'btn-recruit', 'btn-repair']);
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('button');
      if (!b || b.disabled || b.dataset.act || ACT_IDS.has(b.id)) return;
      on(b.classList.contains('tab') || b.classList.contains('subtab') || b.classList.contains('hub-tab') ? 'uiTab' : 'uiClick');
    }, true);
    const mb = document.getElementById('snd-music'), sb = document.getElementById('snd-sfx');
    if (mb) mb.onclick = () => Settings.set('music', !P('music'));
    if (sb) sb.onclick = () => Settings.set('sfx', !P('sfx'));
    Settings.on(k => { if (['music', 'sfx', 'vol', 'musicVol', 'sfxVol'].includes(k)) applyPrefs(); });
    applyPrefs();
  }

  // camadas no formato das skins: ['t', onda, f, f2, dur, vol, atraso] (tom) ou ['n', filtro, f, f2, dur, vol, atraso, q] (ruído)
  function layers(L, pan = 0) {
    if (!ac || ac.state !== 'running') return;
    const t0 = ac.currentTime + 0.01;
    for (const [k, type, f, f2, dur, vol, dl = 0, q = 1] of L) {
      if (k === 't') tone({ type, f, f2: f2 || undefined, d: dur, vol: vol * 0.7, t: t0 + dl, pan });
      else noise({ type, f, f2: f2 || undefined, q, d: dur, vol: vol * 0.7, t: t0 + dl, pan });
    }
  }

  // ▶ Ouvir do Bestiário: a voz de cada inimigo, tocada direto (sem o evento do jogo, que mexeria na cena).
  // Chefes e os de evento usam o som de entrada deles; os comuns, o gemido da horda (decidido: sem som próprio)
  function voice(type) {
    init();
    if (!ac || !ZTYPES[type]) return;
    const go = () => {
      if (ZTYPES[type].boss) { SFX.bossSpawn({ type }); return; }
      if (type === 'cria') { SFX.zdeath({ type, x: 240 }); return; }
      const f = rand(85, 125);
      tone({ type: 'sawtooth', f, f2: f * 0.7, a: 0.15, d: 0.9, vol: 0.07, filter: { f: 620, q: 6 }, send: 0.3 });
      tone({ type: 'sawtooth', f: f * 1.01, f2: f * 0.7, a: 0.15, d: 0.8, vol: 0.04, filter: { f: 500, q: 4 } });
    };
    if (ac.state === 'running') go(); else ac.resume().then(go, () => {});
  }

  return { setup, init, layers, voice };
})();
