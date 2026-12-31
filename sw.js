/* 頁面檔案整套快取，版本一變就整套換新；詞庫由 app.js 存在 IndexedDB */
const VER = 'ybk-8c13dc70ad', SHELL = ["index.html", "style.css", "wm.svg", "wm-dark.svg", "i18n.js", "voice.js", "scenes.js", "talk.js", "app.js", "mic.js", "rec.js", "coach.js", "report.js", "poster.js", "sync.js", "install.js", "to-jyutping.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png", "cat/face.webp", "cat/sit.webp", "cat/meow.webp", "cat/play.webp", "cat/treat.webp", "cat/nest.webp", "cat/stretch.webp", "cat/book.webp", "cat/belly.webp", "cat/walk.webp", "cat/yawn.webp", "cat/pencil.webp", "cat/peek.webp"];
self.addEventListener('install', e => e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ybk-') && k !== VER && k !== 'ybk-font').map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.host)) return e.respondWith(caches.open('ybk-font').then(async c => await c.match(r) || fetch(r).then(x => { if (x.ok || x.type === 'opaque') c.put(r, x.clone()); return x })));
  if (u.origin !== location.origin || u.pathname.endsWith('.json')) return;
  if (r.mode === 'navigate' && !/\.\w+$/.test(u.pathname.replace(/index\.html$/, ''))) return e.respondWith(caches.open(VER).then(async c => await c.match('index.html') || fetch(r)));
  e.respondWith(caches.open(VER).then(async c => await c.match(r, { ignoreSearch: true }) || fetch(r)));
});
