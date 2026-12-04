import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "../context/AppContext";
import { ActiveMode } from "../types";
import marhabaLogo from "../imports/marhaba-logo.png";
import { LocationCard } from "./LocationFields";
import { HIDE_SENSITIVE_FIELDS, HIDE_SOS_BUTTON } from "../lib/flags";
import { noteLines } from "../lib/contactNotes";
import { SocialIcon, socialName } from "./SocialIcon";
import { supabase } from "../lib/supabase";
import GiftContent from "./GiftContent";
import DeliveryConfirm from "./DeliveryConfirm";
import { GiftPublic } from "../lib/gift";
import { loadUserIdentities, myCardToken } from "../lib/db";
import { trackOpen, trackClick, metricForHref } from "../lib/stats";
import { reportAlert, getCoords } from "../lib/alerts";

// Hardcoded so the link is always valid even before useAppSettings loads
const WA_ACCESSORY_LINK = "https://wa.me/966500816798?text=" + encodeURIComponent("أرغب في طلب اكسسوار لمنصة Marhaba NFC");

const modeColors: Record<ActiveMode, string> = {
  emergency: "#e53e3e",
  business: "#c9a84c",
  events: "#9b59b6",
};

function truncateName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 4) return `${parts[0]} ${parts[parts.length - 1]}`;
  return parts.slice(0, 2).join(" ") || fullName;
}

function downloadVCard(fields: {
  name?: string;
  phone?: string;
  email?: string;
  website?: string;
  company?: string;
  jobTitle?: string;
  note?: string;
  cardUrl?: string;
}) {
  const fn = fields.name || "";
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${fn}`,
    `N:${fn};;;;`,
    fields.phone ? `TEL;TYPE=CELL:${fields.phone}` : "",
    fields.email ? `EMAIL:${fields.email}` : "",
    fields.website ? `URL:${fields.website}` : "",
    fields.cardUrl ? `URL;TYPE=Marhaba:${fields.cardUrl}` : "",
    fields.company ? `ORG:${fields.company}` : "",
    fields.jobTitle ? `TITLE:${fields.jobTitle}` : "",
    fields.note ? `NOTE:${fields.note}` : "",
    "END:VCARD",
  ].filter(Boolean);

  const blob = new Blob([lines.join("\r\n")], { type: "text/vcard" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fn || "contact"}.vcf`;
  a.click();
  URL.revokeObjectURL(url);
}

// دائرة الهوية: الصورة التي رفعها المستخدم، وإن لم توجد (أو فشل تحميلها) يظهر الرمز التعبيري
function ReaderAvatar({ photo, emoji, color }: { photo?: string; emoji: string; color: string }) {
  const [failed, setFailed] = useState(false);
  const showPhoto = !!photo && !failed;
  return (
    <div style={{
      width: 96, height: 96, borderRadius: "50%", margin: "0 auto 14px", overflow: "hidden",
      background: `${color}20`, border: `2px solid ${color}50`,
      display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40,
    }}>
      {showPhoto ? (
        <img src={photo} alt="" onError={() => setFailed(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : emoji}
    </div>
  );
}

// رقم واتساب بصيغة دولية: يُزال كل ما عدا الأرقام، و05xxxxxxxx تتحول إلى 9665xxxxxxxx
function waNumber(raw: string): string {
  let n = String(raw || "").replace(/[^0-9]/g, "");
  if (n.startsWith("00")) n = n.slice(2);
  if (n.length === 10 && n.startsWith("0")) n = "966" + n.slice(1);
  return n;
}

// زر «تواصل معي»: يفتح واتساب برسالة جاهزة لصاحب البطاقة
// - قارئ مسجّل في مرحبا: اسمه ورابط بطاقته تُرسل فوراً
// - قارئ غير مسجّل: رسالة مناسبة، وبعد الإرسال تظهر دعوة لإنشاء بطاقته
function ContactMeBtn({ ownerPhone, ownerName, lang, customMessage }: { ownerPhone: string; ownerName?: string; lang: string; customMessage?: string }) {
  const [me, setMe] = useState<{ name: string; link: string } | null>(null);
  const [sent, setSent] = useState(false);

  // نحضّر بيانات القارئ مسبقاً حتى يُفتح واتساب مباشرة عند الضغط (المتصفح يمنع النوافذ بعد انتظار)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user;
        if (!user) return;
        const list = await loadUserIdentities(user.id);
        const mine = list.find((i: any) => i.serialNumber) || list[0];
        if (!mine) return;
        const name = (mine as any).business?.name || (mine as any).name || "";
        let link = "";
        if (mine.serialNumber) {
          const t = await myCardToken(mine.serialNumber);
          link = t
            ? `https://marhabanid.com/?c=${t}`
            : `https://marhabanid.com/?serial=${encodeURIComponent(mine.serialNumber)}`;
        }
        if (alive && link) setMe({ name, link });
      } catch { /* يبقى كزائر */ }
    })();
    return () => { alive = false; };
  }, []);

  const phone = waNumber(ownerPhone);
  if (!phone) return null;

  const send = () => {
    const ar = lang === "ar";
    const greet = ar
      ? `السلام عليكم${ownerName ? " " + ownerName : ""}،`
      : `Hello${ownerName ? " " + ownerName : ""},`;
    const custom = (customMessage || "").trim();
    const text = custom
      ? custom + (me ? (ar ? `\n\nبطاقتي: ${me.link}` : `\n\nMy card: ${me.link}`) : "")
      : me
      ? (ar
          ? `${greet}\nأنا ${me.name || ""}، تعرفت عليك عبر بطاقتك الذكية من مرحبا ويسعدني التواصل معك.\nبطاقتي: ${me.link}`
          : `${greet}\nI'm ${me.name || ""}. I met you through your Marhaba smart card and would love to connect.\nMy card: ${me.link}`)
      : (ar
          ? `${greet}\nتشرّفت بالتعرّف عليك عبر مسح بطاقتك من «مرحبا»، وهذا رقمي للتواصل 🤝`
          : `${greet}\nIt was a pleasure meeting you. I scanned your Marhaba card, and this is my number to stay in touch 🤝`);
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, "_blank");
    setSent(true);
  };

  return (
    <div style={{ marginTop: 12 }}>
      <button
        onClick={send}
        data-stat="contact"
        style={{
          width: "100%", padding: "14px", borderRadius: 12,
          background: "#25D366", border: "none", color: "#fff",
          fontWeight: 800, fontSize: 15, cursor: "pointer", fontFamily: "inherit",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        }}
      >
        💬 {lang === "ar" ? "تواصل معي" : "Contact me"}
      </button>
      {sent && !me && (
        <a
          href="https://welcome.marhabanid.com"
          data-nostat="1"
          style={{
            display: "block", marginTop: 10, padding: "12px", borderRadius: 12, textAlign: "center",
            background: "rgba(201,168,76,0.12)", border: "1px solid rgba(201,168,76,0.35)",
            color: "#c9a84c", fontWeight: 700, fontSize: 13, textDecoration: "none", lineHeight: 1.6,
          }}
        >
          {lang === "ar"
            ? "يمكنك مشاركة روابطك الاجتماعية بإنشاء بطاقتك، اضغط هنا"
            : "You can share your social links with your own card. Tap here"}
        </a>
      )}
    </div>
  );
}

