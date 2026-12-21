import { supabase } from "./supabase";

// ─── أهدافي: متتبّع أهداف خاص بمالك بطاقة الهدية ─────────────────────────────

export type GoalStatus = "open" | "done" | "missed";

export interface Goal {
  id: string;
  text: string;
  /** YYYY-MM-DD أو فارغ */
  due: string;
  status: GoalStatus;
}

export const MAX_GOALS = 50;
export const MAX_GOAL_TEXT = 200;

/** لوحة الأهداف: عنوان (مثل «أهداف 2027») + صورة اختيارية (رابط https) + جدول الأهداف */
export interface Board {
  title: string;
  image: string;
  goals: Goal[];
}

export const MAX_TITLE = 80;

export type GoalsLoad =
  | { state: "ok"; board: Board }
  | { state: "none" } // لست المالك أو غير مسجّل
  | { state: "error" }; // الدالة غير موجودة (لم يُشغَّل ملف SQL) أو خطأ شبكة

export function newGoalId(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  } catch { /* ignore */ }
  return Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
}

/** تاريخ اليوم محلياً بصيغة YYYY-MM-DD */
export function todayStr(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function cleanGoals(raw: unknown): Goal[] {
  if (!Array.isArray(raw)) return [];
  const out: Goal[] = [];
  for (const g of raw) {
    if (!g || typeof g !== "object") continue;
    const o = g as Record<string, unknown>;
    const text = String(o.text ?? "").trim().slice(0, MAX_GOAL_TEXT);
    if (!text) continue;
    const st = o.status === "done" || o.status === "missed" ? (o.status as GoalStatus) : "open";
    const due = /^\d{4}-\d{2}-\d{2}$/.test(String(o.due ?? "")) ? String(o.due) : "";
    out.push({ id: String(o.id || newGoalId()).slice(0, 40), text, due, status: st });
    if (out.length >= MAX_GOALS) break;
  }
  return out;
}

/** هل الهدف مفتوح وتجاوز موعده؟ */
export function isOverdue(g: Goal, today = todayStr()): boolean {
  return g.status === "open" && !!g.due && g.due < today;
}

/** الترتيب: المفتوحة أولاً حسب الموعد (بلا موعد في آخرها)، ثم المنجزة، ثم التي لم تتحقق */
export function sortGoals(goals: Goal[]): Goal[] {
  const rank = (s: GoalStatus) => (s === "open" ? 0 : s === "done" ? 1 : 2);
  return [...goals].sort((a, b) => {
    if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
    if (a.status === "open") {
      if (a.due && b.due) return a.due.localeCompare(b.due);
      if (a.due) return -1;
      if (b.due) return 1;
    }
    return 0;
  });
}

export function progress(goals: Goal[]): { done: number; total: number; pct: number } {
  const total = goals.length;
  const done = goals.filter((g) => g.status === "done").length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** رابط https فقط، وإلا فارغ */
export function cleanImageUrl(raw: unknown): string {
  const t = String(raw ?? "").trim();
  if (!t || t.length > 500) return "";
  try {
    const u = new URL(t);
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}

/** يقبل الشكل القديم (مصفوفة أهداف) والجديد (كائن) */
export function cleanBoard(raw: unknown): Board {
  if (Array.isArray(raw)) return { title: "", image: "", goals: cleanGoals(raw) };
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    return {
      title: String(o.title ?? "").trim().slice(0, MAX_TITLE),
      image: cleanImageUrl(o.image),
      goals: cleanGoals(o.goals),
    };
  }
  return { title: "", image: "", goals: [] };
}

/** يحوّل نصاً متعدد الأسطر إلى أهداف (كل سطر هدف). يزيل الترقيم والنقاط من بداية السطر. */
export function parseGoalLines(raw: string, due = ""): Goal[] {
  // يزيل علامة القائمة فقط (- • * أو رقم متبوعاً بـ . ) - : ،) ويُبقي الأرقام التي هي جزء من الهدف مثل «10 كيلو»
  const marker = /^\s*(?:[-•*·]|[0-9\u0660-\u0669]+\s*[.)\-:،])\s*/;
  return raw
    .split(/\r?\n/)
    .map((l) => l.replace(marker, "").trim().slice(0, MAX_GOAL_TEXT))
    .filter(Boolean)
    .map((text) => ({ id: newGoalId(), text, due, status: "open" as GoalStatus }));
}

/** serial فارغ = لوحتي الشخصية الدائمة (على مستوى الحساب)، وإلا لوحة هدية */
export async function loadGoals(serial: string): Promise<GoalsLoad> {
  try {
    const { data, error } = serial
      ? await supabase.rpc("get_gift_goals", { p_serial: serial })
      : await supabase.rpc("get_my_goals");
    if (!serial && !error && (data === null || data === undefined)) return { state: "ok", board: { title: "", image: "", goals: [] } };
    if (error) return { state: "error" };
    if (data === null || data === undefined) return { state: "none" };
    return { state: "ok", board: cleanBoard(data) };
  } catch {
    return { state: "error" };
  }
}

export async function saveGoals(serial: string, board: Board): Promise<boolean> {
  try {
    const b = cleanBoard(board);
    const { data, error } = serial
      ? await supabase.rpc("set_gift_goals", { p_serial: serial, p_goals: b })
      : await supabase.rpc("set_my_goals", { p_goals: b });
    return !error && data === true;
  } catch {
    return false;
  }
}

// ─── رفع صورة اللوحة من الجوال (تُضغط قبل الرفع) ──────────────────────────────

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // قبل الضغط
const MAX_SIDE = 1200;

async function compressToJpeg(file: File): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff"; // خلفية بيضاء للصور الشفافة
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    return await new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), "image/jpeg", 0.8));
  } catch {
    return null;
  }
}

export type UploadResult = { ok: true; url: string } | { ok: false; reason: "type" | "size" | "decode" | "auth" | "upload" };

/** يرفع صورة اللوحة إلى التخزين ويعيد رابطها العام (https) */
export async function uploadBoardImage(serial: string, file: File): Promise<UploadResult> {
  if (!file.type.startsWith("image/")) return { ok: false, reason: "type" };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, reason: "size" };
  const { data: s } = await supabase.auth.getSession();
  const uid = s.session?.user?.id;
  if (!uid) return { ok: false, reason: "auth" };
  const blob = await compressToJpeg(file);
  if (!blob) return { ok: false, reason: "decode" };
  const safe = serial.replace(/[^A-Za-z0-9_-]/g, "");
  const path = safe ? `${uid}/gifts/${safe}-board.jpg` : `${uid}/goals/my-board.jpg`;
  const { error } = await supabase.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
  if (error) return { ok: false, reason: "upload" };
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  const url = data?.publicUrl;
  return url ? { ok: true, url: `${url}?t=${Date.now()}` } : { ok: false, reason: "upload" };
}
