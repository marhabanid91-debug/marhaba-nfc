import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { disablePush, enablePush, isIosNotInstalled, isPushEnabled, pushSupported } from "../lib/push";

/** بطاقة تفعيل إشعارات الأمان (تصل حتى والتطبيق مغلق). مجانية للجميع. */
export default function PushPrompt() {
  const { lang, supabaseUser } = useApp();
  const isAr = lang === "ar";
  const uid: string | null = supabaseUser?.id || null;
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    isPushEnabled().then((v) => alive && setOn(v));
    return () => { alive = false; };
  }, [uid]);

  if (!uid || on === null) return null;
  if (!pushSupported()) {
    return isIosNotInstalled() ? (
      <div className="card" style={{ marginBottom: 16, padding: 14, fontSize: 13 }}>
        🔔 {isAr
          ? "لتصلك إشعارات الأمان على آيفون: اضغطي زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، وافتحي التطبيق من هناك."
          : "To get safety notifications on iPhone: tap Share, then “Add to Home Screen”, and open the app from there."}
      </div>
    ) : null;
  }

  const toggle = async () => {
    setBusy(true); setMsg("");
    if (on) { await disablePush(); setOn(false); }
    else {
      const r = await enablePush();
      if (r === "ok") setOn(true);
      else if (r === "denied") setMsg(isAr ? "تم رفض الإذن. فعّليه من إعدادات المتصفح للموقع." : "Permission denied. Enable it from the site settings.");
      else setMsg(isAr ? "تعذر التفعيل الآن. حاولي لاحقاً." : "Could not enable. Try again later.");
    }
    setBusy(false);
  };

  return (
    <div style={{ marginBottom: 16 }}>
      <button
        onClick={toggle}
        disabled={busy}
        style={{
          width: "100%", padding: "12px 16px", borderRadius: 16, cursor: "pointer", fontFamily: "inherit",
          fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 10, textAlign: "start",
          background: on ? "var(--card)" : "var(--card-elevated)", color: "var(--foreground)",
          border: "1px solid var(--border-strong)", opacity: busy ? 0.6 : 1,
        }}
      >
        <span style={{ fontSize: 20 }}>{on ? "✅" : "🔔"}</span>
        <span style={{ flex: 1 }}>
          {on
            ? (isAr ? "إشعارات الأمان مفعّلة (حتى والتطبيق مغلق)" : "Safety notifications on (even when app is closed)")
            : (isAr ? "فعّلي إشعارات الأمان حتى والتطبيق مغلق" : "Enable safety notifications even when app is closed")}
        </span>
        <span style={{ fontSize: 12, opacity: 0.8 }}>{on ? (isAr ? "إيقاف" : "Turn off") : (isAr ? "تفعيل" : "Enable")}</span>
      </button>
      {msg && <div style={{ fontSize: 12, marginTop: 6, color: "#dc2626" }}>{msg}</div>}
    </div>
  );
}
