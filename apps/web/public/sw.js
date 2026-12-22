const CACHE_NAME = "scamshield-v4";
const SHARE_CACHE = "scamshield-share-v1";

const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== SHARE_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (event.request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const title = String(formData.get("title") || "");
          const text = String(formData.get("text") || "");
          const sharedUrl = String(formData.get("url") || "");
          const audioFile = formData.get("audio");

          const shareCache = await caches.open(SHARE_CACHE);
          const combinedText = [title, text, sharedUrl].filter(Boolean).join("\n");
          await shareCache.put(
            "/__shared_text__",
            new Response(JSON.stringify({ text: combinedText }), {
              headers: { "Content-Type": "application/json" },
            })
          );

          if (audioFile && typeof audioFile.arrayBuffer === "function") {
            const buf = await audioFile.arrayBuffer();
            await shareCache.put(
              "/__shared_audio__",
              new Response(buf, {
                headers: {
                  "Content-Type": audioFile.type || "audio/ogg",
                  "X-File-Name": encodeURIComponent(audioFile.name || "shared-voice-note.ogg"),
                },
              })
            );
          }
        } catch {
          // Ignore malformed share payloads and still land cleanly on app.
        }
        return Response.redirect("/?shared=1", 303);
      })()
    );
    return;
  }

  if (event.request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Large ONNX binaries are persisted in IndexedDB by ScamShieldEngine; avoid double-caching in CacheStorage.
  if (url.pathname.includes(".onnx")) {
    return;
  }

  // Network-First for HTML navigations and manifest.json so deploys never serve stale index.html -> missing hashed chunks.
  const isNetworkFirst =
    event.request.mode === "navigate" ||
    url.pathname === "/" ||
    url.pathname === "/index.html" ||
    url.pathname === "/models/manifest.json";

  if (isNetworkFirst) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then((hit) => hit || caches.match("/index.html")))
    );
    return;
  }

  // Cache-First for immutable hashed JS/CSS assets, icons, and WASM runtime.
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.status === 200 && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