// رابط البطاقة الذي يفتحه القارئ (عند المسح يكون في عنوان الصفحة)
function currentCardUrl(identity?: any): string {
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.get("c") || u.searchParams.get("serial")) return u.origin + "/" + u.search;
    if (identity?.serialNumber) return `${u.origin}/?serial=${encodeURIComponent(identity.serialNumber)}`;
  } catch { /* تجاهل */ }
  return "https://marhabanid.com";
}

// زر «احفظ بطاقتي»: يفتح قائمة المشاركة ليحفظ القارئ الرابط (ملاحظاته، واتساب لنفسه، المفضلة…)، وإلا ينسخ الرابط
function SaveCardBtn({ url, name, lang, compact = false }: { url: string; name?: string; lang: string; compact?: boolean }) {
  const [done, setDone] = useState<"" | "shared" | "copied">("");
  const ar = lang === "ar";
  const act = async () => {
    const title = name ? (ar ? `بطاقة ${name}` : `${name}'s card`) : (ar ? "بطاقة مرحبا" : "Marhaba card");
    try {
      if (navigator.share) {
        await navigator.share({ title, text: title, url });
        setDone("shared");
        setTimeout(() => setDone(""), 2500);
        return;
      }
    } catch {
      return; // أغلق القارئ القائمة
    }
    try {
      await navigator.clipboard.writeText(url);
      setDone("copied");
      setTimeout(() => setDone(""), 2500);
    } catch {
      window.prompt(ar ? "انسخ الرابط واحفظه" : "Copy and keep this link", url);
    }
  };
  if (compact) {
    return (
      <div style={{ marginTop: 14, textAlign: "center" }}>
        <button onClick={act} data-stat="savecard" style={{
          background: "none", border: "none", color: "var(--muted-foreground)", fontSize: 12, textDecoration: "underline",
          cursor: "pointer", fontFamily: "inherit", padding: 6,
        }}>
          {done === "copied" ? (ar ? "✓ تم نسخ رابط البطاقة" : "✓ Card link copied") : (ar ? "🔖 احفظ البطاقة للمتابعة لاحقاً" : "🔖 Save this card for later")}
        </button>
      </div>
    );
  }
  return (
    <div style={{ marginTop: 12 }}>
      <button
        onClick={act}
        data-stat="savecard"
        style={{
          width: "100%", padding: "13px", borderRadius: 12,
          background: done ? "rgba(201,168,76,0.18)" : "rgba(201,168,76,0.10)",
          border: "1px solid rgba(201,168,76,0.45)", color: "#c9a84c",
          fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        }}
      >
        {done === "copied" ? "✓" : "🔖"} {done === "copied"
          ? (ar ? "تم نسخ رابط البطاقة" : "Card link copied")
          : (ar ? "احفظ البطاقة" : "Save this card")}
      </button>
      <div style={{ fontSize: 11, color: "var(--muted-foreground)", textAlign: "center", marginTop: 6, lineHeight: 1.6 }}>
        {ar ? "احفظ الرابط للمتابعة لاحقاً" : "Save the link to follow up later"}
      </div>
    </div>
  );
}

function SaveContactBtn({ onClick, lang }: { onClick: () => void; lang: string }) {
  const [saved, setSaved] = useState(false);
  return (
    <button
      onClick={() => { onClick(); setSaved(true); setTimeout(() => setSaved(false), 2500); }}
      data-stat="save"
      style={{
        width: "100%", padding: "13px", borderRadius: 12, marginTop: 12,
        background: saved ? "rgba(37,211,102,0.15)" : "var(--card)",
        border: `1px solid ${saved ? "#25D366" : "var(--border-color, rgba(255,255,255,0.1))"}`,
        color: saved ? "#25D366" : "var(--text-primary, var(--foreground))",
        fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit",
        display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        transition: "all 0.25s",
      }}
    >
      {saved ? "✓" : "👤"} {saved
        ? (lang === "ar" ? "تم الحفظ!" : "Saved!")
        : (lang === "ar" ? "حفظ جهة الاتصال" : "Save Contact")}
    </button>
  );
}

