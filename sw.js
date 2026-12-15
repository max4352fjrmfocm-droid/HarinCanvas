/* 오프라인 지원 + 자동 업데이트용 서비스 워커.
   전략: 네트워크 우선, 실패하면 캐시 → push만 하면 다음 실행 때 최신 파일 반영.
   파일 목록이 바뀌면 CACHE 버전을 올릴 것. */
const CACHE = 'harin-canvas-v5';
const FILES = [
  './',
  './index.html',
  './css/style.css',
  './js/templates.js',
  './js/app.js',
  './fonts/jua.woff2',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then(hit => hit || caches.match('./index.html')))
  );
});
