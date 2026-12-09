import { supabase } from "./supabase";

/** المفتاح العام (آمن للنشر). المفتاح الخاص يبقى في أسرار Supabase فقط. */
const VAPID_PUBLIC_KEY = "BIBX-obX3qCyYBLa7RbTgvI8Werkhdf8SggQJdGNKWUbJytIMyG9k50nfEeNuPYx7-DedJcvJs_nr9WV0UtU7EQ";

function b64ToBytes(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** آيفون: يعمل فقط إذا أُضيف التطبيق للشاشة الرئيسية */
export function isIosNotInstalled(): boolean {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = (navigator as any).standalone === true || window.matchMedia?.("(display-mode: standalone)").matches;
  return ios && !standalone;
}

export async function isPushEnabled(): Promise<boolean> {
  try {
    if (!pushSupported() || Notification.permission !== "granted") return false;
    const reg = await navigator.serviceWorker.ready;
    return !!(await reg.pushManager.getSubscription());
  } catch { return false; }
}

/** تفعيل الإشعارات. يرجع "ok" أو سبب الفشل */
export async function enablePush(): Promise<"ok" | "unsupported" | "denied" | "error"> {
  try {
    if (!pushSupported()) return "unsupported";
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return "denied";
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) as unknown as BufferSource,
      });
    }
    const j = sub.toJSON() as any;
    const { data } = await supabase.auth.getUser();
    const uid = data.user?.id;
    if (!uid || !j.endpoint || !j.keys?.p256dh || !j.keys?.auth) return "error";
    const { error } = await supabase.from("push_subscriptions").upsert(
      { user_id: uid, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth },
      { onConflict: "endpoint" }
    );
    return error ? "error" : "ok";
  } catch { return "error"; }
}

export async function disablePush(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
  } catch {}
}
