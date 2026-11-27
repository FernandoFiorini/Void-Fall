'use strict';

// Service worker do Voidfall: guarda o jogo no aparelho para abrir instalado (ícone na tela inicial) e jogar sem internet.
// A versão vem do registro (sw.js?v=VERSION, em main.js): cada versão publicada é um worker novo, com um cache próprio,
// e o cache da versão anterior é apagado. Este arquivo não precisa ser editado ao subir a versão.
const VER = new URL(self.location).searchParams.get('v') || 'dev';
const CACHE = 'voidfall-' + VER;
const BASE = new URL('./', self.location).href;

// a lista do que guardar sai do próprio index.html (scripts e estilos com ?v=), mais o manifest e os ícones
async function precache() {
  const c = await caches.open(CACHE);
  const res = await fetch(BASE, { cache: 'no-cache' });
  if (!res.ok) throw new Error('index ' + res.status);
  const html = await res.clone().text();
  await c.put(BASE, res);
  const urls = new Set(['manifest.webmanifest', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png',
    'assets/icons/maskable-512.png', 'assets/icons/apple-touch-icon.png', 'assets/icons/favicon-32.png']);
  for (const m of html.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/g)) {
    const u = new URL(m[1], BASE);
    if (u.origin === self.location.origin) urls.add(u.href);
  }
  // um arquivo que falhe não impede o resto (ele entra no cache na primeira vez que o jogo o pedir)
  await Promise.all([...urls].map(u => c.add(new Request(u, { cache: 'no-cache' })).catch(() => {})));
}

self.addEventListener('install', e => { e.waitUntil(precache().then(() => self.skipWaiting())); });

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('voidfall-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // envio de bug, ranking, fontes: direto pela rede
  // a página: primeiro a rede (pega a versão nova assim que publicada); sem internet, a guardada
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(BASE, cp)); }
      return res;
    }).catch(() => caches.match(BASE).then(r => r || caches.match(req))));
    return;
  }
  // o changelog (Novidades): rede primeiro, cópia guardada sem internet
  if (url.pathname.endsWith('.md')) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // scripts, estilos e imagens: do cache na hora (abre rápido) e atualiza por trás para a próxima vez
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req);
    const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
