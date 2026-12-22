/* Service worker do LaudoAvaliacao — PWA com cache offline do app.
   Estratégia: rede primeiro para o mesmo domínio (sempre atualizado quando online),
   cache como reserva quando offline. APIs externas e /api/ passam direto. */
const CACHE = 'laudo-avaliacao-v12';
const ASSETS = [
  './', './index.html', './cliente.html', './portal.html', './app.js', './config.js',
  './core/plataforma.js', './modules/plataforma.js', './modules/tarefas.js', './modules/portal.js', './modules/obras.js', './modules/qualidade.js', './modules/compras.js', './modules/orcamento.js', './modules/cef.js',
  './modules/vistorias.js', './modules/escritorio.js', './modules/metodos.js', './modules/referenciais.js',
  './logo.png', './icon-192.png', './icon-512.png', './indices.json', './manifest.webmanifest'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(ASSETS.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (r && r.ok) return c.put(u, r); }).catch(() => {}))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;   // BCB, IBGE, BrasilAPI etc.
  if (url.pathname.includes('/api/')) return;         // servidor local/Supabase
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(r => {
      if (r && r.ok && r.type === 'basic') {
        const cp = r.clone();
        caches.open(CACHE).then(c => c.put(req, cp)).catch(() => {});
      }
      return r;
    }).catch(() =>
      caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
    )
  );
});
