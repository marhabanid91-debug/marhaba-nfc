import { useApp } from "../context/AppContext";

export default function PrivacyPolicyScreen() {
  const { lang, setScreen, prevScreen } = useApp();
  const isAr = lang === "ar";

  const goBack = () => setScreen(prevScreen === "privacy-policy" ? "auth" : prevScreen);

  return (
    <div className="screen fade-in">
      <div style={{ padding: "0 0 20px" }}>
        {/* Header */}
        <div style={{
          position: "sticky", top: 0, zIndex: 10,
          background: "var(--background)",
          padding: "16px 20px 14px",
          borderBottom: "1px solid var(--border)",
          display: "flex", alignItems: "center", gap: 12,
        }}>
          <button
            onClick={goBack}
            style={{
              background: "var(--card-elevated)", border: "1px solid var(--border-strong)",
              borderRadius: 10, width: 36, height: 36, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "var(--foreground)", fontSize: 16,
            }}
          >
            {isAr ? "→" : "←"}
          </button>
          <h1 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
            {isAr ? "سياسة الخصوصية والشروط" : "Privacy Policy & Terms"}
          </h1>
        </div>

        <div style={{ padding: "20px 20px 0" }}>
          {/* Last updated */}
          <div style={{
            fontSize: 12, color: "var(--muted-foreground)",
            marginBottom: 24, display: "flex", alignItems: "center", gap: 6,
          }}>
            📅 {isAr ? "آخر تحديث: 13 ديسمبر 2026" : "Last updated: December 13, 2026"}
          </div>

          {isAr ? <ContentAr /> : <ContentEn />}
        </div>
      </div>
    </div>
  );
}

function ContentAr() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Intro text="مرحباً NFC مشروع قيد التأسيس. نوضّح هنا بإيجاز ما نجمعه من بيانات ولماذا، ومن يمكنه رؤيتها، وكيف تتحكم بها." />

      <Section num="1" title="البيانات التي نجمعها">
        <p>نجمع الحدّ الأدنى اللازم لعمل بطاقتك:</p>
        <ul>
          <li><strong>الحساب:</strong> الاسم والبريد الإلكتروني ورقم الجوال.</li>
          <li><strong>بيانات البطاقة التي تدخلها بنفسك:</strong> مثل المسمى وروابط التواصل وأرقام الطوارئ والصور الاختيارية.</li>
          <li><strong>بيانات تقنية محدودة:</strong> معرّف عشوائي للجهاز لإحصاءات الاستخدام المجهولة، ومحاولات التفعيل لحماية البطاقات من التخمين، وموقع الجهاز فقط عند إرسال بلاغ «أنا تائه».</li>
        </ul>
        <p>لا نطلب حالياً أي بيانات صحية. ننصحك بعدم كتابة معلومات صحية في الحقول النصية الحرة.</p>
      </Section>

      <Section num="2" title="من يرى بياناتك؟">
        <p>من يمسح بطاقتك يرى فقط الحقول التي أظهرتها حسب الوضع النشط (الطوارئ، المهني، الفعاليات).</p>
        <p>تملك إخفاء أو إظهار أي حقل وتبديل الوضع في أي وقت.</p>
        <p>لا نبيع بياناتك. ولا نشاركها مع أي طرف إلا مزوّدي الاستضافة اللازمين لتشغيل الخدمة.</p>
      </Section>

      <Section num="3" title="الاستضافة والأمان">
        <p>تُحفظ البيانات لدى مزوّدي خدمة سحابية (Supabase في طوكيو، اليابان، وCloudflare لتشغيل الموقع)، وتُنقل عبر اتصال مشفّر. نطبّق ضوابط وصول معقولة، ولا يوجد نظام آمن بشكل مطلق.</p>
      </Section>

      <Section num="4" title="الأطفال والفئات الخاصة">
        <p>تقع مسؤولية إدارة بيانات الأطفال وذوي الاحتياجات الخاصة على ولي الأمر أو الوصي القانوني، وله التحكم الكامل في ما يظهر منها.</p>
      </Section>

      <Section num="5" title="حقوقك والحذف">
        <p>يمكنك تعديل بياناتك أو إخفاءها في أي وقت، أو طلب «حذف الحساب نهائياً» لمسحها من خوادمنا.</p>
        <p>لأي طلب يخص بياناتك تواصل معنا وسنرد خلال 30 يوماً.</p>
      </Section>

      <Section num="6" title="إخلاء المسؤولية">
        <p>المنصة وسيط تقني لعرض بياناتك؛ ولا تتحمل مسؤولية أخطاء الإدخال أو تأخر الاستجابة أو العناية الطبية البديلة.</p>
        <p>في حال فقدان البطاقة، يتحمل المستخدم مسؤولية تعطيلها فوراً عبر حسابه.</p>
      </Section>

      <Section num="7" title="الإكسسوارات">
        <p>الإكسسوارات مقاومة للماء والاستخدام اليومي الطبيعي، ولا تتحمل المنصة تلف القطعة الناتج عن سوء الاستخدام الشديد أو درجات الحرارة العالية جدًا.</p>
      </Section>

      <div style={{
        background: "rgba(201,168,76,0.08)", border: "1px solid rgba(201,168,76,0.2)",
        borderRadius: 14, padding: "16px 18px",
      }}>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>📬 تواصل معنا</div>
        <div style={{ fontSize: 13, color: "var(--muted-foreground)", lineHeight: 1.8, marginBottom: 12 }}>
          البريد الإلكتروني: info@marhabanid.com
        </div>
        <a
          href={"https://wa.me/966500816798?text=" + encodeURIComponent("مرحباً، أتواصل معكم بخصوص منصة Marhaba NFC")}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            padding: "11px 14px", borderRadius: 10,
            background: "#25D366", color: "white",
            fontWeight: 700, fontSize: 13, textDecoration: "none",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
          تواصل عبر واتساب — +966 500 816 798
        </a>
      </div>
    </div>
  );
}

