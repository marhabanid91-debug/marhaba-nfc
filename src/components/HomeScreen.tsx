import { useEffect, useRef, useState } from "react";
import { useApp } from "../context/AppContext";
import marhabaLogo from "../imports/marhaba-logo.png";
import { ActiveMode, Identity } from "../types";
import HomeMenu from "./HomeMenu";
import AlertsBanner from "./AlertsBanner";
import PushPrompt from "./PushPrompt";
import ShareModal from "./ShareModal";
import StatsBox from "./StatsBox";
import { renameIdentity, setTransferReady, getTransferState } from "../lib/db";
import { getCoords, reportAlert } from "../lib/alerts";

export const modeConfig: Record<ActiveMode, { icon: string; color: string; label: { ar: string; en: string } }> = {
  business: { icon: "💼", color: "var(--business)", label: { ar: "الأعمال", en: "Business" } },
  emergency: { icon: "🚨", color: "var(--emergency)", label: { ar: "الأمان", en: "Safety" } },
  events: { icon: "🎪", color: "var(--events)", label: { ar: "الفعاليات", en: "Events" } },
};

export function identityDisplayName(identity: Identity, isAr: boolean): string {
  return (
    identity.emergency.name || identity.business.name || identity.events.name ||
    (isAr ? "هوية جديدة" : "New Identity")
  );
}

const panelBtn: React.CSSProperties = {
  display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%",
  padding: "12px", borderRadius: 12, cursor: "pointer", fontFamily: "inherit", fontSize: 13,
  border: "1px solid var(--border-strong)", background: "var(--card)", color: "var(--foreground)",
};

/** زر «أنا تائه» مع تأكيد قبل الإرسال */
function LostPanelButton({ identityId, isAr }: { identityId: string; isAr: boolean }) {
  const [state, setState] = useState<"idle" | "confirm" | "busy" | "sent">("idle");
  const send = async () => {
    setState("busy");
    const coords = await getCoords();
    reportAlert("lost", identityId, coords);
    setState("sent");
    setTimeout(() => setState("idle"), 6000);
  };
  if (state === "sent") {
    return (
      <div style={{ padding: 14, borderRadius: 12, textAlign: "center", fontWeight: 700, fontSize: 14, background: "#16a34a22", border: "1px solid #16a34a55" }}>
        ✅ {isAr ? "تم إرسال التنبيه لأجهزة الأسرة" : "Alert sent to the family's devices"}
      </div>
    );
  }
  if (state === "confirm") {
    return (
      <div style={{ padding: 12, borderRadius: 12, background: "#dc262615", border: "1px solid #dc262655" }}>
        <div style={{ fontWeight: 700, fontSize: 14, textAlign: "center", marginBottom: 10 }}>
          {isAr ? "هل تريد إرسال تنبيه «أنا تائه» الآن؟" : "Send the “I'm lost” alert now?"}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={send} style={{ flex: 1, padding: 12, borderRadius: 10, border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 800, background: "#dc2626", color: "#fff" }}>
            🆘 {isAr ? "نعم، أرسل" : "Yes, send"}
          </button>
          <button onClick={() => setState("idle")} style={{ flex: 1, padding: 12, borderRadius: 10, cursor: "pointer", fontFamily: "inherit", fontWeight: 600, border: "1px solid var(--border-strong)", background: "var(--card)", color: "var(--foreground)" }}>
            {isAr ? "إلغاء" : "Cancel"}
          </button>
        </div>
      </div>
    );
  }
  return (
    <button
      onClick={() => setState("confirm")}
      disabled={state === "busy"}
      style={{ width: "100%", padding: "16px", borderRadius: 12, border: "none", cursor: "pointer", fontFamily: "inherit", background: "#dc2626", color: "#fff", fontWeight: 800, fontSize: 16, opacity: state === "busy" ? 0.7 : 1 }}
    >
      🆘 {state === "busy" ? (isAr ? "جارٍ الإرسال..." : "Sending...") : (isAr ? "أنا تائه" : "I'm lost")}
    </button>
  );
}

