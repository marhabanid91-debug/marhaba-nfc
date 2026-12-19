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

export type GoalsLoad =
  | { state: "ok"; goals: Goal[] }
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

export async function loadGoals(serial: string): Promise<GoalsLoad> {
  try {
    const { data, error } = await supabase.rpc("get_gift_goals", { p_serial: serial });
    if (error) return { state: "error" };
    if (data === null || data === undefined) return { state: "none" };
    return { state: "ok", goals: cleanGoals(data) };
  } catch {
    return { state: "error" };
  }
}

export async function saveGoals(serial: string, goals: Goal[]): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("set_gift_goals", { p_serial: serial, p_goals: cleanGoals(goals) });
    return !error && data === true;
  } catch {
    return false;
  }
}