export default function ReaderView({ mode: defaultMode }: { mode?: ActiveMode }) {
  const { identities, activeIdentityId, setScreen, lang, supabaseUser } = useApp();
  const identity = identities.find((i) => i.id === activeIdentityId) || identities[0];

  // الاعتماد على الوضع النشط المخزن في قاعدة البيانات للهوية، والرجوع للافتراضي عند اللزوم
  const mode: ActiveMode = identity?.activeMode || defaultMode || "business";

  const color = modeColors[mode];
  const appUrl = "https://welcome.marhabanid.com";

  // إحصائيات للمالك: فتح الصفحة والضغطات (الأعمال والفعاليات فقط، لا الطوارئ)
  const statKind = mode === "business" || mode === "events" ? mode : null;
  useEffect(() => {
    if (statKind && identity?.id) trackOpen(statKind, identity.id);
  }, [statKind, identity?.id]);
  const onStatClick = (e: React.MouseEvent) => {
    if (!statKind || !identity?.id) return;
    const el = e.target as HTMLElement;
    if (el.closest("[data-nostat]")) return;
    const tagged = el.closest("[data-stat]");
    if (tagged) {
      trackClick(statKind, identity.id, tagged.getAttribute("data-stat") || "");
      return;
    }
    const m = metricForHref(el.closest("a")?.getAttribute("href"));
    if (m) trackClick(statKind, identity.id, m);
  };

  // يُرسم مباشرة في body (خارج أي حاوية بها transform/overflow) وبارتفاع الشاشة الفعلي
  // حتى يعمل التمرير بالإصبع للأعلى والأسفل على الجوال
  return createPortal(
    <div
      onClickCapture={onStatClick}
      style={{
        position: "fixed",
        top: 0, left: 0, right: 0, bottom: 0,
        height: "100dvh",
        overflowY: "scroll",
        overflowX: "hidden",
        WebkitOverflowScrolling: "touch",
        touchAction: "pan-y",
        overscrollBehavior: "contain",
        background: "var(--background)",
        zIndex: 50,
      }}
    >
      {/* Header bar */}
      <div style={{
        padding: "12px 20px", display: "flex",
        justifyContent: "space-between", alignItems: "center",
        borderBottom: "1px solid var(--border)",
      }}>
        {/* زر الرجوع يظهر فقط للمستخدم المسجل دخول */}
        {supabaseUser ? (
          <button onClick={() => setScreen("home")} style={{
            background: "none", border: "none", color: "var(--muted-foreground)",
            cursor: "pointer", fontSize: 13, display: "flex", alignItems: "center", gap: 6,
            fontFamily: "inherit",
          }}>
            {lang === "ar" ? "→ رجوع" : "← Back"}
          </button>
        ) : (
          <div style={{ width: 60 }} />
        )}
        <img src={marhabaLogo} alt="مرحبا NFC" style={{ width: 40, height: "auto" }} />
        <div style={{
          padding: "4px 12px", borderRadius: 20,
          background: `${color}18`, border: `1px solid ${color}40`,
          color, fontSize: 10, fontWeight: 700, letterSpacing: 1,
        }}>
          {lang === "ar" ? "معاينة" : "PREVIEW"}
        </div>
      </div>

      <div style={{ padding: "0 20px calc(100px + env(safe-area-inset-bottom, 0px))" }}>
        {mode === "emergency" && <EmergencyReader identity={identity} color={color} />}
        {mode === "business" && <BusinessReader identity={identity} color={color} />}
        {mode === "events" && <EventsReader identity={identity} color={color} />}

        {/* CTA — two buttons */}
        <div data-nostat="1" style={{
          marginTop: 32, padding: 24, borderRadius: 18,
          background: "var(--card)", border: "1px solid rgba(201,168,76,0.2)",
          textAlign: "center",
        }}>
          <img src={marhabaLogo} alt="مرحبا NFC" style={{ width: 72, height: "auto", margin: "0 auto 12px", display: "block" }} />
          <div className="gold-gradient" style={{ fontSize: 15, fontWeight: 800, marginBottom: 6 }}>
            {lang === "ar" ? "هل تريد إنشاء هويتك الذكية؟" : "Want to create your smart identity?"}
          </div>
          <p style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 18, lineHeight: 1.6 }}>
            {lang === "ar" ? "تواصل معنا للحصول على الإكسسوار." : "Contact us to get your accessory."}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <a
              href={appUrl}
              style={{
                display: "block", padding: "13px", borderRadius: 12,
                background: "linear-gradient(135deg, #c9a84c, #d4af37)",
                color: "#09090f", fontWeight: 700, fontSize: 14,
                textDecoration: "none", textAlign: "center",
              }}
            >
              {lang === "ar" ? "إنشاء هويتك الذكية" : "Create Your Smart Identity"}
            </a>
            <a
              href={WA_ACCESSORY_LINK}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: "13px", borderRadius: 12,
                background: "#25D366", color: "white",
                fontWeight: 700, fontSize: 14,
                textDecoration: "none", textAlign: "center",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
              {lang === "ar" ? "طلب قطعتك" : "Request Your Accessory"}
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function SOSButton({ contacts, lang }: { contacts: any[]; lang: string }) {
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

  const handleSOS = () => {
    const firstVisible = contacts && contacts.length > 0 ? contacts[0] : null;

    if (!firstVisible) {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 3000);
      return;
    }
    setStatus("loading");
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const mapsUrl = `https://maps.google.com/?q=${latitude},${longitude}`;
        const msg = encodeURIComponent(`🚨 SOS - طلب مساعدة طارئة\nالموقع الحالي: ${mapsUrl}`);
        const phone = firstVisible.phone.replace(/[^0-9+]/g, "");
        window.open(`https://wa.me/${phone}?text=${msg}`, "_blank");
        setStatus("idle");
      },
      () => {
        setStatus("error");
        setTimeout(() => setStatus("idle"), 3000);
      }
    );
  };

  return (
    <button
      onClick={handleSOS}
      style={{
        width: "100%", padding: "14px", borderRadius: 12, marginTop: 16,
        background: status === "loading" ? "rgba(229,62,62,0.3)" : "var(--emergency)",
        border: "none", color: "white", fontWeight: 700, fontSize: 14,
        cursor: "pointer", fontFamily: "inherit",
        display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        animation: status === "loading" ? "pulse 1s infinite" : "none",
      }}
    >
      🆘 {status === "loading"
        ? (lang === "ar" ? "جارٍ تحديد الموقع..." : "Getting location...")
        : status === "error"
        ? (lang === "ar" ? "لا توجد جهة طوارئ ظاهرة" : "No visible emergency contact")
        : (lang === "ar" ? "إرسال الموقع الحالي لجهات الطوارئ (SOS)" : "Send Location to Emergency Contacts (SOS)")}
    </button>
  );
}

