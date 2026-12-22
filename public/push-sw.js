// Só recebe os lembretes de prova. Não guarda cache nem intercepta páginas.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* mensagem sem texto */ }
  event.waitUntil(
    self.registration.showNotification(data.title || "Learn Buddy", {
      body: data.body || "",
      icon: "/pwa-192x192.png",
      badge: "/favicon-48.png",
      tag: "exam-reminder",
      data: { url: data.url || "/calendario" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/calendario", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = windows.find((w) => new URL(w.url).pathname === url.pathname);
    if (open) return open.focus();
    return self.clients.openWindow(url.href);
  })());
});
