'use strict';

// Dicas ao passar o mouse no estilo do jogo, no lugar da caixinha padrão do navegador.
// Todo atributo title vira data-tip assim que aparece na página (MutationObserver), então a dica do navegador
// nunca abre; a nossa segue o mouse. Vale para tudo, inclusive o que é desenhado depois e botões desativados
// (que não recebem eventos do mouse: o elemento é achado pela posição do ponteiro).
const Tooltip = (() => {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return { convert() {}, hide() {} };   // bot e testes no Node
  const DELAY = 280;
  let el = null, cur = null, timer = 0, lx = 0, ly = 0, touch = false;   // touch: dica aberta pelo toque longo

  // move o title para data-tip (mantém um aria-label para leitores de tela, se o elemento não tiver texto)
  function convert(node) {
    if (!node || node.nodeType !== 1) return;
    const one = n => {
      const t = n.getAttribute('title');
      if (t == null || n instanceof SVGElement) return;
      n.removeAttribute('title');
      if (t) { n.setAttribute('data-tip', t); if (!n.getAttribute('aria-label') && !n.textContent.trim()) n.setAttribute('aria-label', t); }
      else n.removeAttribute('data-tip');
    };
    if (node.hasAttribute && node.hasAttribute('title')) one(node);
    if (node.querySelectorAll) node.querySelectorAll('[title]').forEach(one);
  }

  function box() {
    if (el) return el;
    el = document.createElement('div');
    el.className = 'game-tip'; el.setAttribute('role', 'tooltip'); el.hidden = true;
    document.body.appendChild(el);
    return el;
  }
  function place() {
    if (!el || el.hidden) return;
    const pad = 12, w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    if (touch) {   // longe do dedo: acima, senão embaixo, senão ao lado (do lado com mais espaço)
      const gap = 60, clampX = x => Math.max(8, Math.min(vw - w - 8, x)), clampY = y => Math.max(8, Math.min(vh - h - 8, y));
      let x = clampX(lx - w / 2), y = ly - gap - h;
      if (y < 8) {
        y = ly + gap;
        if (y + h > vh - 8) { y = clampY(ly - h / 2); x = lx > vw / 2 ? Math.max(8, lx - gap - w) : Math.min(vw - w - 8, lx + gap); }
      }
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      return;
    }
    let x = lx + 14, y = ly + 18;
    if (x + w + pad > vw) x = Math.max(pad, lx - w - 12);
    if (y + h + pad > vh) y = Math.max(pad, ly - h - 12);
    el.style.left = `${x}px`; el.style.top = `${y}px`;
  }
  function show(target) {
    const t = target.getAttribute('data-tip');
    if (!t) return hide();
    const b = box();
    if (b.textContent !== t) b.textContent = t;
    b.hidden = false; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
    place();
  }
  function hide() { clearTimeout(timer); cur = null; touch = false; if (el) el.hidden = true; }

  // acha o elemento com dica embaixo do ponteiro (funciona também em botões desativados)
  function under(x, y) {
    const hit = document.elementFromPoint(x, y);
    return hit && hit.closest ? hit.closest('[data-tip]') : null;
  }
  function move(e) {
    if (e.pointerType === 'touch') return;
    touch = false;
    lx = e.clientX; ly = e.clientY;
    const t = under(lx, ly);
    if (t !== cur) {
      clearTimeout(timer); if (el) el.hidden = true;
      cur = t;
      if (t) timer = setTimeout(() => { if (cur === t && document.body.contains(t)) show(t); }, DELAY);
    } else if (t && el && !el.hidden) {
      // o texto pode ter mudado enquanto o mouse está em cima (cargas do Vasculhar, recarga das habilidades)
      if (el.textContent !== t.getAttribute('data-tip')) show(t); else place();
    }
  }

  function start() {
    convert(document.body);
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'attributes') convert(m.target);
        else m.addedNodes.forEach(convert);
      }
      // o elemento embaixo do mouse foi redesenhado: segue mostrando a dica do novo
      if (cur && !document.body.contains(cur)) { const t = under(lx, ly); if (t) { cur = t; if (el && !el.hidden) show(t); } else hide(); }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerdown', hide, { passive: true });
    // celular: segurar o dedo mostra a dica; ao soltar, o toque não vira clique
    let lpT = 0, lpX = 0, lpY = 0, lpShown = 0;
    document.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      clearTimeout(lpT); lpX = e.clientX; lpY = e.clientY;
      const t = under(lpX, lpY);
      if (!t) return;
      lpT = setTimeout(() => {
        if (!document.body.contains(t)) return;
        cur = t; lx = lpX; ly = lpY; touch = true;   // place() põe a dica longe do dedo
        show(t); lpShown = Date.now();
        if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { /* sem vibração */ }
      }, 450);
    }, { passive: true });
    const lpCancel = e => { if (e.pointerType === 'touch') clearTimeout(lpT); };
    document.addEventListener('pointerup', lpCancel, { passive: true });
    document.addEventListener('pointercancel', lpCancel, { passive: true });
    document.addEventListener('pointermove', e => { if (e.pointerType === 'touch' && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 10) clearTimeout(lpT); }, { passive: true });
    document.addEventListener('click', e => { if (lpShown && Date.now() - lpShown < 1500) { lpShown = 0; e.preventDefault(); e.stopPropagation(); } }, true);
    document.addEventListener('contextmenu', e => { if (document.body.classList.contains('m') && e.target.closest && e.target.closest('[data-tip], button')) e.preventDefault(); });
    document.addEventListener('wheel', hide, { passive: true });
    document.addEventListener('keydown', hide);
    window.addEventListener('blur', hide);
    document.addEventListener('pointerleave', hide);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  return { convert, hide };
})();
