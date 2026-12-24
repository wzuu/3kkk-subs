self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(files.map((url) => new Request(url === "/index.html" ? "/" : url, { cache: "reload" }))),
      ),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("3kkk-") && k !== cacheName) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (e) => {
  if (e.data === "activate") self.skipWaiting();
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return;
  const key = url.pathname === "/index.html" ? "/" : url.pathname;
  if (key === "/" || files.includes(key))
    e.respondWith(
      caches
        .open(cacheName)
        .then(async (cache) => (await cache.match(key)) || fetch(e.request)),
    );
});
self.addEventListener('push',event=>{
 let body='三块订阅'
 try{body=event.data.json().body||body}catch{}
 event.waitUntil(self.registration.showNotification('三块订阅',{body,icon:'/icon-192.png',badge:'/icon-192.png',tag:'3kkk-due'}))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil((async()=>{
 const windows=await self.clients.matchAll({type:'window'})
 if(windows.length){await windows[0].focus();windows[0].postMessage('reminders');return}
 await self.clients.openWindow('/?reminders=1')
 })())
})
