// يجعل التطبيق يعمل دون إنترنت: ملفاته تُؤخذ من الشبكة أولًا (ليصل التحديث) ثم من المخزن
const C = 'mudhakkira-v7';
const APP = ['./', 'index.html', 'designs.css?v=4', 'core.js?v=7', 'render.js?v=7', 'ai.js?v=7', 'ui.js?v=7', 'actions.js?v=7', 'word.js?v=7', 'extras.js?v=7', 'manifest.json', 'icon.png', 'icon-512.png'];
const CDN = 'https://cdn.jsdelivr.net/npm/';
const LIB = ['pdf-lib@1.17.1/dist/pdf-lib.min.js', 'mammoth@1.13.0/mammoth.browser.min.js', 'html2canvas@1.4.1/dist/html2canvas.min.js', 'docx@8.5.0/build/index.umd.js', 'jszip@3.10.1/dist/jszip.min.js'].map(p => CDN + p);
self.addEventListener('install', e => e.waitUntil(caches.open(C)
  .then(c => Promise.all(APP.concat(LIB).map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith('mudhakkira-') && x !== C).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));
const keep = (req, res) => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(C).then(c => c.put(req, copy)); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.url.startsWith(self.registration.scope)) {
    e.respondWith(fetch(req).then(r => keep(req, r)).catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
  } else if (req.url.startsWith(CDN) || /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(x => keep(req, x))));
  }
});