function NotifyFamily({ contacts, name, lang, identityId }: { contacts: any[]; name?: string; lang: string; identityId?: string }) {
  const [busy, setBusy] = useState<number | null>(null);
  if (!contacts || contacts.length === 0) return null;

  const send = (c: any, i: number) => {
    setBusy(i);
    const phone = String(c.phone || "").replace(/[^0-9]/g, "");
    const who = name || (lang === "ar" ? "حامل هذه البطاقة" : "the holder of this card");
    const open = (loc?: string, coords?: { lat: number; lng: number }) => {
      reportAlert("found", identityId, coords);
      const base = lang === "ar"
        ? `السلام عليكم، وجدتُ ${who} ومعه بطاقة مرحبا. أرجو التواصل معي.`
        : `Hello, I found ${who} and they have a Marhaba card. Please contact me.`;
      const locLine = loc ? (lang === "ar" ? `\nموقعي الحالي: ${loc}` : `\nMy location: ${loc}`) : "";
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(base + locLine)}`, "_blank");
      setBusy(null);
    };
    if (!navigator.geolocation) { open(); return; }
    // الموقع اختياري: إن لم يوافق من يمسح البطاقة تُرسل الرسالة بدون موقع
    navigator.geolocation.getCurrentPosition(
      (pos) => open(`https://maps.google.com/?q=${pos.coords.latitude},${pos.coords.longitude}`, { lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => open(),
      { timeout: 8000 }
    );
  };

  return (
    <div style={{ marginTop: 16 }}>
      {contacts.map((c: any, i: number) => (
        <button
          key={i}
          onClick={() => send(c, i)}
          disabled={busy !== null}
          style={{
            width: "100%", padding: "14px", borderRadius: 12, marginTop: i === 0 ? 0 : 8,
            background: "#25D366", border: "none", color: "#fff", fontWeight: 700, fontSize: 14,
            cursor: busy !== null ? "wait" : "pointer", fontFamily: "inherit", opacity: busy === i ? 0.7 : 1,
          }}
        >
          💬 {busy === i
            ? (lang === "ar" ? "جارٍ التحضير..." : "Preparing...")
            : contacts.length === 1
            ? (lang === "ar" ? "أبلغ الأهل أنني وجدته" : "Tell the family I found them")
            : (lang === "ar" ? `أبلغ ${c.name || c.relationship || "الأهل"} أنني وجدته` : `Notify ${c.name || c.relationship || "family"}`)}
        </button>
      ))}
      <div style={{ fontSize: 11, color: "var(--muted-foreground)", textAlign: "center", marginTop: 6 }}>
        {lang === "ar"
          ? "تفتح رسالة واتساب جاهزة، ويُضاف موقعك إن سمحت بذلك."
          : "Opens a ready WhatsApp message. Your location is added only if you allow it."}
      </div>
    </div>
  );
}

function LostButton({ identityId, lang }: { identityId?: string; lang: string }) {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const ar = lang === "ar";
  if (!identityId) return null;
  const press = async () => {
    setState("busy");
    const coords = await getCoords();   // الموقع اختياري
    reportAlert("lost", identityId, coords);
    setState("sent");
  };
  if (state === "sent") {
    return (
      <div style={{ marginTop: 12, padding: 16, borderRadius: 14, textAlign: "center", background: "#16a34a22", border: "1px solid #16a34a55", fontWeight: 700, fontSize: 15 }}>
        ✅ {ar ? "تم إبلاغ أهلك. ابقَ في مكانك وسيصلون إليك." : "Your family was notified. Stay where you are."}
      </div>
    );
  }
  return (
    <button
      onClick={press}
      disabled={state === "busy"}
      style={{
        width: "100%", marginTop: 12, padding: "18px", borderRadius: 14, border: "none", cursor: state === "busy" ? "wait" : "pointer",
        background: "#dc2626", color: "#fff", fontWeight: 800, fontSize: 18, fontFamily: "inherit", opacity: state === "busy" ? 0.7 : 1,
      }}
    >
      🆘 {state === "busy" ? (ar ? "جارٍ الإبلاغ..." : "Sending...") : (ar ? "أنا تائه — أبلغ أهلي" : "I'm lost — alert my family")}
    </button>
  );
}

