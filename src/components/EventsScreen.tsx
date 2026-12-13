import StatsBox from "./StatsBox";
import { useDraftState, clearDraft } from "../lib/draft";
import FlowHeader, { useFlow } from "./FlowHeader";
import { useState, useRef, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { EventStatus, SocialLinks, LocationItem } from "../types";
import { LocationFields, cleanLocations } from "./LocationFields";
import { SocialIcon } from "./SocialIcon";
import { saveEventsData, uploadIdentityPhoto } from "../lib/db";

const socialPlatforms: { key: keyof SocialLinks; label: string; icon: string; prefix: string; placeholder: string }[] = [
  { key: "googleReview", label: "تقييم قوقل", icon: "⭐", prefix: "https://", placeholder: "رابط تقييم قوقل: https://g.page/r/…/review" },
  { key: "works", label: "معرض الأعمال", icon: "🖼️", prefix: "https://", placeholder: "رابط معرض الأعمال: https://…" },
  { key: "catalog", label: "الكتالوج", icon: "📖", prefix: "https://", placeholder: "رابط الكتالوج: https://…" },
  { key: "instagram", label: "Instagram", icon: "📸", prefix: "https://instagram.com/", placeholder: "https://instagram.com/username" },
  { key: "tiktok",    label: "TikTok",    icon: "🎵", prefix: "https://tiktok.com/@",   placeholder: "https://tiktok.com/@username" },
  { key: "facebook",  label: "Facebook",  icon: "👥", prefix: "https://facebook.com/",  placeholder: "https://facebook.com/username" },
  { key: "snapchat",  label: "Snapchat",  icon: "👻", prefix: "https://snapchat.com/add/", placeholder: "https://snapchat.com/add/username" },
  { key: "twitter",   label: "X (Twitter)", icon: "🐦", prefix: "https://x.com/",       placeholder: "https://x.com/username" },
  { key: "youtube",   label: "YouTube",   icon: "▶️", prefix: "https://youtube.com/@",  placeholder: "https://youtube.com/@channel" },
  { key: "linkedin",  label: "LinkedIn",  icon: "💼", prefix: "https://linkedin.com/in/", placeholder: "https://linkedin.com/in/username" },
  { key: "whatsapp",  label: "WhatsApp",  icon: "💬", prefix: "https://wa.me/",         placeholder: "https://wa.me/966500000000" },
  { key: "website",   label: "Website",   icon: "🌐", prefix: "https://",               placeholder: "https://yoursite.com" },
];

function normaliseUrl(raw: string, prefix: string): string {
  const v = raw.trim();
  if (!v) return "";
  if (v.startsWith("http://") || v.startsWith("https://")) return v;
  return `${prefix}${v.replace(/^@/, "")}`;
}

export default function EventsScreen() {
  const { t, lang, identities, setIdentities, activeIdentityId, setScreen, supabaseUser } = useApp();
  const { creating, after, finish } = useFlow();
  const identity = identities.find((i) => i.id === activeIdentityId) || identities[0];
  const data = identity?.events;

  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string>(data?.photo || "");
  useEffect(() => { if (form.photo && !photoPreview) setPhotoPreview(form.photo); }, []);
  const [uploadError, setUploadError] = useState("");

  const dk = `${identity?.id || "x"}:events`;
  const [form, setForm] = useDraftState(`${dk}:form`, {
    name: data?.name || "",
    photo: data?.photo || "",
    bio: data?.bio || "",
    eventName: data?.eventName || "",
    eventLocation: data?.eventLocation || "",
    status: data?.status || ("" as EventStatus),
    ticketLink: data?.ticketLink || "",
  });
  const [socialLinks, setSocialLinks] = useDraftState<SocialLinks>(`${dk}:social`, data?.socialLinks || {});
  const [locations, setLocations] = useDraftState<LocationItem[]>(`${dk}:loc`, data?.locations || []);
  const [saved, setSaved] = useState(false);
  const [offers, setOffers] = useDraftState<{ title: string; how?: string }[]>(`${dk}:offers`, data?.socialLinks?.promo?.offers || []);
  const setOffer = (i: number, patch: Partial<{ title: string; how: string }>) =>
    setOffers((prev) => prev.map((o, k) => (k === i ? { ...o, ...patch } : o)));

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const localUrl = URL.createObjectURL(file);
    setPhotoPreview(localUrl);
    setUploadError("");

    if (supabaseUser && identity?.id) {
      setPhotoUploading(true);
      try {
        const url = await uploadIdentityPhoto(supabaseUser.id, identity.id, "events", file);
        if (url) {
          setForm((f) => ({ ...f, photo: url }));
          setPhotoPreview(url);
        } else {
          setUploadError(lang === "ar" ? "فشل رفع الصورة" : "Photo upload failed");
        }
      } finally {
        setPhotoUploading(false);
      }
    } else {
      setForm((f) => ({ ...f, photo: localUrl }));
    }
    e.target.value = "";
  };

  const save = () => {
    // نُبقي البيانات الاجتماعية القديمة مخزّنة (لا تُعرض) حتى لا تضيع
    const normLinks: SocialLinks = { ...(data?.socialLinks || {}) };
    for (const p of socialPlatforms) {
      delete (normLinks as any)[p.key];
      const raw = (socialLinks as any)[p.key] || "";
      if (raw) (normLinks as any)[p.key] = normaliseUrl(raw, p.prefix);
    }
    delete (normLinks as any).giftSerial;
    const cleanOffers = offers
      .map((o) => ({ title: (o.title || "").trim(), how: (o.how || "").trim() }))
      .filter((o) => o.title || o.how);
    if (cleanOffers.length) normLinks.promo = { offers: cleanOffers }; else delete normLinks.promo;
    const sp = (socialLinks.sponsorName || "").trim();
    if (sp) normLinks.sponsorName = sp; else delete normLinks.sponsorName;
    if (socialLinks.eventDate) normLinks.eventDate = socialLinks.eventDate; else delete normLinks.eventDate;
    const updatedEvents = { ...form, socialLinks: normLinks, locations: cleanLocations(locations) };
    setIdentities(identities.map((id) =>
      id.id === identity?.id ? { ...id, events: updatedEvents } : id
    ));
    if (identity?.id && supabaseUser) {
      saveEventsData(identity.id, updatedEvents).catch(() => {});
    }
    setSocialLinks(normLinks);
    ["form", "social", "loc", "offers"].forEach((k) => clearDraft(`${dk}:${k}`));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const identityName = identity?.emergency.name || identity?.business.name || identity?.events.name || (lang === "ar" ? "هوية جديدة" : "New Identity");

  const statusOptions: { value: EventStatus; labelAr: string; labelEn: string }[] = [
    { value: "sponsor",     labelAr: "رعاية",  labelEn: "Sponsor" },
    { value: "participant", labelAr: "مشاركة", labelEn: "Participant" },
    { value: "visitor",     labelAr: "زائر",   labelEn: "Visitor" },
  ];

  return (
    <div className="screen fade-in">
      <div style={{ padding: "24px 20px 0" }}>
        <FlowHeader current="events" />
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 12,
            background: "rgba(155,89,182,0.15)",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20,
          }}>🎪</div>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>{t("eventsData")}</h1>
            <p style={{ fontSize: 12, color: "var(--muted-foreground)", margin: 0 }}>{identityName}</p>
          </div>
        </div>

        {identity?.id && <StatsBox kind="events" target={identity.id} />}

        {saved && (
          <div style={{
            background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)",
            borderRadius: 10, padding: "10px 14px", color: "#22c55e", fontSize: 13, marginBottom: 16,
          }}>
            ✓ {lang === "ar" ? "تم الحفظ بنجاح" : "Saved successfully"}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Photo upload */}
          <div>
            <label style={{ fontSize: 13, color: "var(--muted-foreground)", display: "block", marginBottom: 6 }}>{t("photo")}</label>
            <input ref={photoInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handlePhotoChange} />
            <div
              onClick={() => photoInputRef.current?.click()}
              style={{
                display: "flex", alignItems: "center", gap: 14, padding: 14,
                background: "var(--card-elevated)", borderRadius: 12, border: "1px solid var(--border-strong)",
                cursor: photoUploading ? "wait" : "pointer",
              }}
            >
              <div style={{
                width: 56, height: 56, borderRadius: "50%",
                background: "rgba(155,89,182,0.12)",
                border: "1.5px dashed rgba(155,89,182,0.4)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 24, flexShrink: 0, overflow: "hidden",
              }}>
                {photoUploading ? (
                  <div style={{ width: 22, height: 22, borderRadius: "50%", border: "2px solid rgba(155,89,182,0.3)", borderTopColor: "#9b59b6", animation: "spin 0.7s linear infinite" }} />
                ) : photoPreview ? (
                  <img src={photoPreview} alt="preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : "👤"}
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  {photoUploading
                    ? (lang === "ar" ? "جارٍ الرفع..." : "Uploading…")
                    : photoPreview
                      ? (lang === "ar" ? "تغيير الصورة" : "Change photo")
                      : (lang === "ar" ? "اختر صورة" : "Choose photo")}
                </div>
                <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 2 }}>
                  {lang === "ar" ? "JPG أو PNG — حجم أقصى 5MB" : "JPG or PNG — max 5 MB"}
                </div>
              </div>
            </div>
            {uploadError && <p style={{ color: "var(--emergency)", fontSize: 12, marginTop: 6 }}>⚠ {uploadError}</p>}
          </div>

          <F label={t("name")} value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder={t("enterName")} />
          <F label={t("bio")} value={form.bio} onChange={(v) => setForm({ ...form, bio: v })} placeholder={t("enterBio")} multiline optional />
          <F label={t("eventName")} value={form.eventName} onChange={(v) => setForm({ ...form, eventName: v })} placeholder={t("enterEventName")} />
          <F label={t("eventLocation")} value={form.eventLocation} onChange={(v) => setForm({ ...form, eventLocation: v })} placeholder={t("enterEventLocation")} optional />

          {/* Status chips */}
          <div>
            <label style={{ fontSize: 13, color: "var(--muted-foreground)", display: "block", marginBottom: 8 }}>{t("eventStatus")}</label>
            <div style={{ display: "flex", gap: 8 }}>
              {statusOptions.map((s) => (
                <button
                  key={s.value}
                  onClick={() => setForm({ ...form, status: form.status === s.value ? "" : s.value })}
                  style={{
                    flex: 1, padding: "10px 4px", borderRadius: 10,
                    border: `1px solid ${form.status === s.value ? "rgba(155,89,182,0.5)" : "var(--border-strong)"}`,
                    background: form.status === s.value ? "rgba(155,89,182,0.15)" : "var(--card-elevated)",
                    color: form.status === s.value ? "var(--events)" : "var(--muted-foreground)",
                    fontSize: 13, fontWeight: form.status === s.value ? 600 : 400,
                    cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  {lang === "ar" ? s.labelAr : s.labelEn}
                </button>
              ))}
            </div>
          </div>

          <F label={t("ticketLink")} value={form.ticketLink} onChange={(v) => setForm({ ...form, ticketLink: v })} placeholder="https://tickets.com/event" type="url" optional />

          {/* المواقع (حتى 3) */}
          <LocationFields value={locations} onChange={setLocations} />

          {/* موعد الفعالية والراعي */}
          <div>
            <label style={{ fontSize: 13, color: "var(--muted-foreground)", display: "block", marginBottom: 6 }}>
              📅 {lang === "ar" ? "تاريخ الفعالية" : "Event date"} <span style={{ fontSize: 11, opacity: 0.6 }}>— {lang === "ar" ? "اختياري، يُظهر زر «أضف للتقويم»" : "Optional"}</span>
            </label>
            <input type="date" value={socialLinks.eventDate || ""} onChange={(e) => setSocialLinks({ ...socialLinks, eventDate: e.target.value })} style={{ direction: "ltr" }} />
          </div>
          <F label={lang === "ar" ? "برعاية" : "Sponsored by"} value={socialLinks.sponsorName || ""} onChange={(v) => setSocialLinks({ ...socialLinks, sponsorName: v })} placeholder={lang === "ar" ? "اسم الراعي (يظهر أعلى البطاقة)" : "Sponsor name"} optional />

          {/* Social links */}
          <div>
            <label style={{ fontSize: 13, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>
              {t("socialLinks")} <span style={{ fontSize: 11, opacity: 0.6 }}>— {lang === "ar" ? "اختياري" : "Optional"}</span>
            </label>
            <p style={{ fontSize: 12, color: "var(--muted-foreground)", marginBottom: 10 }}>
              {lang === "ar" ? "أدخل الرابط كاملاً أو اسم المستخدم فقط" : "Enter the full URL or just the username"}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {socialPlatforms.map((p) => (
                <div key={p.key} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ width: 28, textAlign: "center", fontSize: 18, flexShrink: 0, display: "inline-flex", justifyContent: "center" }}>{p.key === "googleReview" || p.key === "catalog" || p.key === "works" ? p.icon : <SocialIcon k={p.key} size={26} />}</span>
                  <input
                    type="url"
                    inputMode="url"
                    value={(socialLinks as any)[p.key] || ""}
                    onChange={(e) => setSocialLinks({ ...socialLinks, [p.key]: e.target.value })}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v) setSocialLinks((prev) => ({ ...prev, [p.key]: normaliseUrl(v, p.prefix) }));
                    }}
                    placeholder={p.placeholder}
                    style={{ flex: 1, direction: "ltr" }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* العروض والسحوبات: تُنشأ هنا وتظهر في بطاقة الفعالية نفسها */}
          <div>
            <label style={{ fontSize: 13, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>
              🎉 {lang === "ar" ? "العروض والسحوبات" : "Offers & draws"} <span style={{ fontSize: 11, opacity: 0.6 }}>— {lang === "ar" ? "اختياري" : "Optional"}</span>
            </label>
            <p style={{ fontSize: 12, color: "var(--muted-foreground)", marginBottom: 8, lineHeight: 1.7 }}>
              {lang === "ar" ? "تنشئها هنا وتظهر بنفس رابط البطاقة، لكل عرض زر «شارك الآن» وزر «تواصل فوري عبر واتساب»." : "Created here and shown on the same card link."}
            </p>
            {offers.map((o, i) => (
              <div key={i} style={{ border: "1px dashed var(--border-strong)", borderRadius: 10, padding: 10, marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{lang === "ar" ? `عرض ${i + 1}` : `Offer ${i + 1}`}</span>
                  <button type="button" onClick={() => setOffers((prev) => prev.filter((_, k) => k !== i))}
                    style={{ background: "none", border: "none", color: "var(--muted-foreground)", cursor: "pointer", fontSize: 16 }} aria-label="حذف">✕</button>
                </div>
                <input
                  value={o.title}
                  onChange={(e) => setOffer(i, { title: e.target.value })}
                  placeholder={lang === "ar" ? "عنوان العرض أو السحب (مثال: سحب على جوال)" : "Offer or draw title"}
                  maxLength={80}
                  style={{ marginBottom: 6 }}
                />
                <textarea
                  value={o.how || ""}
                  onChange={(e) => setOffer(i, { how: e.target.value })}
                  placeholder={lang === "ar" ? "طريقة المشاركة (مثال: تابعنا وشارك المنشور وعلّم ٣ من أصدقائك)" : "How to join"}
                  maxLength={600}
                  rows={3}
                  style={{ resize: "vertical" }}
                />
              </div>
            ))}
            {offers.length < 20 && (
              <button type="button" onClick={() => setOffers((prev) => [...prev, { title: "", how: "" }])}
                style={{ width: "100%", padding: 9, borderRadius: 10, cursor: "pointer", fontFamily: "inherit",
                  background: "transparent", border: "1px dashed var(--primary)", color: "var(--primary)", fontWeight: 600 }}>
                ➕ {lang === "ar" ? "إضافة عرض أو سحب" : "Add offer or draw"}
              </button>
            )}
          </div>
        </div>

        <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 10, paddingBottom: 20 }}>
          <button className="btn-primary" onClick={() => { save(); after("done", "events"); }}>{creating ? (lang === "ar" ? "حفظ وإنهاء ✓" : "Save & finish ✓") : (lang === "ar" ? "حفظ ورجوع" : "Save & back")}</button>
          {creating && <button className="btn-ghost" onClick={() => after("done", "events")}>{lang === "ar" ? "تخطّي" : "Skip"}</button>}
        </div>
      </div>
    </div>
  );
}

function F({ label, value, onChange, placeholder, multiline, optional, type }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; multiline?: boolean; optional?: boolean; type?: string;
}) {
  const { lang } = useApp();
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <label style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{label}</label>
        {optional && <span style={{ fontSize: 11, color: "var(--muted-foreground)", opacity: 0.6 }}>{lang === "ar" ? "اختياري" : "Optional"}</span>}
      </div>
      {multiline ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={3} style={{ resize: "none" }} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type={type || "text"} />
      )}
    </div>
  );
}
