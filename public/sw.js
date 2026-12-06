/**
 * 最小限のオフライン対応 Service Worker。
 * ビルド成果物のファイル名はハッシュ付きで毎回変わるため、ビルド時に固定リストを
 * 持つのではなく「ネットワークから取得できたレスポンスをその都度キャッシュし、
 * オフライン時はキャッシュへフォールバックする」ランタイムキャッシュ方式にしている。
 *
 * 構造を変えるような変更をしたら CACHE_NAME のバージョンを上げて、古いキャッシュを破棄すること。
 */
const CACHE_NAME = "techno-knobs-v1";
const CORE_ASSETS = ["./", "./index.html", "./manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => {
        // オフライン環境でのインストール等、失敗しても致命的ではないので握りつぶす。
      }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    }),
  );
});