function EmergencyReader({ identity, color }: { identity: any; color: string }) {
  const { lang } = useApp();
  const d = identity?.emergency;
  const noData = lang === "ar" ? "لا توجد بيانات حالياً" : "No data available";
  const vis = d?.visibility || {};
  const displayName = d?.name ? truncateName(d.name) : noData;
  const visibleContacts = d?.emergencyContacts?.filter((c: any) => c.visible !== false) || [];

  // تنبيه تلقائي للأهل عند فتح الصفحة (لا يُرسل إن كان الفاتح هو المالك)
  useEffect(() => {
    if (identity?.id) reportAlert("scan", identity.id);
  }, [identity?.id]);

  return (
    <div className="fade-in">
      <div style={{
        background: `linear-gradient(135deg, ${color}22, ${color}08)`,
        border: `1px solid ${color}30`, borderRadius: 18, padding: 24, margin: "20px 0", textAlign: "center",
      }}>
        <ReaderAvatar photo={d?.photo} emoji="🚨" color={color} />
        <h2 style={{ fontWeight: 800, fontSize: 22, margin: "0 0 4px" }}>{displayName}</h2>
        <div style={{ fontSize: 13, color, fontWeight: 600 }}>
          {lang === "ar" ? "بطاقة الأمان" : "Safety Card"}
        </div>
        {identity?.serialNumber && (
          <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 6 }}>{identity.serialNumber}</div>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
        {!HIDE_SENSITIVE_FIELDS && vis.bloodType !== false && d?.bloodType && (
          <InfoTile icon="🩸" label={lang === "ar" ? "فصيلة الدم" : "Blood Type"} value={d.bloodType} color={color} />
        )}
        {!HIDE_SENSITIVE_FIELDS && vis.birthDate !== false && d?.birthDate && (
          <InfoTile icon="🎂" label={lang === "ar" ? "تاريخ الميلاد" : "Date of Birth"} value={d.birthDate} color={color} />
        )}
      </div>

      {!HIDE_SENSITIVE_FIELDS && vis.conditions !== false && d?.conditions && (
        <InfoCard icon="🏥" label={lang === "ar" ? "الحالات الصحية" : "Medical Conditions"} value={d.conditions} />
      )}
      {!HIDE_SENSITIVE_FIELDS && vis.allergies !== false && d?.allergies && (
        <InfoCard icon="⚠️" label={lang === "ar" ? "الحساسية" : "Allergies"} value={d.allergies} />
      )}
      {!HIDE_SENSITIVE_FIELDS && vis.medications !== false && d?.medications && (
        <InfoCard icon="💊" label={lang === "ar" ? "الأدوية" : "Medications"} value={d.medications} />
      )}
      {!HIDE_SENSITIVE_FIELDS && vis.firstAidInstructions !== false && d?.firstAidInstructions && (
        <InfoCard icon="🩺" label={lang === "ar" ? "الإسعافات الأولية" : "First Aid"} value={d.firstAidInstructions} />
      )}

      {noteLines(d?.contactNotes, lang).length > 0 && (
        <div className="card" style={{ marginTop: 12 }}>
          <div style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 8 }}>
            ℹ️ {lang === "ar" ? "تعليمات للمساعدة" : "Helper instructions"}
          </div>
          {noteLines(d?.contactNotes, lang).map((l, i) => (
            <div key={i} style={{ fontWeight: 600, fontSize: 14, padding: "3px 0" }}>• {l}</div>
          ))}
        </div>
      )}

      <LostButton identityId={identity?.id} lang={lang} />

      {visibleContacts.length > 0 && (
        <div className="card" style={{ marginTop: 12 }}>
          <div style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 12 }}>
            📞 {lang === "ar" ? "جهات اتصال الطوارئ" : "Emergency Contacts"}
          </div>
          {visibleContacts.map((c: any, i: number) => (
            <div key={i} style={{ marginBottom: i < visibleContacts.length - 1 ? 12 : 0 }}>
              <div style={{ fontWeight: 600 }}>{c.name || noData}</div>
              {c.relationship && <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{c.relationship}</div>}
              {/* الرقم لا يظهر مكشوفاً: زر اتصال فقط */}
              <a
                href={`tel:${c.phone}`}
                data-stat="contact"
                style={{
                  display: "block", textAlign: "center", marginTop: 8, padding: "13px", borderRadius: 12,
                  background: color, color: "#fff", fontWeight: 700, fontSize: 15, textDecoration: "none",
                }}
              >
                📞 {visibleContacts.length === 1
                  ? (lang === "ar" ? "اتصل بولي الأمر" : "Call the guardian")
                  : (lang === "ar" ? `اتصل بـ${c.name || c.relationship || "ولي الأمر"}` : `Call ${c.name || c.relationship || "guardian"}`)}
              </a>
            </div>
          ))}
        </div>
      )}

      {!d?.name && !d?.bloodType && (
        <div style={{ textAlign: "center", padding: "24px", color: "var(--muted-foreground)" }}>{noData}</div>
      )}

      <LocationCard locations={d?.locations} />

      <NotifyFamily contacts={visibleContacts} name={d?.name ? truncateName(d.name) : undefined} lang={lang} identityId={identity?.id} />

      {!HIDE_SOS_BUTTON && <SOSButton contacts={visibleContacts} lang={lang} />}

      {/* Save Contact */}
      {d?.name && (
        <SaveContactBtn
          lang={lang}
          onClick={() => downloadVCard({
            name: d.name,
            phone: visibleContacts[0]?.phone,
            note: HIDE_SENSITIVE_FIELDS ? "" : [d.conditions, d.allergies, d.medications].filter(Boolean).join(" | "),
          })}
        />
      )}
    </div>
  );
}