function ContentEn() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Intro text="Marhaba NFC is a project under establishment. Here is a brief explanation of what data we collect and why, who can see it, and how you control it." />

      <Section num="1" title="Data We Collect">
        <p>We collect the minimum needed for your card to work:</p>
        <ul>
          <li><strong>Account:</strong> name, email and phone number.</li>
          <li><strong>Card data you enter yourself:</strong> such as title, contact links, emergency numbers and optional photos.</li>
          <li><strong>Limited technical data:</strong> a random device ID for anonymous usage statistics, activation attempts to protect cards from guessing, and device location only when a "I'm lost" alert is sent.</li>
        </ul>
        <p>We do not currently request any health data. Please avoid writing health information in free-text fields.</p>
      </Section>

      <Section num="2" title="Who Sees Your Data">
        <p>Whoever scans your card sees only the fields you made visible for the active mode (Emergency, Professional, Events).</p>
        <p>You can hide or show any field and switch modes at any time.</p>
        <p>We do not sell your data, and share it with no one except the hosting providers needed to run the service.</p>
      </Section>

      <Section num="3" title="Hosting & Security">
        <p>Data is stored with cloud providers (Supabase in Tokyo, Japan, and Cloudflare to serve the site) and transmitted over encrypted connections. We apply reasonable access controls; no system is absolutely secure.</p>
      </Section>

      <Section num="4" title="Children & Special Categories">
        <p>Managing data of children and people with special needs is the responsibility of the parent or legal guardian, who has full control over what is shown.</p>
      </Section>

      <Section num="5" title="Your Rights & Deletion">
        <p>You can edit or hide your data at any time, or request "permanent account deletion" to erase it from our servers.</p>
        <p>For any request about your data, contact us and we will reply within 30 days.</p>
      </Section>

      <Section num="6" title="Disclaimer">
        <p>The platform is a technical intermediary for displaying your data; it bears no responsibility for input errors, response delays, or alternative medical care.</p>
        <p>If the card is lost, the user is responsible for deactivating it immediately through the account.</p>
      </Section>

      <Section num="7" title="Accessories">
        <p>Accessories are water-resistant and suitable for normal daily use. The platform is not responsible for damage resulting from severe misuse or extremely high temperatures.</p>
      </Section>

      <div style={{
        background: "rgba(201,168,76,0.08)", border: "1px solid rgba(201,168,76,0.2)",
        borderRadius: 14, padding: "16px 18px",
      }}>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>📬 Contact Us</div>
        <div style={{ fontSize: 13, color: "var(--muted-foreground)", lineHeight: 1.8, marginBottom: 12 }}>
          Email: info@marhabanid.com
        </div>
        <a
          href={"https://wa.me/966500816798?text=" + encodeURIComponent("Hello, I'm contacting you regarding Marhaba NFC platform")}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            padding: "11px 14px", borderRadius: 10,
            background: "#25D366", color: "white",
            fontWeight: 700, fontSize: 13, textDecoration: "none",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
          WhatsApp — +966 500 816 798
        </a>
      </div>
    </div>
  );
}

function Intro({ text }: { text: string }) {
  return (
    <p style={{
      fontSize: 14, lineHeight: 1.8, color: "var(--foreground)",
      background: "var(--card)", padding: "14px 16px", borderRadius: 12,
      border: "1px solid var(--border)",
    }}>
      {text}
    </p>
  );
}

function Section({ num, title, children }: { num: string; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{
        display: "flex", alignItems: "center", gap: 10, marginBottom: 10,
      }}>
        <div style={{
          width: 26, height: 26, borderRadius: 8, flexShrink: 0,
          background: "rgba(201,168,76,0.15)", border: "1px solid rgba(201,168,76,0.3)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 12, fontWeight: 800, color: "var(--primary)",
        }}>
          {num}
        </div>
        <h3 style={{ fontWeight: 700, fontSize: 15, margin: 0 }}>{title}</h3>
      </div>
      <div style={{
        fontSize: 13, lineHeight: 1.9, color: "var(--muted-foreground)",
        paddingInlineStart: 36,
      }}>
        {children}
      </div>
    </div>
  );
}