/** بطاقة هوية: الضغط يفتح لوحة الاستخدام (الوضع النشط، QR، المعاينة، الإحصائيات، أنا تائه). التعديل في صفحة الأقسام */
/** تسليم الهوية لعميل: تبقى عندك حتى يستلمها بنفس رمز التفعيل */
export function TransferPanel({ identityId, isAr }: { identityId: string; isAr: boolean }) {
  const [ready, setReady] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { getTransferState(identityId).then((r) => setReady(r.ready)).catch(() => {}); }, [identityId]);
  const toggle = async (v: boolean) => {
    setBusy(true); setMsg("");
    const ok = await setTransferReady(identityId, v);
    setBusy(false); setConfirm(false);
    if (ok) setReady(v); else setMsg(isAr ? "تعذّر التنفيذ (تأكدي أن البطاقة مفعّلة)" : "Failed");
  };
  if (ready) return (
    <div style={{ padding: 12, borderRadius: 12, border: "1px solid rgba(34,197,94,0.5)", background: "rgba(34,197,94,0.08)", fontSize: 13, lineHeight: 1.7 }}>
      ✅ {isAr
        ? "جاهزة للتسليم (صالحة 30 يوماً). يسجّل العميل حساباً، ثم «إضافة هوية» ويكتب رمز التفعيل نفسه، فتنتقل إليه كاملة وتختفي من حسابك."
        : "Ready to hand over (valid 30 days). The customer registers, taps Add identity and enters the same activation code."}
      <button disabled={busy} onClick={() => toggle(false)} style={{ ...panelBtn, marginTop: 8 }}>{isAr ? "إلغاء التسليم" : "Cancel handover"}</button>
    </div>
  );
  if (confirm) return (
    <div style={{ padding: 12, borderRadius: 12, border: "1px solid var(--border-strong)", fontSize: 13, lineHeight: 1.7 }}>
      {isAr ? "بعد استلام العميل للهوية ستفقدين الوصول إليها نهائياً. متابعة؟" : "After the customer claims it you lose access. Continue?"}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 8 }}>
        <button disabled={busy} onClick={() => toggle(true)} style={{ ...panelBtn, color: "var(--primary)", fontWeight: 700 }}>{isAr ? "نعم، جهّزيها" : "Yes"}</button>
        <button onClick={() => setConfirm(false)} style={panelBtn}>{isAr ? "إلغاء" : "Cancel"}</button>
      </div>
    </div>
  );
  return (
    <>
      <button onClick={() => setConfirm(true)} style={panelBtn}>🎁 {isAr ? "تسليم الهوية لعميل" : "Hand over to a customer"}</button>
      {msg && <p style={{ color: "rgba(239,68,68,0.9)", fontSize: 12, margin: 0 }}>⚠ {msg}</p>}
    </>
  );
}

