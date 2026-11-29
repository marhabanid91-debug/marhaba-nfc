declare const __BUILD_ID__: string;

// يكتشف نسخة جديدة من الموقع ويحدّث الصفحة تلقائياً بدون أن يضغط المستخدم تحديث.
// - عند رجوع المستخدم للتطبيق (فتح التبويب أو الشاشة): تحديث فوري.
// - أثناء الاستخدام: يظهر شريط صغير «تحديث الآن» حتى لا يضيع ما يكتبه.
let notified = false;

async function newVersionAvailable(): Promise<boolean> {
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return false;
    const { id } = await r.json();
    return !!id && id !== __BUILD_ID__;
  } catch {
    return false;
  }
}

function reload() {
  location.reload();
}

function showBanner() {
  if (notified) return;
  notified = true;
  const bar = document.createElement("div");
  bar.setAttribute("dir", "rtl");
  bar.style.cssText =
    "position:fixed;left:12px;right:12px;bottom:84px;z-index:99999;display:flex;align-items:center;gap:10px;" +
    "padding:12px 14px;border-radius:14px;background:#D4AF37;color:#14110a;font:700 14px Cairo,system-ui,sans-serif;" +
    "box-shadow:0 6px 24px rgba(0,0,0,.4)";
  const t = document.createElement("span");
  t.style.flex = "1";
  t.textContent = "✨ يوجد تحديث جديد";
  const b = document.createElement("button");
  b.textContent = "تحديث الآن";
  b.style.cssText = "border:none;border-radius:10px;padding:8px 14px;background:#14110a;color:#D4AF37;font:700 14px inherit;cursor:pointer";
  b.onclick = reload;
  bar.append(t, b);
  document.body.appendChild(bar);
}

export function startAutoUpdate() {
  if (import.meta.env?.DEV) return;
  // رجوع المستخدم للتطبيق بعد غياب: نحدّث مباشرة
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState === "hidden") {
      hiddenAt = Date.now();
      return;
    }
    if (await newVersionAvailable()) {
      // غاب أكثر من 5 ثوانٍ: تحديث آمن؛ غير ذلك شريط
      Date.now() - hiddenAt > 5000 ? reload() : showBanner();
    }
  });
  // أثناء الاستخدام: فحص كل 3 دقائق
  setInterval(async () => {
    if (document.visibilityState === "visible" && (await newVersionAvailable())) showBanner();
  }, 3 * 60 * 1000);
  // فحص أول مرة بعد التحميل بقليل
  setTimeout(async () => {
    if (await newVersionAvailable()) showBanner();
  }, 8000);
}