function BusinessReader({ identity, color }: { identity: any; color: string }) {
  const { lang } = useApp();
  const d = identity?.business;
  const noData = lang === "ar" ? "لا توجد بيانات حالياً" : "No data available";

  return (
    <div className="fade-in">
      <div style={{
        background: `linear-gradient(135deg, ${color}22, ${color}08)`,
        border: `1px solid ${color}30`, borderRadius: 18, padding: 24, margin: "20px 0", textAlign: "center",
      }}>
        <ReaderAvatar photo={d?.photo} emoji="💼" color={color} />
        <h2 style={{ fontWeight: 800, fontSize: 22, margin: "0 0 4px" }}>{d?.name || noData}</h2>
        {d?.jobTitle && <div style={{ fontSize: 14, color, fontWeight: 600, marginBottom: 4 }}>{d.jobTitle}</div>}
        {d?.company && <div style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{d.company}</div>}
      </div>

      {(d?.socialLinks as any)?.deliveryConfirm === "1" && identity?.id && (
        <DeliveryConfirm identityId={identity.id} courier={d?.name} company={d?.company} wa={(d?.socialLinks as any)?.deliveryWa} color={color} />
      )}

      {d?.bio && <InfoCard icon="📝" label={lang === "ar" ? "نبذة" : "About"} value={d.bio} />}

      {(d?.phone || d?.email || d?.website || d?.location) && (
        <div className="card" style={{ marginTop: 12 }}>
          {d?.phone && <ContactRow icon="📞" value={d.phone} href={`tel:${d.phone}`} />}
          {d?.email && <ContactRow icon="✉️" value={d.email} href={`mailto:${d.email}`} />}
          {d?.website && <ContactRow icon="🌐" value={d.website} href={d.website} />}
          {d?.location && <ContactRow icon="📍" value={d.location} />}
        </div>
      )}

      {!d?.name && !d?.phone && (
        <div style={{ textAlign: "center", padding: 24, color: "var(--muted-foreground)" }}>{noData}</div>
      )}

      {typeof (d?.socialLinks as any)?.catalog === "string" && /^https:\/\//i.test((d?.socialLinks as any).catalog) && (
        <a
          href={(d?.socialLinks as any).catalog}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            marginTop: 12, padding: "14px", borderRadius: 12,
            background: `${color}18`, color, border: `1.5px solid ${color}55`,
            fontWeight: 800, fontSize: 15, textDecoration: "none",
          }}
        >
          <span style={{ fontSize: 18 }}>📖</span>
          {lang === "ar" ? "تصفّح الكتالوج" : "Browse catalog"}
        </a>
      )}

      {typeof (d?.socialLinks as any)?.googleReview === "string" && /^https:\/\//i.test((d?.socialLinks as any).googleReview) && (
        <a
          href={(d?.socialLinks as any).googleReview}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            marginTop: 12, padding: "14px", borderRadius: 12,
            background: "#fff", color: "#202124", border: "1px solid #dadce0",
            fontWeight: 700, fontSize: 15, textDecoration: "none",
          }}
        >
          <span style={{ fontSize: 18 }}>⭐</span>
          {lang === "ar" ? "قيّمنا على قوقل" : "Rate us on Google"}
        </a>
      )}

      {d?.socialLinks && Object.entries(d.socialLinks).filter(([k, v]) => v && k !== "googleReview" && k !== "catalog" && k !== "deliveryConfirm" && k !== "deliveryWa").length > 0 && (
        <div className="card" style={{ marginTop: 12 }}>
          <div style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 12 }}>
            {lang === "ar" ? "وسائل التواصل الاجتماعي" : "Social Media"}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {Object.entries(d.socialLinks).filter(([k, v]) => v && k !== "googleReview" && k !== "catalog" && k !== "deliveryConfirm" && k !== "deliveryWa").map(([k, v]) => (
              <a key={k} href={String(v)} target="_blank" rel="noopener noreferrer" style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                padding: "6px 14px 6px 8px", borderRadius: 20, fontSize: 12,
                background: `${color}12`, border: `1px solid ${color}30`, color,
                textDecoration: "none", fontWeight: 600,
              }}>
                <SocialIcon k={k} />
                {socialName(k)}
              </a>
            ))}
          </div>
        </div>
      )}

      <LocationCard locations={d?.locations} />

      {/* تواصل معي */}
      {d?.phone && <ContactMeBtn ownerPhone={d.phone} ownerName={d?.name ? truncateName(d.name) : undefined} lang={lang} customMessage={d?.contactMessage} />}

      {/* Save Contact */}
      {d?.name && (
        <SaveContactBtn
          lang={lang}
          onClick={() => downloadVCard({
            name: d.name,
            phone: d.phone,
            email: d.email,
            website: d.website,
            company: d.company,
            jobTitle: d.jobTitle,
            cardUrl: currentCardUrl(identity),
          })}
        />
      )}

      {/* احفظ البطاقة */}
      {d?.name && <SaveCardBtn url={currentCardUrl(identity)} name={truncateName(d.name)} lang={lang} />}
    </div>
  );
}

