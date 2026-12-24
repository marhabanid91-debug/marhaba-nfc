import { supabase } from "./supabase";

// ميزات الهدية التي يمكن للمالكة إظهارها أو إخفاءها عن القارئ.
// لإضافة ميزة جديدة لاحقاً: أضيفي سطراً هنا فقط، ثم أخفي بياناتها في العرض العام (gift_public) إن لزم.
export interface GiftFeature { key: string; icon: string; label: string; hint: string }

export const GIFT_FEATURES: GiftFeature[] = [
  { key: "media",   icon: "🖼", label: "المعرض",            hint: "الصور والفيديوهات والروابط" },
  { key: "catalog", icon: "📖", label: "الكتالوج",          hint: "زر «تصفح الكتالوج»" },
  { key: "offers",  icon: "🎉", label: "العروض والسحوبات",   hint: "بطاقات العروض وأزرار المشاركة" },
  { key: "follow",  icon: "💛", label: "المتابعة",          hint: "زر «تابع المُهدي»" },
  { key: "goals",   icon: "🎯", label: "لوحة الأهداف",       hint: "صورة وعنوان اللوحة (الأهداف نفسها خاصة بك دائماً)" },
];

/** الميزات المخفية حالياً لهذه الهدية؛ يعيد null عند تعذّر القراءة (قبل تشغيل ملف SQL) */
export async function loadHidden(serial: string): Promise<string[] | null> {
  try {
    const { data, error } = await supabase.from("gift_public").select("gift_hidden").ilike("serial", serial.trim()).maybeSingle();
    if (error || !data) return null;
    const h = (data as { gift_hidden?: unknown }).gift_hidden;
    return Array.isArray(h) ? h.map(String) : [];
  } catch {
    return null;
  }
}

export async function saveHidden(serial: string, hidden: string[]): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("set_gift_hidden", { p_serial: serial, p_hidden: hidden });
    return !error && data === true;
  } catch {
    return false;
  }
}
