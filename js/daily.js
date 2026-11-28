'use strict';

// Diário do Abrigo (login diário): um prêmio pequeno no primeiro acesso de cada dia, numa sequência de 7 dias.
// Dias 1–6: Tampinhas · dia 7: caixa ★★ (no evento, a caixa do evento) · durante o evento, os dias 3 e 5 dão também a moeda dele.
// Faltar só pausa: a sequência espera no mesmo dia, nunca zera. O dia é o do relógio do aparelho (data local).
const DAILY = { caps: [5, 5, 8, 8, 13, 13], evCoin: { 3: 10, 5: 10 } };

const Daily = (() => {
  const OFF_KEY = 'ultimoAbrigo.dayOffset';   // debug: dias somados ao relógio (para testar "amanhã")
  const offset = () => { try { return +localStorage.getItem(OFF_KEY) || 0; } catch (e) { return 0; } };
  const dateOf = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const today = () => dateOf(Date.now() + offset() * 864e5);
  const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
  const M = () => S.meta.login || (S.meta.login = { day: 1, last: null, got: 0, total: 0 });
  const ready = () => !!(typeof S !== 'undefined' && S && S.meta) && M().last !== today();
  const ev = () => (typeof Season !== 'undefined' ? Season.current() : null);
  // o evento tem caixa própria se tem herói de evento (Halloween: Caixa de Abóbora)
  const evBox = k => k && Object.values(CHAMPS).some(c => c.season === k);

  // prêmio do dia d (1–7), com o evento k (ou nenhum)
  function prize(d, k = ev()) {
    if (d === 7) { const B = evBox(k) && SEASONS[k].box; return B ? { box: B.kind, icon: B.icon, txt: B.nome.replace(/^\S+ /, '') } : { box: 'diario', icon: '📦', txt: 'Caixa de herói ★★' }; }
    const p = { caps: DAILY.caps[d - 1], icon: '🏷️', txt: `${DAILY.caps[d - 1]} Tampinhas` };
    if (k && DAILY.evCoin[d]) p.coin = DAILY.evCoin[d];
    return p;
  }

  function claim() {
    if (!ready()) return null;
    const m = M(), d = m.day, k = ev(), p = prize(d, k);
    if (p.caps) S.meta.champ.caps = (S.meta.champ.caps || 0) + p.caps;
    if (p.coin) Season.gain(p.coin);
    if (p.box && EVENT_BOX[p.box]) Champions.addBox(p.box, `O Diário do Abrigo deu ${p.box === 'natal' ? 'um' : 'uma'} ${SEASONS[k].box.nome}`, null, { season: k, keep: true });
    else if (p.box) Champions.addBox('diario', 'O Diário do Abrigo deu uma caixa de herói ★★', null, { keep: true });
    m.last = today(); m.got = d; m.total = (m.total || 0) + 1;
    m.day = d === 7 ? 1 : d + 1;
    const coinTxt = p.coin ? ` + ${SEASONS[k].coin.icon} ${p.coin} ${SEASONS[k].coin.nome}` : '';
    addLog(`📅 Diário do Abrigo, dia ${d}: ${p.box ? p.txt : `+${p.caps} 🏷️ Tampinhas`}${coinTxt}.`, 'good');
    emit('daily', { d, p });
    save();
    return p;
  }

  function html() {
    const m = M(), k = ev(), S_ = k ? SEASONS[k] : null, now = ready();
    const cur = now ? m.day : m.got || 1;   // dia em destaque: o de hoje (pego ou não)
    const days = [1, 2, 3, 4, 5, 6, 7].map(d => {
      const p = prize(d, k), done = d < cur || (d === cur && !now), here = d === cur && now;
      const extra = p.coin ? `<small>+ ${S_.coin.icon} ${p.coin}</small>` : '';
      return `<div class="cd${done ? ' done' : ''}${here ? ' now' : ''}${d === 7 ? ' big' : ''}"><span class="cd-n">Dia ${d}</span><span class="cd-i">${done ? '✔' : p.box && typeof BoxArt !== 'undefined' ? BoxArt.img(p.box, 2) : p.icon}</span><span class="cd-t">${p.txt}</span>${extra}</div>`;
    }).join('');
    const away = now && m.last ? daysBetween(m.last, today()) : 0;
    const msg = !now ? 'Prêmio pego! Amanhã tem mais.'
      : away > 1 ? `Você ficou ${away - 1} dia(s) fora: a sequência esperou você no mesmo dia.`
      : 'O prêmio de hoje está esperando.';
    const sub = S_ ? `${S_.icon} ${S_.nome} · até ${Season.until(k)}` : 'sequência de 7 dias';
    return `<div class="cal${S_ ? ' ev' : ''}${k === 'natal' ? ' ev-natal' : ''}">${k === 'natal' ? '<div class="cal-lights" aria-hidden="true"></div>' : ''}
      <div class="cal-head"><span>${sub}</span><span>${m.total || 0} dia(s) no total</span></div>
      <div class="cal-days">${days}</div>
      <p class="hint cal-msg">${msg} Depois do 7º, recomeça no dia 1. Faltar um dia só pausa a sequência, nunca zera.</p>
    </div>`;
  }

  function open() {
    if (typeof S === 'undefined' || !S || !S.meta) return;
    openDialog({
      title: '📅 Diário do Abrigo', body: html, wide: true,
      buttons: [{
        label: () => (ready() ? `Pegar: ${prize(M().day).txt}` : 'Volte amanhã'), cls: 'primary', keep: true,
        disabled: () => !ready(),
        onClick: d => { claim(); if (d.open) d.refresh(true); },
      }],
      cancel: 'Fechar',
    });
  }
  // ao entrar no jogo: abre sozinho se o prêmio de hoje ainda não foi pego
  function maybe() { if (ready()) open(); }

  // debug: avança o relógio do Diário (simula os próximos dias)
  function dbgShift(n) { try { localStorage.setItem(OFF_KEY, String(offset() + n)); } catch (e) { /* sem armazenamento */ } }
  function dbgReset() { try { localStorage.removeItem(OFF_KEY); } catch (e) { /* sem armazenamento */ } S.meta.login = { day: 1, last: null, got: 0, total: 0 }; }

  return { ready, claim, prize, open, maybe, today, dbgShift, dbgReset, offset };
})();
