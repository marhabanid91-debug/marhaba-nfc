import { useEffect, useRef, useState } from "react";
import { useApp } from "../context/AppContext";
import { supabase } from "../lib/supabase";
import { AlertRow, clearAlerts, loadAlerts, markAllSeen } from "../lib/alerts";
import { playAlert, unlockAlertSound } from "../lib/alertSound";

/** تنبيهات بطاقة الأمان للأهل: شريط في الرئيسية + قائمة + وصول لحظي والتطبيق مفتوح */
export default function AlertsBanner() {
  const { identities, lang, supabaseUser } = useApp();
  const isAr = lang === "ar";
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  openRef.current = open;
  const uid: string | null = supabaseUser?.id || null;

  useEffect(() => {
    if (!uid) { setAlerts([]); return; }
    let alive = true;
    unlockAlertSound();
    loadAlerts().then((r) => { if (alive) setAlerts(r); });
    const ch = supabase
      .channel("alerts-" + uid)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "alerts", filter: `user_id=eq.${uid}` },
        (payload: any) => {
          const row = payload.new as AlertRow;
          setAlerts((prev) => (prev.some((a) => a.id === row.id) ? prev : [row, ...prev]));
          playAlert(row.kind as "scan" | "found" | "lost");
        }
      )
      .subscribe();
    // احتياط: إعادة التحميل عند عودة المستخدم للتطبيق
    const onVis = () => { if (document.visibilityState === "visible") loadAlerts().then((r) => alive && setAlerts(r)); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVis);
      void supabase.removeChannel(ch);
    };
  }, [uid]);

  if (!uid || alerts.length === 0) return null;

  const unseen = alerts.filter((a) => !a.seen).length;
  const nameOf = (id: string) => {
    const i = identities.find((x) => x.id === id);
    return (i && (i.emergency?.name || i.business?.name || i.events?.name)) || (isAr ? "بطاقتك" : "your card");
  };
  const text = (a: AlertRow) => {
    const n = nameOf(a.identity_id);
    if (a.kind === "lost") return isAr ? `🆘 ${n} ضغط «أنا تائه»` : `🆘 ${n} pressed "I'm lost"`;
    if (a.kind === "found") return isAr ? `🙋 شخص وجد ${n} ويحاول التواصل معكم` : `🙋 Someone found ${n} and is trying to reach you`;
    return isAr ? `📱 تم مسح بطاقة الأمان لـ${n}` : `📱 ${n}'s safety card was scanned`;
  };
  const when = (iso: string) => {
    try { return new Date(iso).toLocaleString(isAr ? "ar-SA" : "en-US", { dateStyle: "medium", timeStyle: "short" }); }
    catch { return iso; }
  };

  const openList = () => {
    setOpen(true);
    if (unseen > 0) {
      void markAllSeen();
      setAlerts((p) => p.map((a) => ({ ...a, seen: true })));
    }
  };

  return (
    <>
      <button
        onClick={openList}
        style={{
          width: "100%", marginBottom: 16, padding: "14px 16px", borderRadius: 16, cursor: "pointer",
          fontFamily: "inherit", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 10,
          textAlign: "start",
          background: unseen > 0 ? "#dc2626" : "var(--card)",
          color: unseen > 0 ? "#fff" : "var(--foreground)",
          border: unseen > 0 ? "none" : "1px solid var(--border)",
        }}
      >
        <span style={{ fontSize: 20 }}>{unseen > 0 ? "🚨" : "🔔"}</span>
        <span style={{ flex: 1 }}>
          {unseen > 0
            ? (isAr ? `${unseen} تنبيه جديد من بطاقة الأمان` : `${unseen} new safety alert${unseen > 1 ? "s" : ""}`)
            : (isAr ? `سجل التنبيهات (${alerts.length})` : `Alert history (${alerts.length})`)}
        </span>
        <span style={{ fontSize: 12, opacity: 0.85 }}>{isAr ? "عرض" : "View"}</span>
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 1000, display: "flex", alignItems: "flex-end", justifyContent: "center" }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%", maxWidth: 480, maxHeight: "80%", overflowY: "auto", padding: 20,
              background: "var(--background)", borderRadius: "22px 22px 0 0", border: "1px solid var(--border)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>🔔 {isAr ? "تنبيهات بطاقة الأمان" : "Safety alerts"}</h3>
              <button onClick={() => setOpen(false)} aria-label="close"
                style={{ background: "none", border: "none", color: "var(--foreground)", fontSize: 22, cursor: "pointer" }}>✕</button>
            </div>

            {alerts.map((a) => (
              <div key={a.id} className="card" style={{ marginBottom: 10, padding: 14 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{text(a)}</div>
                <div style={{ fontSize: 12, color: "var(--muted-foreground)", marginTop: 4 }}>{when(a.created_at)}</div>
                {a.lat != null && a.lng != null && (
                  <a href={`https://maps.google.com/?q=${a.lat},${a.lng}`} target="_blank" rel="noreferrer"
                    style={{ display: "inline-block", marginTop: 8, fontSize: 13, fontWeight: 700, color: "#2563eb" }}>
                    📍 {isAr ? "عرض الموقع على الخريطة" : "View location on map"}
                  </a>
                )}
              </div>
            ))}

            <button
              onClick={async () => { await clearAlerts(); setAlerts([]); setOpen(false); }}
              style={{ width: "100%", marginTop: 6, padding: 12, borderRadius: 12, cursor: "pointer", fontFamily: "inherit",
                background: "transparent", color: "var(--muted-foreground)", border: "1px solid var(--border)", fontSize: 13 }}
            >
              🗑️ {isAr ? "مسح السجل" : "Clear history"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