function EventsReader({ identity, color }: { identity: any; color: string }) {
  const { lang } = useApp();
  const d = identity?.events;
  const hasOffers = (((d?.socialLinks as any)?.promo?.offers || []) as any[]).length > 0;
  const noData = lang === "ar" ? "لا توجد بيانات حالياً" : "No data available";

  const statusLabels: Record<string, { ar: string; en: string }> = {
    sponsor: { ar: "رعاية", en: "Sponsor" },
    participant: { ar: "مشاركة", en: "Participant" },
    visitor: { ar: "زائر", en: "Visitor" },
  };

  return (
    <div className="fade-in">
      <div style={{
        background: `linear-gradient(135deg, ${color}22, ${color}08)`,
        border: `1px solid ${color}30`, borderRadius: 18, padding: 24, margin: "20px 0", textAlign: "center",
      }}>
        <ReaderAvatar photo={d?.photo} emoji="🎪" color={color} />
        <h2 style={{ fontWeight: 800, fontSize: 22, margin: "0 0 4px" }}>{d?.name || noData}</h2>
        {d?.status && (
          <div style={{
            display: "inline-block", padding: "4px 14px", borderRadius: 20, marginTop: 8,
            background: `${color}20`, border: `1px solid ${color}40`, color, fontSize: 13, fontWeight: 700,
          }}>
            {lang === "ar" ? statusLabels[d.status]?.ar : statusLabels[d.status]?.en}
          </div>
        )}
        {(d?.socialLinks as any)?.sponsorName && (
          <div style={{ marginTop: 10, fontSize: 13, color: "var(--muted-foreground)" }}>
            🤝 {lang === "ar" ? "برعاية" : "Sponsored by"} <b style={{ color }}>{(d.socialLinks as any).sponsorName}</b>
          </div>
        )}
      </div>

      {d?.bio && <InfoCard icon="📝" label={lang === "ar" ? "نبذة" : "About"} value={d.bio} />}

      {(d?.eventName || d?.eventLocation) && (
        <div className="card" style={{ marginTop: 12 }}>
          <div style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 8 }}>
            🎪 {lang === "ar" ? "الفعالية" : "Event"}
          </div>
          {d?.eventName && <div style={{ fontWeight: 700, marginBottom: 4 }}>{d.eventName}</div>}
          {d?.eventLocation && <div style={{ fontSize: 13, color: "var(--muted-foreground)" }}>📍 {d.eventLocation}</div>}
          {d?.ticketLink && (
            <a href={d.ticketLink} data-stat="ticket" style={{
              display: "inline-block", marginTop: 10, padding: "7px 16px", borderRadius: 10,
              background: `${color}18`, border: `1px solid ${color}30`, color, fontSize: 13,
              textDecoration: "none", fontWeight: 600,
            }}>
              🎟️ {lang === "ar" ? "التذكرة" : "Ticket"}
            </a>
          )}
        </div>
      )}

      {!d?.name && !d?.eventName && (
        <div style={{ textAlign: "center", padding: 24, color: "var(--muted-foreground)" }}>{noData}</div>
      )}

      <EventLinks d={d} color={color} lang={lang} cardUrl={currentCardUrl(identity)} organizerPhone={identity?.business?.phone} />

      <LocationCard locations={d?.locations} />

      {/* تواصل معي: يستخدم رقم بطاقة الأعمال لنفس الهوية */}
      {identity?.business?.phone && !hasOffers && <ContactMeBtn ownerPhone={identity.business.phone} ownerName={d?.name ? truncateName(d.name) : undefined} lang={lang} customMessage={identity.business.contactMessage} />}

      {/* Save Contact */}
      {d?.name && (
        <SaveContactBtn
          lang={lang}
          onClick={() => downloadVCard({
            name: d.name,
            phone: identity?.business?.phone,
            note: [d.eventName, d.eventLocation, d.status].filter(Boolean).join(" — "),
            cardUrl: currentCardUrl(identity),
          })}
        />
      )}

      {/* احفظ البطاقة */}
      {d?.name && <SaveCardBtn url={currentCardUrl(identity)} name={truncateName(d.name)} lang={lang} compact />}
    </div>
  );
}

function InfoTile({ icon, label, value, color }: { icon: string; label: string; value: string; color: string }) {
  return (
    <div style={{
      background: "var(--card-elevated)", borderRadius: 14, padding: "14px",
      border: `1px solid ${color}20`, textAlign: "center",
    }}>
      <div style={{ fontSize: 24, marginBottom: 6 }}>{icon}</div>
      <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginBottom: 4 }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: 16, color }}>{value}</div>
    </div>
  );
}

function InfoCard({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="card" style={{ marginTop: 12 }}>
      <div style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 6 }}>{icon} {label}</div>
      <div style={{ fontSize: 14, lineHeight: 1.6 }}>{value}</div>
    </div>
  );
}

