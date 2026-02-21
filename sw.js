// ことりちゃん 髪型チェッカー - Service Worker
// バージョンを上げると古いキャッシュが自動クリアされます
const CACHE_VERSION = 'kotori-v1';

// インストール時にキャッシュするコアファイル（アプリシェル）
const CORE_ASSETS = [
  './',
  './index.html',
  './data/photos.json',
  'https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@400;500;700;900&display=swap'
];

// ==========================================
// インストール：コアアセットをキャッシュ
// ==========================================
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      return cache.addAll(CORE_ASSETS);
    })
  );
  // 待機をスキップして即座にアクティブ化
  self.skipWaiting();
});

// ==========================================
// アクティベート：古いキャッシュを削除
// ==========================================
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// ==========================================
// フェッチ：キャッシュ戦略
// ==========================================
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 外部リクエスト（X埋め込み等）はキャッシュしない
  if (url.origin !== self.location.origin) return;

  // 画像：キャッシュファースト（オフラインでも表示）
  if (url.pathname.startsWith('/images/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (!response || response.status !== 200) return response;
          const clone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
          return response;
        });
      })
    );
    return;
  }

  // photos.json：ネットワークファースト（常に最新を取得、失敗時はキャッシュ）
  if (url.pathname.endsWith('photos.json')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (!response || response.status !== 200) return response;
          const clone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // その他（HTML・CSS等）：キャッシュファースト
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request))
  );
});
