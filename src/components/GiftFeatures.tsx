import { useEffect, useState } from "react";
import { GIFT_FEATURES, loadHidden, saveHidden } from "../lib/giftFeatures";

// «ما يظهر للقارئ»: مفاتيح تشغيل/إيقاف لكل ميزة في الهدية. الإيقاف يخفيها عن كل من يمسح الباركود.
export default function GiftFeatures({ serial }: { serial: string }) {
  const [hidden, setHidden] = useState<string[] | null | undefined>(undefined); // undefined = جارٍ التحميل
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    loadHidden(serial).then((h) => { if (alive) setHidden(h); });
    return () => { alive = false; };
  }, [serial]);

  if (hidden === undefined) return null;
  if (hidden === null) {
    return (
      <p dir="rtl" style={{ fontSize: 12.5, color: "var(--muted-foreground)", padding: "0 14px 12px", margin: 0 }}>
        👁 خيار إظهار/إخفاء الميزات غير مفعّل بعد (شغّلي ملف gift-features.sql في Supabase).
      </p>
    );
  }

  const toggle = async (key: string) => {
    const prev = hidden;
    const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
    setHidden(next);
    const ok = await saveHidden(serial, next);
    if (!ok) { setHidden(prev); setMsg("تعذّر الحفظ، حاولي مرة أخرى"); setTimeout(() => setMsg(""), 3500); }
  };

  const shown = GIFT_FEATURES.filter((f) => !hidden.includes(f.key)).length;

  return (
    <div dir="rtl" style={{ padding: "0 14px 12px" }}>
      <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: 14, textAlign: "right" }}>
        <button
          type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
          style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", color: "var(--foreground)", textAlign: "start" }}
        >
          <span style={{ fontSize: 18 }}>👁</span>
          <span style={{ flex: 1, fontWeight: 700, fontSize: 15 }}>ما يظهر للقارئ</span>
          <span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{shown} من {GIFT_FEATURES.length}</span>
          <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>{open ? "▲" : "▼"}</span>
        </button>
        {open && (
          <div style={{ marginTop: 10 }}>
            <p style={{ fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.8, margin: "0 0 6px" }}>
              أوقفي أي ميزة لتختفي عن كل من يمسح الباركود. محتواها يبقى محفوظاً ويمكنك إظهاره متى شئتِ.
            </p>
            {GIFT_FEATURES.map((f) => {
              const on = !hidden.includes(f.key);
              return (
                <button
                  key={f.key} type="button" onClick={() => toggle(f.key)} role="switch" aria-checked={on}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "11px 0", background: "none", border: "none",
                    borderTop: "1px solid var(--border)", cursor: "pointer", fontFamily: "inherit", color: "var(--foreground)", textAlign: "start",
                  }}
                >
                  <span style={{ fontSize: 20, width: 26, textAlign: "center" }}>{f.icon}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{f.label}</span>
                    <span style={{ display: "block", fontSize: 12, color: "var(--muted-foreground)", marginTop: 1 }}>{f.hint}</span>
                  </span>
                  <span style={{
                    width: 44, height: 26, borderRadius: 13, flexShrink: 0, position: "relative", transition: "background .2s",
                    background: on ? "var(--primary)" : "var(--border-strong)",
                  }}>
                    <span style={{
                      position: "absolute", top: 3, insetInlineStart: on ? 21 : 3, width: 20, height: 20, borderRadius: "50%",
                      background: "#fff", transition: "inset-inline-start .2s",
                    }} />
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {msg && <p style={{ fontSize: 12.5, color: "#ef4444", margin: "8px 0 0" }}>{msg}</p>}
      </div>
    </div>
  );
}