function IdentityCard({
  identity, open, onToggle,
}: { identity: Identity; open: boolean; onToggle: () => void }) {
  const {
    lang, identities, setIdentities, setScreen, setActiveIdentityId, setReaderPreviewMode,
    updateIdentityMode, supabaseUser,
  } = useApp();
  const isAr = lang === "ar";
  const mode = modeConfig[identity.activeMode];
  const name = identityDisplayName(identity, isAr);
  const linked = !!identity.serialNumber;

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [saving, setSaving] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const startEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditName(name);
    setEditing(true);
    setTimeout(() => inputRef.current?.focus(), 60);
  };
  const saveName = async () => {
    const n = editName.trim();
    if (!n || n === name) { setEditing(false); return; }
    setSaving(true);
    setIdentities(identities.map((id) =>
      id.id !== identity.id ? id : {
        ...id,
        emergency: { ...id.emergency, name: n },
        business: { ...id.business, name: n },
        events: { ...id.events, name: n },
      }
    ));
    if (supabaseUser) await renameIdentity(identity.id, n).catch(() => {});
    setSaving(false);
    setEditing(false);
  };

  const preview = () => {
    setActiveIdentityId(identity.id);
    setReaderPreviewMode(identity.activeMode);
    setScreen(`reader-${identity.activeMode}` as any);
  };
  const goEdit = () => {
    setActiveIdentityId(identity.id);
    setScreen("identity-detail");
  };

  return (
    <div style={{
      marginBottom: 10, borderRadius: 16, background: "var(--card)", color: "var(--foreground)",
      border: `1px solid ${identity.isActive ? `color-mix(in srgb, ${mode.color} 30%, transparent)` : "var(--border)"}`,
      opacity: identity.isActive ? 1 : 0.6,
    }}>
      {/* الرأس */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={() => { if (!editing) onToggle(); }}
        onKeyDown={(e) => { if (!editing && (e.key === "Enter" || e.key === " ")) onToggle(); }}
        style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", cursor: "pointer" }}
      >
        <div style={{
          width: 44, height: 44, flexShrink: 0, borderRadius: "50%", fontSize: 18, fontWeight: 700,
          display: "flex", alignItems: "center", justifyContent: "center",
          background: `color-mix(in srgb, ${mode.color} 14%, transparent)`,
          border: `1.5px solid color-mix(in srgb, ${mode.color} 40%, transparent)`,
        }}>
          {name.charAt(0) || "?"}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          {editing ? (
            <div style={{ display: "flex", gap: 6 }} onClick={(e) => e.stopPropagation()}>
              <input
                ref={inputRef}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") saveName(); if (e.key === "Escape") setEditing(false); }}
                style={{ flex: 1, minWidth: 0, height: 36 }}
              />
              <button onClick={saveName} disabled={saving} style={{
                padding: "0 12px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit",
                background: "var(--primary)", color: "#000", fontWeight: 700,
              }}>{saving ? "…" : "✓"}</button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {name}
              </div>
              <button onClick={startEdit} aria-label={isAr ? "تعديل الاسم" : "Edit name"} style={{
                width: 26, height: 26, borderRadius: 7, flexShrink: 0, cursor: "pointer",
                background: "var(--card-elevated)", border: "1px solid var(--border-strong)",
                color: "var(--muted-foreground)", display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </button>
            </div>
          )}
          <div style={{
            fontSize: 12, marginTop: 3, display: "flex", alignItems: "center", gap: 6,
            color: linked ? "#22c55e" : "var(--muted-foreground)",
          }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", flexShrink: 0, background: linked ? "#22c55e" : "var(--border-strong)" }} />
            <span dir="ltr">{linked ? identity.serialNumber : (isAr ? "غير مرتبطة بعد" : "Not linked yet")}</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
          <span style={{
            fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 20, color: mode.color,
            background: `color-mix(in srgb, ${mode.color} 12%, transparent)`,
          }}>
            {mode.icon} {isAr ? mode.label.ar : mode.label.en}
          </span>
          {!identity.isActive && (
            <span style={{ fontSize: 10, color: "var(--muted-foreground)" }}>{isAr ? "غير مفعّلة" : "Inactive"}</span>
          )}
        </div>

        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
          style={{ transform: open ? "rotate(90deg)" : (isAr ? "rotate(180deg)" : "none"), transition: "transform .2s", flexShrink: 0, color: "var(--muted-foreground)" }}>
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </div>

      {/* لوحة الاستخدام */}
      {open && (
        <div style={{ padding: "4px 14px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 12, color: "var(--muted-foreground)", fontWeight: 700 }}>
            {isAr ? "الوضع النشط (ما يظهر عند مسح البطاقة)" : "Active mode (what a scan shows)"}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
            {(["business", "emergency", "events"] as ActiveMode[]).map((m) => {
              const cfg = modeConfig[m];
              const on = identity.activeMode === m;
              return (
                <button
                  key={m}
                  onClick={() => updateIdentityMode(identity.id, m)}
                  aria-pressed={on}
                  style={{
                    padding: "10px 4px", borderRadius: 12, cursor: "pointer", fontFamily: "inherit",
                    display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                    fontSize: 12, fontWeight: on ? 700 : 500,
                    color: on ? cfg.color : "var(--muted-foreground)",
                    background: on ? `color-mix(in srgb, ${cfg.color} 14%, transparent)` : "var(--card)",
                    border: `1.5px solid ${on ? cfg.color : "var(--border-strong)"}`,
                  }}
                >
                  <span style={{ fontSize: 20 }}>{cfg.icon}</span>
                  {isAr ? cfg.label.ar : cfg.label.en}
                </button>
              );
            })}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: linked ? "1fr 1fr" : "1fr", gap: 8 }}>
            <button onClick={preview} style={panelBtn}>
              👁️ {isAr ? "معاينة صفحة القارئ" : "Preview reader page"}
            </button>
            {linked && (
              <button onClick={() => setShowQr(true)} style={{ ...panelBtn, color: "var(--primary)" }}>
                ▦ QR
              </button>
            )}
          </div>

          {identity.activeMode === "emergency" && linked && (
            <LostPanelButton identityId={identity.id} isAr={isAr} />
          )}

          {identity.activeMode !== "emergency" && (
            <StatsBox kind={identity.activeMode === "events" ? "events" : "business"} target={identity.id} />
          )}

          {linked && <TransferPanel identityId={identity.id} isAr={isAr} />}

          <button onClick={goEdit} style={{ ...panelBtn, fontWeight: 700, color: "var(--primary)", border: "1px solid var(--primary)" }}>
            ✏️ {isAr ? "تعديل البيانات" : "Edit data"}
          </button>
        </div>
      )}

      {showQr && identity.serialNumber && (
        <ShareModal
          identityName={name}
          serialNumber={identity.serialNumber}
          identity={identity}
          onClose={() => setShowQr(false)}
        />
      )}
    </div>
  );
}

export default function HomeScreen() {
  const { t, lang, identities, setScreen, setGateSerial } = useApp();
  const isAr = lang === "ar";
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const shown = q
    ? identities.filter((i) =>
        `${identityDisplayName(i, isAr)} ${i.serialNumber || ""}`.toLowerCase().includes(q))
    : identities;

  return (
    <div className="screen fade-in">
      {menuOpen && <HomeMenu onClose={() => setMenuOpen(false)} />}
      <div style={{ padding: "24px 20px 0" }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <img src={marhabaLogo} alt="مرحبا NFC" style={{ width: 44, height: "auto" }} />
            <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>{t("homeTitle")}</h1>
          </div>
          <button
            onClick={() => setMenuOpen(true)}
            aria-label={isAr ? "القائمة" : "Menu"}
            style={{
              width: 40, height: 40, borderRadius: "50%", cursor: "pointer",
              background: "var(--card-elevated)", border: "1px solid var(--border-strong)", color: "var(--foreground)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="17" x2="20" y2="17" />
            </svg>
          </button>
        </div>

        <AlertsBanner />
        <PushPrompt />

        {/* Add identity button */}
        <button
          className="btn-primary"
          onClick={() => { setGateSerial(null); setScreen("serial-gate" as any); }}
          style={{ marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          {t("addIdentity")}
        </button>

        {identities.length > 5 && (
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isAr ? "ابحث بالاسم أو رقم البطاقة" : "Search by name or card number"}
            style={{ marginBottom: 14 }}
          />
        )}

        {/* Identity cards */}
        {shown.map((identity) => (
          <IdentityCard
            key={identity.id}
            identity={identity}
            open={openId === identity.id}
            onToggle={() => setOpenId(openId === identity.id ? null : identity.id)}
          />
        ))}

        {identities.length > 0 && shown.length === 0 && (
          <p style={{ textAlign: "center", color: "var(--muted-foreground)", padding: 24, fontSize: 13 }}>
            {isAr ? "لا نتائج مطابقة" : "No matches"}
          </p>
        )}

        {identities.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 24px", color: "var(--muted-foreground)" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🪪</div>
            <p>{isAr ? "لا توجد هويات بعد. أضف هويتك الأولى." : "No identities yet. Add your first one."}</p>
          </div>
        )}
      </div>
    </div>
  );
}