function ContactRow({ icon, value, href }: { icon: string; value: string; href?: string }) {
  const content = (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0" }}>
      <span style={{ fontSize: 16 }}>{icon}</span>
      <span style={{ fontSize: 14 }}>{value}</span>
    </div>
  );
  return href ? (
    <a href={href} style={{ textDecoration: "none", color: "var(--foreground)", display: "block" }}>{content}</a>
  ) : content;
}

const EVENT_LINKS: { key: string; icon: string; ar: string; en: string }[] = [
  { key: "works",   icon: "🖼️", ar: "معرض الأعمال",   en: "Portfolio" },
  { key: "catalog", icon: "📖", ar: "تصفّح الكتالوج", en: "Browse catalog" },
];
const SOCIAL_KEYS = ["instagram", "tiktok", "facebook", "snapchat", "twitter", "youtube", "linkedin", "whatsapp", "website"];

function EventLinks({ d, color, lang, cardUrl, organizerPhone }: { d: any; color: string; lang: string; cardUrl: string; organizerPhone?: string }) {
  const sl = (d?.socialLinks || {}) as Record<string, any>;
  const [copied, setCopied] = useState(false);
  const offers = (sl?.promo?.offers || []) as { title: string; how?: string }[];
  const gift: GiftPublic | null = offers.length
    ? { serial: "", status: "linked", gift_title: null, gift_url: null, gift_catalog: null, gift_items: null, gift_promo: { offers } }
    : null;
  const ar = lang === "ar";
  const title = d?.eventName || d?.name || "";
  const ok = (k: string) => typeof sl[k] === "string" && /^https:\/\//i.test(sl[k]);

  const shareEvent = async () => {
    const text = ar ? `ندعوك لحضور ${title} 🎪` : `Join us at ${title} 🎪`;
    try {
      if (navigator.share) { await navigator.share({ title: text, text, url: cardUrl }); return; }
    } catch { return; }
    try { await navigator.clipboard.writeText(cardUrl); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { window.prompt(ar ? "انسخ الرابط وشاركه" : "Copy link", cardUrl); }
  };

  // رابط تقويم قوقل ليوم كامل
  const calUrl = (() => {
    const dt = sl.eventDate;
    if (!dt || !/^\d{4}-\d{2}-\d{2}$/.test(dt)) return "";
    const start = dt.replace(/-/g, "");
    const n = new Date(dt + "T00:00:00Z"); n.setUTCDate(n.getUTCDate() + 1);
    const end = n.toISOString().slice(0, 10).replace(/-/g, "");
    return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      `&text=${encodeURIComponent(title)}&dates=${start}/${end}` +
      `&details=${encodeURIComponent(cardUrl)}` + (d?.eventLocation ? `&location=${encodeURIComponent(d.eventLocation)}` : "");
  })();

  const btn = (bg: string, fg: string, border: string): React.CSSProperties => ({
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", boxSizing: "border-box",
    marginTop: 12, padding: "14px", borderRadius: 12, background: bg, color: fg, border,
    fontWeight: 800, fontSize: 15, textDecoration: "none", cursor: "pointer", fontFamily: "inherit",
  });

  const socials = SOCIAL_KEYS.filter(ok);

  return (
    <>
      {/* 1) السحوبات والعروض: المشاركة والتواصل مع المنظم داخل كل عرض */}
      {gift && (
        <div className="card" style={{ marginTop: 12, textAlign: "center" }}>
          <GiftContent gift={gift} link={cardUrl} waTo={waNumber(organizerPhone || "")} />
        </div>
      )}

      {/* 2) الروابط */}
      {EVENT_LINKS.filter((l) => ok(l.key)).map((l) => (
        <a key={l.key} href={sl[l.key]} target="_blank" rel="noopener noreferrer" style={btn(`${color}18`, color, `1.5px solid ${color}55`)}>
          <span style={{ fontSize: 18 }}>{l.icon}</span>{ar ? l.ar : l.en}
        </a>
      ))}

      {ok("googleReview") && (
        <a href={sl.googleReview} target="_blank" rel="noopener noreferrer" style={btn("#fff", "#202124", "1px solid #dadce0")}>
          <span style={{ fontSize: 18 }}>⭐</span>{ar ? "قيّمنا على قوقل" : "Rate us on Google"}
        </a>
      )}

      {socials.length > 0 && (
        <div className="card" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {socials.map((k) => (
              <a key={k} href={sl[k]} target="_blank" rel="noopener noreferrer" style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                padding: "6px 14px 6px 8px", borderRadius: 20, fontSize: 12,
                background: `${color}12`, border: `1px solid ${color}30`, color,
                textDecoration: "none", fontWeight: 600,
              }}>
                <SocialIcon k={k} />
                {socialName(k)}
              </a>
            ))}
          </div>
        </div>
      )}

      {calUrl && (
        <a href={calUrl} target="_blank" rel="noopener noreferrer" style={btn(`${color}18`, color, `1.5px solid ${color}55`)}>
          <span style={{ fontSize: 18 }}>📅</span>{ar ? "أضف للتقويم" : "Add to calendar"}
        </a>
      )}

      {/* مشاركة الفعالية: تظهر فقط إن لم توجد عروض (زر «شارك الآن» في العرض يغني عنها) */}
      {!gift && (
        <button type="button" onClick={shareEvent} style={btn(color, "#000", "0")}>
          <span style={{ fontSize: 18 }}>↗</span>
          {copied ? (ar ? "تم نسخ الرابط ✓" : "Link copied ✓") : (ar ? "شارك الفعالية مع صديق" : "Share event with a friend")}
        </button>
      )}
    </>
  );
}
