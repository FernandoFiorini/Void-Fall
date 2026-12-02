'use strict';

// Armas do líder: mira manual durante a horda, até 3 armas por noite (Q W E).
// Cada arma tem pente, tempo de recarga e alcance. Recarregar gasta 🔫 munição do abrigo (a pistola não gasta).
// Compra e melhorias ficam no metajogo (sobrevivem a evacuações).
const Weapons = (() => {
  const MUZZLE = { x: 61, y: 88 };   // ponta da arma do líder no telhado
  const projectiles = [];
  const N = LW_KEYS.length;

  // saves antigos tinham 4 espaços (Q W E R): a arma do 4º vai para um espaço livre, se houver
  function fixSlots(m) {
    const sl = m.slots;
    if (!Array.isArray(sl)) { m.slots = ['pistola', ...Array(N - 1).fill(null)]; m.cur = 0; return; }
    let cur = m.cur;
    for (let i = 0; i < N; i++) if (sl[i] === undefined) sl[i] = null;
    for (let i = N; i < sl.length; i++) {
      const free = sl.slice(0, N).indexOf(null);
      if (sl[i] && free >= 0) { sl[free] = sl[i]; if (cur === i) cur = free; }
    }
    sl.length = N;
    m.cur = cur >= 0 && cur < N ? cur : 0;
  }
  const M = () => { const m = S.meta.lw; if (!Array.isArray(m.slots) || m.slots.length !== N) fixSlots(m); return m; };
  // nível máximo de cada arma (a pistola para no 3) e o nível atual (saves antigos acima do máximo contam como o máximo)
  const maxLvl = k => (LWEAPONS[k] && LWEAPONS[k].maxLvl) || LW_MAX_LVL;
  const lvl = k => Math.min(M().owned[k] || 0, maxLvl(k));
  const owned = k => lvl(k) > 0;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

  // atributos da arma no nível atual
  function stat(k, l = Math.max(1, lvl(k))) {
    const w = LWEAPONS[k], up = Math.min(l, maxLvl(k)) - 1;
    return {
      dmg: w.dmg * (1 + (w.grow ?? 0.25) * up),
      cd: w.cd * (1 - 0.06 * up),
      mag: w.mag === 1 ? 1 : Math.round(w.mag * (1 + 0.2 * up)),   // a bazuca tem sempre 1 tiro
      reload: w.reload * (1 - 0.08 * up),
      range: w.range * (1 + (w.rangeGrow ?? 0.08) * up),
      use: (w.use || 0) * (typeof S !== 'undefined' && S && S.diff ? D().ammoUse || 1 : 1),   // Pesadelo e Apocalipse: munição mais cara
      pellets: (w.pellets || 1) + (w.pellets ? Math.floor(up / 2) : 0),
      spread: w.spread ? w.spread * (1 - 0.08 * up) : 0,
      pierce: (w.pierce || 0) + (w.pierce ? Math.floor(up / 2) : 0),
      radius: w.radius ? w.radius * (1 + 0.1 * up) : 0,
      burn: w.burn ? w.burn * (1 + 0.2 * up) : 0,
    };
  }
  const fx = k => {
    const s = stat(k), w = LWEAPONS[k], out = [];
    if (w.type === 'rocket') out.push('mata zumbis comuns com 1 tiro');
    else out.push(`dano ${pts(s.dmg)}${s.pellets > 1 ? ` ×${s.pellets} projéteis` : ''}${w.type === 'flame' ? '/s' : ''}`);
    if (w.burst) out.push(`rajada de ${w.burst}`);
    if (s.mag > 1 || w.heat) out.push(`${fmt((w.burst || 1) / s.cd)} tiros/s`);
    out.push(w.heat ? `sem pente: esquenta (trava ${w.lock}s)` : `pente ${s.mag} · recarga ${fmt(s.reload)}s`);
    out.push(`alcance ${Math.round(s.range)}`);
    if (w.pierceAll) out.push('atravessa até 5');
    else if (s.pierce) out.push(`atravessa ${s.pierce}`);
    if (w.armorPierce) out.push('fura armadura e escudo');
    if (w.headMult) out.push(`cabeça ×${fmt(w.headMult)}`);
    if (w.slow) out.push(`deixa lento ${w.slow}s`);
    if (w.pin) out.push(`prende ${w.pin}s`);
    if (w.knock) out.push('empurra');
    if (s.radius) out.push(`raio ${Math.round(s.radius)}`);
    if (s.burn) out.push(`queima ${fmt(s.burn)}s`);
    if (w.special) {
      const A = SPECIAL_AMMO[w.special];
      out.push(`${A.tank ? `1 ${A.icon} ${A.nome} por carga` : `1 ${A.icon} ${A.nome} por tiro`} (você tem ${spec(w.special)}/${A.max})`);
    } else out.push(s.use ? `${fmt(s.use)} ${w.ammoRes ? RES[w.ammoRes].icon : '🔫'} por tiro` : 'não gasta munição');
    return keepSegs(out.join(' · '));
  };
  // Quantos tiros (ou disparos) derrubam um zumbi comum na onda atual, com todos os bônus
  function shotsToKill(k) {
    const w = LWEAPONS[k], s = stat(k);
    if (w.type === 'rocket') return 1;
    const per = baseDmg(k) * (w.type === 'flame' ? s.burn : s.pellets) * (w.burst || 1);
    return Math.max(1, Math.ceil(ZTYPES.normal.hp * hpMult(S.wave) / per - 1e-9));
  }
  // x máximo que a arma alcança (zumbis além disso estão fora de alcance)
  const reach = (k = current()) => WORLD.WALL_X + stat(k).range;

  const unlocked = k => {
    const w = LWEAPONS[k], st = S.meta.stats;
    return Math.max(st.bestWave, S.best) >= w.wave && (!w.bosses || st.bosses >= w.bosses);
  };
  const lockText = k => {
    const w = LWEAPONS[k], st = S.meta.stats, parts = [];
    if (Math.max(st.bestWave, S.best) < w.wave) parts.push(`chegue à onda ${w.wave}`);
    if (w.bosses && st.bosses < w.bosses) parts.push(`derrote ${w.bosses} chefes (${st.bosses}/${w.bosses})`);
    return '🔒 ' + parts.join(' e ');
  };
  const cost = k => scaledCost(LWEAPONS[k].cost, LW_UP_MULT, lvl(k));

  const current = () => { const k = M().slots[M().cur]; return k && owned(k) ? k : 'pistola'; };
  const mags = () => (S.lwMag && typeof S.lwMag === 'object' ? S.lwMag : (S.lwMag = {}));
  const ammoOf = k => mags()[k] || 0;   // tiros no pente

  // ---------- compra, melhoria e espaços ----------
  function buy(k) {
    if (!unlocked(k) || lvl(k) >= maxLvl(k)) return;
    const c = cost(k);
    if (!canAfford(c)) return;
    pay(c);
    const first = !owned(k);
    M().owned[k] = lvl(k) + 1;
    if (first) {
      // vai para o primeiro espaço livre
      const free = M().slots.indexOf(null);
      if (free >= 0) M().slots[free] = k;
      mags()[k] = stat(k).mag;   // o primeiro pente vem junto
      if (LWEAPONS[k].special === 'grenade') addSpecial('grenade', 2);   // e duas granadas de reserva
      addLog(`🔫 Nova arma: ${LWEAPONS[k].icon} ${LWEAPONS[k].nome}! ${free >= 0 ? `Equipada no espaço ${free + 1}.` : 'Equipe na aba Armas.'}`, 'good');
    } else {
      addLog(`⬆️ ${LWEAPONS[k].icon} ${LWEAPONS[k].nome} nível ${lvl(k)}: ${fx(k)}.`, 'good');
    }
    emit('weapon', { rar: Math.min(3, lvl(k) - 1) });
  }

  function equip(arg) {
    const [k, si] = String(arg).split('|'), i = +si;
    if (!owned(k) || !(i >= 0 && i < N)) return;
    const sl = M().slots, prev = sl.indexOf(k);
    if (prev === i) return;
    if (prev >= 0) sl[prev] = sl[i];   // troca de lugar com a que estava lá
    sl[i] = k;
  }

  // Debug: arma no nível máximo, no espaço atual, com pente e munição especial cheios
  function dbgGive(k) {
    M().owned[k] = maxLvl(k);
    const sl = M().slots, prev = sl.indexOf(k), i = M().cur;
    if (prev >= 0 && prev !== i) sl[prev] = sl[i];
    sl[i] = k;
    mags()[k] = stat(k).mag;
    const sp = LWEAPONS[k].special;
    if (sp) setSpec(sp, SPECIAL_AMMO[sp].max);
    if (S.reload) S.reload = null;
    emit('weaponSwap', { k });
  }
  function dbgMaxAll() {
    for (const k in LWEAPONS) { M().owned[k] = maxLvl(k); mags()[k] = stat(k).mag; const sp = LWEAPONS[k].special; if (sp) setSpec(sp, SPECIAL_AMMO[sp].max); }
  }

  function select(i) {
    if (!M().slots[i] || !owned(M().slots[i])) return;
    if (M().cur === i) { if (S.horde.active) flash(); return; }
    M().cur = i;
    if (S.reload && S.reload.k !== current()) S.reload = null;   // trocar de arma interrompe a recarga
    emit('weaponSwap', { k: current() });
    if (S.horde.active) flash();
  }
  function cycle(dir) {
    const sl = M().slots;
    for (let n = 1; n <= N; n++) {
      const i = (M().cur + dir * n + N) % N;
      if (sl[i] && owned(sl[i])) { select(i); return; }
    }
  }

  // Completa o pente pagando a munição do abrigo. Devolve quantos tiros entraram.
  function topUp(k) {
    const st = stat(k), cur = Math.min(ammoOf(k), st.mag), need = st.mag - cur;
    if (need <= 0) return 0;
    const sp = LWEAPONS[k].special;
    if (sp) {   // munição especial: foguetes e granadas um a um; um tanque de combustível enche tudo
      if (spec(sp) < 1) return 0;
      const n = SPECIAL_AMMO[sp].tank ? need : Math.min(need, spec(sp));
      setSpec(sp, spec(sp) - (SPECIAL_AMMO[sp].tank ? 1 : n));
      mags()[k] = cur + n;
      return n;
    }
    if (LWEAPONS[k].heat) return 0;   // metralhadora pesada: sem pente (gasta a cada tiro)
    const rk = LWEAPONS[k].ammoRes || 'municao';
    const n = st.use ? Math.min(need, Math.floor(S.res[rk] / st.use + 1e-9)) : need;
    S.res[rk] -= n * st.use;
    mags()[k] = cur + n;
    return n;
  }
  // ---------- munição especial (foguetes, granadas e combustível) ----------
  const store = () => { const m = M(); if (!m.ammo || typeof m.ammo !== 'object') { m.ammo = { rocket: m.rockets || 0 }; delete m.rockets; } return m.ammo; };
  const spec = kind => store()[kind] || 0;
  const setSpec = (kind, n) => { store()[kind] = Math.max(0, n); };
  const specWeapon = kind => Object.keys(LWEAPONS).find(k => LWEAPONS[k].special === kind);
  // quanto ainda cabe: por tiro conta o que está carregado; tanques contam só os guardados
  const room = kind => SPECIAL_AMMO[kind].max - spec(kind) - (SPECIAL_AMMO[kind].tank ? 0 : ammoOf(specWeapon(kind)));
  function addSpecial(kind, n) { const got = Math.max(0, Math.min(n, room(kind))); setSpec(kind, spec(kind) + got); return got; }
  // Ganha munição especial (só para armas que você já tem); devolve quanto entrou
  function gainSpecial(kind, n, where, x, y) {
    const A = SPECIAL_AMMO[kind];
    if (!owned(specWeapon(kind))) return 0;
    const got = addSpecial(kind, n);
    if (!got) return 0;
    addLog(`${A.icon} Você conseguiu ${got > 1 ? `${got} ${A.plural}` : `1 ${A.nome}`} ${where}! (${spec(kind)}/${A.max})`, 'good');
    emit('lwAmmo', { x: x ?? 300, y: y ?? 140, text: `+${got} ${A.icon}` });
    return got;
  }
  // chefe derrotado: quantidades garantidas (cada chefe deixa um saque) · expedição que voltou: chances por lugar
  function bossLoot(type) {
    const t = SPECIAL_DROPS.boss[zbase(type)] || SPECIAL_DROPS.boss.chefe;
    for (const kind in t) gainSpecial(kind, t[kind], `dos restos ${Bosses.ofThe(type)}`);
  }
  function expLoot(loc, where) {
    const t = SPECIAL_DROPS.exp[loc];
    if (t) for (const kind in t) if (Math.random() < t[kind]) gainSpecial(kind, 1, where);
  }
  // texto "onde conseguir" de cada munição especial
  function howToGet(kind) {
    const out = [];
    const bs = Object.entries(SPECIAL_DROPS.boss).filter(([, t]) => t[kind]).map(([b, t]) => t[kind]);
    if (bs.length) out.push(`${Math.min(...bs)} a ${Math.max(...bs)} por chefe derrotado (varia com o chefe)`);
    for (const loc in SPECIAL_DROPS.exp) if (SPECIAL_DROPS.exp[loc][kind]) out.push(`${Math.round(SPECIAL_DROPS.exp[loc][kind] * 100)}% em expedições: ${EXPED[loc].nome}`);
    for (const t in SPECIAL_DROPS.kill) if (SPECIAL_DROPS.kill[t][kind]) out.push(`${Math.round(SPECIAL_DROPS.kill[t][kind] * 100)}% ao abater um ${ZTYPES[t].nome}`);
    return out.join(' · ');
  }
  // Início da noite: as armas levadas chegam com o pente cheio (se houver munição no abrigo)
  function refill() {
    for (const k of M().slots) if (k && owned(k)) topUp(k);
    S.reload = null; S.heat = 0; S.heatLock = 0;
    projectiles.length = 0;
  }
  // Recarga (automática com o pente vazio, ou manual com R). Leva stat.reload segundos.
  function startReload() {
    const k = current(), st = stat(k);
    if (!S.horde.active || S.reload || LWEAPONS[k].heat || ammoOf(k) >= st.mag) return false;
    const sp = LWEAPONS[k].special, rk = LWEAPONS[k].ammoRes || 'municao';
    if (sp ? spec(sp) < 1 : st.use && S.res[rk] < st.use) { emit('noAmmo', { k, special: sp, res: rk }); return false; }
    S.reload = { k, t: st.reload, dur: st.reload };
    emit('reload', { k, phase: 'start' });
    return true;
  }

  // ---------- tiro ----------
  // zumbi sob o ponto (com uma folga, porque os sprites são pequenos)
  function zombieAt(px, py) {
    let best = null, bd = Infinity;
    for (const z of S.horde.zs) {
      if (z.dead || z.under) continue;
      const s = zsc(z), pad = 2, y = z.y - (z.lift || 0);
      if (px > z.x - 7 * s - pad && px < z.x + 7 * s + pad && py > y - 21 * s - pad && py < y + 4) {
        const d = Math.abs(px - z.x) + Math.abs(py - (y - 10 * s)) * 0.3;
        if (d < bd) { bd = d; best = z; }
      }
    }
    return best;
  }

  // o zumbi mais perto de um ponto (centro do corpo), até r pixels: o chumbo da espingarda e a rajada "puxam" para ele
  function nearZombie(px, py, r) {
    let best = null, bd = r;
    for (const z of S.horde.zs) {
      if (z.dead || z.under) continue;
      const s = zsc(z), d = Math.hypot(px - z.x, (py - (z.y - (z.lift || 0) - 10 * s)) * 0.7);
      if (d < bd) { bd = d; best = z; }
    }
    return best;
  }

  // parte do corpo na altura do tiro: o boneco tem ~21 px (×escala) dos pés para cima
  function bodyZone(z, py) {
    const s = zsc(z), feet = z.y - (z.lift || 0), h = 21 * s;
    if (py < feet - h * (1 - BODY_ZONES.head)) return 'head';
    if (py > feet - h * BODY_ZONES.legs) return 'legs';
    return 'torso';
  }

  const dbg = f => typeof Debug !== 'undefined' && Debug.flags[f];
  const baseDmg = k => dbg('maxDmg') ? 1e9 : stat(k).dmg * (1 + 0.2 * perk('mira')) * (furia() ? 2 : 1) * Endgame.mult('dmg') * (1 + Endgame.ab('leader'));

  function fire(x, y) {
    if (!S.horde.active || paused || S.clickCd > 0) return false;
    const k = current(), w = LWEAPONS[k], st = stat(k), far = reach(k);
    if (S.reload) return false;
    if (w.heat) {
      // metralhadora pesada: sem pente, gasta munição a cada tiro e esquenta; no limite, trava
      if (S.heatLock > 0) return false;
      if (!dbg('infAmmo') && S.res.municao < st.use) { S.clickCd = 0.3; emit('noAmmo', { k }); return false; }
    } else if (ammoOf(k) < 1) { S.clickCd = 0.2; startReload(); return false; }
    if (x > far + 4) { S.clickCd = 0.15; emit('outOfRange', { x, y }); return false; }
    if (w.heat) {
      if (!dbg('infAmmo')) S.res.municao -= st.use;
      S.heat = Math.min(1, (S.heat || 0) + w.heat);
      if (S.heat >= 1) { S.heatLock = w.lock; emit('overheat', { k }); }
    } else if (!dbg('infAmmo')) mags()[k] = ammoOf(k) - 1;
    S.clickCd = st.cd;
    const dmg = baseDmg(k);
    let hits = 0;

    if (w.type === 'bullet') {
      // rajada (fuzil): mais balas no mesmo clique, cada uma do pente
      let shots = st.pellets;
      if (w.burst) { const extra = dbg('infAmmo') ? w.burst - 1 : Math.min(w.burst - 1, ammoOf(k)); if (!dbg('infAmmo')) mags()[k] = ammoOf(k) - extra; shots = 1 + extra; }
      for (let i = 0; i < shots; i++) {
        const sp = st.spread + (w.burst ? i * 1.5 : 0);
        const px = x + gauss() * sp, py = y + gauss() * sp * 0.6;
        let z = zombieAt(px, py);
        let pulled = false;   // leque/rajada: o projétil que cai perto de um zumbi pega nele (no tronco, sem tiro na cabeça)
        if (!z && w.magnet) { z = nearZombie(px, py, w.magnet); pulled = !!z; }
        if (z && z.x > far + 4) z = null;   // o projétil não chega até lá
        emit('shot', { src: 'player', w: k, x: px, y: py, exact: true, miss: !z, quiet: i > 0 });
        if (!z) continue;
        hits++;
        // espingarda: perde força com a distância do muro
        const fm = w.falloffMin ?? 0.25, far0 = w.falloff ? Math.max(fm, 1 - (1 - fm) * Math.max(0, z.x - WORLD.WALL_X) / st.range) : 1;
        // onde pegou: cabeça (dano cheio + 50%), tronco ou perna. O blindado só sente na cabeça (Endgame.hit)
        const part = pulled ? 'torso' : bodyZone(z, py);
        if (part === 'head' && !ZTYPES[z.type].armor) {
          emit('headshot', { x: z.x, y: zy(z) - 7 * zsc(z), src: 'player' });
          Codex.discover('body_zones');
        }
        // revólver: a cabeça vale mais que o normal
        const zm = part === 'head' && w.headMult ? w.headMult : BODY_ZONES.mult[part];
        const ap = !!w.armorPierce;
        Endgame.hit(z, dmg * far0 * zm, 'player', { head: part === 'head', pierceArmor: ap, wr: w.range });
        onHitFx(z, w, x, y);
        if (st.pierce || w.pierceAll) {
          // atravessa os zumbis atrás, na mesma faixa (o .50 pega a fila inteira até o fim do alcance)
          const behind = S.horde.zs.filter(o => !o.dead && o !== z && o.x > z.x && o.x <= far && (w.pierceAll || o.x - z.x < 90) && Math.abs(o.y - z.y) < 10)
            .sort((a, b) => a.x - b.x).slice(0, w.pierceAll ? 5 : st.pierce);
          // o .50 perde 15% de força a cada zumbi atravessado
          behind.forEach((o, j) => { Endgame.hit(o, dmg * (w.pierceAll ? 0.85 ** (j + 1) : 0.8), 'player', { pierceArmor: ap, wr: w.range }); onHitFx(o, w, x, y); hits++; });
          if (behind.length) emit('pierce', { x1: z.x, y1: zy(z), x2: behind[behind.length - 1].x, y2: zy(behind[behind.length - 1]) });
        }
      }
    } else if (w.type === 'grenade' || w.type === 'rocket') {
      const mz = typeof Scene !== 'undefined' ? Scene.gunTip() : MUZZLE;   // ponta da arma desenhada
      const dist = Math.hypot(x - mz.x, y - mz.y);
      projectiles.push({ k, x0: mz.x, y0: mz.y, x, y, t: 0, dur: w.type === 'rocket' ? 0.35 : 0.25 + dist / 600, r: st.radius, dmg, rocket: w.type === 'rocket' });
      emit('shot', { src: 'player', w: k, x, y, exact: true, launch: true });
    } else if (w.type === 'flame') {
      emit('flame', { x, y, r: st.radius });
      emit('shot', { src: 'player', w: k, x, y, exact: true, launch: true, quiet: Math.random() < 0.6 });
      for (const z of S.horde.zs) {
        if (z.dead || Math.hypot(z.x - x, (z.y - 9) - y) > st.radius + 6) continue;
        z.burn = Math.max(z.burn || 0, st.burn);
        z.burnDps = Math.max(z.burnDps || 0, dmg);
        hits++;
      }
    }
    if (hits) S.meta.stats.shots += hits;
    if (ammoOf(k) < 1) startReload();
    return true;
  }

  // efeitos da arma em quem foi atingido: lentidão (pregadeira), preso (arpão) e empurrão (escopeta)
  function onHitFx(z, w, x, y) {
    if (z.dead) return;
    const Z = ZTYPES[z.type];
    // Pinheiro Vivo: quem atira de perto (arma curta) leva choque do pisca-pisca e fica um instante sem atirar
    if (Z.ai === 'tree' && (w.range || 999) < Z.tree.shockR && !(S.shockT > 0)) {
      S.shockT = Z.tree.shock; S.clickCd = Math.max(S.clickCd || 0, Z.tree.shock);
      emit('boss', { k: 'shock', x: z.x, y: zy(z), id: z.id });
      Codex.discover('tree_shock');
    }
    if (w.slow) { z.slowT = Math.max(z.slowT || 0, w.slow); Codex.discover('nail_slow'); }
    if (w.knock && !Z.boss && z.state !== 'invade') { z.x = Math.min(WORLD.SPAWN_X, z.x + w.knock); if (z.state === 'attack') { z.state = 'walk'; z.t = 0; } }
    if (w.pin) {
      z.stun = Math.max(z.stun || 0, Z.boss ? 1.2 : w.pin); z.pinned = z.stun;
      // chefe se preparando (agachado para o salto, enrolando para rolar) ou o Saltador menor agachado: perde o golpe
      if (Z.boss && (z.state === 'crouch' || z.state === 'curl')) { z.state = 'walk'; z.tt = 0; emit('boss', { k: 'interrupt', x: z.x, y: zy(z), id: z.id }); Codex.discover('harpoon_boss'); }
      if (z.state === 'hopc') { z.state = 'walk'; z.hopped = true; Codex.discover('harpoon_boss'); }
      const tip = typeof Scene !== 'undefined' ? Scene.gunTip() : MUZZLE;
      emit('harpoon', { x1: tip.x, y1: tip.y, id: z.id, dur: z.stun });
    }
  }

  // Marcado (variante dourada) abatido pelo líder ou pela defesa: munição especial das armas que você tem, ou munição comum
  function goldLoot(z) {
    const kinds = Object.keys(SPECIAL_AMMO).filter(kd => owned(specWeapon(kd)) && room(kd) > 0);
    if (kinds.length) { gainSpecial(kinds[Math.floor(Math.random() * kinds.length)], 1, 'do zumbi dourado', z.x, z.y - 30); return; }
    const n = 8 + Math.floor(Math.random() * 8);
    S.res.municao += n;
    emit('lwAmmo', { x: z.x, y: z.y - 26, text: `+${n} 🔫` });
  }

  function explode(p) {
    emit('explode', { x: p.x, y: p.y, big: p.rocket, w: p.k });
    for (const z of S.horde.zs) {
      if (z.dead) continue;
      const d = Math.hypot(z.x - p.x, ((z.y - 8) - p.y) * 1.4);
      if (d > p.r) continue;
      if (p.rocket) {
        if (ZTYPES[z.type].boss) damageZombie(z, z.maxHp * (dbg('maxDmg') ? 1 : 0.4), 'player', { blast: true, rocket: true });
        else killZombie(z, 'player');
      } else {
        Endgame.hit(z, p.dmg * (1 - 0.5 * d / p.r), 'player', { blast: true });
      }
      S.meta.stats.shots++;
    }
  }

  // projéteis em voo e zumbis queimando (só no combate ao vivo)
  function hordeTick(dt) {
    if (S.shockT > 0) S.shockT = Math.max(0, S.shockT - dt);   // choque do Pinheiro Vivo
    // metralhadora: esfria sempre; travada, conta o tempo até destravar
    if (S.heatLock > 0) { S.heatLock = Math.max(0, S.heatLock - dt); if (!S.heatLock) S.heat = 0.5; }
    else if (S.heat > 0) { const w = LWEAPONS.metralhadora; S.heat = Math.max(0, S.heat - (w ? w.cool : 0.3) * dt); }
    const R = S.reload;
    if (R) {
      if (R.k !== current()) S.reload = null;
      else if ((R.t -= dt) <= 0) { S.reload = null; topUp(R.k); emit('reload', { k: R.k, phase: 'end' }); }
    }
    for (const p of projectiles) {
      p.t += dt;
      if (p.t >= p.dur && !p.done) { p.done = true; explode(p); }
    }
    for (let i = projectiles.length - 1; i >= 0; i--) if (projectiles[i].done) projectiles.splice(i, 1);
    for (const z of S.horde.zs) {
      if (z.slowT > 0) z.slowT = Math.max(0, z.slowT - dt);
      if (z.pinned > 0) z.pinned = Math.max(0, z.pinned - dt);
      if (!z.burn || z.dead) continue;
      z.burn = Math.max(0, z.burn - dt);
      z.burnT = (z.burnT || 0) + dt;
      if (z.burnT >= 0.25) { z.burnT = 0; damageZombie(z, z.burnDps * 0.25, 'player', { fire: true }); }
      if (!z.burn) z.burnDps = 0;
    }
  }

  // zumbi abatido pelo líder às vezes deixa um pouco de munição para o abrigo
  function onKill(z) {
    // alguns zumbis abatidos pelo líder carregam munição especial (o policial, granadas; o Inchado, combustível)
    const sd = SPECIAL_DROPS.kill[z.type];
    if (sd) for (const kind in sd) if (Math.random() < sd[kind]) gainSpecial(kind, 1, `com o ${ZTYPES[z.type].nome} abatido`, z.x, z.y - 30);
    if (Math.random() >= LW_DROP) return;
    const n = 1 + Math.floor(Math.random() * 3);
    S.res.municao += n;
    emit('lwAmmo', { x: z.x, y: z.y - 26, text: `+${n} 🔫` });
  }

  // ---------- interface ----------
  function buildUI() {
    $('lweapons').innerHTML = Object.entries(LWEAPONS).map(([k, w]) => `
      <div class="row lw-row" id="lwr-${k}"${Demos.attr('lw:' + k)}>
        <div class="ach-icon">${w.icon}</div>
        <div class="main">
          <div class="title">${w.nome}<span class="lvl" id="lwl-${k}"></span></div>
          <div class="lw-roles">${(w.roles || []).map(r => `<span class="lw-role">${LW_ROLES[r]}</span>`).join('')}</div>
          <div class="desc">${w.desc}</div>
          <div class="lw-cmp" id="lwcmp-${k}"></div>
          <div class="desc now" id="lwn-${k}"></div>
          <div class="cost" id="lwc-${k}"></div>
          <div class="lw-slots" id="lws-${k}"><span class="lw-slots-label">Levar à noite:</span>${LW_KEYS.map((key, i) => `<button class="small" data-act="lwEquip" data-k="${k}|${i}" id="lwe-${k}-${i}" title="Equipar no espaço ${i + 1}">${i + 1}</button>`).join('')}
            <button class="small lw-skin" data-act="lwSkin" data-k="${k}" id="lwk-${k}" title="Trocar a skin desta arma">Skin</button></div>
        </div>
        <button data-act="lwBuy" data-k="${k}" id="lwb-${k}"></button>
      </div>`).join('');
    $('weapon-bar').innerHTML = LW_KEYS.map((key, i) => `<button class="wslot" data-slot="${i}" id="wsl-${i}"></button>`).join('');
    $('weapon-bar').addEventListener('click', e => { const b = e.target.closest('[data-slot]'); if (b) { select(+b.dataset.slot); render(); } });
    Object.assign(actions, { lwBuy: k => buy(k), lwEquip: a => equip(a) });
  }

  // aviso grande no cenário ao trocar de arma
  let flashT = 0;
  function flash() {
    const el = $('weapon-flash'), k = current(), st = stat(k);
    el.innerHTML = `${LWEAPONS[k].icon} <b>${LWEAPONS[k].nome}</b> <small>equipada · ${LWEAPONS[k].heat ? 'sem pente' : `${ammoOf(k)}/${st.mag} no pente`} · alcance ${Math.round(st.range)}</small>`;
    el.classList.remove('hidden', 'out');
    void el.offsetWidth;   // reinicia a animação
    el.classList.add('show');
    clearTimeout(flashT);
    flashT = setTimeout(() => el.classList.add('out'), 1100);
  }

  // ---------- comparação no cartão da arma (aba Armas): dano por segundo, alcance e gasto ----------
  // estimativas para comparar armas entre si (um alvo, mirando bem); não são o dano exato de cada tiro
  const FIELD = WORLD.SPAWN_X - WORLD.WALL_X;
  function dpsOf(k) {
    const w = LWEAPONS[k], st = stat(k);
    if (w.type === 'rocket') return null;
    if (w.type === 'grenade') return st.dmg * 3 * st.mag / (st.mag * st.cd + st.reload);
    if (w.type === 'flame') return st.dmg * 3 / 0.6;
    const per = st.dmg * (w.pellets ? st.pellets * 0.55 : 1) * (w.pierceAll ? 1.8 : st.pierce ? 1 + 0.4 * st.pierce : 1) * (w.headMult ? 1.25 : 1);
    if (w.heat) return per / st.cd * 0.6;
    return per * st.mag / (st.mag * st.cd + st.reload);
  }
  const usePerMin = k => { const w = LWEAPONS[k], st = stat(k); if (w.special || !st.use) return 0; return st.use * (w.heat ? 60 / st.cd * 0.6 : 60 * st.mag / (st.mag * st.cd + st.reload)); };
  function cmpHtml(k) {
    const w = LWEAPONS[k], cur = current(), all = Object.keys(LWEAPONS).filter(o => LWEAPONS[o].type !== 'rocket');
    const maxD = Math.max(...all.map(dpsOf)), maxU = Math.max(...all.map(usePerMin)), d = dpsOf(k), u = usePerMin(k), rg = Math.min(1, stat(k).range / FIELD);
    const bar = (lbl, v, txt, cls = '') => `<div class="lc-row"><span>${lbl}</span><i class="${cls}"><b style="width:${Math.round(Math.max(0.03, Math.min(1, v)) * 100)}%"></b></i><small>${txt}</small></div>`;
    let vs = '';
    if (k !== cur && d != null && dpsOf(cur) != null) {
      const r = d / Math.max(0.001, dpsOf(cur)) - 1, pct = Math.round(r * 100);
      vs = `<div class="lc-vs ${pct >= 0 ? 'up' : 'down'}">${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)}% de dano/s que ${LWEAPONS[cur].icon} ${LWEAPONS[cur].nome} (em mãos)</div>`;
    } else if (k === cur) vs = '<div class="lc-vs">✋ em mãos agora</div>';
    const rk = w.ammoRes ? RES[w.ammoRes].icon : w.special ? SPECIAL_AMMO[w.special].icon : '🔫';
    return (d == null ? bar('Dano/s', 1, 'mata comuns na hora', 'big') : bar('Dano/s', d / maxD, pts(d)))
      + bar('Alcance', rg, `${Math.round(rg * 100)}% do campo`)
      + (w.special ? bar('Gasto', 0.5, `${rk} munição rara`, 'rare') : bar('Gasto', maxU ? u / maxU : 0, u ? `${fmt(u)} ${rk}/min atirando` : 'nada', u ? '' : 'free'))
      + vs;
  }

  let barSig = '';
  function render() {
    const sl = M().slots;
    for (const k in LWEAPONS) {
      const w = LWEAPONS[k], l = lvl(k), open = unlocked(k), max = l >= maxLvl(k), c = cost(k);
      const si = sl.indexOf(k);
      $('lwr-' + k).classList.toggle('locked', !open && !l);
      $('lwr-' + k).classList.toggle('equipped', si >= 0);
      $('lwl-' + k).innerHTML = (l ? ` nv. ${l}/${maxLvl(k)}` : '') + (si >= 0 ? ` <span class="lw-tag">✔ Equipada (espaço ${si + 1})</span>` : '');
      // comparação: só redesenha quando muda o nível desta arma ou a arma em mãos
      const ck = l + '|' + current() + '|' + lvl(current()) + '|' + (open ? 1 : 0), cm = $('lwcmp-' + k);
      if (cm && cm.dataset.k !== ck) { cm.dataset.k = ck; cm.innerHTML = open || l ? cmpHtml(k) : ''; }
      $('lwn-' + k).textContent = (l ? `${fx(k)} · ~${shotsToKill(k)} tiro(s) por zumbi comum na onda ${S.wave}` : open ? 'No nível 1: ' + fx(k) : lockText(k))
        + (w.special && (l || open) ? `. ${SPECIAL_AMMO[w.special].icon} Onde conseguir: ${howToGet(w.special)}.` : '');
      $('lwc-' + k).innerHTML = max || (!open && !l) ? '' : costHtml(c);
      const b = $('lwb-' + k);
      b.textContent = max ? 'Máximo' : l ? `Melhorar (nv. ${l + 1})` : 'Comprar';
      b.disabled = max || !open || !canAfford(c);
      b.classList.toggle('primary', !b.disabled);   // dá para pagar: botão verde
      if (!max && open && !canAfford(c)) b.textContent = missingTxt(c);
      $('lws-' + k).style.display = l ? '' : 'none';
      for (let i = 0; i < N; i++) $(`lwe-${k}-${i}`).classList.toggle('primary', sl[i] === k);
    }
    // barra de armas sobre o cenário (só à noite)
    const bar = $('weapon-bar');
    bar.classList.toggle('hidden', !S.horde.active);
    if (!S.horde.active) { $('weapon-flash').classList.add('hidden'); return; }
    const sig = sl.join() + M().cur + sl.map(k => k ? ammoOf(k) : '').join() + (S.clickCd > 0) + (S.reload ? S.reload.k : '') + JSON.stringify(store()) + Math.round((S.heat || 0) * 20) + (S.heatLock > 0);
    if (sig === barSig) return;
    barSig = sig;
    for (let i = 0; i < N; i++) {
      const k = sl[i], el = $('wsl-' + i);
      el.removeAttribute('aria-pressed');
      if (!k || !owned(k)) { el.innerHTML = `<span class="wname">vazio</span>`; el.className = 'wslot empty'; el.title = 'Espaço vazio: equipe uma arma na aba Armas'; continue; }
      const a = ammoOf(k), on = M().cur === i, rl = S.reload && S.reload.k === k, W = LWEAPONS[k];
      const dry = W.heat ? S.heatLock > 0 || S.res.municao < stat(k).use : a < 1 && !rl;
      el.className = 'wslot' + (on ? ' active' : '') + (dry ? ' dry' : '');
      el.setAttribute('aria-pressed', on);
      el.title = on ? `${LWEAPONS[k].nome}: equipada agora` : `Trocar para ${LWEAPONS[k].nome}`;
      el.innerHTML = `${on ? '<span class="wtag">EM MÃOS</span>' : ''}<span class="wicon">${LWEAPONS[k].icon}</span><span class="wname">${LWEAPONS[k].nome}</span><span class="wammo">${W.heat ? (S.heatLock > 0 ? '🔥 travada' : `🌡️${Math.round((S.heat || 0) * 100)}%`) : rl ? '⟳' : `${a}/${stat(k).mag}`}${W.special ? ` +${spec(W.special)}${SPECIAL_AMMO[W.special].icon}` : ''}${W.ammoRes ? ` ${RES[W.ammoRes].icon}` : ''}</span>`;
    }
  }

  const isAuto = () => !!LWEAPONS[current()].auto;
  const tabBadge = () => Object.keys(LWEAPONS).filter(k => unlocked(k) && lvl(k) < maxLvl(k) && canAfford(cost(k))).length;

  return { maxLvl, goldLoot, dpsOf, buy, equip, cost, unlocked, lvl, owned, dbgGive, dbgMaxAll, fire, hordeTick, refill, onKill, select, cycle, current, isAuto, ammoOf, stat, reach, startReload, shotsToKill, gainSpecial, bossLoot, expLoot, spec, howToGet, buildUI, render, tabBadge, projectiles, MUZZLE };
})();
