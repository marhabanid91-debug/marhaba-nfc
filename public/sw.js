// خدمة مبسطة: تفعيل «تثبيت التطبيق» + استقبال الإشعارات حتى والتطبيق مغلق. لا تخزّن شيئاً مؤقتاً.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) {}
  const title = d.title || "مرحباً NFC";
  const lost = d.kind === "lost";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      // إن كان التطبيق مفتوحاً أمام المستخدم فالشريط الداخلي يتولى الصوت والهزاز
      if (list.some((c) => c.visibilityState === "visible")) return;
      return self.registration.showNotification(title, {
        body: d.body || "",
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: d.tag || "marhaba-alert",
        renotify: true,
        requireInteraction: lost,
        vibrate: lost ? [500, 200, 500, 200, 500, 200, 500] : [300, 150, 300],
        data: { url: d.url || "/" },
      });
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) return c.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});
